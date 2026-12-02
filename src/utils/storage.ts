import { createSeedPayments, DEFAULT_SETTINGS, SEED_RESIDENTS } from '../data/seedData';
import { AppSettings, PaymentRecord, ResidentUnit } from '../types/camera';

export const PERMANENT_RESIDENTS_KEY = 'vigia_residencial_residents';
export const PERMANENT_PAYMENTS_KEY = 'vigia_residencial_payments';
export const PERMANENT_SETTINGS_KEY = 'vigia_residencial_settings';

const LEGACY_VERSIONS = ['_v3', '_v2', '_v1'] as const;

function safeParseJSON<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function normalizeText(value?: string): string {
  return (value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function isCustomResidentList(list: ResidentUnit[]): boolean {
  if (list.length === 0) return false;
  return list.some((r) => {
    const hasPhone = Boolean(r.phone?.trim() || r.ownerPhone?.trim() || r.tenantPhone?.trim());
    const hasTenant = Boolean(r.tenantName?.trim());
    const hasCustomUnit =
      !r.unit.startsWith('Unidade ') && !r.unit.startsWith('Casa ') && !r.unit.startsWith('Apto 101');
    const isNonSeedId = !SEED_RESIDENTS.some((s) => s.id === r.id);
    return hasPhone || hasTenant || hasCustomUnit || isNonSeedId;
  });
}

function isCustomSettings(s: AppSettings): boolean {
  return (
    s.residentialName !== DEFAULT_SETTINGS.residentialName ||
    s.monthlyTotalCost !== DEFAULT_SETTINGS.monthlyTotalCost ||
    s.dueDay !== DEFAULT_SETTINGS.dueDay ||
    s.splitMode !== DEFAULT_SETTINGS.splitMode ||
    Boolean(s.pixKey?.trim() && s.pixKey !== '11987654321')
  );
}

function mergeSeedWithLegacyResidents(
  legacyResidents: ResidentUnit[],
  legacyPayments: PaymentRecord[]
): { residents: ResidentUnit[]; payments: PaymentRecord[] } {
  const seedPayments = createSeedPayments();
  const mergedResidents: ResidentUnit[] = [...legacyResidents];
  const idMap = new Map<string, string>(); // seedId -> kept resident id

  for (const seedRes of SEED_RESIDENTS) {
    const seedNames = [
      normalizeText(seedRes.name),
      normalizeText(seedRes.ownerName),
    ].filter(Boolean);

    const match = mergedResidents.find((lr) => {
      if (lr.id === seedRes.id) return true;
      const candidateNames = [
        normalizeText(lr.name),
        normalizeText(lr.ownerName),
        normalizeText(lr.tenantName),
      ].filter(Boolean);
      return seedNames.some((sn) =>
        candidateNames.some((cn) => cn === sn || cn.includes(sn) || sn.includes(cn))
      );
    });

    if (match) {
      idMap.set(seedRes.id, match.id);
    } else {
      mergedResidents.push(seedRes);
      idMap.set(seedRes.id, seedRes.id);
    }
  }

  // Remap seed payments to the preserved resident IDs and keep all user payments
  const paymentMap = new Map<string, PaymentRecord>();

  for (const sp of seedPayments) {
    const targetId = idMap.get(sp.residentId) ?? sp.residentId;
    const key = `${targetId}::${sp.monthKey}`;
    paymentMap.set(key, { ...sp, residentId: targetId });
  }

  for (const lp of legacyPayments) {
    const key = `${lp.residentId}::${lp.monthKey}`;
    // Only overwrite seed payment if legacy payment is a real user-entered payment or non-seed
    if (lp.status === 'paid' || !paymentMap.has(key)) {
      paymentMap.set(key, lp);
    }
  }

  return {
    residents: mergedResidents,
    payments: Array.from(paymentMap.values()),
  };
}

export interface LoadedAppState {
  residents: ResidentUnit[];
  payments: PaymentRecord[];
  settings: AppSettings;
}

export function loadInitialAppState(): LoadedAppState {
  try {
    const currentResidents = safeParseJSON<ResidentUnit[]>(
      localStorage.getItem(PERMANENT_RESIDENTS_KEY)
    );
    const currentPayments = safeParseJSON<PaymentRecord[]>(
      localStorage.getItem(PERMANENT_PAYMENTS_KEY)
    );
    const currentSettings = safeParseJSON<AppSettings>(
      localStorage.getItem(PERMANENT_SETTINGS_KEY)
    );

    if (currentResidents && currentPayments) {
      return {
        residents: currentResidents,
        payments: currentPayments,
        settings: currentSettings ?? DEFAULT_SETTINGS,
      };
    }

    // One-time recovery from legacy versioned keys (_v3, _v2, _v1)
    let bestCustomResidents: ResidentUnit[] | null = null;
    let bestCustomPayments: PaymentRecord[] = [];
    let bestSettings: AppSettings | null = null;

    for (const suffix of LEGACY_VERSIONS) {
      const res = safeParseJSON<ResidentUnit[]>(
        localStorage.getItem(`vigia_residencial_residents${suffix}`)
      );
      const pay = safeParseJSON<PaymentRecord[]>(
        localStorage.getItem(`vigia_residencial_payments${suffix}`)
      );
      const set = safeParseJSON<AppSettings>(
        localStorage.getItem(`vigia_residencial_settings${suffix}`)
      );

      if (!bestSettings && set && isCustomSettings(set)) {
        bestSettings = set;
      }

      if (!bestCustomResidents && res && isCustomResidentList(res)) {
        bestCustomResidents = res;
        bestCustomPayments = pay ?? [];
      }
    }

    if (bestCustomResidents) {
      const merged = mergeSeedWithLegacyResidents(bestCustomResidents, bestCustomPayments);
      const finalSettings = bestSettings ?? currentSettings ?? DEFAULT_SETTINGS;

      localStorage.setItem(PERMANENT_RESIDENTS_KEY, JSON.stringify(merged.residents));
      localStorage.setItem(PERMANENT_PAYMENTS_KEY, JSON.stringify(merged.payments));
      localStorage.setItem(PERMANENT_SETTINGS_KEY, JSON.stringify(finalSettings));

      return {
        residents: merged.residents,
        payments: merged.payments,
        settings: finalSettings,
      };
    }

    // Fallback to v3/v2/v1 if present even without custom fields, or fresh seed
    const v3Res = safeParseJSON<ResidentUnit[]>(
      localStorage.getItem('vigia_residencial_residents_v3')
    );
    const v3Pay = safeParseJSON<PaymentRecord[]>(
      localStorage.getItem('vigia_residencial_payments_v3')
    );

    const initialState: LoadedAppState = {
      residents: v3Res ?? SEED_RESIDENTS,
      payments: v3Pay ?? createSeedPayments(),
      settings: bestSettings ?? DEFAULT_SETTINGS,
    };

    localStorage.setItem(PERMANENT_RESIDENTS_KEY, JSON.stringify(initialState.residents));
    localStorage.setItem(PERMANENT_PAYMENTS_KEY, JSON.stringify(initialState.payments));
    localStorage.setItem(PERMANENT_SETTINGS_KEY, JSON.stringify(initialState.settings));

    return initialState;
  } catch {
    return {
      residents: SEED_RESIDENTS,
      payments: createSeedPayments(),
      settings: DEFAULT_SETTINGS,
    };
  }
}
