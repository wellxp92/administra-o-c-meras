import * as XLSX from 'xlsx';
import {
  AppSettings,
  DelinquentSummary,
  MonthlyReportRow,
  PaymentRecord,
  ResidentUnit,
} from '../types/camera';
import {
  buildMonthKey,
  formatBRL,
  getPaymentRecord,
  getResidentExpectedShare,
  MONTH_SHORT_NAMES,
} from './finance';

export interface ParsedSpreadsheetRow {
  rowIndex: number;
  raw: Record<string, unknown>;
}

export interface ParsedSpreadsheetResult {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: ParsedSpreadsheetRow[];
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheetResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  const headers =
    jsonRows.length > 0
      ? Object.keys(jsonRows[0])
      : (XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 })[0] ?? []).map(String);

  return {
    fileName: file.name,
    sheetName,
    headers,
    rows: jsonRows.map((raw, idx) => ({ rowIndex: idx + 2, raw })),
  };
}

export function interpretPaidCell(value: unknown): {
  isPaid: boolean;
  isExempt: boolean;
  numericAmount?: number;
} {
  if (value === null || value === undefined) {
    return { isPaid: false, isExempt: false };
  }
  const str = String(value).trim();
  if (!str) {
    return { isPaid: false, isExempt: false };
  }

  const normalized = str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    normalized === 'isento' ||
    normalized === 'n/a' ||
    normalized === 'na' ||
    normalized === '-'
  ) {
    return { isPaid: false, isExempt: true };
  }

  if (
    normalized === 'pago' ||
    normalized === 'ok' ||
    normalized === 'sim' ||
    normalized === 's' ||
    normalized === 'x' ||
    normalized === 'quitado' ||
    normalized === 'pg' ||
    normalized === '1' ||
    normalized === 'true'
  ) {
    return { isPaid: true, isExempt: false };
  }

  if (
    normalized === 'pendente' ||
    normalized === 'aberto' ||
    normalized === 'em aberto' ||
    normalized === 'nao' ||
    normalized === 'não' ||
    normalized === 'inadimplente' ||
    normalized === 'atrasado' ||
    normalized === '0' ||
    normalized === 'false'
  ) {
    return { isPaid: false, isExempt: false };
  }

  // Try parsing currency / numeric amount (e.g. "15,00" or "R$ 15.00")
  const cleanedNum = str.replace(/[R$\s]/gi, '').replace(/\./g, '').replace(',', '.');
  const num = Number(cleanedNum);
  if (!Number.isNaN(num) && num > 0) {
    return { isPaid: true, isExempt: false, numericAmount: num };
  }

  // Date string like 08/05/2026 means paid on that date
  if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(str)) {
    return { isPaid: true, isExempt: false };
  }

  return { isPaid: false, isExempt: false };
}

export function parseCurrencyInput(value: unknown): number | undefined {
  if (typeof value === 'number' && !Number.isNaN(value)) return value;
  if (value === null || value === undefined) return undefined;
  const str = String(value).trim();
  if (!str) return undefined;
  const cleaned = str.replace(/[R$\s]/gi, '').replace(/\./g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isNaN(num) ? undefined : num;
}

export function detectMonthColumnIndex(header: string): number | null {
  const h = header
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const monthAliases: Record<string, number> = {
    jan: 0,
    janeiro: 0,
    '01': 0,
    fev: 1,
    fevereiro: 1,
    '02': 1,
    mar: 2,
    marco: 2,
    '03': 2,
    abr: 3,
    abril: 3,
    '04': 3,
    mai: 4,
    maio: 4,
    '05': 4,
    jun: 5,
    junho: 5,
    '06': 5,
    jul: 6,
    julho: 6,
    '07': 6,
    ago: 7,
    agosto: 7,
    '08': 7,
    set: 8,
    setembro: 8,
    '09': 8,
    out: 9,
    outubro: 9,
    '10': 9,
    nov: 10,
    novembro: 10,
    '11': 10,
    dez: 11,
    dezembro: 11,
    '12': 11,
  };

  if (h in monthAliases) return monthAliases[h];

  for (const [alias, idx] of Object.entries(monthAliases)) {
    if (alias.length >= 3 && (h.startsWith(alias) || h.includes(`/${alias}`) || h.includes(`${alias}/`))) {
      return idx;
    }
  }

  const slashMatch = h.match(/^(\d{1,2})[/-]\d{2,4}$/);
  if (slashMatch) {
    const m = Number(slashMatch[1]);
    if (m >= 1 && m <= 12) return m - 1;
  }

  return null;
}

export function downloadTemplateWorkbook(
  residents: ResidentUnit[],
  settings: AppSettings,
  year: number
): void {
  const wb = XLSX.utils.book_new();

  const rows = residents.map((r) => {
    const share = getResidentExpectedShare(r, residents, settings);
    const row: Record<string, string | number> = {
      Apartamento: r.unit,
      Proprietario: r.ownerName ?? r.name,
      WhatsApp_Proprietario: r.ownerPhone ?? r.phone,
      Inquilino: r.tenantName ?? '',
      WhatsApp_Inquilino: r.tenantPhone ?? '',
      Valor_Cota: share,
    };
    MONTH_SHORT_NAMES.forEach((m) => {
      row[m] = 'Pendente';
    });
    return row;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, `Planilha_${year}`);
  XLSX.writeFile(wb, `modelo_cameras_residencial_${year}.xlsx`);
}

export function exportMonthlyReportWorkbook(
  year: number,
  monthlyRows: MonthlyReportRow[],
  delinquents: DelinquentSummary[],
  residents: ResidentUnit[],
  payments: PaymentRecord[],
  settings: AppSettings
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Relatório Mensal de Custos e Inadimplência
  const monthlyData = monthlyRows.map((row) => ({
    Mês: row.fullLabel,
    Vencimento: row.dueDateBR,
    'Fatura Câmeras (R$)': row.targetCost,
    'Esperado Rateio (R$)': row.expectedTotal,
    'Arrecadado (R$)': row.collectedTotal,
    'Inadimplente (R$)': row.overdueTotal,
    'Saldo vs Fatura (R$)': row.balanceVsTarget,
    'Cobertura (%)': `${row.coveragePercent}%`,
    'Inadimplência (%)': `${row.delinquencyRate}%`,
    'Unidades Pagas': row.paidCount,
    'Unidades Inadimplentes': row.overdueCount,
    'Lista Inadimplentes':
      row.delinquentUnits.map((d) => `${d.resident.unit} (${d.resident.name})`).join(', ') ||
      'Nenhum',
  }));
  const wsMonthly = XLSX.utils.json_to_sheet(monthlyData);
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Relatorio_Mensal_Custos');

  // Sheet 2: Inadimplentes Consolidados
  const delinquentData = delinquents.map((d) => ({
    Apartamento: d.resident.unit,
    Proprietário: d.resident.ownerName ?? d.resident.name,
    Inquilino: d.resident.tenantName ?? '—',
    WhatsApp: d.resident.phone,
    'Qtd Meses em Atraso': d.overdueMonths.length,
    'Meses em Aberto': d.overdueMonths.map((m) => m.shortLabel).join(', '),
    'Maior Atraso (dias)': d.maxDaysLate,
    'Total Devido (R$)': d.totalOwed,
  }));
  const wsDelinquents = XLSX.utils.json_to_sheet(
    delinquentData.length > 0
      ? delinquentData
      : [{ Status: `Sem unidades inadimplentes em ${year}` }]
  );
  XLSX.utils.book_append_sheet(wb, wsDelinquents, 'Inadimplentes');

  // Sheet 3: Matriz Completa de Pagamentos
  const matrixData = residents.map((r) => {
    const share = getResidentExpectedShare(r, residents, settings);
    const row: Record<string, string | number> = {
      Apartamento: r.unit,
      Proprietário: r.ownerName ?? r.name,
      Inquilino: r.tenantName ?? '—',
      WhatsApp: r.phone,
      Ativo: r.active ? 'Sim' : 'Não',
      'Cota Mensal': formatBRL(share),
    };
    MONTH_SHORT_NAMES.forEach((shortName, idx) => {
      const mk = buildMonthKey(year, idx);
      const rec = getPaymentRecord(payments, r.id, mk);
      row[`${shortName}/${year}`] =
        rec?.status === 'paid'
          ? 'Pago'
          : rec?.status === 'exempt'
          ? 'Isento'
          : 'Em aberto';
    });
    return row;
  });
  const wsMatrix = XLSX.utils.json_to_sheet(matrixData);
  XLSX.utils.book_append_sheet(wb, wsMatrix, `Pagamentos_${year}`);

  XLSX.writeFile(wb, `relatorio_cameras_${year}.xlsx`);
}
