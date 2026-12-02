import React, { useState } from 'react';
import { X } from 'lucide-react';
import { BillingContact, OccupancyType, ResidentUnit } from '../types/camera';

interface ResidentModalProps {
  existingResident?: ResidentUnit | null;
  onClose: () => void;
  onSave: (resident: ResidentUnit) => void;
}

export function ResidentModal({
  existingResident,
  onClose,
  onSave,
}: ResidentModalProps) {
  const initialOccupancy: OccupancyType =
    existingResident?.occupancyType ??
    (existingResident?.tenantName ? 'tenant' : 'owner');

  const [unit, setUnit] = useState(existingResident?.unit ?? '');
  const [occupancyType, setOccupancyType] = useState<OccupancyType>(initialOccupancy);
  const [ownerName, setOwnerName] = useState(
    existingResident?.ownerName ??
      (initialOccupancy === 'owner' ? existingResident?.name ?? '' : '')
  );
  const [ownerPhone, setOwnerPhone] = useState(
    existingResident?.ownerPhone ??
      (initialOccupancy === 'owner' ? existingResident?.phone ?? '' : '')
  );
  const [tenantName, setTenantName] = useState(
    existingResident?.tenantName ??
      (initialOccupancy === 'tenant' ? existingResident?.name ?? '' : '')
  );
  const [tenantPhone, setTenantPhone] = useState(
    existingResident?.tenantPhone ??
      (initialOccupancy === 'tenant' ? existingResident?.phone ?? '' : '')
  );
  const [billingContact, setBillingContact] = useState<BillingContact>(
    existingResident?.billingContact ??
      (initialOccupancy === 'tenant' ? 'tenant' : 'owner')
  );
  const [customShare, setCustomShare] = useState(
    existingResident?.customShare !== undefined ? String(existingResident.customShare) : ''
  );
  const [notes, setNotes] = useState(existingResident?.notes ?? '');
  const [active, setActive] = useState(existingResident?.active ?? true);

  const handleOccupancyChange = (nextType: OccupancyType) => {
    setOccupancyType(nextType);
    if (nextType === 'owner') {
      setBillingContact('owner');
    } else if (!existingResident) {
      setBillingContact('tenant');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedShare =
      customShare.trim() !== '' ? Number(customShare.replace(',', '.')) : undefined;

    const cleanOwnerName = ownerName.trim();
    const cleanOwnerPhone = ownerPhone.trim();
    const cleanTenantName = occupancyType === 'tenant' ? tenantName.trim() : '';
    const cleanTenantPhone = occupancyType === 'tenant' ? tenantPhone.trim() : '';

    const effectiveBilling: BillingContact =
      occupancyType === 'tenant' && cleanTenantName ? billingContact : 'owner';

    const primaryName =
      effectiveBilling === 'tenant' && cleanTenantName
        ? cleanTenantName
        : cleanOwnerName || cleanTenantName;

    const primaryPhone =
      effectiveBilling === 'tenant'
        ? cleanTenantPhone || cleanOwnerPhone
        : cleanOwnerPhone || cleanTenantPhone;

    onSave({
      id: existingResident?.id ?? `res-${Date.now()}`,
      unit: unit.trim(),
      name: primaryName,
      phone: primaryPhone,
      ownerName: cleanOwnerName,
      ownerPhone: cleanOwnerPhone,
      occupancyType,
      tenantName: cleanTenantName || undefined,
      tenantPhone: cleanTenantPhone || undefined,
      billingContact: effectiveBilling,
      active,
      customShare:
        parsedShare !== undefined && !Number.isNaN(parsedShare) ? parsedShare : undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 overflow-y-auto">
      <div
        className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden my-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resident-modal-title"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h3
              id="resident-modal-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              {existingResident ? 'Editar cadastro do apartamento' : 'Cadastrar morador e apartamento'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Informe o apartamento, os dados do proprietário e do inquilino (quando houver).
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

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Apartamento + Ocupação */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="res-unit"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Apartamento / Residência
              </label>
              <input
                id="res-unit"
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Ex.: Apto 101, Bloco B - Apto 204, Casa 05"
                className="w-full px-3 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Situação de ocupação
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleOccupancyChange('owner')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    occupancyType === 'owner'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Proprietário reside
                </button>
                <button
                  type="button"
                  onClick={() => handleOccupancyChange('tenant')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    occupancyType === 'tenant'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Alugado (Com Inquilino)
                </button>
              </div>
            </div>
          </div>

          {/* Dados do Proprietário */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="text-xs font-semibold text-slate-900">Dados do Proprietário</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="owner-name"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Nome do proprietário
                </label>
                <input
                  id="owner-name"
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Nome completo do proprietário"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="owner-phone"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  WhatsApp do proprietário
                </label>
                <input
                  id="owner-phone"
                  type="text"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Dados do Inquilino (quando alugado) */}
          {occupancyType === 'tenant' && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="text-xs font-semibold text-slate-900">Dados do Inquilino</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="tenant-name"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Nome do inquilino
                  </label>
                  <input
                    id="tenant-name"
                    type="text"
                    required
                    value={tenantName}
                    onChange={(e) => setTenantName(e.target.value)}
                    placeholder="Nome completo do inquilino"
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tenant-phone"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    WhatsApp do inquilino
                  </label>
                  <input
                    id="tenant-phone"
                    type="text"
                    value={tenantPhone}
                    onChange={(e) => setTenantPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 mb-1.5">
                  Quem recebe a cobrança das câmeras no WhatsApp?
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBillingContact('tenant')}
                    className={`py-1.5 px-3 text-xs font-medium rounded-lg border transition-colors ${
                      billingContact === 'tenant'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Cobrar Inquilino
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingContact('owner')}
                    className={`py-1.5 px-3 text-xs font-medium rounded-lg border transition-colors ${
                      billingContact === 'owner'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Cobrar Proprietário
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Cota e observações */}
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="res-share"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Cota individual em R$ (opcional)
              </label>
              <input
                id="res-share"
                type="number"
                step="0.01"
                min="0"
                value={customShare}
                onChange={(e) => setCustomShare(e.target.value)}
                placeholder="Padrão: rateio igual"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="res-notes"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Observação (opcional)
              </label>
              <input
                id="res-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Garagem 02, bloco B"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            Apartamento ativo participando do rateio mensal
          </label>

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
              Salvar cadastro
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
