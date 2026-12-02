export type PaymentStatus = 'paid' | 'pending' | 'exempt';

export type PaymentMethod = 'PIX' | 'Dinheiro' | 'Transferência' | 'Outro';

export type ComputedCellStatus = 'paid' | 'overdue' | 'pending' | 'exempt';

export type SplitMode = 'equal' | 'custom';

export type MessageTone = 'cordial' | 'firme' | 'urgente';

export type OccupancyType = 'owner' | 'tenant';

export type BillingContact = 'owner' | 'tenant';

export interface ResidentUnit {
  id: string;
  unit: string;
  name: string;
  phone: string;
  ownerName?: string;
  ownerPhone?: string;
  occupancyType?: OccupancyType;
  tenantName?: string;
  tenantPhone?: string;
  billingContact?: BillingContact;
  active: boolean;
  customShare?: number;
  notes?: string;
}

export interface PaymentRecord {
  residentId: string;
  monthKey: string; // YYYY-MM
  status: PaymentStatus;
  amountPaid: number;
  paidAt?: string; // YYYY-MM-DD
  paymentMethod?: PaymentMethod;
  note?: string;
}

export interface AppSettings {
  residentialName: string;
  monthlyTotalCost: number;
  dueDay: number;
  splitMode: SplitMode;
  pixKey: string;
  pixReceiver: string;
}

export interface OverdueMonthDetail {
  monthKey: string;
  monthIndex: number; // 0..11
  shortLabel: string;
  fullLabel: string;
  dueDateISO: string;
  dueDateBR: string;
  amount: number;
  daysLate: number;
}

export interface DelinquentSummary {
  resident: ResidentUnit;
  overdueMonths: OverdueMonthDetail[];
  totalOwed: number;
  paidCountInYear: number;
  maxDaysLate: number;
}

export interface MonthlyReportRow {
  monthKey: string;
  monthIndex: number;
  shortLabel: string;
  fullLabel: string;
  dueDateISO: string;
  dueDateBR: string;
  isPastDue: boolean;
  targetCost: number;
  expectedTotal: number;
  collectedTotal: number;
  overdueTotal: number;
  pendingTotal: number;
  balanceVsTarget: number;
  coveragePercent: number;
  delinquencyRate: number;
  paidCount: number;
  overdueCount: number;
  pendingCount: number;
  exemptCount: number;
  activeCount: number;
  delinquentUnits: Array<{
    resident: ResidentUnit;
    amount: number;
    daysLate: number;
  }>;
}

export type ActiveTab =
  | 'overview'
  | 'residents'
  | 'payments'
  | 'reports'
  | 'whatsapp'
  | 'settings';
