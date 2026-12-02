import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, MessageSquare, Printer } from 'lucide-react';
import {
  AppSettings,
  DelinquentSummary,
  MonthlyReportRow,
} from '../types/camera';
import { formatBRL, generateGroupSummaryMessage } from '../utils/finance';

interface ReportsViewProps {
  selectedYear: number;
  monthlyRows: MonthlyReportRow[];
  delinquents: DelinquentSummary[];
  settings: AppSettings;
  referenceDate: Date;
  onExportExcel: () => void;
  onSelectWhatsAppResident: (residentId: string) => void;
}

export function ReportsView({
  selectedYear,
  monthlyRows,
  delinquents,
  settings,
  referenceDate,
  onExportExcel,
  onSelectWhatsAppResident,
}: ReportsViewProps) {
  const initialMonth =
    selectedYear === referenceDate.getFullYear()
      ? referenceDate.getMonth()
      : selectedYear === 2025
      ? 8
      : 0;
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(initialMonth);
  const [copiedGroupMsg, setCopiedGroupMsg] = useState(false);

  useEffect(() => {
    setSelectedMonthIdx(
      selectedYear === referenceDate.getFullYear()
        ? referenceDate.getMonth()
        : selectedYear === 2025
        ? 8
        : 0
    );
  }, [selectedYear, referenceDate]);

  const selectedRow = monthlyRows[selectedMonthIdx] ?? monthlyRows[0];

  const annualTotals = useMemo(() => {
    const annualCost = Number((settings.monthlyTotalCost * 12).toFixed(2));
    const pastDueCost = monthlyRows
      .filter((r) => r.isPastDue)
      .reduce((acc, r) => acc + r.targetCost, 0);
    const collected = monthlyRows.reduce((acc, r) => acc + r.collectedTotal, 0);
    const overdue = monthlyRows.reduce((acc, r) => acc + r.overdueTotal, 0);
    const avgDelinquency = (() => {
      const pastRows = monthlyRows.filter((r) => r.isPastDue && r.activeCount > 0);
      if (pastRows.length === 0) return 0;
      return Number(
        (
          pastRows.reduce((acc, r) => acc + r.delinquencyRate, 0) / pastRows.length
        ).toFixed(1)
      );
    })();

    return {
      annualCost,
      pastDueCost: Number(pastDueCost.toFixed(2)),
      collected: Number(collected.toFixed(2)),
      overdue: Number(overdue.toFixed(2)),
      balancePastDue: Number((collected - pastDueCost).toFixed(2)),
      avgDelinquency,
    };
  }, [monthlyRows, settings.monthlyTotalCost]);

  const groupMessage = useMemo(
    () => generateGroupSummaryMessage(selectedRow, settings),
    [selectedRow, settings]
  );

  const handleCopyGroupMessage = async () => {
    try {
      await navigator.clipboard.writeText(groupMessage);
      setCopiedGroupMsg(true);
      setTimeout(() => setCopiedGroupMsg(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Relatório mensal de custos e inadimplência ({selectedYear})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Consolidado da fatura mensal de {formatBRL(settings.monthlyTotalCost)} (vencimento todo
            dia {String(settings.dueDay).padStart(2, '0')}) frente ao rateio arrecadado.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* Annual summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Custo das faturas vencidas ({selectedYear})
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {formatBRL(annualTotals.pastDueCost)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Previsão anual: {formatBRL(annualTotals.annualCost)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total arrecadado no ano</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-emerald-700">
            {formatBRL(annualTotals.collected)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Saldo vs vencidas:{' '}
            <span
              className={
                annualTotals.balancePastDue >= 0 ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'
              }
            >
              {annualTotals.balancePastDue >= 0 ? '+' : ''}
              {formatBRL(annualTotals.balancePastDue)}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Inadimplência em aberto</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-rose-700">
            {formatBRL(annualTotals.overdue)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {delinquents.length}{' '}
            {delinquents.length === 1 ? 'unidade devedora' : 'unidades devedoras'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Taxa média de inadimplência</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {annualTotals.avgDelinquency}%
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Média dos meses já vencidos em {selectedYear}
          </div>
        </div>
      </div>

      {/* Main layout: Monthly Table + Selected Month Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Monthly Table (8 cols) */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Demonstrativo mês a mês — {selectedYear}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Selecione qualquer linha para ver as unidades inadimplentes e o resumo de prestação de contas.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-4">Mês</th>
                  <th className="py-3 px-3">Vencimento</th>
                  <th className="py-3 px-3 text-right">Fatura</th>
                  <th className="py-3 px-3 text-right">Arrecadado</th>
                  <th className="py-3 px-3 text-right">Inadimplente</th>
                  <th className="py-3 px-3 text-right">Saldo</th>
                  <th className="py-3 px-4 text-right">Inadimpl. %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {monthlyRows.map((row) => {
                  const isSelected = row.monthIndex === selectedMonthIdx;
                  return (
                    <tr
                      key={row.monthKey}
                      onClick={() => setSelectedMonthIdx(row.monthIndex)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {row.fullLabel}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {row.dueDateBR}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatBRL(row.targetCost)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-emerald-700 whitespace-nowrap">
                        {formatBRL(row.collectedTotal)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.overdueTotal > 0 ? (
                          <span className="text-rose-700 font-semibold">
                            {formatBRL(row.overdueTotal)}
                          </span>
                        ) : (
                          <span className="text-slate-400">R$ 0,00</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          !row.isPastDue && row.collectedTotal === 0
                            ? 'text-slate-400'
                            : row.balanceVsTarget >= 0
                            ? 'text-slate-900'
                            : 'text-amber-700'
                        }`}
                      >
                        {row.balanceVsTarget >= 0 ? '+' : ''}
                        {formatBRL(row.balanceVsTarget)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {!row.isPastDue ? (
                          <span className="text-slate-400">A vencer</span>
                        ) : row.delinquencyRate > 0 ? (
                          <span className="text-rose-700 font-medium">
                            {row.delinquencyRate}% ({row.overdueCount})
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-medium">0%</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Month Deep Dive (4 cols) */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Detalhamento do mês</div>
                <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5">
                  {selectedRow.fullLabel}
                </h3>
              </div>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                Venc. {selectedRow.dueDateBR}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Fatura das câmeras</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatBRL(selectedRow.targetCost)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">
                  Arrecadado ({selectedRow.paidCount}/{selectedRow.activeCount} unidades)
                </span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                  {formatBRL(selectedRow.collectedTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Inadimplente no mês</span>
                <span className="font-mono tabular-nums font-semibold text-rose-700">
                  {formatBRL(selectedRow.overdueTotal)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="font-medium text-slate-900">Resultado do fechamento</span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    selectedRow.balanceVsTarget >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {selectedRow.balanceVsTarget >= 0 ? '+' : ''}
                  {formatBRL(selectedRow.balanceVsTarget)}
                </span>
              </div>
            </div>

            {/* Coverage progress bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                <span>Cobertura da fatura</span>
                <span>{selectedRow.coveragePercent}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    selectedRow.coveragePercent >= 100 ? 'bg-emerald-600' : 'bg-slate-900'
                  }`}
                  style={{ width: `${selectedRow.coveragePercent}%` }}
                />
              </div>
            </div>

            {/* Delinquent units for selected month */}
            <div className="pt-3 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-900 mb-2">
                Unidades pendentes em {selectedRow.shortLabel} ({selectedRow.delinquentUnits.length})
              </div>
              {selectedRow.delinquentUnits.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {selectedRow.isPastDue
                    ? 'Nenhuma unidade inadimplente neste mês.'
                    : 'Este mês ainda não atingiu a data de vencimento.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {selectedRow.delinquentUnits.map((d) => (
                    <div
                      key={d.resident.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {d.resident.unit} · {d.resident.name}
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-rose-700">
                          {d.daysLate} dia(s) de atraso · {formatBRL(d.amount)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectWhatsAppResident(d.resident.id)}
                        className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md shrink-0"
                        title="Gerar cobrança no WhatsApp"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Group Accountability Message */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 no-print">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Prestação de contas (Grupo WhatsApp)
              </h3>
              <button
                type="button"
                onClick={handleCopyGroupMessage}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
              >
                {copiedGroupMsg ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="text-emerald-700">Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
              {groupMessage}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
