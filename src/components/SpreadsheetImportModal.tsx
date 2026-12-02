import React, { useState } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { PaymentRecord, ResidentUnit } from '../types/camera';
import { buildMonthKey, MONTH_SHORT_NAMES } from '../utils/finance';
import {
  detectMonthColumnIndex,
  interpretPaidCell,
  parseCurrencyInput,
  ParsedSpreadsheetResult,
  parseSpreadsheetFile,
} from '../utils/spreadsheet';

interface SpreadsheetImportModalProps {
  selectedYear: number;
  defaultShare: number;
  onClose: () => void;
  onDownloadTemplate: () => void;
  onImport: (
    residents: ResidentUnit[],
    payments: PaymentRecord[],
    mode: 'replace' | 'merge'
  ) => void;
}

export function SpreadsheetImportModal({
  selectedYear,
  defaultShare,
  onClose,
  onDownloadTemplate,
  onImport,
}: SpreadsheetImportModalProps) {
  const [parsed, setParsed] = useState<ParsedSpreadsheetResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');

  const [unitCol, setUnitCol] = useState<string>('');
  const [nameCol, setNameCol] = useState<string>('');
  const [phoneCol, setPhoneCol] = useState<string>('');
  const [tenantCol, setTenantCol] = useState<string>('');
  const [tenantPhoneCol, setTenantPhoneCol] = useState<string>('');
  const [shareCol, setShareCol] = useState<string>('');
  const [monthMapping, setMonthMapping] = useState<Record<number, string>>({});

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    try {
      const result = await parseSpreadsheetFile(file);
      if (result.rows.length === 0) {
        setError('A planilha está vazia ou não possui linhas de dados.');
        return;
      }

      setParsed(result);

      // Auto-detect semantic columns
      const headers = result.headers;
      const findHeader = (keywords: string[]) =>
        headers.find((h) => {
          const norm = h
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
          return keywords.some((k) => norm.includes(k));
        }) ?? '';

      setUnitCol(findHeader(['apartamento', 'apto', 'unidade', 'casa', 'lote', 'bloco']));
      setNameCol(findHeader(['proprietario', 'morador', 'nome', 'responsavel']));
      setPhoneCol(findHeader(['whatsapp_proprietario', 'whatsapp', 'telefone', 'celular', 'fone', 'contato']));
      setTenantCol(findHeader(['inquilino', 'locatario']));
      setTenantPhoneCol(findHeader(['whatsapp_inquilino', 'tel_inquilino', 'fone_inquilino']));
      setShareCol(findHeader(['valor', 'cota', 'mensalidade', 'taxa']));

      const detectedMonths: Record<number, string> = {};
      headers.forEach((h) => {
        const idx = detectMonthColumnIndex(h);
        if (idx !== null && !(idx in detectedMonths)) {
          detectedMonths[idx] = h;
        }
      });
      setMonthMapping(detectedMonths);
    } catch {
      setError('Não foi possível ler o arquivo. Envie uma planilha .xlsx, .xls ou .csv válida.');
    }
  };

  const handleConfirmImport = () => {
    if (!parsed) return;

    const importedResidents: ResidentUnit[] = [];
    const importedPayments: PaymentRecord[] = [];

    parsed.rows.forEach((row, idx) => {
      const rawUnit = unitCol ? String(row.raw[unitCol] ?? '').trim() : '';
      const rawOwner = nameCol ? String(row.raw[nameCol] ?? '').trim() : '';
      const rawTenant = tenantCol ? String(row.raw[tenantCol] ?? '').trim() : '';

      if (!rawUnit && !rawOwner && !rawTenant) return;

      const residentId = `imp-${Date.now()}-${idx}`;
      const ownerPhone = phoneCol ? String(row.raw[phoneCol] ?? '').trim() : '';
      const tenantPhone = tenantPhoneCol ? String(row.raw[tenantPhoneCol] ?? '').trim() : '';
      const share = shareCol ? parseCurrencyInput(row.raw[shareCol]) : undefined;
      const hasTenant = Boolean(rawTenant);

      importedResidents.push({
        id: residentId,
        unit: rawUnit || `Apto ${String(idx + 1).padStart(2, '0')}`,
        name: rawTenant || rawOwner || rawUnit || `Morador ${idx + 1}`,
        phone: hasTenant ? tenantPhone || ownerPhone : ownerPhone,
        ownerName: rawOwner || undefined,
        ownerPhone: ownerPhone || undefined,
        occupancyType: hasTenant ? 'tenant' : 'owner',
        tenantName: rawTenant || undefined,
        tenantPhone: tenantPhone || undefined,
        billingContact: hasTenant ? 'tenant' : 'owner',
        active: true,
        customShare: share,
      });

      Object.entries(monthMapping).forEach(([monthIdxStr, colName]) => {
        if (!colName) return;
        const monthIndex = Number(monthIdxStr);
        const cellVal = row.raw[colName];
        const interpreted = interpretPaidCell(cellVal);
        const monthKey = buildMonthKey(selectedYear, monthIndex);

        if (interpreted.isExempt) {
          importedPayments.push({
            residentId,
            monthKey,
            status: 'exempt',
            amountPaid: 0,
          });
        } else if (interpreted.isPaid) {
          importedPayments.push({
            residentId,
            monthKey,
            status: 'paid',
            amountPaid: interpreted.numericAmount ?? share ?? defaultShare,
            paymentMethod: 'PIX',
          });
        }
      });
    });

    if (importedResidents.length === 0) {
      setError('Nenhuma linha válida encontrada. Verifique o mapeamento de Unidade e Morador.');
      return;
    }

    onImport(importedResidents, importedPayments, importMode);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 overflow-y-auto">
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden my-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-modal-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h3
              id="import-modal-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              Importar planilha de pagamentos (.xlsx, .xls ou .csv)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Carregue sua planilha do residencial e associe as colunas automaticamente.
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

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Upload box */}
          <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center bg-slate-50/60">
            <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">
              {parsed ? parsed.fileName : 'Selecione sua planilha Excel ou CSV'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {parsed
                ? `${parsed.rows.length} linhas encontradas na aba "${parsed.sheetName}"`
                : 'Colunas esperadas: Unidade, Morador, WhatsApp e colunas dos meses (Jan..Dez).'}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {parsed ? 'Trocar arquivo' : 'Escolher arquivo'}
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={onDownloadTemplate}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar modelo (.xlsx)
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}

          {parsed && (
            <div className="space-y-5">
              {/* Field Mapping */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-slate-900">
                  Mapeamento de colunas principais
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-600 mb-1">Apartamento / Unidade</label>
                    <select
                      value={unitCol}
                      onChange={(e) => setUnitCol(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="">(Não mapear)</option>
                      {parsed.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">Proprietário / Morador</label>
                    <select
                      value={nameCol}
                      onChange={(e) => setNameCol(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="">(Não mapear)</option>
                      {parsed.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">WhatsApp Proprietário</label>
                    <select
                      value={phoneCol}
                      onChange={(e) => setPhoneCol(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="">(Não mapear)</option>
                      {parsed.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">Inquilino (opcional)</label>
                    <select
                      value={tenantCol}
                      onChange={(e) => setTenantCol(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="">(Não mapear)</option>
                      {parsed.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">WhatsApp Inquilino (opcional)</label>
                    <select
                      value={tenantPhoneCol}
                      onChange={(e) => setTenantPhoneCol(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="">(Não mapear)</option>
                      {parsed.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">Valor da Cota (opcional)</label>
                    <select
                      value={shareCol}
                      onChange={(e) => setShareCol(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="">(Usar rateio igualitário)</option>
                      {parsed.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Month mapping */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-900">
                  Colunas dos meses ({selectedYear}) — detectadas automaticamente
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {MONTH_SHORT_NAMES.map((m, idx) => (
                    <div key={m}>
                      <label className="block text-[11px] text-slate-500 mb-1">{m}</label>
                      <select
                        value={monthMapping[idx] ?? ''}
                        onChange={(e) =>
                          setMonthMapping((prev) => ({ ...prev, [idx]: e.target.value }))
                        }
                        className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs"
                      >
                        <option value="">—</option>
                        {parsed.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Import Mode */}
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                  />
                  Substituir base atual pelos dados da planilha
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                  />
                  Adicionar às unidades existentes
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2.5 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!parsed}
            onClick={handleConfirmImport}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            Confirmar importação
          </button>
        </div>
      </div>
    </div>
  );
}
