import {
  AppSettings,
  ComputedCellStatus,
  DelinquentSummary,
  MessageTone,
  MonthlyReportRow,
  OverdueMonthDetail,
  PaymentRecord,
  ResidentUnit,
} from '../types/camera';

export const MONTH_SHORT_NAMES = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export const MONTH_FULL_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function buildMonthKey(year: number, monthIndex: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  return `${year}-${mm}`;
}

export function getDueDateISO(year: number, monthIndex: number, dueDay: number): string {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const safeDay = Math.min(Math.max(1, dueDay), daysInMonth);
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(safeDay).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function formatDateBR(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getTodayLocalISO(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysISO(laterISO: string, earlierISO: string): number {
  const [y1, m1, d1] = laterISO.split('-').map(Number);
  const [y2, m2, d2] = earlierISO.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((utc1 - utc2) / 86400000);
}

export function getResidentExpectedShare(
  resident: ResidentUnit,
  residents: ResidentUnit[],
  settings: AppSettings,
  includeInactive: boolean = false
): number {
  if (!resident.active && !includeInactive) return 0;
  if (settings.splitMode === 'custom' && typeof resident.customShare === 'number' && resident.customShare >= 0) {
    return Number(resident.customShare.toFixed(2));
  }
  const activeCount = residents.filter((r) => r.active).length;
  if (activeCount === 0) return 0;
  return Number((settings.monthlyTotalCost / activeCount).toFixed(2));
}

export function getOwnerInfo(resident: ResidentUnit): { name: string; phone: string } {
  return {
    name: (resident.ownerName ?? resident.name).trim(),
    phone: (resident.ownerPhone ?? resident.phone).trim(),
  };
}

export function getTenantInfo(resident: ResidentUnit): { name: string; phone: string } {
  return {
    name: (resident.tenantName ?? '').trim(),
    phone: (resident.tenantPhone ?? '').trim(),
  };
}

export function getPayerInfo(resident: ResidentUnit): {
  role: 'Proprietário' | 'Inquilino';
  name: string;
  phone: string;
} {
  const isTenant = resident.occupancyType === 'tenant' && Boolean(resident.tenantName?.trim());
  if (isTenant && resident.billingContact !== 'owner') {
    return {
      role: 'Inquilino',
      name: resident.tenantName!.trim(),
      phone: (resident.tenantPhone || resident.phone || '').trim(),
    };
  }
  return {
    role: 'Proprietário',
    name: (resident.ownerName || resident.name || '').trim(),
    phone: (resident.ownerPhone || resident.phone || '').trim(),
  };
}

export function getPaymentRecord(
  payments: PaymentRecord[],
  residentId: string,
  monthKey: string
): PaymentRecord | undefined {
  return payments.find((p) => p.residentId === residentId && p.monthKey === monthKey);
}

export function computeCellStatus(
  resident: ResidentUnit,
  monthKey: string,
  payments: PaymentRecord[],
  settings: AppSettings,
  referenceDate: Date = new Date()
): ComputedCellStatus {
  const record = getPaymentRecord(payments, resident.id, monthKey);
  if (record?.status === 'paid') return 'paid';
  if (record?.status === 'exempt') return 'exempt';
  if (!resident.active && !record) return 'exempt';

  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const dueDateISO = getDueDateISO(year, monthIndex, settings.dueDay);
  const todayISO = getTodayLocalISO(referenceDate);

  if (todayISO > dueDateISO) {
    return 'overdue';
  }
  return 'pending';
}

export function buildAnnualReport(
  year: number,
  residents: ResidentUnit[],
  payments: PaymentRecord[],
  settings: AppSettings,
  referenceDate: Date = new Date()
): MonthlyReportRow[] {
  const todayISO = getTodayLocalISO(referenceDate);

  return Array.from({ length: 12 }, (_, monthIndex) => {
    const monthKey = buildMonthKey(year, monthIndex);
    const dueDateISO = getDueDateISO(year, monthIndex, settings.dueDay);
    const dueDateBR = formatDateBR(dueDateISO);
    const isPastDue = todayISO > dueDateISO;

    let expectedTotal = 0;
    let collectedTotal = 0;
    let overdueTotal = 0;
    let pendingTotal = 0;
    let paidCount = 0;
    let overdueCount = 0;
    let pendingCount = 0;
    let exemptCount = 0;
    let activeCount = 0;

    const delinquentUnits: Array<{
      resident: ResidentUnit;
      amount: number;
      daysLate: number;
    }> = [];

    for (const resident of residents) {
      const record = getPaymentRecord(payments, resident.id, monthKey);
      if (!resident.active && !record) continue;

      const expectedShare = getResidentExpectedShare(resident, residents, settings, true);

      if (record?.status === 'exempt') {
        exemptCount += 1;
        continue;
      }

      activeCount += 1;
      expectedTotal += expectedShare;

      if (record?.status === 'paid') {
        paidCount += 1;
        collectedTotal += record.amountPaid > 0 ? record.amountPaid : expectedShare;
      } else if (isPastDue) {
        overdueCount += 1;
        overdueTotal += expectedShare;
        delinquentUnits.push({
          resident,
          amount: expectedShare,
          daysLate: Math.max(1, diffDaysISO(todayISO, dueDateISO)),
        });
      } else {
        pendingCount += 1;
        pendingTotal += expectedShare;
      }
    }

    const targetCost = settings.monthlyTotalCost;
    const balanceVsTarget = Number((collectedTotal - targetCost).toFixed(2));
    const coveragePercent = targetCost > 0 ? Math.min(100, Math.round((collectedTotal / targetCost) * 100)) : 100;
    const delinquencyRate =
      activeCount > 0 ? Number(((overdueCount / activeCount) * 100).toFixed(1)) : 0;

    return {
      monthKey,
      monthIndex,
      shortLabel: `${MONTH_SHORT_NAMES[monthIndex]}/${String(year).slice(-2)}`,
      fullLabel: `${MONTH_FULL_NAMES[monthIndex]} de ${year}`,
      dueDateISO,
      dueDateBR,
      isPastDue,
      targetCost,
      expectedTotal: Number(expectedTotal.toFixed(2)),
      collectedTotal: Number(collectedTotal.toFixed(2)),
      overdueTotal: Number(overdueTotal.toFixed(2)),
      pendingTotal: Number(pendingTotal.toFixed(2)),
      balanceVsTarget,
      coveragePercent,
      delinquencyRate,
      paidCount,
      overdueCount,
      pendingCount,
      exemptCount,
      activeCount,
      delinquentUnits,
    };
  });
}

export function buildDelinquentSummaries(
  year: number,
  residents: ResidentUnit[],
  payments: PaymentRecord[],
  settings: AppSettings,
  referenceDate: Date = new Date()
): DelinquentSummary[] {
  const todayISO = getTodayLocalISO(referenceDate);
  const summaries: DelinquentSummary[] = [];

  for (const resident of residents) {
    const expectedShare = getResidentExpectedShare(resident, residents, settings, true);
    const overdueMonths: OverdueMonthDetail[] = [];
    let paidCountInYear = 0;

    for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
      const monthKey = buildMonthKey(year, monthIndex);
      const record = getPaymentRecord(payments, resident.id, monthKey);

      if (record?.status === 'paid') {
        paidCountInYear += 1;
        continue;
      }
      if (record?.status === 'exempt') {
        continue;
      }
      if (!resident.active && !record) {
        continue;
      }

      const dueDateISO = getDueDateISO(year, monthIndex, settings.dueDay);
      if (todayISO > dueDateISO) {
        overdueMonths.push({
          monthKey,
          monthIndex,
          shortLabel: `${MONTH_SHORT_NAMES[monthIndex]}/${year}`,
          fullLabel: `${MONTH_FULL_NAMES[monthIndex]}/${year}`,
          dueDateISO,
          dueDateBR: formatDateBR(dueDateISO),
          amount: expectedShare,
          daysLate: Math.max(1, diffDaysISO(todayISO, dueDateISO)),
        });
      }
    }

    if (overdueMonths.length > 0) {
      const totalOwed = Number(
        overdueMonths.reduce((acc, item) => acc + item.amount, 0).toFixed(2)
      );
      const maxDaysLate = Math.max(...overdueMonths.map((m) => m.daysLate));
      summaries.push({
        resident,
        overdueMonths,
        totalOwed,
        paidCountInYear,
        maxDaysLate,
      });
    }
  }

  return summaries.sort((a, b) => {
    if (b.overdueMonths.length !== a.overdueMonths.length) {
      return b.overdueMonths.length - a.overdueMonths.length;
    }
    return b.totalOwed - a.totalOwed;
  });
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits;
  }
  return `55${digits}`;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  if (!cleanPhone) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

export function generateWhatsAppMessage(
  summary: DelinquentSummary,
  settings: AppSettings,
  tone?: MessageTone
): string {
  const { resident, overdueMonths, totalOwed } = summary;
  const count = overdueMonths.length;
  const effectiveTone: MessageTone = tone ?? (count >= 2 ? 'firme' : 'cordial');
  const payer = getPayerInfo(resident);
  const firstName = payer.name.split(/\s+/)[0] || payer.name;
  const dueDayPadded = String(settings.dueDay).padStart(2, '0');
  const totalBillText = formatBRL(settings.monthlyTotalCost);
  const pixBlock = settings.pixKey
    ? `\n\nDados para pagamento via PIX:\n• Chave PIX: ${settings.pixKey}${
        settings.pixReceiver ? `\n• Favorecido: ${settings.pixReceiver}` : ''
      }`
    : '';

  if (count === 1) {
    const m = overdueMonths[0];
    if (effectiveTone === 'urgente') {
      return `Olá, ${firstName} (${resident.unit}).\n\nIdentificamos que a cota das câmeras de segurança do ${settings.residentialName} referente a *${m.fullLabel}* (vencimento em ${m.dueDateBR}) ainda consta em aberto, com *${m.daysLate} dia(s) de atraso*.\n\nValor da sua cota: *${formatBRL(m.amount)}*\n\nComo a fatura total do sistema (${totalBillText}) vence todo dia ${dueDayPadded}, precisamos regularizar o quanto antes para evitar impacto no monitoramento.${pixBlock}\n\nPor favor, envie o comprovante assim que efetuar o pagamento. Obrigado!`;
    }

    return `Olá, ${firstName}! Tudo bem?\n\nPassando para lembrar que a contribuição das câmeras de segurança do ${settings.residentialName} referente a *${m.fullLabel}* (vencimento dia ${m.dueDateBR}) ainda está pendente.\n\n• Unidade: ${resident.unit}\n• Referência: ${m.fullLabel}\n• Valor: *${formatBRL(m.amount)}*\n\nLembrando que o valor total da fatura do residencial é de ${totalBillText} com vencimento todo dia ${dueDayPadded}.${pixBlock}\n\nCaso já tenha realizado o pagamento, por favor desconsidere ou envie o comprovante por aqui. Obrigado!`;
  }

  const monthsList = overdueMonths
    .map((m) => `• ${m.fullLabel} (venc. ${m.dueDateBR}): ${formatBRL(m.amount)}`)
    .join('\n');

  if (effectiveTone === 'cordial') {
    return `Olá, ${firstName}! Tudo bem?\n\nNo fechamento do controle das câmeras de segurança do ${settings.residentialName}, notamos *${count} mensalidades em aberto* para a *${resident.unit}*:\n\n${monthsList}\n\n*Total acumulado: ${formatBRL(totalOwed)}*\n\nComo pagamos a fatura integral de ${totalBillText} todo dia ${dueDayPadded}, sua contribuição faz muita diferença para manter o caixa equilibrado.${pixBlock}\n\nSe precisar combinar o pagamento ou já tiver quitado algum desses meses, é só me responder aqui. Obrigado!`;
  }

  if (effectiveTone === 'urgente') {
    return `Prezado(a) ${firstName} (${resident.unit}),\n\nConstam *${count} meses em atraso* no rateio das câmeras de segurança do ${settings.residentialName}, totalizando *${formatBRL(totalOwed)}* pendentes:\n\n${monthsList}\n\nA fatura mensal das câmeras no valor de ${totalBillText} é paga pontualmente todo dia ${dueDayPadded} e os demais moradores estão arcando com a diferença em aberto.\n\nSolicitamos a regularização imediata do saldo ou retorno com uma previsão de quitação.${pixBlock}\n\nAguardamos o comprovante por aqui.`;
  }

  return `Olá, ${firstName} (${resident.unit}).\n\nVerificamos no controle financeiro das câmeras de segurança do ${settings.residentialName} que há *${count} mensalidades vencidas* em aberto:\n\n${monthsList}\n\n*Valor total em aberto: ${formatBRL(totalOwed)}*\n\nReforçamos que o compromisso mensal do residencial é de ${totalBillText} com vencimento todo dia ${dueDayPadded}, e o atraso acumulado compromete o fechamento do mês.${pixBlock}\n\nPedimos a gentileza de regularizar e enviar o comprovante por aqui assim que possível. Obrigado!`;
}

export function generateGroupSummaryMessage(
  row: MonthlyReportRow,
  settings: AppSettings
): string {
  const dueDayPadded = String(settings.dueDay).padStart(2, '0');
  const statusLine =
    row.balanceVsTarget >= 0
      ? `Fatura de ${formatBRL(row.targetCost)} coberta (saldo: ${formatBRL(row.balanceVsTarget)}).`
      : `Faltam *${formatBRL(Math.abs(row.balanceVsTarget))}* para completar a fatura de ${formatBRL(row.targetCost)} (venc. dia ${dueDayPadded}).`;

  const pendingList =
    row.delinquentUnits.length > 0
      ? `\n\nUnidades pendentes no mês:\n${row.delinquentUnits
          .map((d) => `• ${d.resident.unit} (${d.resident.name.split(' ')[0]}) — ${formatBRL(d.amount)}`)
          .join('\n')}`
      : '\n\nTodas as unidades participantes estão em dia neste mês!';

  const pixLine = settings.pixKey ? `\n\nPIX para acertos: ${settings.pixKey}` : '';

  return `*Prestação de Contas — Câmeras (${row.fullLabel})*\n${settings.residentialName}\n\n• Fatura mensal (dia ${dueDayPadded}): ${formatBRL(row.targetCost)}\n• Total arrecadado: *${formatBRL(row.collectedTotal)}* (${row.paidCount}/${row.activeCount} unidades)\n• Em aberto: ${formatBRL(row.overdueTotal)}\n• Situação: ${statusLine}${pendingList}${pixLine}`;
}
