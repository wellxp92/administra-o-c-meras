import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  MessageSquare,
  Upload,
} from 'lucide-react';
import {
  ActiveTab,
  AppSettings,
  DelinquentSummary,
  MonthlyReportRow,
  PaymentRecord,
  ResidentUnit,
} from '../types/camera';
import {
  computeCellStatus,
  formatBRL,
  getPaymentRecord,
  getResidentExpectedShare,
} from '../utils/finance';

interface OverviewViewProps {
  selectedYear: number;
  residents: ResidentUnit[];
  payments: PaymentRecord[];
  settings: AppSettings;
  monthlyRows: MonthlyReportRow[];
  delinquents: DelinquentSummary[];
  referenceDate: Date;
  onQuickTogglePaid: (residentId: string, monthKey: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onSelectWhatsAppResident: (residentId: string) => void;
  onOpenImport: () => void;
}

export function OverviewView({
  selectedYear,
  residents,
  payments,
  settings,
  monthlyRows,
  delinquents,
  referenceDate,
  onQuickTogglePaid,
  onNavigateTab,
  onSelectWhatsAppResident,
  onOpenImport,
}: OverviewViewProps) {
  const defaultMonthIdx =
    selectedYear === referenceDate.getFullYear()
      ? referenceDate.getMonth()
      : selectedYear === 2025
      ? 8
      : 0;
  const [focusMonthIdx, setFocusMonthIdx] = useState<number>(defaultMonthIdx);

  useEffect(() => {
    setFocusMonthIdx(
      selectedYear === referenceDate.getFullYear()
        ? referenceDate.getMonth()
        : selectedYear === 2025
        ? 8
        : 0
    );
  }, [selectedYear, referenceDate]);

  const focusRow = monthlyRows[focusMonthIdx] ?? monthlyRows[0];

  const yearTotals = useMemo(() => {
    const pastOrCurrentRows = monthlyRows.filter((r) => r.isPastDue || r.collectedTotal > 0);
    const totalCollected = monthlyRows.reduce((acc, r) => acc + r.collectedTotal, 0);
    const totalOverdue = monthlyRows.reduce((acc, r) => acc + r.overdueTotal, 0);
    const totalTargetPastDue = pastOrCurrentRows.reduce((acc, r) => acc + r.targetCost, 0);
    return {
      totalCollected,
      totalOverdue,
      totalTargetPastDue,
      netBalance: totalCollected - totalTargetPastDue,
    };
  }, [monthlyRows]);

  const activeResidents = residents.filter((r) => r.active);
  const dueDayPadded = String(settings.dueDay).padStart(2, '0');
  const maxChartValue = Math.max(
    settings.monthlyTotalCost * 1.15,
    ...monthlyRows.map((r) => Math.max(r.collectedTotal + r.overdueTotal, r.targetCost))
  );

  return (
    <div className="space-y-6">
      {/* Contextual operational banner for spreadsheet base */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-5 py-4">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-slate-900">
            Controle do rateio mensal de {formatBRL(settings.monthlyTotalCost)} · Vencimento todo dia{' '}
            {dueDayPadded}
          </p>
          <p className="text-xs text-slate-500">
            {activeResidents.length} unidades ativas · Cota média de{' '}
            <span className="font-mono tabular-nums text-slate-700 font-medium">
              {formatBRL(
                activeResidents.length > 0
                  ? settings.monthlyTotalCost / activeResidents.length
                  : 0
              )}
            </span>{' '}
            por unidade · Importe sua planilha (.xlsx ou .csv) para atualizar os dados reais.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          Importar Planilha
        </button>
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Fatura mensal · Dia {dueDayPadded}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {formatBRL(settings.monthlyTotalCost)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {focusRow.fullLabel} · {focusRow.coveragePercent}% coberto
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Arrecadado em {focusRow.shortLabel}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-emerald-700">
            {formatBRL(focusRow.collectedTotal)}
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {focusRow.paidCount} de {focusRow.activeCount} unidades pagas
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Inadimplência acumulada ({selectedYear})
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-rose-700">
            {formatBRL(yearTotals.totalOverdue)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {delinquents.length}{' '}
            {delinquents.length === 1 ? 'unidade com atraso' : 'unidades com atraso'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Saldo vs fatura ({focusRow.shortLabel})
          </div>
          <div
            className={`mt-2 font-mono tabular-nums text-2xl font-semibold ${
              focusRow.balanceVsTarget >= 0 ? 'text-slate-900' : 'text-amber-700'
            }`}
          >
            {focusRow.balanceVsTarget >= 0 ? '+' : ''}
            {formatBRL(focusRow.balanceVsTarget)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {focusRow.balanceVsTarget >= 0
              ? 'Fatura de R$ 150,00 integralmente coberta'
              : `Faltam ${formatBRL(Math.abs(focusRow.balanceVsTarget))} para fechar`}
          </div>
        </div>
      </div>

      {/* Main Chart + Month Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Cobertura mensal da fatura de {formatBRL(settings.monthlyTotalCost)} ({selectedYear})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Clique em um mês para inspecionar o detalhamento de pagamentos e pendências abaixo.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 whitespace-nowrap shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
              Arrecadado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
              Inadimplente
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t-2 border-dashed border-slate-900 inline-block" />
              Meta {formatBRL(settings.monthlyTotalCost)}
            </span>
          </div>
        </div>

        {/* Crisp Bar Visualization */}
        <div className="pt-6 relative">
          <div className="grid grid-cols-12 gap-2 sm:gap-3 items-end h-52 relative">
            {/* Target line for R$ 150,00 */}
            <div
              className="absolute left-0 right-0 border-t border-dashed border-slate-900/60 pointer-events-none z-10 flex justify-end"
              style={{
                bottom: `${Math.min(95, (settings.monthlyTotalCost / maxChartValue) * 100)}%`,
              }}
            >
              <span className="font-mono tabular-nums text-[10px] font-medium bg-white px-1.5 -mt-2.5 text-slate-700">
                Meta {formatBRL(settings.monthlyTotalCost)}
              </span>
            </div>

            {monthlyRows.map((row) => {
              const collectedH = Math.round((row.collectedTotal / maxChartValue) * 100);
              const overdueH = Math.round((row.overdueTotal / maxChartValue) * 100);
              const isSelected = row.monthIndex === focusMonthIdx;

              return (
                <button
                  key={row.monthKey}
                  type="button"
                  onClick={() => setFocusMonthIdx(row.monthIndex)}
                  className={`group flex flex-col items-center h-full justify-end rounded-lg p-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                  title={`${row.fullLabel}: Arrecadado ${formatBRL(row.collectedTotal)} | Inadimplente ${formatBRL(row.overdueTotal)}`}
                >
                  <div className="w-full max-w-[34px] flex-1 flex flex-col justify-end gap-0.5 pb-1.5">
                    {overdueH > 0 && (
                      <div
                        className="w-full bg-rose-500 rounded-t-xs transition-all"
                        style={{ height: `${Math.max(3, overdueH)}%` }}
                      />
                    )}
                    {collectedH > 0 ? (
                      <div
                        className={`w-full bg-emerald-600 transition-all ${
                          overdueH === 0 ? 'rounded-t-xs' : ''
                        } rounded-b-xs`}
                        style={{ height: `${Math.max(4, collectedH)}%` }}
                      />
                    ) : (
                      overdueH === 0 && (
                        <div className="w-full h-1.5 bg-slate-200 rounded-xs" />
                      )
                    )}
                  </div>
                  <span
                    className={`font-mono tabular-nums text-[11px] font-medium ${
                      isSelected ? 'text-slate-900 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {row.shortLabel.split('/')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Split Lower Row: Month Unit Checklist + Priority WhatsApp Delinquents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Focus Month Units Status (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Pagamentos de {focusRow.fullLabel}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Vencimento {focusRow.dueDateBR} · Clique no status para dar baixa rápida
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('payments')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Abrir matriz anual
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-5">Unidade</th>
                  <th className="py-2.5 px-3">Morador</th>
                  <th className="py-2.5 px-3 text-right">Cota</th>
                  <th className="py-2.5 px-5 text-right">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {activeResidents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-5 text-center text-xs text-slate-500">
                      Nenhuma unidade ativa cadastrada.
                    </td>
                  </tr>
                ) : (
                  activeResidents.map((resident) => {
                    const status = computeCellStatus(
                      resident,
                      focusRow.monthKey,
                      payments,
                      settings,
                      referenceDate
                    );
                    const rec = getPaymentRecord(payments, resident.id, focusRow.monthKey);
                    const share = getResidentExpectedShare(resident, residents, settings);
                    const displayAmount =
                      status === 'paid' && rec?.amountPaid ? rec.amountPaid : share;

                    return (
                      <tr key={resident.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-5 font-mono tabular-nums text-xs font-medium text-slate-900 whitespace-nowrap">
                          {resident.unit}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-700 truncate max-w-[180px]">
                          {resident.name}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          {formatBRL(displayAmount)}
                        </td>
                        <td className="py-2.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onQuickTogglePaid(resident.id, focusRow.monthKey)}
                            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md transition-colors ${
                              status === 'paid'
                                ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                : status === 'overdue'
                                ? 'text-rose-700 bg-rose-50 hover:bg-rose-100'
                                : status === 'exempt'
                                ? 'text-slate-500 bg-slate-100'
                                : 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                            }`}
                          >
                            {status === 'paid' && <Check className="w-3 h-3" />}
                            {status === 'paid'
                              ? 'Pago'
                              : status === 'overdue'
                              ? 'Inadimplente'
                              : status === 'exempt'
                              ? 'Isento'
                              : 'A vencer'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Priority Delinquents for WhatsApp Collection (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Inadimplentes ({delinquents.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unidades com 1 ou mais meses vencidos em {selectedYear}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('whatsapp')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0"
            >
              Central WhatsApp
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {delinquents.length === 0 ? (
              <div className="py-10 px-5 text-center space-y-1">
                <p className="text-sm font-medium text-slate-900">
                  Nenhuma inadimplência registrada
                </p>
                <p className="text-xs text-slate-500">
                  Todas as unidades estão em dia com os vencimentos até hoje.
                </p>
              </div>
            ) : (
              delinquents.map((item) => (
                <div
                  key={item.resident.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      <span className="font-mono text-xs">{item.resident.unit}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="truncate">{item.resident.name}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums truncate">
                      <span className="text-rose-700 font-medium">
                        {item.overdueMonths.length}{' '}
                        {item.overdueMonths.length === 1 ? 'mês' : 'meses'}
                      </span>{' '}
                      · {item.overdueMonths.map((m) => m.shortLabel.split('/')[0]).join(', ')} ·{' '}
                      <span className="text-slate-900 font-semibold">
                        {formatBRL(item.totalOwed)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectWhatsAppResident(item.resident.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Cobrar
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
