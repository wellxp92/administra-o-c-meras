import React, { useState } from 'react';
import { Check, Download, RotateCcw, Save, Upload } from 'lucide-react';
import { AppSettings, PaymentRecord, ResidentUnit, SplitMode } from '../types/camera';
import { formatBRL } from '../utils/finance';

interface SettingsViewProps {
  settings: AppSettings;
  activeResidentCount: number;
  onSaveSettings: (next: AppSettings) => void;
  onDownloadTemplate: () => void;
  onExportBackup: () => void;
  onImportBackup: (data: {
    residents?: ResidentUnit[];
    payments?: PaymentRecord[];
    settings?: AppSettings;
  }) => void;
  onResetSampleData: () => void;
}

export function SettingsView({
  settings,
  activeResidentCount,
  onSaveSettings,
  onDownloadTemplate,
  onExportBackup,
  onImportBackup,
  onResetSampleData,
}: SettingsViewProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      monthlyTotalCost: Math.max(1, Number(form.monthlyTotalCost) || 150),
      dueDay: Math.min(28, Math.max(1, Number(form.dueDay) || 8)),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const calculatedShare =
    activeResidentCount > 0 ? form.monthlyTotalCost / activeResidentCount : 0;

  return (
    <div className="max-w-3xl space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="pb-4 border-b border-slate-100">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Regras de cobrança e rateio das câmeras
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Defina o valor mensal da fatura, o dia de vencimento e os dados PIX exibidos nas
            mensagens automáticas de WhatsApp.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label
              htmlFor="residential-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nome do residencial
            </label>
            <input
              id="residential-name"
              type="text"
              required
              value={form.residentialName}
              onChange={(e) => setForm({ ...form, residentialName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="monthly-cost"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Valor total mensal da fatura (R$)
            </label>
            <input
              id="monthly-cost"
              type="number"
              step="0.01"
              min="1"
              required
              value={form.monthlyTotalCost}
              onChange={(e) =>
                setForm({ ...form, monthlyTotalCost: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Padrão configurado: R$ 150,00 mensais.
            </p>
          </div>

          <div>
            <label
              htmlFor="due-day"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Dia do vencimento mensal
            </label>
            <input
              id="due-day"
              type="number"
              min="1"
              max="28"
              required
              value={form.dueDay}
              onChange={(e) => setForm({ ...form, dueDay: Number(e.target.value) })}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Após o dia {String(form.dueDay).padStart(2, '0')}, unidades sem baixa viram
              inadimplentes.
            </p>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Modo de divisão do rateio
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    id: 'equal',
                    title: 'Divisão igualitária automática',
                    desc: `${formatBRL(form.monthlyTotalCost)} ÷ ${activeResidentCount} unidades = ${formatBRL(calculatedShare)} por casa`,
                  },
                  {
                    id: 'custom',
                    title: 'Valor individual por unidade',
                    desc: 'Respeita o valor da cota importado ou editado em cada casa',
                  },
                ] as Array<{ id: SplitMode; title: string; desc: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setForm({ ...form, splitMode: opt.id })}
                  className={`text-left p-3.5 rounded-lg border transition-colors ${
                    form.splitMode === opt.id
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">{opt.title}</div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="pix-key"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Chave PIX para recebimento
            </label>
            <input
              id="pix-key"
              type="text"
              value={form.pixKey}
              onChange={(e) => setForm({ ...form, pixKey: e.target.value })}
              placeholder="CPF, celular, e-mail ou chave aleatória"
              className="w-full px-3.5 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="pix-receiver"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nome do favorecido (PIX)
            </label>
            <input
              id="pix-receiver"
              type="text"
              value={form.pixReceiver}
              onChange={(e) => setForm({ ...form, pixReceiver: e.target.value })}
              placeholder="Ex.: Síndico / Administração"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            {saved ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                Configurações salvas
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Salvar alterações
              </>
            )}
          </button>
        </div>
      </form>

      {/* Spreadsheet & Data Management */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Backup, planilha modelo e gerenciamento de dados
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Todos os cadastros de moradores, apartamentos, WhatsApps e pagamentos são salvos
            automaticamente de forma permanente no navegador. Use o backup abaixo para guardar ou
            transferir seus dados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Baixar backup completo (.json)
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" />
            Restaurar backup (.json)
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const text = await file.text();
                  const parsed = JSON.parse(text);
                  onImportBackup(parsed);
                  setBackupStatus('Backup restaurado com sucesso.');
                  setTimeout(() => setBackupStatus(null), 3000);
                } catch {
                  setBackupStatus('Arquivo de backup inválido.');
                  setTimeout(() => setBackupStatus(null), 3000);
                }
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            onClick={onDownloadTemplate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Baixar planilha modelo (.xlsx)
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar base inicial
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSampleData();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-2 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors"
              >
                Confirmar restauração
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>

        {backupStatus && (
          <p className="text-xs font-medium text-emerald-700">{backupStatus}</p>
        )}
      </div>
    </div>
  );
}
