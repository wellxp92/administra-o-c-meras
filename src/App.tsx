import React, { useEffect, useMemo, useState } from 'react';
import { Download, Menu, Upload } from 'lucide-react';
import { OverviewView } from './components/OverviewView';
import { PaymentCellModal } from './components/PaymentCellModal';
import { PaymentsLedgerView } from './components/PaymentsLedgerView';
import { ReportsView } from './components/ReportsView';
import { ResidentModal } from './components/ResidentModal';
import { ResidentsDirectoryView } from './components/ResidentsDirectoryView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { SpreadsheetImportModal } from './components/SpreadsheetImportModal';
import { WhatsAppBillingView } from './components/WhatsAppBillingView';
import {
  createSeedPayments,
  DEFAULT_SETTINGS,
  SEED_RESIDENTS,
} from './data/seedData';
import {
  ActiveTab,
  AppSettings,
  PaymentRecord,
  ResidentUnit,
} from './types/camera';
import {
  buildAnnualReport,
  buildDelinquentSummaries,
  getPaymentRecord,
  getResidentExpectedShare,
  getTodayLocalISO,
} from './utils/finance';
import {
  downloadTemplateWorkbook,
  exportMonthlyReportWorkbook,
} from './utils/spreadsheet';

import {
  loadInitialAppState,
  PERMANENT_PAYMENTS_KEY,
  PERMANENT_RESIDENTS_KEY,
  PERMANENT_SETTINGS_KEY,
} from './utils/storage';

const TAB_LABELS: Record<ActiveTab, string> = {
  overview: 'Visão Geral',
  residents: 'Cadastro de Moradores',
  payments: 'Pagamentos',
  reports: 'Relatórios',
  whatsapp: 'Cobrança WhatsApp',
  settings: 'Configurações',
};

export default function App() {
  const referenceDate = useMemo(() => new Date(), []);
  const initialState = useMemo(() => loadInitialAppState(), []);
  const [selectedYear, setSelectedYear] = useState<number>(referenceDate.getFullYear());
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [residents, setResidents] = useState<ResidentUnit[]>(initialState.residents);
  const [payments, setPayments] = useState<PaymentRecord[]>(initialState.payments);
  const [settings, setSettings] = useState<AppSettings>(initialState.settings);

  // Modals & Cross-view state
  const [editingCell, setEditingCell] = useState<{
    resident: ResidentUnit;
    monthKey: string;
  } | null>(null);
  const [editingResident, setEditingResident] = useState<ResidentUnit | null | undefined>(
    undefined
  ); // undefined = closed, null = new, ResidentUnit = edit
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [whatsAppResidentId, setWhatsAppResidentId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PERMANENT_RESIDENTS_KEY, JSON.stringify(residents));
    } catch {
      // Ignore storage quota errors
    }
  }, [residents]);

  useEffect(() => {
    try {
      localStorage.setItem(PERMANENT_PAYMENTS_KEY, JSON.stringify(payments));
    } catch {
      // Ignore storage quota errors
    }
  }, [payments]);

  useEffect(() => {
    try {
      localStorage.setItem(PERMANENT_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  const monthlyRows = useMemo(
    () => buildAnnualReport(selectedYear, residents, payments, settings, referenceDate),
    [selectedYear, residents, payments, settings, referenceDate]
  );

  const delinquents = useMemo(
    () => buildDelinquentSummaries(selectedYear, residents, payments, settings, referenceDate),
    [selectedYear, residents, payments, settings, referenceDate]
  );

  const activeResidentCount = useMemo(
    () => residents.filter((r) => r.active).length,
    [residents]
  );

  const defaultShare = useMemo(
    () =>
      activeResidentCount > 0
        ? Number((settings.monthlyTotalCost / activeResidentCount).toFixed(2))
        : 0,
    [settings.monthlyTotalCost, activeResidentCount]
  );

  const upsertPaymentRecord = (record: PaymentRecord) => {
    setPayments((prev) => {
      const filtered = prev.filter(
        (p) => !(p.residentId === record.residentId && p.monthKey === record.monthKey)
      );
      return [...filtered, record];
    });
  };

  const handleQuickTogglePaid = (residentId: string, monthKey: string) => {
    const resident = residents.find((r) => r.id === residentId);
    if (!resident) return;
    const existing = getPaymentRecord(payments, residentId, monthKey);
    const share = getResidentExpectedShare(resident, residents, settings);

    if (existing?.status === 'paid') {
      upsertPaymentRecord({
        residentId,
        monthKey,
        status: 'pending',
        amountPaid: 0,
      });
    } else {
      upsertPaymentRecord({
        residentId,
        monthKey,
        status: 'paid',
        amountPaid: share,
        paidAt: getTodayLocalISO(referenceDate),
        paymentMethod: 'PIX',
      });
    }
  };

  const handleMarkMonthsPaid = (residentId: string, monthKeys: string[]) => {
    const resident = residents.find((r) => r.id === residentId);
    if (!resident) return;
    const share = getResidentExpectedShare(resident, residents, settings);
    const today = getTodayLocalISO(referenceDate);

    setPayments((prev) => {
      const next = prev.filter(
        (p) => !(p.residentId === residentId && monthKeys.includes(p.monthKey))
      );
      monthKeys.forEach((mk) => {
        next.push({
          residentId,
          monthKey: mk,
          status: 'paid',
          amountPaid: share,
          paidAt: today,
          paymentMethod: 'PIX',
        });
      });
      return next;
    });
  };

  const handleSaveResident = (resident: ResidentUnit) => {
    setResidents((prev) => {
      const exists = prev.some((r) => r.id === resident.id);
      if (exists) {
        return prev.map((r) => (r.id === resident.id ? resident : r));
      }
      return [...prev, resident];
    });
    setEditingResident(undefined);
  };

  const handleDeleteResident = (residentId: string) => {
    setResidents((prev) => prev.filter((r) => r.id !== residentId));
    setPayments((prev) => prev.filter((p) => p.residentId !== residentId));
  };

  const handleImportSpreadsheet = (
    importedResidents: ResidentUnit[],
    importedPayments: PaymentRecord[],
    mode: 'replace' | 'merge'
  ) => {
    if (mode === 'replace') {
      setResidents(importedResidents);
      setPayments(importedPayments);
    } else {
      setResidents((prev) => [...prev, ...importedResidents]);
      setPayments((prev) => [...prev, ...importedPayments]);
    }
    setImportModalOpen(false);
  };

  const handleOpenWhatsAppForResident = (residentId: string) => {
    setWhatsAppResidentId(residentId);
    setActiveTab('whatsapp');
  };

  const handleResetSampleData = () => {
    setResidents(SEED_RESIDENTS);
    setPayments(createSeedPayments());
    setSettings(DEFAULT_SETTINGS);
  };

  const handleExportExcel = () => {
    exportMonthlyReportWorkbook(
      selectedYear,
      monthlyRows,
      delinquents,
      residents,
      payments,
      settings
    );
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      residents,
      payments,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_vigia_residencial_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (data: {
    residents?: ResidentUnit[];
    payments?: PaymentRecord[];
    settings?: AppSettings;
  }) => {
    if (Array.isArray(data.residents)) setResidents(data.residents);
    if (Array.isArray(data.payments)) setPayments(data.payments);
    if (data.settings) setSettings(data.settings);
  };

  const handleDownloadTemplate = () => {
    downloadTemplateWorkbook(residents, settings, selectedYear);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedYear={selectedYear}
        onChangeYear={setSelectedYear}
        delinquentCount={delinquents.length}
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1-2 primary actions on right */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">VigiaResidencial</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {TAB_LABELS[activeTab]}
              </h1>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                {selectedYear}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Importar Planilha</span>
              <span className="sm:hidden">Importar</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exportar Relatório</span>
              <span className="sm:hidden">Exportar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              selectedYear={selectedYear}
              residents={residents}
              payments={payments}
              settings={settings}
              monthlyRows={monthlyRows}
              delinquents={delinquents}
              referenceDate={referenceDate}
              onQuickTogglePaid={handleQuickTogglePaid}
              onNavigateTab={setActiveTab}
              onSelectWhatsAppResident={handleOpenWhatsAppForResident}
              onOpenImport={() => setImportModalOpen(true)}
            />
          )}

          {activeTab === 'residents' && (
            <ResidentsDirectoryView
              residents={residents}
              settings={settings}
              onAddResident={() => setEditingResident(null)}
              onEditResident={(resident) => setEditingResident(resident)}
              onDeleteResident={handleDeleteResident}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentsLedgerView
              selectedYear={selectedYear}
              residents={residents}
              payments={payments}
              settings={settings}
              referenceDate={referenceDate}
              onClickCell={(resident, monthKey) => setEditingCell({ resident, monthKey })}
              onAddResident={() => setEditingResident(null)}
              onEditResident={(resident) => setEditingResident(resident)}
              onDeleteResident={handleDeleteResident}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              selectedYear={selectedYear}
              monthlyRows={monthlyRows}
              delinquents={delinquents}
              settings={settings}
              referenceDate={referenceDate}
              onExportExcel={handleExportExcel}
              onSelectWhatsAppResident={handleOpenWhatsAppForResident}
            />
          )}

          {activeTab === 'whatsapp' && (
            <WhatsAppBillingView
              selectedYear={selectedYear}
              delinquents={delinquents}
              settings={settings}
              preselectedResidentId={whatsAppResidentId}
              onMarkMonthsPaid={handleMarkMonthsPaid}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              activeResidentCount={activeResidentCount}
              onSaveSettings={setSettings}
              onDownloadTemplate={handleDownloadTemplate}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetSampleData={handleResetSampleData}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {editingCell && (
        <PaymentCellModal
          resident={editingCell.resident}
          monthKey={editingCell.monthKey}
          expectedShare={getResidentExpectedShare(
            editingCell.resident,
            residents,
            settings
          )}
          existingRecord={getPaymentRecord(
            payments,
            editingCell.resident.id,
            editingCell.monthKey
          )}
          settings={settings}
          onClose={() => setEditingCell(null)}
          onSave={(record) => {
            upsertPaymentRecord(record);
            setEditingCell(null);
          }}
        />
      )}

      {editingResident !== undefined && (
        <ResidentModal
          existingResident={editingResident}
          onClose={() => setEditingResident(undefined)}
          onSave={handleSaveResident}
        />
      )}

      {importModalOpen && (
        <SpreadsheetImportModal
          selectedYear={selectedYear}
          defaultShare={defaultShare}
          onClose={() => setImportModalOpen(false)}
          onDownloadTemplate={handleDownloadTemplate}
          onImport={handleImportSpreadsheet}
        />
      )}
    </div>
  );
}
