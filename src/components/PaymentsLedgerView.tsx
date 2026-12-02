import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { AppSettings, PaymentRecord, ResidentUnit } from '../types/camera';
import {
  buildMonthKey,
  computeCellStatus,
  formatBRL,
  getPaymentRecord,
  getResidentExpectedShare,
  MONTH_SHORT_NAMES,
} from '../utils/finance';

interface PaymentsLedgerViewProps {
  selectedYear: number;
  residents: ResidentUnit[];
  payments: PaymentRecord[];
  settings: AppSettings;
  referenceDate: Date;
  onClickCell: (resident: ResidentUnit, monthKey: string) => void;
  onAddResident: () => void;
  onEditResident: (resident: ResidentUnit) => void;
  onDeleteResident: (residentId: string) => void;
}

type FilterMode = 'all' | 'overdue' | 'uptodate' | 'inactive';

export function PaymentsLedgerView({
  selectedYear,
  residents,
  payments,
  settings,
  referenceDate,
  onClickCell,
  onAddResident,
  onEditResident,
  onDeleteResident,
}: PaymentsLedgerViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');

  const residentRows = useMemo(() => {
    return residents
      .map((resident) => {
        const monthStatuses = MONTH_SHORT_NAMES.map((_, monthIndex) => {
          const monthKey = buildMonthKey(selectedYear, monthIndex);
          const status = computeCellStatus(
            resident,
            monthKey,
            payments,
            settings,
            referenceDate
          );
          const record = getPaymentRecord(payments, resident.id, monthKey);
          return { monthKey, status, record };
        });

        const overdueCount = monthStatuses.filter((m) => m.status === 'overdue').length;
        const paidCount = monthStatuses.filter((m) => m.status === 'paid').length;
        const hasAnyRecord = monthStatuses.some((m) => m.record !== undefined);
        const share = getResidentExpectedShare(
          resident,
          residents,
          settings,
          resident.active || hasAnyRecord
        );
        const totalOwed = Number((overdueCount * share).toFixed(2));

        return {
          resident,
          monthStatuses,
          overdueCount,
          paidCount,
          hasAnyRecord,
          share,
          totalOwed,
        };
      })
      .filter((row) => {
        const matchesSearch =
          !search.trim() ||
          row.resident.name.toLowerCase().includes(search.toLowerCase()) ||
          row.resident.unit.toLowerCase().includes(search.toLowerCase()) ||
          row.resident.phone.includes(search);

        if (!matchesSearch) return false;

        if (filter === 'overdue') return row.overdueCount > 0;
        if (filter === 'uptodate') return row.resident.active && row.overdueCount === 0;
        if (filter === 'inactive') return !row.resident.active;
        return row.resident.active || row.hasAnyRecord;
      });
  }, [residents, payments, settings, selectedYear, referenceDate, search, filter]);

  const monthColumnTotals = useMemo(() => {
    return MONTH_SHORT_NAMES.map((_, monthIndex) => {
      const monthKey = buildMonthKey(selectedYear, monthIndex);
      let collected = 0;
      for (const resident of residents) {
        const rec = getPaymentRecord(payments, resident.id, monthKey);
        if (!resident.active && !rec) continue;
        if (rec?.status === 'paid') {
          const share = getResidentExpectedShare(resident, residents, settings, true);
          collected += rec.amountPaid > 0 ? rec.amountPaid : share;
        }
      }
      return Number(collected.toFixed(2));
    });
  }, [residents, payments, settings, selectedYear]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar unidade ou morador..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'overdue', label: 'Inadimplentes' },
                { id: 'uptodate', label: 'Em dia' },
                { id: 'inactive', label: 'Inativos' },
              ] as Array<{ id: FilterMode; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onAddResident}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Adicionar Unidade
        </button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-500">
        <span>
          Clique em qualquer mês da tabela para registrar pagamento, editar valor ou marcar isenção.
        </span>
        <div className="flex items-center gap-4">
          <span className="text-emerald-700 font-medium">Valor (ex: 7,50 / 9,00) = Pago</span>
          <span className="text-rose-700 font-medium">AT = Inadimplente (após dia {String(settings.dueDay).padStart(2, '0')})</span>
          <span className="text-amber-700 font-medium">AB = A vencer</span>
          <span className="text-slate-400 font-medium">IS = Isento</span>
        </div>
      </div>

      {/* High-density spreadsheet grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                <th className="py-3 pl-4 pr-3 sticky left-0 bg-slate-50 z-10 min-w-[190px]">
                  Unidade / Morador
                </th>
                <th className="py-3 px-2.5 text-right whitespace-nowrap">Cota</th>
                {MONTH_SHORT_NAMES.map((m) => (
                  <th key={m} className="py-3 px-1.5 text-center font-mono min-w-[48px]">
                    {m}
                  </th>
                ))}
                <th className="py-3 px-3 text-right whitespace-nowrap">Em Aberto</th>
                <th className="py-3 pl-2 pr-4 text-right whitespace-nowrap">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {residentRows.length === 0 ? (
                <tr>
                  <td colSpan={17} className="py-12 px-4 text-center text-sm text-slate-500">
                    Nenhuma unidade encontrada para o filtro atual.
                  </td>
                </tr>
              ) : (
                residentRows.map(({ resident, monthStatuses, overdueCount, share, totalOwed }) => (
                  <tr
                    key={resident.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      !resident.active ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-3 sticky left-0 bg-white z-10 border-r border-slate-100">
                      <div className="font-mono font-semibold text-slate-900">{resident.unit}</div>
                      <div className="text-slate-600 truncate max-w-[165px]" title={resident.name}>
                        {resident.name}
                      </div>
                    </td>

                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {resident.active ? formatBRL(share) : '—'}
                    </td>

                    {monthStatuses.map(({ monthKey, status, record }) => {
                      const paidValue =
                        record?.amountPaid && record.amountPaid > 0
                          ? record.amountPaid
                          : share;
                      const label =
                        status === 'paid'
                          ? paidValue.toFixed(2).replace('.', ',')
                          : status === 'overdue'
                          ? 'AT'
                          : status === 'exempt'
                          ? 'IS'
                          : 'AB';
                      const cellStyle =
                        status === 'paid'
                          ? paidValue > share
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200/80 border-emerald-300 font-semibold'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200/70'
                          : status === 'overdue'
                          ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200/80 font-semibold'
                          : status === 'exempt'
                          ? 'bg-slate-100 text-slate-400 border-slate-200'
                          : 'bg-amber-50/70 text-amber-700 hover:bg-amber-100 border-amber-200/60';

                      return (
                        <td key={monthKey} className="py-2 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => onClickCell(resident, monthKey)}
                            className={`w-12 h-8 rounded-md border font-mono tabular-nums text-[11px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 cursor-pointer ${cellStyle}`}
                            title={`${resident.unit} · ${resident.name} · ${monthKey} (${
                              status === 'paid'
                                ? `Pago ${formatBRL(paidValue)}${
                                    record?.paidAt ? ` em ${record.paidAt}` : ''
                                  }`
                                : status === 'overdue'
                                ? 'Inadimplente'
                                : status === 'exempt'
                                ? 'Isento'
                                : 'A vencer'
                            })`}
                          >
                            {label}
                          </button>
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {overdueCount > 0 ? (
                        <span className="font-semibold text-rose-700">{formatBRL(totalOwed)}</span>
                      ) : (
                        <span className="text-slate-400">R$ 0,00</span>
                      )}
                    </td>

                    <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditResident(resident)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                          title="Editar unidade"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteResident(resident.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-700 rounded-md hover:bg-rose-50"
                          title="Excluir unidade"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 text-[11px] font-mono tabular-nums font-semibold text-slate-800">
                <td className="py-3 pl-4 pr-3 sticky left-0 bg-slate-50 z-10 font-sans">
                  Total Arrecadado (Meta {formatBRL(settings.monthlyTotalCost)})
                </td>
                <td className="py-3 px-2.5 text-right">—</td>
                {monthColumnTotals.map((total, idx) => (
                  <td
                    key={MONTH_SHORT_NAMES[idx]}
                    className={`py-3 px-1 text-center ${
                      total >= settings.monthlyTotalCost
                        ? 'text-emerald-700'
                        : total > 0
                        ? 'text-slate-800'
                        : 'text-slate-400'
                    }`}
                  >
                    {total > 0 ? total.toFixed(2).replace('.', ',') : '0,00'}
                  </td>
                ))}
                <td className="py-3 px-3 text-right text-rose-700">
                  {formatBRL(
                    residentRows.reduce((acc, r) => acc + r.totalOwed, 0)
                  )}
                </td>
                <td className="py-3 pl-2 pr-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
