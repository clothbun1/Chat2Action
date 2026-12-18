import type {
  ExpenseSplitType,
  ExtractionResult,
  KhataEntryType,
  KhataExpenseItem,
  KhataUpiContact,
  PaymentsAndKhata,
  PaymentTransaction,
  PaymentTransactionType,
} from '../types';
import { buildAttributedShareUrl } from './attribution';

export interface ComputedSettlement {
  id: string;
  payer: string;
  payee: string;
  amount: number;
  type: PaymentTransactionType;
  upi_id: string | null;
  upi_verified_in_source: boolean;
  note: string;
  settled: boolean;
  isDerivedFromExpenses: boolean;
}

export interface ExcludedExpenseNote {
  title: string;
  amount: number;
  reason: string | null;
}

export interface ComputedPersonSummary {
  name: string;
  totalPaidInr: number;
  totalFairShareInr: number;
  netBalanceInr: number;
  totalPaid: number;
  totalShare: number;
  netBalance: number;
  grossPaidInr: number;
  refundedInr: number;
  directSentInr: number;
  directReceivedInr: number;
  hasDepositPaid: boolean;
  excludedFrom: ExcludedExpenseNote[];
}

export interface ComputedExpenseBreakdown {
  item: KhataExpenseItem;
  excludedParticipants: string[];
  perPersonShareInr: Record<string, number>;
  assignedTotalInr: number;
  remainingToAssignInr: number;
  isCustomSumValid: boolean;
}

export interface ComputedKhataLedger {
  hasExpenses: boolean;
  hasSettlements: boolean;
  totalGroupSpendInr: number;
  perPersonFairShareInr: number | null;
  hasUnequalSplitsOrExclusions: boolean;
  hasCustomSumMismatch: boolean;
  naiveTransferCount: number;
  participantsAll: string[];
  normalizedExpenses: KhataExpenseItem[];
  expenseBreakdowns: ComputedExpenseBreakdown[];
  personSummaries: ComputedPersonSummary[];
  settlements: ComputedSettlement[];
  upiDirectory: Record<string, string>;
  exclusionNotes: Array<{ people: string[]; title: string; amount: number; reason: string | null }>;
  unequalSplitNotes: Array<{ title: string; amount: number; splitType: ExpenseSplitType }>;
}

export function formatInrAmount(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safeAmount % 1) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export function isValidUpiHandle(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return /^[\w.-]+@[\w.-]+$/.test(trimmed);
}

export function buildUpiIntentUri(params: {
  upiId: string;
  receiverName?: string;
  amount?: number;
  note?: string;
}): string {
  const cleanUpi = params.upiId.trim();
  if (!isValidUpiHandle(cleanUpi)) {
    throw new Error('Invalid UPI handle');
  }
  const pa = encodeURIComponent(cleanUpi).replace(/%40/g, '@');
  const cleanReceiver = (params.receiverName ?? '').trim().slice(0, 60) || 'Chat2Action Split';
  const pn = encodeURIComponent(cleanReceiver);
  const rawAmount = params.amount !== undefined ? Number(params.amount) : NaN;
  const hasAmount = Number.isFinite(rawAmount) && rawAmount > 0;

  if (!hasAmount) {
    return `upi://pay?pa=${pa}&pn=${pn}&cu=INR`;
  }

  const am = rawAmount.toFixed(2);
  const cleanNote = (params.note ?? '').trim().slice(0, 80) || 'Group Khata Settlement';
  const tn = encodeURIComponent(cleanNote);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export function buildWhatsAppPaymentReminderUrl(params: {
  debtor: string;
  creditor: string;
  amount: number;
  upiId?: string | null;
  note?: string;
  upiUri?: string;
}): string {
  const amountText = formatInrAmount(params.amount);
  const cleanUpi = params.upiId?.trim() || '';
  const cleanNote = params.note?.trim() || 'Chat2Action Split';
  const lines = [
    `Hi ${params.debtor}, quick Khata reminder from Chat2Action:`,
    `• *Pending Split:* ${amountText} to *${params.creditor}*`,
    `• *For:* ${cleanNote}`,
  ];
  if (cleanUpi) {
    lines.push(`• *UPI ID:* ${cleanUpi}`);
  }
  if (params.upiUri) {
    lines.push(`• *Pay via UPI:* ${params.upiUri}`);
  }
  lines.push('');
  lines.push(buildAttributedShareUrl('summary_footer'));
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildKhataWhatsAppGroupSummary(
  ledger: ComputedKhataLedger,
  upiOverrides: Record<string, string> = {},
  defaultUpiId = '',
): string {
  const peopleCount = ledger.participantsAll.length || ledger.personSummaries.length || 1;
  const peopleLabel = peopleCount === 1 ? 'person' : 'people';
  const lines: string[] = [
    '💸 *Trip / Group Hisab*',
    `Total: ${formatInrAmount(ledger.totalGroupSpendInr)} (${peopleCount} ${peopleLabel})`,
    '',
  ];

  if (ledger.settlements.length > 0) {
    for (const s of ledger.settlements) {
      const statusPart = s.settled ? ' ✅' : '';
      lines.push(`• ${s.payer} → ${s.payee}: ${formatInrAmount(s.amount)}${statusPart}`);
    }
  } else {
    lines.push('✅ All expenses are settled — zero pending transfers.');
  }

  const trimmedDefaultUpi = defaultUpiId.trim();
  const rowUpi = ledger.settlements
    .map((s) => (upiOverrides[s.id] ?? s.upi_id ?? '').trim())
    .find(Boolean);
  const effectiveUpi = trimmedDefaultUpi || rowUpi || '';

  if (effectiveUpi) {
    lines.push('');
    lines.push(`📲 Pay via UPI: ${effectiveUpi}`);
  }

  return lines.join('\n');
}

export function normalizePersonKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function resolveCanonicalName(
  rawName: string,
  canonicalByLower: Map<string, string>,
): string {
  const cleaned = rawName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Member';
  const key = normalizePersonKey(cleaned);
  const existing = canonicalByLower.get(key);
  if (existing) return existing;
  canonicalByLower.set(key, cleaned);
  return cleaned;
}

export function buildUpiDirectory(
  upiContacts: KhataUpiContact[] = [],
  transactions: PaymentTransaction[] = [],
): Record<string, string> {
  const directory: Record<string, string> = {};

  for (const contact of upiContacts) {
    const cleanName = (contact.name || '').trim();
    const cleanUpi = (contact.upi_id || '').trim();
    if (cleanName && isValidUpiHandle(cleanUpi)) {
      directory[normalizePersonKey(cleanName)] = cleanUpi;
    }
  }

  for (const tx of transactions) {
    const cleanPayee = (tx.payee || '').trim();
    const cleanUpi = (tx.upi_id || '').trim();
    if (cleanPayee && isValidUpiHandle(cleanUpi)) {
      const key = normalizePersonKey(cleanPayee);
      if (!directory[key]) {
        directory[key] = cleanUpi;
      }
    }
  }

  return directory;
}

export function lookupUpiForPerson(
  name: string,
  upiDirectory: Record<string, string>,
): string | null {
  const key = normalizePersonKey(name);
  if (!key) return null;
  if (upiDirectory[key]) return upiDirectory[key];

  for (const [dirKey, upi] of Object.entries(upiDirectory)) {
    if (dirKey.startsWith(`${key} `) || key.startsWith(`${dirKey} `)) {
      return upi;
    }
  }
  return null;
}

export function collectVerifiedUpiIdsFromText(text: string): string[] {
  if (!text) return [];
  const upiRegex = /\b([a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,})\b/g;
  const seen = new Set<string>();
  const matches = text.matchAll(upiRegex);
  for (const m of matches) {
    const handle = m[1]?.trim();
    if (handle && isValidUpiHandle(handle)) {
      seen.add(handle.toLowerCase());
    }
  }
  return Array.from(seen);
}

export function extractUpiHandlesFromText(text: string): Record<string, string> {
  const found: Record<string, string> = {};
  if (!text) return found;

  const upiRegex = /\b([a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,})\b/g;
  const lines = text.split(/\r?\n/);

  for (const line of lines) {
    const matches = [...line.matchAll(upiRegex)];
    if (matches.length === 0) continue;

    const speakerMatch = line.match(/^\s*([A-Za-z][A-Za-z .]{1,28}?)\s*:/);
    const speakerName = speakerMatch?.[1]?.trim();

    for (const m of matches) {
      const handle = m[1];
      if (!isValidUpiHandle(handle)) continue;
      if (speakerName && !/^(upi|gpay|paytm|phonepe|note|id)$/i.test(speakerName)) {
        found[normalizePersonKey(speakerName)] = handle;
      } else {
        const localPart = handle.split('@')[0]?.split(/[._-]/)[0];
        if (localPart && localPart.length >= 2) {
          found[normalizePersonKey(localPart)] = handle;
        }
      }
    }
  }

  return found;
}

function normalizeEntryType(rawType: unknown): KhataEntryType {
  if (
    rawType === 'expense' ||
    rawType === 'deposit' ||
    rawType === 'refund' ||
    rawType === 'settlement'
  ) {
    return rawType;
  }
  return 'expense';
}

function normalizeSplitType(rawType: unknown): 'equal' | 'custom_amounts' | 'percentages' | 'shares' {
  if (rawType === 'exact' || rawType === 'custom_amounts') return 'custom_amounts';
  if (rawType === 'percentage' || rawType === 'percentages') return 'percentages';
  if (rawType === 'shares') return 'shares';
  return 'equal';
}

function getExpenseTitle(exp: KhataExpenseItem): string {
  return (exp.title || exp.description || 'Shared Expense').trim();
}

function getExpensePayer(exp: KhataExpenseItem): string {
  return (exp.paidBy || exp.paid_by || exp.payer || 'Payer').trim();
}

function getExpenseRawParticipants(exp: KhataExpenseItem): string[] {
  const excludedKeys = new Set(
    (Array.isArray(exp.excluded) ? exp.excluded : [])
      .map((p) => normalizePersonKey(String(p ?? '')))
      .filter(Boolean),
  );
  const rawList = Array.isArray(exp.splitBetween) && exp.splitBetween.length > 0
    ? exp.splitBetween
    : Array.isArray(exp.included_participants) && exp.included_participants.length > 0
      ? exp.included_participants
      : Array.isArray(exp.participants) && exp.participants.length > 0
        ? exp.participants
        : [];
  if (excludedKeys.size === 0) return rawList;
  return rawList.filter((p) => !excludedKeys.has(normalizePersonKey(String(p ?? ''))));
}

function getExpenseCustomShares(exp: KhataExpenseItem): Record<string, number> | null {
  if (exp.customShares && typeof exp.customShares === 'object') {
    return exp.customShares;
  }
  if (exp.custom_shares && typeof exp.custom_shares === 'object') {
    return exp.custom_shares;
  }
  return null;
}

function getExpenseReason(exp: KhataExpenseItem): string | null {
  const raw =
    typeof exp.reason === 'string'
      ? exp.reason.trim()
      : typeof exp.excluded_reason === 'string'
        ? exp.excluded_reason.trim()
        : '';
  return raw || null;
}

/**
 * Distributes totalPaise proportionally according to positive numeric weights,
 * guaranteeing exact integer sum === totalPaise with zero rounding drift.
 */
function distributePaiseByWeights(
  totalPaise: number,
  weights: Array<{ key: string; weight: number }>,
): Record<string, number> {
  const result: Record<string, number> = {};
  if (weights.length === 0 || totalPaise <= 0) return result;

  const positiveSum = weights.reduce((acc, item) => acc + Math.max(0, item.weight), 0);
  if (positiveSum <= 0) {
    // Fallback to equal split if all weights are zero
    const base = Math.floor(totalPaise / weights.length);
    const rem = totalPaise - base * weights.length;
    weights.forEach((item, idx) => {
      result[item.key] = base + (idx < rem ? 1 : 0);
    });
    return result;
  }

  const exactFloors = weights.map((item, idx) => {
    const exact = (totalPaise * Math.max(0, item.weight)) / positiveSum;
    const floored = Math.floor(exact);
    return {
      key: item.key,
      floored,
      fraction: exact - floored,
      idx,
    };
  });

  const floorSum = exactFloors.reduce((acc, item) => acc + item.floored, 0);
  let remainder = totalPaise - floorSum;

  const sortedByFraction = [...exactFloors].sort((a, b) => {
    if (Math.abs(b.fraction - a.fraction) > 1e-9) return b.fraction - a.fraction;
    return a.idx - b.idx;
  });

  for (let i = 0; i < sortedByFraction.length && remainder > 0; i++) {
    sortedByFraction[i].floored += 1;
    remainder -= 1;
  }

  for (const item of exactFloors) {
    result[item.key] = item.floored;
  }
  return result;
}

/**
 * Computes item-level shares (equal, custom ₹ amounts, percentages, or unit multipliers),
 * tracks excluded participants, builds per-person paid/fair-share summaries, and runs an
 * iterative max-debtor / max-creditor greedy simplification algorithm to minimize UPI transfers.
 */
export function computeKhataSplitLedger(
  khata: PaymentsAndKhata,
  settledOverrideMap: Record<string, boolean> = {},
): ComputedKhataLedger {
  const rawExpenses = Array.isArray(khata.expenses) ? khata.expenses : [];
  const rawTransactions = Array.isArray(khata.transactions) ? khata.transactions : [];
  const rawContacts = Array.isArray(khata.upi_contacts) ? khata.upi_contacts : [];
  const rawParticipantsAll = Array.isArray(khata.participants_all) ? khata.participants_all : [];

  const upiDirectory = buildUpiDirectory(rawContacts, rawTransactions);
  const hasVerifiedList = Array.isArray(khata.verified_upi_ids);
  const verifiedUpiSet = new Set(
    (khata.verified_upi_ids ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean),
  );
  const isUpiVerifiedInSource = (upi: string | null): boolean => {
    if (!upi) return false;
    if (!hasVerifiedList) return true;
    return verifiedUpiSet.has(upi.trim().toLowerCase());
  };
  const canonicalNames = new Map<string, string>();
  const participantsAll: string[] = [];

  const pushParticipant = (rawName: string) => {
    const trimmed = (rawName || '').trim();
    if (
      !trimmed ||
      /^(everyone|all|all members|entire group|group|others|unassigned|member)$/i.test(trimmed)
    ) {
      return;
    }
    const canon = resolveCanonicalName(trimmed, canonicalNames);
    if (!participantsAll.some((p) => normalizePersonKey(p) === normalizePersonKey(canon))) {
      participantsAll.push(canon);
    }
  };

  rawParticipantsAll.forEach(pushParticipant);
  for (const exp of rawExpenses) {
    pushParticipant(getExpensePayer(exp));
    getExpenseRawParticipants(exp).forEach(pushParticipant);
    if (Array.isArray(exp.excluded)) {
      exp.excluded.forEach(pushParticipant);
    }
    const rawCustom = getExpenseCustomShares(exp);
    if (rawCustom) {
      Object.keys(rawCustom).forEach(pushParticipant);
    }
  }
  for (const contact of rawContacts) {
    if (contact.name) pushParticipant(contact.name);
  }

  const normalizedExpenses: KhataExpenseItem[] = rawExpenses
    .filter((exp) => Number.isFinite(Number(exp.amount)) && Number(exp.amount) > 0)
    .map((exp, idx) => {
      const paidBy = resolveCanonicalName(getExpensePayer(exp), canonicalNames);
      const explicitExcludedKeys = new Set(
        (Array.isArray(exp.excluded) ? exp.excluded : [])
          .map((p) => normalizePersonKey(String(p ?? '')))
          .filter(Boolean),
      );
      const rawIncluded = getExpenseRawParticipants(exp)
        .map((p) => p.trim())
        .filter(
          (p) =>
            Boolean(p) &&
            !/^(everyone|all|all members|entire group|group)$/i.test(p),
        )
        .map((p) => resolveCanonicalName(p, canonicalNames));

      const fallbackPool =
        explicitExcludedKeys.size > 0
          ? participantsAll.filter((p) => !explicitExcludedKeys.has(normalizePersonKey(p)))
          : participantsAll;

      const uniqueIncluded = Array.from(
        new Map(
          (rawIncluded.length > 0 ? rawIncluded : fallbackPool).map((name) => [
            normalizePersonKey(name),
            name,
          ]),
        ).values(),
      );

      if (uniqueIncluded.length === 0) {
        uniqueIncluded.push(paidBy);
      }

      const splitType = normalizeSplitType(exp.splitType ?? exp.split_type);
      const entryType = normalizeEntryType(exp.type);
      const linkedTo =
        typeof exp.linkedTo === 'string' && exp.linkedTo.trim()
          ? exp.linkedTo.trim()
          : null;
      const canonicalCustomShares: Record<string, number> = {};
      const rawShares = getExpenseCustomShares(exp);
      if (rawShares) {
        for (const [k, v] of Object.entries(rawShares)) {
          const numVal = Number(v);
          if (Number.isFinite(numVal) && numVal >= 0) {
            const canonKey = resolveCanonicalName(k, canonicalNames);
            canonicalCustomShares[canonKey] = Math.round(numVal * 100) / 100;
          }
        }
      }

      const titleText = getExpenseTitle(exp);
      const reasonText = getExpenseReason(exp);
      const customSharesObj =
        Object.keys(canonicalCustomShares).length > 0 ? canonicalCustomShares : null;

      const settlementTargets = uniqueIncluded.filter(
        (p) => normalizePersonKey(p) !== normalizePersonKey(paidBy),
      );
      const settlementParticipants =
        settlementTargets.length > 0 ? settlementTargets.slice(0, 1) : uniqueIncluded.slice(0, 1);

      return {
        id: exp.id || `exp-${idx}`,
        type: entryType,
        linkedTo,
        description: titleText,
        title: titleText,
        paid_by: paidBy,
        paidBy,
        amount: Math.round(Math.abs(Number(exp.amount)) * 100) / 100,
        split_type: splitType,
        included_participants:
          entryType === 'settlement' ? settlementParticipants : uniqueIncluded,
        splitBetween:
          entryType === 'settlement' ? settlementParticipants : uniqueIncluded,
        excluded: Array.isArray(exp.excluded)
          ? exp.excluded.map((p) => resolveCanonicalName(String(p), canonicalNames))
          : undefined,
        excluded_reason: reasonText,
        reason: reasonText,
        custom_shares: customSharesObj,
        customShares: customSharesObj,
      };
    });

  const hasExpenses = normalizedExpenses.length > 0;

  if (!hasExpenses) {
    const totalFromTx = rawTransactions.reduce(
      (sum, tx) => sum + (Number.isFinite(tx.amount) ? tx.amount : 0),
      0,
    );
    const settlements: ComputedSettlement[] = rawTransactions.map((tx) => {
      const resolvedUpi =
        (tx.upi_id && isValidUpiHandle(tx.upi_id) ? tx.upi_id.trim() : null) ||
        lookupUpiForPerson(tx.payee, upiDirectory);
      return {
        id: tx.id,
        payer: tx.payer,
        payee: tx.payee,
        amount: Math.round(tx.amount * 100) / 100,
        type: tx.type,
        upi_id: resolvedUpi,
        upi_verified_in_source: isUpiVerifiedInSource(resolvedUpi),
        note: tx.note || 'Chat2Action Split',
        settled: settledOverrideMap[tx.id] ?? Boolean(tx.settled),
        isDerivedFromExpenses: false,
      };
    });

    const txParticipants = Array.from(
      new Set([
        ...participantsAll,
        ...rawTransactions.flatMap((tx) => [tx.payer, tx.payee]).filter(Boolean),
      ]),
    );

    return {
      hasExpenses: false,
      hasSettlements: settlements.length > 0,
      totalGroupSpendInr: Math.round(totalFromTx * 100) / 100,
      perPersonFairShareInr: null,
      hasUnequalSplitsOrExclusions: false,
      hasCustomSumMismatch: false,
      naiveTransferCount: settlements.length,
      participantsAll: txParticipants,
      normalizedExpenses: [],
      expenseBreakdowns: [],
      personSummaries: [],
      settlements,
      upiDirectory,
      exclusionNotes: [],
      unequalSplitNotes: [],
    };
  }

  // Ensure every payer & participant exists in participantsAll
  for (const exp of normalizedExpenses) {
    pushParticipant(exp.paid_by);
    exp.included_participants.forEach(pushParticipant);
  }

  const paidPaise = new Map<string, number>();
  const sharePaise = new Map<string, number>();
  const grossPaidPaise = new Map<string, number>();
  const refundedPaise = new Map<string, number>();
  const directSentPaise = new Map<string, number>();
  const directReceivedPaise = new Map<string, number>();
  const hasDepositPaidByKey = new Map<string, boolean>();

  participantsAll.forEach((p) => {
    const key = normalizePersonKey(p);
    paidPaise.set(key, 0);
    sharePaise.set(key, 0);
    grossPaidPaise.set(key, 0);
    refundedPaise.set(key, 0);
    directSentPaise.set(key, 0);
    directReceivedPaise.set(key, 0);
    hasDepositPaidByKey.set(key, false);
  });

  let totalSpendPaise = 0;
  let hasUnequalSplitsOrExclusions = false;
  let hasCustomSumMismatch = false;
  const expenseBreakdowns: ComputedExpenseBreakdown[] = [];

  for (const exp of normalizedExpenses) {
    const amtPaise = Math.round(exp.amount * 100);
    const entryType = normalizeEntryType(exp.type);
    const payerKey = normalizePersonKey(exp.paid_by);

    if (entryType === 'settlement') {
      // Direct peer-to-peer transfer: +amount to sender.totalPaid, -amount to receiver.totalPaid; totalShare unchanged.
      const receiverName =
        exp.included_participants.find((p) => normalizePersonKey(p) !== payerKey) ||
        exp.included_participants[0] ||
        exp.paid_by;
      const receiverKey = normalizePersonKey(receiverName);

      if (receiverKey !== payerKey) {
        paidPaise.set(payerKey, (paidPaise.get(payerKey) ?? 0) + amtPaise);
        paidPaise.set(receiverKey, (paidPaise.get(receiverKey) ?? 0) - amtPaise);
        directSentPaise.set(payerKey, (directSentPaise.get(payerKey) ?? 0) + amtPaise);
        directReceivedPaise.set(receiverKey, (directReceivedPaise.get(receiverKey) ?? 0) + amtPaise);
      }

      expenseBreakdowns.push({
        item: exp,
        excludedParticipants: [],
        perPersonShareInr: { [receiverName]: Math.round(amtPaise) / 100 },
        assignedTotalInr: Math.round(amtPaise) / 100,
        remainingToAssignInr: 0,
        isCustomSumValid: true,
      });
      continue;
    }

    const isRefund = entryType === 'refund';
    if (isRefund) {
      totalSpendPaise -= amtPaise;
      paidPaise.set(payerKey, (paidPaise.get(payerKey) ?? 0) - amtPaise);
      refundedPaise.set(payerKey, (refundedPaise.get(payerKey) ?? 0) + amtPaise);
    } else {
      totalSpendPaise += amtPaise;
      paidPaise.set(payerKey, (paidPaise.get(payerKey) ?? 0) + amtPaise);
      grossPaidPaise.set(payerKey, (grossPaidPaise.get(payerKey) ?? 0) + amtPaise);
      if (entryType === 'deposit') {
        hasDepositPaidByKey.set(payerKey, true);
      }
    }

    const includedKeysSet = new Set(exp.included_participants.map(normalizePersonKey));
    const excludedParticipants = participantsAll.filter(
      (person) => !includedKeysSet.has(normalizePersonKey(person)),
    );

    if (excludedParticipants.length > 0 || exp.split_type !== 'equal') {
      hasUnequalSplitsOrExclusions = true;
    }

    const perPersonSharePaiseByKey: Record<string, number> = {};
    let assignedPaise = amtPaise;
    let remainingPaise = 0;
    let isCustomSumValid = true;

    if (exp.split_type === 'custom_amounts') {
      let sumPaise = 0;
      for (const person of exp.included_participants) {
        const key = normalizePersonKey(person);
        const rawInr = exp.custom_shares?.[person] ?? 0;
        const pPaise = Math.max(0, Math.round(Number(rawInr) * 100));
        perPersonSharePaiseByKey[key] = pPaise;
        sumPaise += pPaise;
      }
      assignedPaise = sumPaise;
      remainingPaise = amtPaise - sumPaise;
      isCustomSumValid = Math.abs(remainingPaise) <= 1;
      if (!isCustomSumValid) {
        hasCustomSumMismatch = true;
      }
    } else if (exp.split_type === 'percentages') {
      const pctWeights = exp.included_participants.map((person) => ({
        key: normalizePersonKey(person),
        weight: Math.max(0, Number(exp.custom_shares?.[person] ?? 0)),
      }));
      const totalPct = pctWeights.reduce((sum, item) => sum + item.weight, 0);
      isCustomSumValid = Math.abs(totalPct - 100) <= 0.1;
      if (!isCustomSumValid) {
        hasCustomSumMismatch = true;
      }
      const distributed = distributePaiseByWeights(amtPaise, pctWeights);
      Object.assign(perPersonSharePaiseByKey, distributed);
      assignedPaise = amtPaise;
      remainingPaise = 0;
    } else if (exp.split_type === 'shares') {
      const unitWeights = exp.included_participants.map((person) => ({
        key: normalizePersonKey(person),
        weight: Math.max(0, Number(exp.custom_shares?.[person] ?? 1)),
      }));
      const distributed = distributePaiseByWeights(amtPaise, unitWeights);
      Object.assign(perPersonSharePaiseByKey, distributed);
      assignedPaise = amtPaise;
      remainingPaise = 0;
    } else {
      const equalWeights = exp.included_participants.map((person) => ({
        key: normalizePersonKey(person),
        weight: 1,
      }));
      const distributed = distributePaiseByWeights(amtPaise, equalWeights);
      Object.assign(perPersonSharePaiseByKey, distributed);
      assignedPaise = amtPaise;
      remainingPaise = 0;
    }

    const perPersonShareInr: Record<string, number> = {};
    for (const person of exp.included_participants) {
      const key = normalizePersonKey(person);
      const pPaise = perPersonSharePaiseByKey[key] ?? 0;
      const signedSharePaise = isRefund ? -pPaise : pPaise;
      perPersonShareInr[person] = Math.round(pPaise) / 100;
      sharePaise.set(key, (sharePaise.get(key) ?? 0) + signedSharePaise);
    }

    expenseBreakdowns.push({
      item: exp,
      excludedParticipants,
      perPersonShareInr,
      assignedTotalInr: Math.round(assignedPaise) / 100,
      remainingToAssignInr: Math.round(remainingPaise) / 100,
      isCustomSumValid,
    });
  }

  const exclusionNotes: Array<{
    people: string[];
    title: string;
    amount: number;
    reason: string | null;
  }> = [];
  const unequalSplitNotes: Array<{
    title: string;
    amount: number;
    splitType: ExpenseSplitType;
  }> = [];
  const excludedByPersonKey = new Map<string, ExcludedExpenseNote[]>();
  let naiveTransferCount = 0;

  for (const breakdown of expenseBreakdowns) {
    const { item, excludedParticipants } = breakdown;
    const entryType = normalizeEntryType(item.type);
    if (entryType === 'settlement') {
      naiveTransferCount += 1;
      continue;
    }

    const payerKey = normalizePersonKey(item.paid_by);
    naiveTransferCount += item.included_participants.filter(
      (p) => normalizePersonKey(p) !== payerKey,
    ).length;

    if (excludedParticipants.length > 0) {
      exclusionNotes.push({
        people: excludedParticipants,
        title: item.description,
        amount: item.amount,
        reason: item.excluded_reason ?? null,
      });
      for (const excludedPerson of excludedParticipants) {
        const key = normalizePersonKey(excludedPerson);
        const list = excludedByPersonKey.get(key) ?? [];
        list.push({
          title: item.description,
          amount: item.amount,
          reason: item.excluded_reason ?? null,
        });
        excludedByPersonKey.set(key, list);
      }
    }

    if (item.split_type !== 'equal') {
      unequalSplitNotes.push({
        title: item.description,
        amount: item.amount,
        splitType: item.split_type,
      });
    }
  }

  const personSummaries: ComputedPersonSummary[] = participantsAll.map((name) => {
    const key = normalizePersonKey(name);
    const paid = paidPaise.get(key) ?? 0;
    const fair = sharePaise.get(key) ?? 0;
    const totalPaidInr = Math.round(paid) / 100;
    const totalFairShareInr = Math.round(fair) / 100;
    const netBalanceInr = Math.round(paid - fair) / 100;
    return {
      name,
      totalPaidInr,
      totalFairShareInr,
      netBalanceInr,
      totalPaid: totalPaidInr,
      totalShare: totalFairShareInr,
      netBalance: netBalanceInr,
      grossPaidInr: Math.round(grossPaidPaise.get(key) ?? 0) / 100,
      refundedInr: Math.round(refundedPaise.get(key) ?? 0) / 100,
      directSentInr: Math.round(directSentPaise.get(key) ?? 0) / 100,
      directReceivedInr: Math.round(directReceivedPaise.get(key) ?? 0) / 100,
      hasDepositPaid: Boolean(hasDepositPaidByKey.get(key)),
      excludedFrom: excludedByPersonKey.get(key) ?? [],
    };
  });

  // Iterative greedy minimum-transaction simplification:
  // Always match the highest active debtor with the highest active creditor.
  const creditors: Array<{ key: string; name: string; amountPaise: number }> = [];
  const debtors: Array<{ key: string; name: string; amountPaise: number }> = [];

  for (const name of participantsAll) {
    const key = normalizePersonKey(name);
    const bal = (paidPaise.get(key) ?? 0) - (sharePaise.get(key) ?? 0);
    if (bal > 0) {
      creditors.push({ key, name, amountPaise: bal });
    } else if (bal < 0) {
      debtors.push({ key, name, amountPaise: -bal });
    }
  }

  const derivedSettlements: ComputedSettlement[] = [];

  while (true) {
    const activeCreditors = creditors
      .filter((c) => c.amountPaise > 0)
      .sort((a, b) => b.amountPaise - a.amountPaise);
    const activeDebtors = debtors
      .filter((d) => d.amountPaise > 0)
      .sort((a, b) => b.amountPaise - a.amountPaise);

    if (activeCreditors.length === 0 || activeDebtors.length === 0) break;

    const creditor = activeCreditors[0];
    const debtor = activeDebtors[0];
    const transferPaise = Math.min(creditor.amountPaise, debtor.amountPaise);

    if (transferPaise <= 0) break;

    const settlementId = `split-${debtor.key.replace(/\s+/g, '_')}-to-${creditor.key.replace(/\s+/g, '_')}`;
    const existingTxMatch = rawTransactions.find(
      (tx) =>
        normalizePersonKey(tx.payer) === debtor.key &&
        normalizePersonKey(tx.payee) === creditor.key,
    );

    const resolvedUpi =
      (existingTxMatch?.upi_id && isValidUpiHandle(existingTxMatch.upi_id)
        ? existingTxMatch.upi_id.trim()
        : null) || lookupUpiForPerson(creditor.name, upiDirectory);

    derivedSettlements.push({
      id: existingTxMatch?.id || settlementId,
      payer: debtor.name,
      payee: creditor.name,
      amount: Math.round(transferPaise) / 100,
      type: 'split',
      upi_id: resolvedUpi,
      upi_verified_in_source: isUpiVerifiedInSource(resolvedUpi),
      note: 'Chat2Action Split',
      settled:
        settledOverrideMap[existingTxMatch?.id || settlementId] ??
        Boolean(existingTxMatch?.settled),
      isDerivedFromExpenses: true,
    });

    creditor.amountPaise -= transferPaise;
    debtor.amountPaise -= transferPaise;
  }

  const participantKeySet = new Set(participantsAll.map(normalizePersonKey));
  const extraDirectTransactions: ComputedSettlement[] = rawTransactions
    .filter(
      (tx) =>
        tx.type !== 'split' &&
        !participantKeySet.has(normalizePersonKey(tx.payee)),
    )
    .map((tx) => {
      const resolvedUpi =
        (tx.upi_id && isValidUpiHandle(tx.upi_id) ? tx.upi_id.trim() : null) ||
        lookupUpiForPerson(tx.payee, upiDirectory);
      return {
        id: tx.id,
        payer: tx.payer,
        payee: tx.payee,
        amount: Math.round(tx.amount * 100) / 100,
        type: tx.type,
        upi_id: resolvedUpi,
        upi_verified_in_source: isUpiVerifiedInSource(resolvedUpi),
        note: tx.note || 'Chat2Action Split',
        settled: settledOverrideMap[tx.id] ?? Boolean(tx.settled),
        isDerivedFromExpenses: false,
      };
    });

  const allSettlements = [...derivedSettlements, ...extraDirectTransactions];
  const totalGroupSpendInr = Math.round(totalSpendPaise) / 100;
  const perPersonFairShareInr =
    !hasUnequalSplitsOrExclusions && participantsAll.length > 0
      ? Math.round(totalSpendPaise / participantsAll.length) / 100
      : null;

  return {
    hasExpenses: true,
    hasSettlements: allSettlements.length > 0,
    totalGroupSpendInr,
    perPersonFairShareInr,
    hasUnequalSplitsOrExclusions,
    hasCustomSumMismatch,
    naiveTransferCount: Math.max(naiveTransferCount, allSettlements.length),
    participantsAll,
    normalizedExpenses,
    expenseBreakdowns,
    personSummaries,
    settlements: allSettlements,
    upiDirectory,
    exclusionNotes,
    unequalSplitNotes,
  };
}

/**
 * Deterministic JS Khata settlement engine accepting either a PaymentsAndKhata
 * payload or a list of KhataExpenseItem records.
 */
export function calculateKhataBalances(
  input: PaymentsAndKhata | KhataExpenseItem[],
  settledOverrideMap: Record<string, boolean> = {},
): ComputedKhataLedger {
  const khataPayload: PaymentsAndKhata = Array.isArray(input)
    ? {
        has_payment_info: input.length > 0,
        settlement_summary: '',
        participants_all: [],
        expenses: input,
        transactions: [],
        upi_contacts: [],
      }
    : input;
  return computeKhataSplitLedger(khataPayload, settledOverrideMap);
}

export const SAMPLE_SPLIT_CHAT_TEXT =
  "Rahul paid ₹3,000 for an Innova cab for all 4 of us (Rahul, Amit, Sneha, Vikram). Sneha paid ₹1,800 for drinks—exclude Amit since he doesn't drink. Amit paid ₹800 for veg snacks for everyone. Rahul's UPI is rahul@okicici.";

export const SAMPLE_KHATA_EXTRACTION_RESULT: ExtractionResult = {
  detected_category: 'Expense & Splits',
  detected_language: 'Hinglish',
  language_confidence_signals: ['paid', 'exclude', 'everyone', 'UPI'],
  summary: {
    english:
      'Total group spend is ₹5,600 across 4 people. Amit is excluded from the ₹1,800 drinks bill (fair share ₹950: ₹750 cab + ₹200 snacks), while Rahul, Sneha, and Vikram each share drinks at ₹600 (total fair share ₹1,550 each). Settled in 3 transfers.',
    original_language:
      'Total kharcha ₹5,600 hua. Amit drinks mein shamil nahi tha toh uska share sirf ₹950 (₹750 cab + ₹200 snacks) hai, aur baaki 3 logon ka share ₹1,550 each hai. 3 simple UPI transfers mein hisaab clear ho jayega.',
    detected_language: 'Hinglish',
  },
  transcript: '',
  tasks: [
    {
      id: 'sample-split-task-1',
      task_description: 'Pay ₹1,450.00 trip split balance to Rahul via UPI (rahul@okicici)',
      assignee: 'Vikram',
      amount_inr: 1450,
      deadline_raw: '',
      deadline_standardized: 'Not specified',
      deadline_relative_label: 'Pending settlement',
      deadline_iso: '',
      priority: 'Medium',
      completed: false,
    },
    {
      id: 'sample-split-task-2',
      task_description: 'Pay ₹150.00 split balance to Sneha',
      assignee: 'Amit',
      amount_inr: 150,
      deadline_raw: '',
      deadline_standardized: 'Not specified',
      deadline_relative_label: 'Pending settlement',
      deadline_iso: '',
      priority: 'Medium',
      completed: false,
    },
    {
      id: 'sample-split-task-3',
      task_description: 'Pay ₹100.00 split balance to Sneha',
      assignee: 'Vikram',
      amount_inr: 100,
      deadline_raw: '',
      deadline_standardized: 'Not specified',
      deadline_relative_label: 'Pending settlement',
      deadline_iso: '',
      priority: 'Medium',
      completed: false,
    },
  ],
  key_dates_events: [],
  draft_replies: {
    polite:
      'Hi team, I have finalized the ₹5,600 trip split excluding Amit from the ₹1,800 drinks bill. Whenever convenient, Vikram can send ₹1,450 to Rahul (rahul@okicici) and ₹100 to Sneha, and Amit can send ₹150 to Sneha.',
    direct:
      'Trip ₹5,600 split sorted (Amit excluded from drinks): Vikram → Rahul ₹1,450 (rahul@okicici), Vikram → Sneha ₹100, Amit → Sneha ₹150.',
    witty:
      'Bhai log hisaab clear hai—Amit ke non-drinker perks bach gaye! Vikram ₹1,450 Rahul ko (rahul@okicici) aur ₹100 Sneha ko GPay maar de, Amit ₹150 Sneha ko bhej de!',
    professional_english:
      'Hi team, I have finalized the ₹5,600 trip split excluding Amit from the ₹1,800 drinks bill. Vikram owes Rahul ₹1,450 (rahul@okicici) and Sneha ₹100; Amit owes Sneha ₹150.',
    selected_dialect_romanized:
      'Guys trip ka hisaab sort kar diya hai (Amit ko drinks se hata ke). Vikram ₹1,450 Rahul ko (rahul@okicici) aur ₹100 Sneha ko bhej de, aur Amit ₹150 Sneha ko bhej de!',
    native_script: '',
    respectful_boss:
      'Shared the exact split breakdown of ₹5,600 with item-level exclusions applied.',
    vendor_client:
      'Total group expense summary of ₹5,600 is ready for settlement via UPI (rahul@okicici).',
    casual_bro:
      'Bro final hisaab set hai: Vikram → Rahul ₹1,450 (rahul@okicici), Amit → Sneha ₹150, Vikram → Sneha ₹100!',
    polite_rejection:
      'Hey team, let us quickly confirm the cab, drinks, and snacks bills before sending the UPI transfers.',
    whatsapp_bullet_summary:
      '*Total Spend:* ₹5,600\n*Innova Cab (₹3,000):* All 4 (₹750 each)\n*Drinks (₹1,800):* Rahul, Sneha, Vikram (Amit excluded — Non-drinker, ₹600 each)\n*Veg Snacks (₹800):* All 4 (₹200 each)\n*Transfers:* Vikram → Rahul ₹1,450 (`rahul@okicici`), Amit → Sneha ₹150, Vikram → Sneha ₹100',
  },
  payments_and_khata: {
    has_payment_info: true,
    participants_all: ['Rahul', 'Amit', 'Sneha', 'Vikram'],
    settlement_summary:
      'Total spend ₹5,600 · Amit fair share ₹950 (excluded from drinks) · Settled in 3 UPI transfers.',
    expenses: [
      {
        id: 'sample-exp-cab',
        description: 'Innova Cab',
        paid_by: 'Rahul',
        amount: 3000,
        split_type: 'equal',
        included_participants: ['Rahul', 'Amit', 'Sneha', 'Vikram'],
        excluded_reason: null,
        custom_shares: null,
      },
      {
        id: 'sample-exp-drinks',
        description: 'Drinks',
        paid_by: 'Sneha',
        amount: 1800,
        split_type: 'equal',
        included_participants: ['Rahul', 'Sneha', 'Vikram'],
        excluded_reason: 'Non-drinker',
        custom_shares: null,
      },
      {
        id: 'sample-exp-snacks',
        description: 'Veg Snacks',
        paid_by: 'Amit',
        amount: 800,
        split_type: 'equal',
        included_participants: ['Rahul', 'Amit', 'Sneha', 'Vikram'],
        excluded_reason: null,
        custom_shares: null,
      },
    ],
    upi_contacts: [
      {
        name: 'Rahul',
        upi_id: 'rahul@okicici',
        phone: null,
      },
    ],
    verified_upi_ids: ['rahul@okicici'],
    transactions: [
      {
        id: 'sample-tx-vikram-rahul',
        payer: 'Vikram',
        payee: 'Rahul',
        amount: 1450,
        type: 'split',
        upi_id: 'rahul@okicici',
        note: 'Chat2Action Split',
        settled: false,
      },
      {
        id: 'sample-tx-amit-sneha',
        payer: 'Amit',
        payee: 'Sneha',
        amount: 150,
        type: 'split',
        upi_id: null,
        note: 'Chat2Action Split',
        settled: false,
      },
      {
        id: 'sample-tx-vikram-sneha',
        payer: 'Vikram',
        payee: 'Sneha',
        amount: 100,
        type: 'split',
        upi_id: null,
        note: 'Chat2Action Split',
        settled: false,
      },
    ],
  },
};
