import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  AppSettings,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  ResidentUnit,
} from '../types/camera';
import {
  formatBRL,
  formatDateBR,
  getDueDateISO,
  getTodayLocalISO,
  MONTH_FULL_NAMES,
} from '../utils/finance';

interface PaymentCellModalProps {
  resident: ResidentUnit;
  monthKey: string;
  expectedShare: number;
  existingRecord?: PaymentRecord;
  settings: AppSettings;
  onClose: () => void;
  onSave: (record: PaymentRecord) => void;
}

export function PaymentCellModal({
  resident,
  monthKey,
  expectedShare,
  existingRecord,
  settings,
  onClose,
  onSave,
}: PaymentCellModalProps) {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const monthLabel = `${MONTH_FULL_NAMES[monthIndex]} de ${year}`;
  const dueDateBR = formatDateBR(getDueDateISO(year, monthIndex, settings.dueDay));

  const [status, setStatus] = useState<PaymentStatus>(existingRecord?.status ?? 'paid');
  const [amountPaid, setAmountPaid] = useState<string>(
    existingRecord?.amountPaid !== undefined && existingRecord.amountPaid > 0
      ? existingRecord.amountPaid.toFixed(2).replace('.', ',')
      : expectedShare.toFixed(2).replace('.', ',')
  );
  const [paidAt, setPaidAt] = useState<string>(
    existingRecord?.paidAt ?? getTodayLocalISO()
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    existingRecord?.paymentMethod ?? 'PIX'
  );
  const [note, setNote] = useState<string>(existingRecord?.note ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = amountPaid.trim().replace(/[R$\s]/gi, '').replace(',', '.');
    const numericAmount = Number(cleaned);
    const validAmount =
      !Number.isNaN(numericAmount) && numericAmount >= 0 ? numericAmount : expectedShare;

    onSave({
      residentId: resident.id,
      monthKey,
      status,
      amountPaid: status === 'paid' ? Number(validAmount.toFixed(2)) : 0,
      paidAt: status === 'paid' ? paidAt : undefined,
      paymentMethod: status === 'paid' ? paymentMethod : undefined,
      note: note.trim() || undefined,
    });
  };

  const quickAmounts = [7.5, 8, 9, 10, 15];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45">
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h3
              id="payment-modal-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              {resident.unit} · {monthLabel}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {resident.name} · Vencimento {dueDateBR} · Cota base {formatBRL(expectedShare)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-900 rounded-md"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Situação do pagamento
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'paid', label: 'Pago' },
                  { id: 'pending', label: 'Em aberto' },
                  { id: 'exempt', label: 'Isento' },
                ] as Array<{ id: PaymentStatus; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatus(opt.id)}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    status === opt.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {status === 'paid' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pay-amount"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Valor pago (R$) — qualquer valor
                  </label>
                  <input
                    id="pay-amount"
                    type="text"
                    inputMode="decimal"
                    required
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    placeholder="Ex.: 7,50 ou 8,00 ou 9,00"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pay-date"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Data do pagamento
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    required
                    value={paidAt}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 mr-1">Valores frequentes:</span>
                {quickAmounts.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountPaid(val.toFixed(2).replace('.', ','))}
                    className="px-2 py-1 text-[11px] font-mono tabular-nums bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors"
                  >
                    R$ {val.toFixed(2).replace('.', ',')}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="pay-method"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Forma de pagamento
                </label>
                <select
                  id="pay-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
                >
                  <option value="PIX">PIX</option>
                  <option value="Transferência">Transferência</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="pay-note"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Observação (opcional)
            </label>
            <input
              id="pay-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: Comprovante enviado no WhatsApp"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              Salvar lançamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
