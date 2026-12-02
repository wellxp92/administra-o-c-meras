import React from 'react';
import {
  BarChart3,
  LayoutDashboard,
  MessageSquare,
  Settings,
  Table2,
  Users,
  X,
} from 'lucide-react';
import { ActiveTab, AppSettings } from '../types/camera';
import { formatBRL } from '../utils/finance';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  selectedYear: number;
  onChangeYear: (year: number) => void;
  delinquentCount: number;
  settings: AppSettings;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'residents', label: 'Moradores', icon: Users },
  { id: 'payments', label: 'Pagamentos', icon: Table2 },
  { id: 'reports', label: 'Relatórios', icon: BarChart3 },
  { id: 'whatsapp', label: 'Cobrança WhatsApp', icon: MessageSquare },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  selectedYear,
  onChangeYear,
  delinquentCount,
  settings,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const years = [2025, 2026, 2027];

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          VigiaResidencial
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-4 border-b border-slate-100">
        <label
          htmlFor="year-select"
          className="block text-xs font-medium text-slate-500 mb-1.5"
        >
          Exercício financeiro
        </label>
        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
          {years.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => onChangeYear(yr)}
              className={`py-1.5 text-xs font-mono tabular-nums font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedYear === yr
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navegação principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'whatsapp' && delinquentCount > 0 && (
                <span
                  className={`font-mono tabular-nums text-xs ${
                    isActive ? 'text-rose-300' : 'text-rose-600 font-semibold'
                  }`}
                >
                  {delinquentCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-200 space-y-1.5 text-xs text-slate-600">
        <div className="font-medium text-slate-900 truncate" title={settings.residentialName}>
          {settings.residentialName}
        </div>
        <div className="flex items-center justify-between font-mono tabular-nums text-slate-500">
          <span>Fatura mensal</span>
          <span className="font-semibold text-slate-900">{formatBRL(settings.monthlyTotalCost)}</span>
        </div>
        <div className="flex items-center justify-between font-mono tabular-nums text-slate-500">
          <span>Vencimento</span>
          <span className="font-semibold text-slate-900">
            Dia {String(settings.dueDay).padStart(2, '0')}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{content}</div>
        </div>
      )}
    </>
  );
}
