import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { AppSettings, ResidentUnit } from '../types/camera';
import {
  formatBRL,
  getOwnerInfo,
  getPayerInfo,
  getResidentExpectedShare,
  getTenantInfo,
} from '../utils/finance';

interface ResidentsDirectoryViewProps {
  residents: ResidentUnit[];
  settings: AppSettings;
  onAddResident: () => void;
  onEditResident: (resident: ResidentUnit) => void;
  onDeleteResident: (residentId: string) => void;
}

type OccupancyFilter = 'all' | 'owner' | 'tenant' | 'inactive';

export function ResidentsDirectoryView({
  residents,
  settings,
  onAddResident,
  onEditResident,
  onDeleteResident,
}: ResidentsDirectoryViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<OccupancyFilter>('all');

  const stats = useMemo(() => {
    const total = residents.length;
    const active = residents.filter((r) => r.active).length;
    const withTenant = residents.filter(
      (r) => r.occupancyType === 'tenant' || Boolean(r.tenantName?.trim())
    ).length;
    const ownerOccupied = total - withTenant;
    return { total, active, withTenant, ownerOccupied };
  }, [residents]);

  const filteredResidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return residents.filter((r) => {
      const owner = getOwnerInfo(r);
      const tenant = getTenantInfo(r);
      const isTenant = r.occupancyType === 'tenant' || Boolean(tenant.name);

      if (filter === 'owner' && (isTenant || !r.active)) return false;
      if (filter === 'tenant' && (!isTenant || !r.active)) return false;
      if (filter === 'inactive' && r.active) return false;

      if (!q) return true;
      return (
        r.unit.toLowerCase().includes(q) ||
        owner.name.toLowerCase().includes(q) ||
        owner.phone.includes(q) ||
        tenant.name.toLowerCase().includes(q) ||
        tenant.phone.includes(q)
      );
    });
  }, [residents, search, filter]);

  return (
    <div className="space-y-6">
      {/* 4-column summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Apartamentos cadastrados</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {stats.total}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {stats.active} ativos no rateio mensal
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Proprietário residente</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {stats.ownerOccupied}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">Unidades ocupadas pelo dono</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Alugados (com inquilino)</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {stats.withTenant}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Proprietário e inquilino vinculados
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Cota média por unidade</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {formatBRL(stats.active > 0 ? settings.monthlyTotalCost / stats.active : 0)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Meta total: {formatBRL(settings.monthlyTotalCost)} / mês
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar apartamento, proprietário ou inquilino..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'owner', label: 'Proprietário' },
                { id: 'tenant', label: 'Com Inquilino' },
                { id: 'inactive', label: 'Inativos' },
              ] as Array<{ id: OccupancyFilter; label: string }>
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
          Cadastrar Morador / Apto
        </button>
      </div>

      {/* Directory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">Apartamento</th>
                <th className="py-3 px-4">Proprietário</th>
                <th className="py-3 px-4">Inquilino</th>
                <th className="py-3 px-4 whitespace-nowrap">Responsável Cobrança</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Cota</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredResidents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center space-y-3">
                    <p className="text-sm text-slate-500">
                      Nenhum apartamento encontrado com os filtros atuais.
                    </p>
                    <button
                      type="button"
                      onClick={onAddResident}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Cadastrar primeiro morador
                    </button>
                  </td>
                </tr>
              ) : (
                filteredResidents.map((resident) => {
                  const owner = getOwnerInfo(resident);
                  const tenant = getTenantInfo(resident);
                  const payer = getPayerInfo(resident);
                  const isTenant =
                    resident.occupancyType === 'tenant' || Boolean(tenant.name);
                  const share = getResidentExpectedShare(resident, residents, settings);

                  return (
                    <tr
                      key={resident.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        !resident.active ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">
                          {resident.unit}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {resident.active ? 'Ativo' : 'Inativo'}
                          {resident.notes ? ` · ${resident.notes}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="font-medium text-slate-900">{owner.name || '—'}</div>
                        <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                          {owner.phone || 'Sem WhatsApp'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        {isTenant && tenant.name ? (
                          <>
                            <div className="font-medium text-slate-900">{tenant.name}</div>
                            <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                              {tenant.phone || 'Sem WhatsApp'}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400">Proprietário reside</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="font-medium text-slate-900">{payer.role}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[160px]">
                          {payer.name}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {resident.active ? formatBRL(share) : '—'}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditResident(resident)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                            title="Editar cadastro"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteResident(resident.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 rounded-md hover:bg-rose-50"
                            title="Excluir apartamento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
