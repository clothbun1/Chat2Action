import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FlaskConical,
  IndianRupee,
  Plus,
  QrCode,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ExpenseSplitType,
  KhataExpenseItem,
  PaymentsAndKhata,
  PaymentTransactionType,
} from '../types';
import { AccessibleDialog } from './AccessibleDialog';
import { copyToClipboard } from '../utils/exportTools';
import {
  buildKhataWhatsAppGroupSummary,
  buildUpiIntentUri,
  buildWhatsAppPaymentReminderUrl,
  computeKhataSplitLedger,
  formatInrAmount,
  isValidUpiHandle,
  normalizePersonKey,
  type ComputedExpenseBreakdown,
  type ComputedSettlement,
} from '../utils/khataSplit';

interface KhataCardProps {
  khata: PaymentsAndKhata;
  onToggleSettled: (txId: string) => void;
  onUpdateKhata?: (nextKhata: PaymentsAndKhata) => void;
  onLoadSampleSplit?: () => void;
  onShowToast?: (message: string) => void;
  isHighlighted?: boolean;
}

interface UpiQrModalState {
  settlementId: string;
  payer: string;
  payee: string;
  amount: number;
  upiId: string;
  upiVerifiedInSource: boolean;
  note: string;
  upiUri: string;
  triggeredMobileIntent: boolean;
}

function getTypeLabel(type: PaymentTransactionType): { label: string; classes: string } {
  switch (type) {
    case 'split':
      return {
        label: 'Split',
        classes:
          'border-[#E4E2DD] bg-white text-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#22C55E]',
      };
    case 'advance':
      return {
        label: 'Advance',
        classes:
          'border-[#E4E2DD] bg-white text-[#57534E] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#D4D4D8]',
      };
    case 'reimbursement':
      return {
        label: 'Reimburse',
        classes:
          'border-[#E4E2DD] bg-white text-[#57534E] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#D4D4D8]',
      };
    case 'direct_bill':
    default:
      return {
        label: 'Bill',
        classes:
          'border-[#E4E2DD] bg-white text-[#57534E] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#D4D4D8]',
      };
  }
}

function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function triggerTopLevelUpiIntent(upiUrl: string): void {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = upiUrl;
  anchor.target = '_top';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

function WhatsAppIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.8 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36.2 0 .4.01.57.01.18 0 .43-.07.67.51.24.59.82 2.02.9 2.17.07.15.12.32.02.51-.1.19-.15.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

export function KhataCard({
  khata,
  onToggleSettled,
  onUpdateKhata,
  onLoadSampleSplit,
  onShowToast,
  isHighlighted = false,
}: KhataCardProps) {
  const [localKhata, setLocalKhata] = useState<PaymentsAndKhata>(khata);
  const [upiInputs, setUpiInputs] = useState<Record<string, string>>({});
  const [manualUpiEdited, setManualUpiEdited] = useState<Record<string, boolean>>({});
  const [localSettledMap, setLocalSettledMap] = useState<Record<string, boolean>>({});
  const [missingUpiHintId, setMissingUpiHintId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrModal, setQrModal] = useState<UpiQrModalState | null>(null);

  // "+ Add Person" inline form state
  const [isAddPersonOpen, setIsAddPersonOpen] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonUpi, setNewPersonUpi] = useState('');
  const [personFormError, setPersonFormError] = useState<string | null>(null);

  // "+ Add Manual Expense" inline form state
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [newExpDesc, setNewExpDesc] = useState('');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [newExpPaidBy, setNewExpPaidBy] = useState('');
  const [newExpIncluded, setNewExpIncluded] = useState<string[]>([]);
  const [expenseFormError, setExpenseFormError] = useState<string | null>(null);

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setLocalKhata(khata);
  }, [khata]);

  const effectiveKhata = onUpdateKhata ? khata : localKhata;

  const commitKhataChange = (nextKhata: PaymentsAndKhata) => {
    setLocalKhata(nextKhata);
    onUpdateKhata?.(nextKhata);
  };

  const ledger = useMemo(
    () => computeKhataSplitLedger(effectiveKhata, localSettledMap),
    [effectiveKhata, localSettledMap],
  );

  useEffect(() => {
    setUpiInputs((prev) => {
      const nextUpi: Record<string, string> = {};
      for (const s of ledger.settlements) {
        const existing = prev[s.id];
        nextUpi[s.id] = existing && existing.trim() ? existing : (s.upi_id ?? '');
      }
      return nextUpi;
    });
  }, [ledger.settlements]);

  useEffect(() => {
    setLocalSettledMap({});
    setManualUpiEdited({});
    setMissingUpiHintId(null);
    setQrModal(null);
    setIsAddPersonOpen(false);
    setIsAddExpenseOpen(false);
    setPersonFormError(null);
    setExpenseFormError(null);
    // Reset transient modal/hint states only when a brand-new expense extraction arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [khata.settlement_summary]);

  const handleCopy = async (id: string, text: string, toastLabel?: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      if (toastLabel) {
        onShowToast?.(toastLabel);
      }
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    }
  };

  const promptForUpi = (settlementId: string) => {
    setMissingUpiHintId(settlementId);
    inputRefs.current[settlementId]?.focus();
  };

  const handleRowSettlementToggle = (row: ComputedSettlement) => {
    const existsInTx = effectiveKhata.transactions.some((tx) => tx.id === row.id);
    if (existsInTx) {
      onToggleSettled(row.id);
      return;
    }
    setLocalSettledMap((prev) => ({
      ...prev,
      [row.id]: !row.settled,
    }));
  };

  const openQrForRow = (row: ComputedSettlement, triggerNativeUpi: boolean) => {
    const rawUpi = (upiInputs[row.id] ?? row.upi_id ?? '').trim();
    if (!isValidUpiHandle(rawUpi)) {
      promptForUpi(row.id);
      return;
    }

    const upiUri = buildUpiIntentUri({
      upiId: rawUpi,
      receiverName: row.payee,
      amount: row.amount,
      note: row.note || 'Chat2Action Split',
    });

    const isMobile = isMobileBrowser();
    if (triggerNativeUpi && isMobile) {
      triggerTopLevelUpiIntent(upiUri);
    }

    const isVerified = Boolean(manualUpiEdited[row.id] || row.upi_verified_in_source);

    setQrModal({
      settlementId: row.id,
      payer: row.payer,
      payee: row.payee,
      amount: row.amount,
      upiId: rawUpi,
      upiVerifiedInSource: isVerified,
      note: row.note || 'Chat2Action Split',
      upiUri,
      triggeredMobileIntent: triggerNativeUpi && isMobile,
    });
  };

  const updateExpensesList = (
    updater: (currentExpenses: KhataExpenseItem[]) => KhataExpenseItem[],
  ) => {
    const nextExpenses = updater(ledger.normalizedExpenses);
    commitKhataChange({
      ...effectiveKhata,
      has_payment_info: nextExpenses.length > 0 || effectiveKhata.transactions.length > 0,
      participants_all: ledger.participantsAll,
      expenses: nextExpenses,
    });
  };

  const handleToggleParticipantOnExpense = (
    breakdown: ComputedExpenseBreakdown,
    personName: string,
  ) => {
    const item = breakdown.item;
    const personKey = normalizePersonKey(personName);
    const isCurrentlyIncluded = item.included_participants.some(
      (p) => normalizePersonKey(p) === personKey,
    );

    if (isCurrentlyIncluded && item.included_participants.length <= 1) {
      onShowToast?.('At least 1 person must be included in an expense.');
      return;
    }

    const nextIncluded = isCurrentlyIncluded
      ? item.included_participants.filter((p) => normalizePersonKey(p) !== personKey)
      : ledger.participantsAll.filter(
          (p) =>
            normalizePersonKey(p) === personKey ||
            item.included_participants.some(
              (inc) => normalizePersonKey(inc) === normalizePersonKey(p),
            ),
        );

    let nextCustomShares: Record<string, number> | null = item.custom_shares
      ? { ...item.custom_shares }
      : null;

    if (item.split_type === 'shares') {
      nextCustomShares = nextCustomShares ?? {};
      if (!isCurrentlyIncluded) {
        nextCustomShares[personName] = nextCustomShares[personName] ?? 1;
      } else {
        delete nextCustomShares[personName];
      }
    } else if (item.split_type === 'custom_amounts') {
      // Recalculate fair defaults if switching participants in custom mode when untouched, or remove excluded
      if (isCurrentlyIncluded && nextCustomShares) {
        delete nextCustomShares[personName];
      } else if (!isCurrentlyIncluded) {
        nextCustomShares = nextCustomShares ?? {};
        nextCustomShares[personName] = 0;
      }
    } else if (item.split_type === 'percentages') {
      if (isCurrentlyIncluded && nextCustomShares) {
        delete nextCustomShares[personName];
      } else if (!isCurrentlyIncluded) {
        nextCustomShares = nextCustomShares ?? {};
        nextCustomShares[personName] = 0;
      }
    }

    const willHaveExclusions = nextIncluded.length < ledger.participantsAll.length;

    updateExpensesList((list) =>
      list.map((exp) =>
        exp.id === item.id
          ? {
              ...exp,
              included_participants: nextIncluded,
              excluded_reason: willHaveExclusions ? exp.excluded_reason : null,
              custom_shares: nextCustomShares,
            }
          : exp,
      ),
    );
  };

  const handleChangeSplitType = (
    breakdown: ComputedExpenseBreakdown,
    targetType: ExpenseSplitType,
  ) => {
    const item = breakdown.item;
    if (item.split_type === targetType) return;

    let nextCustomShares: Record<string, number> | null = null;
    const included = item.included_participants;

    if (targetType === 'custom_amounts') {
      nextCustomShares = {};
      if (included.length > 0) {
        // Initialize from current computed share (rounded cleanly so total === item.amount)
        let runningCents = 0;
        const totalCents = Math.round(item.amount * 100);
        included.forEach((person, idx) => {
          if (idx === included.length - 1) {
            nextCustomShares![person] = Math.max(0, (totalCents - runningCents) / 100);
          } else {
            const existingInr = breakdown.perPersonShareInr[person] ?? item.amount / included.length;
            const cents = Math.round(existingInr * 100);
            runningCents += cents;
            nextCustomShares![person] = cents / 100;
          }
        });
      }
    } else if (targetType === 'shares') {
      nextCustomShares = {};
      for (const person of included) {
        nextCustomShares[person] = 1;
      }
    } else if (targetType === 'percentages') {
      nextCustomShares = {};
      const count = included.length || 1;
      const basePct = Math.floor((10000 / count)) / 100;
      let running = 0;
      included.forEach((person, idx) => {
        if (idx === included.length - 1) {
          nextCustomShares![person] = Math.round((100 - running) * 100) / 100;
        } else {
          nextCustomShares![person] = basePct;
          running += basePct;
        }
      });
    }

    updateExpensesList((list) =>
      list.map((exp) =>
        exp.id === item.id
          ? {
              ...exp,
              split_type: targetType,
              custom_shares: nextCustomShares,
            }
          : exp,
      ),
    );
  };

  const handleCustomShareChange = (
    item: KhataExpenseItem,
    personName: string,
    rawValue: string,
  ) => {
    const cleaned = rawValue.trim();
    const numeric = cleaned === '' ? 0 : Number(cleaned);
    if (!Number.isFinite(numeric) || numeric < 0) return;

    const nextShares: Record<string, number> = {
      ...(item.custom_shares ?? {}),
      [personName]: Math.round(numeric * 100) / 100,
    };

    updateExpensesList((list) =>
      list.map((exp) =>
        exp.id === item.id
          ? {
              ...exp,
              custom_shares: nextShares,
            }
          : exp,
      ),
    );
  };

  const handleDeleteExpense = (expenseId: string) => {
    updateExpensesList((list) => list.filter((exp) => exp.id !== expenseId));
    onShowToast?.('Expense removed from split.');
  };

  const handleOpenAddExpense = () => {
    setNewExpDesc('');
    setNewExpAmount('');
    setNewExpPaidBy(ledger.participantsAll[0] || '');
    setNewExpIncluded([...ledger.participantsAll]);
    setExpenseFormError(null);
    setIsAddExpenseOpen((prev) => !prev);
  };

  const handleSubmitManualExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDesc = newExpDesc.trim();
    const parsedAmount = Number(newExpAmount.replace(/[₹,\s]/g, ''));
    const cleanPayer = newExpPaidBy.trim() || ledger.participantsAll[0] || 'You';
    if (!cleanDesc) {
      setExpenseFormError('Enter an item description (e.g. Auto Rickshaw or Dinner).');
      onShowToast?.('Enter an item description (e.g. Auto Rickshaw or Dinner).');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 10_000_000) {
      setExpenseFormError('Enter a valid amount between ₹1 and ₹1,00,00,000.');
      onShowToast?.('Enter a valid amount between ₹1 and ₹1,00,00,000.');
      return;
    }
    setExpenseFormError(null);

    const updatedParticipants = Array.from(
      new Set([
        ...ledger.participantsAll,
        cleanPayer,
        ...(newExpIncluded.length > 0 ? newExpIncluded : [cleanPayer]),
      ]),
    );

    const chosenIncluded =
      newExpIncluded.length > 0
        ? newExpIncluded
        : updatedParticipants;

    const newItem: KhataExpenseItem = {
      id: `exp-manual-${Date.now().toString(36)}`,
      description: cleanDesc,
      paid_by: cleanPayer,
      amount: Math.round(parsedAmount * 100) / 100,
      split_type: 'equal',
      included_participants: chosenIncluded,
      excluded_reason:
        chosenIncluded.length < updatedParticipants.length ? 'Excluded manually' : null,
      custom_shares: null,
    };

    commitKhataChange({
      ...effectiveKhata,
      has_payment_info: true,
      participants_all: updatedParticipants,
      expenses: [...ledger.normalizedExpenses, newItem],
    });

    setNewExpDesc('');
    setNewExpAmount('');
    setExpenseFormError(null);
    setIsAddExpenseOpen(false);
    onShowToast?.(`Added "${cleanDesc}" (₹${newItem.amount}) to Khata!`);
  };

  const handleSubmitAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newPersonName.trim();
    const cleanUpi = newPersonUpi.trim();
    if (!cleanName) {
      setPersonFormError('Enter a name to add to the group.');
      onShowToast?.('Enter a name to add to the group.');
      return;
    }
    if (cleanUpi && !isValidUpiHandle(cleanUpi)) {
      setPersonFormError('Enter a valid UPI ID (e.g. name@okicici) or leave it blank.');
      onShowToast?.('Enter a valid UPI ID (e.g. name@okicici) or leave it blank.');
      return;
    }
    setPersonFormError(null);

    const alreadyExists = ledger.participantsAll.some(
      (p) => normalizePersonKey(p) === normalizePersonKey(cleanName),
    );
    const nextParticipantsAll = alreadyExists
      ? ledger.participantsAll
      : [...ledger.participantsAll, cleanName];

    const nextContacts = [...(effectiveKhata.upi_contacts ?? [])];
    const nextVerified = [...(effectiveKhata.verified_upi_ids ?? [])];
    if (cleanUpi) {
      const idx = nextContacts.findIndex(
        (c) => normalizePersonKey(c.name) === normalizePersonKey(cleanName),
      );
      if (idx !== -1) {
        nextContacts[idx] = { ...nextContacts[idx], upi_id: cleanUpi };
      } else {
        nextContacts.push({ name: cleanName, upi_id: cleanUpi, phone: null });
      }
      if (!nextVerified.includes(cleanUpi.toLowerCase())) {
        nextVerified.push(cleanUpi.toLowerCase());
      }
    }

    commitKhataChange({
      ...effectiveKhata,
      has_payment_info:
        ledger.normalizedExpenses.length > 0 ||
        effectiveKhata.transactions.length > 0 ||
        effectiveKhata.has_payment_info,
      participants_all: nextParticipantsAll,
      upi_contacts: nextContacts,
      ...(effectiveKhata.verified_upi_ids ? { verified_upi_ids: nextVerified } : {}),
    });

    setNewPersonName('');
    setNewPersonUpi('');
    setPersonFormError(null);
    setIsAddPersonOpen(false);
    onShowToast?.(`${cleanName} added to group members.`);
  };

  const hasAnyKhataData = ledger.hasExpenses || ledger.hasSettlements;
  const groupSummaryText = useMemo(
    () => buildKhataWhatsAppGroupSummary(ledger, upiInputs),
    [ledger, upiInputs],
  );
  const groupSummaryWaUrl = `https://wa.me/?text=${encodeURIComponent(groupSummaryText)}`;

  return (
    <>
      <section
        id="khata-upi"
        aria-label="Khata and ₹ Splits"
        className={`scroll-mt-20 scroll-mb-28 flex h-full flex-col overflow-hidden rounded-[12px] border bg-[#FFFFFF] shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors duration-200 dark:bg-[#1E1D1B] ${
          isHighlighted
            ? 'border-[#15803D] ring-2 ring-[#15803D]/25 dark:border-[#22C55E] dark:ring-[#22C55E]/25'
            : 'border-[#E4E2DD] dark:border-[#2E2C29]'
        }`}
      >
        {/* Stationery Ledger Header */}
        <div className="border-b border-[#ECEAE4] bg-[#FDFCFA] px-5 py-4 transition-colors duration-200 dark:border-[#2E2C29] dark:bg-[#141413]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E2DD] bg-white text-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#22C55E]">
                <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                  Khata &amp; ₹ Splits
                </h2>
                <p className="mt-0.5 text-[15px] leading-relaxed text-[#78716C] dark:text-[#A8A29E]">
                  Itemized exclusions, unequal splits &amp; minimum UPI settlements
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onLoadSampleSplit && (
                <button
                  type="button"
                  onClick={onLoadSampleSplit}
                  className="no-print inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#E4E2DD] bg-white px-3 py-1 text-[13px] font-medium text-[#44403C] whitespace-nowrap transition-colors hover:border-[#D6D3CD] hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#E4E4E7]"
                >
                  <FlaskConical className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                  <span>Sample Split</span>
                </button>
              )}

              {hasAnyKhataData ? (
                <div className="flex items-center gap-3 rounded-[7px] border border-[#E4E2DD] bg-white px-3 py-1.5 dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
                  <div>
                    <span className="block font-mono text-xs font-medium uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                      Total Spend
                    </span>
                    <span className="font-mono text-base font-bold text-[#15803D] tabular-nums dark:text-[#22C55E]">
                      {formatInrAmount(ledger.totalGroupSpendInr)}
                    </span>
                  </div>

                  {ledger.perPersonFairShareInr !== null && ledger.participantsAll.length > 1 && (
                    <>
                      <span className="h-7 w-px bg-[#ECEAE4] dark:bg-[#272522]" aria-hidden="true" />
                      <div>
                        <span className="block font-mono text-xs font-medium uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                          Fair Share ({ledger.participantsAll.length})
                        </span>
                        <span className="font-mono text-base font-semibold text-[#18181B] tabular-nums dark:text-[#F4F3EF]">
                          {formatInrAmount(ledger.perPersonFairShareInr)}/ea
                        </span>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <span className="rounded-[5px] border border-[#E4E2DD] bg-white px-2.5 py-1 font-mono text-[13px] font-semibold text-[#57534E] tabular-nums dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]">
                  ₹0
                </span>
              )}
            </div>
          </div>

          {effectiveKhata.settlement_summary ? (
            <p className="mt-2.5 text-[15px] leading-[1.6] text-[#57534E] dark:text-[#A8A29E]">
              {effectiveKhata.settlement_summary}
            </p>
          ) : !hasAnyKhataData ? (
            <p className="mt-2.5 text-[15px] leading-[1.6] text-[#57534E] dark:text-[#A8A29E]">
              No expenses, splits, vendor advances, or UPI requests were detected in this chat.
            </p>
          ) : null}
        </div>

        {/* Main Content */}
        {hasAnyKhataData || ledger.participantsAll.length > 0 ? (
          <div className="flex-1">
            {/* 1. Who Paid What (Ledger Section) */}
            <div className="px-5 py-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-2.5 dark:border-[#2E2C29]">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                    Who Paid What
                  </h3>
                  <span className="rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] font-medium text-[#57534E] tabular-nums dark:bg-[#272522] dark:text-[#A8A29E]">
                    {ledger.normalizedExpenses.length}{' '}
                    {ledger.normalizedExpenses.length === 1 ? 'entry' : 'entries'}
                  </span>
                  {ledger.participantsAll.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[13px] text-[#78716C] dark:text-[#A8A29E]">
                      <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{ledger.participantsAll.join(', ')}</span>
                    </span>
                  )}
                </div>

                <div className="no-print flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsAddPersonOpen((prev) => !prev)}
                    aria-expanded={isAddPersonOpen}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[6px] border border-[#E4E2DD] bg-[#FDFCFA] px-3 py-1 text-[13px] font-medium text-[#44403C] whitespace-nowrap transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#E4E4E7] dark:hover:bg-[#272522]"
                  >
                    <UserPlus className="h-3.5 w-3.5 shrink-0 text-[#57534E]" aria-hidden="true" />
                    <span>+ Add Person</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenAddExpense}
                    aria-expanded={isAddExpenseOpen}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[6px] border border-[#E4E2DD] bg-[#F2F8F3] px-3 py-1 text-[13px] font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:border-[#15803D]/35 hover:bg-[#DCFCE7]/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-[#22C55E]"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>+ Add Expense</span>
                  </button>
                </div>
              </div>

              {/* Inline "+ Add Person" Form */}
              {isAddPersonOpen && (
                <form
                  onSubmit={handleSubmitAddPerson}
                  className="no-print mb-3 space-y-2 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-3 dark:border-[#2E2C29] dark:bg-[#141413]"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      maxLength={60}
                      value={newPersonName}
                      onChange={(e) => {
                        setNewPersonName(e.target.value);
                        if (personFormError) setPersonFormError(null);
                      }}
                      placeholder="Person name (e.g. Rohan)"
                      aria-label="Person name"
                      className="min-h-[40px] flex-1 rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-[15px] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                    />
                    <input
                      type="text"
                      maxLength={80}
                      value={newPersonUpi}
                      onChange={(e) => {
                        setNewPersonUpi(e.target.value);
                        if (personFormError) setPersonFormError(null);
                      }}
                      placeholder="Optional UPI ID (e.g. rohan@ybl)"
                      aria-label="Optional UPI ID"
                      className="min-h-[40px] flex-1 rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 font-mono text-[15px] text-[#18181B] placeholder:font-sans focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="submit"
                        className="min-h-[40px] cursor-pointer rounded-lg bg-[#15803D] px-4 py-1.5 text-sm font-semibold text-white whitespace-nowrap hover:bg-[#166534]"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPersonFormError(null);
                          setIsAddPersonOpen(false);
                        }}
                        className="min-h-[40px] cursor-pointer rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-1.5 text-sm font-medium text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                  {personFormError && (
                    <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
                      {personFormError}
                    </p>
                  )}
                </form>
              )}

              {/* Inline "+ Add Manual Expense" Form */}
              {isAddExpenseOpen && (
                <form
                  onSubmit={handleSubmitManualExpense}
                  className="no-print mb-3 space-y-2.5 rounded-lg border border-[#15803D]/25 bg-[#FAF9F6] p-3.5 dark:border-emerald-900/50 dark:bg-[#141413]"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      maxLength={120}
                      value={newExpDesc}
                      onChange={(e) => {
                        setNewExpDesc(e.target.value);
                        if (expenseFormError) setExpenseFormError(null);
                      }}
                      placeholder="Item (e.g. Toll & Parking)"
                      aria-label="Expense item description"
                      className="min-h-[40px] rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-[15px] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      max="10000000"
                      value={newExpAmount}
                      onChange={(e) => {
                        setNewExpAmount(e.target.value);
                        if (expenseFormError) setExpenseFormError(null);
                      }}
                      placeholder="Amount in ₹ (e.g. 600)"
                      aria-label="Expense amount in INR"
                      className="min-h-[40px] rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 font-mono text-[15px] text-[#18181B] placeholder:font-sans focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                    />
                    {ledger.participantsAll.length > 0 ? (
                      <select
                        value={newExpPaidBy}
                        onChange={(e) => setNewExpPaidBy(e.target.value)}
                        aria-label="Who paid this expense"
                        className="min-h-[40px] rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-[15px] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                      >
                        {ledger.participantsAll.map((person) => (
                          <option key={person} value={person}>
                            Paid by: {person}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        maxLength={60}
                        value={newExpPaidBy}
                        onChange={(e) => setNewExpPaidBy(e.target.value)}
                        placeholder="Paid by (e.g. Rahul)"
                        aria-label="Who paid this expense"
                        className="min-h-[40px] rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-[15px] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                      />
                    )}
                  </div>
                  {expenseFormError && (
                    <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
                      {expenseFormError}
                    </p>
                  )}

                  {ledger.participantsAll.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-medium text-[#57534E] dark:text-[#A8A29E]">
                        Split among:
                      </span>
                      {ledger.participantsAll.map((person) => {
                        const checked = newExpIncluded.some(
                          (p) => normalizePersonKey(p) === normalizePersonKey(person),
                        );
                        return (
                          <button
                            key={person}
                            type="button"
                            onClick={() => {
                              setNewExpIncluded((prev) => {
                                if (checked && prev.length <= 1) return prev;
                                return checked
                                  ? prev.filter((p) => normalizePersonKey(p) !== normalizePersonKey(person))
                                  : [...prev, person];
                              });
                            }}
                            aria-pressed={checked}
                            className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-md border px-2.5 py-0.5 text-[13px] font-medium transition-colors ${
                              checked
                                ? 'border-[#15803D]/35 bg-[#DCFCE7]/60 text-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#22C55E]'
                                : 'border-dashed border-[#D6D3CD] bg-white text-[#A8A29E] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#71717A]'
                            }`}
                          >
                            <span>{checked ? '✓' : '✕'}</span>
                            <span>{person}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddExpenseOpen(false)}
                      className="min-h-[36px] cursor-pointer rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-1 text-sm font-medium text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="min-h-[36px] cursor-pointer rounded-lg bg-[#15803D] px-4 py-1 text-sm font-semibold text-white hover:bg-[#166534]"
                    >
                      Save Expense
                    </button>
                  </div>
                </form>
              )}

              {/* Interactive Expense Rows */}
              {ledger.expenseBreakdowns.length > 0 ? (
                <div className="divide-y divide-[#F0EEE9] rounded-[10px] border border-[#E4E2DD] bg-white dark:divide-[#2E2C29] dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
                  {ledger.expenseBreakdowns.map((breakdown) => {
                    const { item, excludedParticipants, perPersonShareInr, remainingToAssignInr } =
                      breakdown;
                    const activeCount = item.included_participants.length || 1;
                    const equalSharePreview = item.amount / activeCount;

                    const totalPct =
                      item.split_type === 'percentages'
                        ? item.included_participants.reduce(
                            (sum, p) => sum + (item.custom_shares?.[p] ?? 0),
                            0,
                          )
                        : 100;
                    const remainingPct = Math.round((100 - totalPct) * 100) / 100;

                    return (
                      <div key={item.id} className="space-y-3 p-4">
                        {/* Row Header: Item, Paid By, Split Mode, Right-Aligned Tabular ₹ Amount */}
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[15px] sm:text-base font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                                {item.description}
                              </span>
                              <span className="rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] text-[#44403C] dark:bg-[#272522] dark:text-[#E4E4E7]">
                                Paid by {item.paid_by}
                              </span>
                              {excludedParticipants.length > 0 && (
                                <span className="text-[13px] font-medium text-[#78716C] dark:text-amber-300">
                                  · Excl: {excludedParticipants.join(', ')}
                                  {item.excluded_reason ? ` (${item.excluded_reason})` : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                            {/* Split Mode Selector per Item */}
                            <div
                              role="group"
                              aria-label={`Split mode for ${item.description}`}
                              className="no-print inline-flex items-center gap-0.5 rounded-[6px] border border-[#E4E2DD] bg-[#F4F3EF] p-0.5 dark:border-[#2E2C29] dark:bg-[#141413]"
                            >
                              {(
                                [
                                  { value: 'equal', label: 'Equal' },
                                  { value: 'custom_amounts', label: 'Exact ₹' },
                                  { value: 'shares', label: 'Shares' },
                                ] as Array<{ value: ExpenseSplitType; label: string }>
                              ).map((opt) => {
                                const isActive = item.split_type === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => handleChangeSplitType(breakdown, opt.value)}
                                    aria-pressed={isActive}
                                    className={`min-h-[28px] cursor-pointer rounded-[4px] px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                                      isActive
                                        ? 'bg-white font-semibold text-[#18181B] shadow-[0_1px_2px_rgba(24,24,27,0.05)] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]'
                                        : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>

                            {item.split_type === 'percentages' && (
                              <span className="font-mono text-[13px] font-semibold text-[#15803D] dark:text-[#22C55E]">
                                %
                              </span>
                            )}

                            <div className="flex items-center gap-1">
                              <span className="min-w-[82px] text-right font-mono text-base font-bold text-[#18181B] tabular-nums dark:text-[#F4F3EF]">
                                {formatInrAmount(item.amount)}
                              </span>

                              <button
                                type="button"
                                onClick={() => handleDeleteExpense(item.id)}
                                aria-label={`Remove ${item.description}`}
                                title="Remove expense"
                                className="no-print inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[5px] text-[#A8A29E] transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Interactive Participant Toggles */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="no-print flex flex-wrap items-center gap-1.5">
                            {ledger.participantsAll.map((person) => {
                              const isIncluded = item.included_participants.some(
                                (p) => normalizePersonKey(p) === normalizePersonKey(person),
                              );
                              return (
                                <button
                                  key={person}
                                  type="button"
                                  onClick={() => handleToggleParticipantOnExpense(breakdown, person)}
                                  aria-pressed={isIncluded}
                                  className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] ${
                                    isIncluded
                                      ? 'border-[#15803D]/35 bg-[#DCFCE7]/50 text-[#15803D] hover:bg-[#DCFCE7] dark:border-emerald-800 dark:bg-emerald-950/55 dark:text-[#22C55E]'
                                      : 'border-dashed border-[#D6D3CD] bg-[#FAF9F6] text-[#57534E] opacity-75 hover:opacity-100 dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]'
                                  }`}
                                >
                                  <span aria-hidden="true" className="font-bold">
                                    {isIncluded ? '✓' : '✕'}
                                  </span>
                                  <span className={!isIncluded ? 'line-through' : ''}>{person}</span>
                                  {isIncluded && item.split_type === 'equal' && (
                                    <span className="font-mono text-[13px] opacity-85 tabular-nums">
                                      ({formatInrAmount(perPersonShareInr[person] ?? equalSharePreview)})
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {item.split_type === 'equal' && (
                            <span className="font-mono text-[13px] font-medium text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                              {formatInrAmount(equalSharePreview)}/person ({activeCount} included)
                            </span>
                          )}
                        </div>

                        {/* Inline Exact ₹ Inputs */}
                        {item.split_type === 'custom_amounts' && (
                          <div className="no-print space-y-2 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-3 dark:border-[#2E2C29] dark:bg-[#141413]">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              {item.included_participants.map((person) => (
                                <label
                                  key={person}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-sm dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
                                >
                                  <span className="truncate font-medium text-[#18181B] dark:text-[#F4F3EF]">
                                    {person}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <span className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">₹</span>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={item.custom_shares?.[person] ?? ''}
                                      onChange={(e) =>
                                        handleCustomShareChange(item, person, e.target.value)
                                      }
                                      aria-label={`Exact rupee share for ${person} on ${item.description}`}
                                      className="w-20 rounded-md border border-[#E5E2DC] bg-[#FAF9F6] px-2 py-1 text-right font-mono text-sm font-semibold text-[#18181B] tabular-nums focus:border-[#15803D] focus:bg-white focus:outline-none dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                                    />
                                  </div>
                                </label>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              {Math.abs(remainingToAssignInr) <= 0.01 ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] dark:text-[#22C55E]">
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Remaining to assign: ₹0</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>
                                    {remainingToAssignInr > 0
                                      ? `Remaining to assign: ${formatInrAmount(remainingToAssignInr)}`
                                      : `Over-assigned by ${formatInrAmount(Math.abs(remainingToAssignInr))}`}
                                  </span>
                                </span>
                              )}
                              <span className="font-mono text-[13px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                                Assigned {formatInrAmount(breakdown.assignedTotalInr)} / {formatInrAmount(item.amount)}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Inline Shares / Units Multipliers */}
                        {item.split_type === 'shares' && (
                          <div className="no-print space-y-2 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-3 dark:border-[#2E2C29] dark:bg-[#141413]">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              {item.included_participants.map((person) => {
                                const currentUnits = item.custom_shares?.[person] ?? 1;
                                const computedRs = perPersonShareInr[person] ?? 0;
                                return (
                                  <div
                                    key={person}
                                    className="flex flex-col gap-1.5 rounded-lg border border-[#E5E2DC] bg-white p-2.5 text-sm dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="truncate font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                                        {person}
                                      </span>
                                      <span className="font-mono text-[13px] font-bold text-[#15803D] tabular-nums dark:text-[#22C55E]">
                                        {formatInrAmount(computedRs)}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-1">
                                      <div className="flex items-center gap-1">
                                        {[0.5, 1, 2].map((preset) => (
                                          <button
                                            key={preset}
                                            type="button"
                                            onClick={() =>
                                              handleCustomShareChange(item, person, String(preset))
                                            }
                                            className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[13px] font-medium transition-colors ${
                                              Math.abs(currentUnits - preset) < 0.01
                                                ? 'border-[#15803D]/35 bg-[#DCFCE7]/70 text-[#15803D] dark:border-[#22C55E]/40 dark:bg-[#14532D]/50 dark:text-[#22C55E]'
                                                : 'border-[#E5E2DC] bg-[#FAF9F6] text-[#57534E] hover:text-[#18181B] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]'
                                            }`}
                                          >
                                            {preset}x
                                          </button>
                                        ))}
                                      </div>
                                      <input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        value={currentUnits}
                                        onChange={(e) =>
                                          handleCustomShareChange(item, person, e.target.value)
                                        }
                                        aria-label={`Units multiplier for ${person} on ${item.description}`}
                                        className="w-16 rounded-md border border-[#E5E2DC] bg-[#FAF9F6] px-2 py-0.5 text-right font-mono text-[13px] font-semibold text-[#18181B] tabular-nums focus:border-[#15803D] focus:bg-white focus:outline-none dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Inline Percentages (if extracted as %) */}
                        {item.split_type === 'percentages' && (
                          <div className="no-print space-y-2 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-3 dark:border-[#2E2C29] dark:bg-[#141413]">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              {item.included_participants.map((person) => (
                                <label
                                  key={person}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-sm dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
                                >
                                  <span className="truncate font-medium text-[#18181B] dark:text-[#F4F3EF]">
                                    {person}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      step="0.1"
                                      min="0"
                                      max="100"
                                      value={item.custom_shares?.[person] ?? ''}
                                      onChange={(e) =>
                                        handleCustomShareChange(item, person, e.target.value)
                                      }
                                      aria-label={`Percentage share for ${person} on ${item.description}`}
                                      className="w-16 rounded-md border border-[#E5E2DC] bg-[#FAF9F6] px-1.5 py-1 text-right font-mono text-sm font-semibold text-[#18181B] tabular-nums focus:border-[#15803D] focus:bg-white focus:outline-none dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                                    />
                                    <span className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">%</span>
                                  </div>
                                </label>
                              ))}
                            </div>
                            <p className="font-mono text-[13px] font-medium text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                              {Math.abs(remainingPct) <= 0.1
                                ? 'Total assigned: 100%'
                                : `Remaining % to assign: ${remainingPct}%`}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-[#E5E2DC] bg-[#FAF9F6] px-4 py-3 text-[15px] leading-relaxed text-[#57534E] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]">
                  No itemized bills yet — click <strong>+ Add Manual Expense</strong> above to start splitting.
                </p>
              )}

              {/* Per-Person Ledger Summary (Tabular Aligned Columns) */}
              {ledger.personSummaries.length > 0 && (
                <div className="mt-3.5 overflow-x-auto rounded-[8px] border border-[#E4E2DD] bg-[#FDFCFA] dark:border-[#2E2C29] dark:bg-[#141413]">
                  <table className="w-full text-left text-[15px]">
                    <thead className="border-b border-[#ECEAE4] font-mono text-xs uppercase tracking-wider text-[#78716C] dark:border-[#2E2C29] dark:text-[#A8A29E]">
                      <tr>
                        <th className="px-3.5 py-2.5 font-semibold">Member</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Paid</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Share</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Net Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EEE9] dark:divide-[#2E2C29]">
                      {ledger.personSummaries.map((person) => (
                        <tr key={person.name}>
                          <td className="px-3.5 py-2.5 font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                            {person.name}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-sm text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                            {formatInrAmount(person.totalPaidInr)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-sm text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                            {formatInrAmount(person.totalFairShareInr)}
                          </td>
                          <td
                            className={`px-3.5 py-2.5 text-right font-mono text-sm font-bold tabular-nums ${
                              person.netBalanceInr > 0.01
                                ? 'text-[#15803D] dark:text-[#22C55E]'
                                : person.netBalanceInr < -0.01
                                  ? 'text-[#991B1B] dark:text-red-400'
                                  : 'text-[#78716C] dark:text-[#A8A29E]'
                            }`}
                          >
                            {person.netBalanceInr > 0.01
                              ? `+${formatInrAmount(person.netBalanceInr)}`
                              : person.netBalanceInr < -0.01
                                ? `-${formatInrAmount(Math.abs(person.netBalanceInr))}`
                                : '₹0'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 2. Net Settlements (Dashed Hairline Divider) */}
            <div className="border-t border-dashed border-[#D6D3CD] px-5 py-4 dark:border-[#3F3F46]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                    Net Settlements
                  </h3>
                  <span className="rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] font-medium text-[#57534E] tabular-nums dark:bg-[#272522] dark:text-[#A8A29E]">
                    {ledger.settlements.length}{' '}
                    {ledger.settlements.length === 1 ? 'transfer' : 'transfers'}
                  </span>
                </div>

                {hasAnyKhataData && (
                  <div className="no-print flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          'group-summary-copy',
                          groupSummaryText,
                          'Hisab summary copied!',
                        )
                      }
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#E4E2DD] bg-[#FDFCFA] px-3 py-1 text-[13px] font-semibold text-[#18181B] whitespace-nowrap transition-colors hover:bg-[#F4F3EF] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
                    >
                      {copiedId === 'group-summary-copy' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                          <span className="text-[#15803D] dark:text-[#22C55E]">Copied ✓</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#57534E]" aria-hidden="true" />
                          <span>Copy Hisab</span>
                        </>
                      )}
                    </button>

                    <a
                      href={groupSummaryWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[7px] bg-[#15803D] px-3 py-1 text-[13px] font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>Share on WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>

              {ledger.hasCustomSumMismatch && (
                <div
                  role="alert"
                  className="mb-3 flex items-center gap-2 rounded-[8px] border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-sm font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    One or more items in Exact ₹ or % mode do not add up to the bill total yet. Adjust the inputs above so remaining equals ₹0.
                  </span>
                </div>
              )}

              {ledger.settlements.length > 0 ? (
                <ul className="space-y-2.5">
                  {ledger.settlements.map((row) => {
                    const typeMeta = getTypeLabel(row.type);
                    const currentUpi = upiInputs[row.id] ?? row.upi_id ?? '';
                    const trimmedUpi = currentUpi.trim();
                    const hasValidUpi = isValidUpiHandle(trimmedUpi);
                    const isMissingHint = missingUpiHintId === row.id && !hasValidUpi;
                    const upiUri = hasValidUpi
                      ? buildUpiIntentUri({
                          upiId: trimmedUpi,
                          receiverName: row.payee,
                          amount: row.amount,
                          note: row.note || 'Chat2Action Split',
                        })
                      : '';
                    const waReminderUrl = buildWhatsAppPaymentReminderUrl({
                      debtor: row.payer,
                      creditor: row.payee,
                      amount: row.amount,
                      upiId: hasValidUpi ? trimmedUpi : null,
                      note: row.note || 'Chat2Action Split',
                      upiUri: upiUri || undefined,
                    });

                    return (
                      <li
                        key={row.id}
                        className={`space-y-2.5 rounded-[8px] border px-3.5 py-3 transition-colors ${
                          row.settled
                            ? 'border-[#D3E5D7] bg-[#F2F8F3]/70 dark:border-[#22C55E]/30 dark:bg-[#14532D]/20'
                            : 'border-[#E4E2DD] bg-[#F7F6F2] dark:border-[#2E2C29] dark:bg-[#141413]'
                        }`}
                      >
                        {/* Top Settlement Row: Sender → Receiver | Right-Aligned ₹ Total */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-1.5 text-[15px] sm:text-base font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                                <span className={row.settled ? 'text-[#78716C] line-through' : ''}>
                                  {row.payer}
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 text-[#78716C] dark:text-[#A8A29E]" aria-hidden="true" />
                                <span className={row.settled ? 'text-[#78716C] line-through' : ''}>
                                  {row.payee}
                                </span>
                              </div>

                              <span
                                className={`font-mono text-base sm:text-lg font-bold text-[#15803D] tabular-nums dark:text-[#22C55E] ${
                                  row.settled ? 'line-through opacity-55' : ''
                                }`}
                              >
                                {formatInrAmount(row.amount)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 font-mono text-xs font-medium whitespace-nowrap ${typeMeta.classes}`}
                              >
                                {typeMeta.label}
                              </span>
                              <span className="text-[13px] text-[#78716C] dark:text-[#A8A29E]">
                                {row.note}
                              </span>
                            </div>
                          </div>

                          <div className="no-print flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  `amt-${row.id}`,
                                  row.amount.toFixed(2),
                                  'Settlement amount copied!',
                                )
                              }
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1 text-[13px] font-medium text-[#18181B] whitespace-nowrap transition-colors hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                            >
                              {copiedId === `amt-${row.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                                  <span className="text-[#15803D] dark:text-[#22C55E]">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5 text-[#78716C]" aria-hidden="true" />
                                  <span>Copy ₹</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRowSettlementToggle(row)}
                              aria-pressed={row.settled}
                              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                                row.settled
                                  ? 'border-[#15803D]/35 bg-[#DCFCE7]/70 text-[#15803D] dark:border-[#22C55E]/40 dark:bg-[#14532D]/50 dark:text-[#22C55E]'
                                  : 'border-[#E5E2DC] bg-white text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{row.settled ? 'Settled' : 'Settle'}</span>
                            </button>
                          </div>
                        </div>

                        {/* Inline Receiver UPI ID + Dual Action Buttons */}
                        <div className="no-print flex flex-col gap-2 lg:flex-row lg:items-center">
                          <div className="relative flex-1">
                            <label htmlFor={`upi-input-${row.id}`} className="sr-only">
                              Receiver UPI ID for {row.payee}
                            </label>
                            <input
                              ref={(el) => {
                                inputRefs.current[row.id] = el;
                              }}
                              id={`upi-input-${row.id}`}
                              type="text"
                              maxLength={80}
                              value={currentUpi}
                              onChange={(e) => {
                                const val = e.target.value;
                                setUpiInputs((prev) => ({ ...prev, [row.id]: val }));
                                setManualUpiEdited((prev) => ({ ...prev, [row.id]: true }));
                                if (missingUpiHintId === row.id) {
                                  setMissingUpiHintId(null);
                                }
                              }}
                              placeholder="Enter receiver's UPI ID (e.g. rahul@okicici)"
                              aria-invalid={isMissingHint}
                              className={`min-h-[40px] w-full rounded-lg border bg-white px-3 py-1.5 font-mono text-[15px] text-[#18181B] placeholder:font-sans placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 dark:bg-[#1E1D1B] dark:text-[#F4F3EF] dark:placeholder:text-[#71717A] ${
                                isMissingHint
                                  ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-600'
                                  : 'border-[#E5E2DC] focus:border-[#15803D] focus:ring-[#15803D]/15 dark:border-[#2E2C29] dark:focus:border-[#22C55E]'
                              }`}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openQrForRow(row, true)}
                              className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-[13px] font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.06)] transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:flex-initial"
                            >
                              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Pay via UPI App</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openQrForRow(row, false)}
                              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 text-[13px] font-semibold text-[#18181B] whitespace-nowrap transition-colors hover:border-[#15803D]/40 hover:bg-[#DCFCE7]/40 hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF] dark:hover:border-[#22C55E]/40 dark:hover:text-[#22C55E]"
                            >
                              <QrCode className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                              <span>Show QR</span>
                            </button>

                            <a
                              href={waReminderUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Share reminder on WhatsApp to ${row.payer}`}
                              title="Share Reminder on WhatsApp"
                              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg bg-[#15803D] px-2.5 py-2 text-white shadow-[0_1px_2px_rgba(24,24,27,0.06)] transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
                            >
                              <WhatsAppIcon className="h-4 w-4 shrink-0" />
                            </a>
                          </div>
                        </div>

                        {hasValidUpi && !row.upi_verified_in_source && !manualUpiEdited[row.id] && (
                          <p className="flex items-center gap-1.5 text-[13px] font-medium text-amber-700 dark:text-amber-300">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Verify UPI ID — not matched verbatim in the original chat text.</span>
                          </p>
                        )}

                        {isMissingHint && (
                          <p
                            role="alert"
                            className="flex items-center gap-1.5 text-sm font-medium text-red-700 dark:text-red-400"
                          >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Enter receiver&apos;s UPI ID (e.g., name@upi) to pay or generate QR</span>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-lg border border-[#15803D]/25 bg-[#DCFCE7]/40 px-4 py-3 text-[15px] font-medium text-[#15803D] dark:border-[#22C55E]/30 dark:bg-[#14532D]/30 dark:text-[#22C55E]">
                  All expenses are already balanced — zero pending settlements!
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-7 text-center">
            <p className="max-w-md text-[15px] leading-[1.6] text-[#57534E] dark:text-[#A8A29E]">
              Any ₹ expenses, group splits, exclusions, or UPI IDs detected in your chat will appear here with automatic fair-share math and 1-tap UPI QR links.
            </p>
            <div className="no-print flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleOpenAddExpense}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-4 py-2 text-sm font-semibold text-[#18181B] transition-colors hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>+ Add Manual Expense</span>
              </button>

              {onLoadSampleSplit && (
                <button
                  type="button"
                  onClick={onLoadSampleSplit}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#15803D]/30 bg-[#DCFCE7]/60 px-4 py-2 text-sm font-semibold text-[#15803D] transition-colors hover:bg-[#DCFCE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#22C55E]/35 dark:bg-[#14532D]/40 dark:text-[#22C55E]"
                >
                  <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Test with Sample Split</span>
                </button>
              )}
            </div>

            {isAddExpenseOpen && (
              <form
                onSubmit={handleSubmitManualExpense}
                className="no-print mt-2 w-full max-w-xl space-y-2.5 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-3.5 text-left dark:border-[#2E2C29] dark:bg-[#141413]"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    maxLength={120}
                    value={newExpDesc}
                    onChange={(e) => {
                      setNewExpDesc(e.target.value);
                      if (expenseFormError) setExpenseFormError(null);
                    }}
                    placeholder="Item (e.g. Cab)"
                    aria-label="Expense item description"
                    className="min-h-[40px] rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-[15px] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max="10000000"
                    value={newExpAmount}
                    onChange={(e) => {
                      setNewExpAmount(e.target.value);
                      if (expenseFormError) setExpenseFormError(null);
                    }}
                    placeholder="Amount in ₹"
                    aria-label="Expense amount in INR"
                    className="min-h-[40px] rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 font-mono text-[15px] text-[#18181B] placeholder:font-sans focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    value={newExpPaidBy}
                    onChange={(e) => setNewExpPaidBy(e.target.value)}
                    placeholder="Paid by (e.g. Rahul)"
                    aria-label="Who paid this expense"
                    className="min-h-[40px] rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-[15px] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                  />
                </div>
                {expenseFormError && (
                  <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
                    {expenseFormError}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setExpenseFormError(null);
                      setIsAddExpenseOpen(false);
                    }}
                    className="min-h-[36px] cursor-pointer rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-1 text-sm font-medium text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[36px] cursor-pointer rounded-lg bg-[#15803D] px-4 py-1 text-sm font-semibold text-white transition-colors hover:bg-[#166534]"
                  >
                    Save Expense
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>

      {/* Scan & Pay UPI QR Modal */}
      <AccessibleDialog
        isOpen={Boolean(qrModal)}
        onClose={() => setQrModal(null)}
        ariaLabelledBy="upi-qr-modal-title"
        panelClassName="relative w-full max-w-md overflow-hidden rounded-[10px] border border-[#E5E2DC] bg-white shadow-2xl dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
      >
        {qrModal && (
          <>
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-[#FAF9F6] px-5 py-4 dark:border-[#2E2C29] dark:bg-[#141413]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#15803D] text-white">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3
                    id="upi-qr-modal-title"
                    className="text-base font-bold text-[#18181B] dark:text-[#F4F3EF]"
                  >
                    Scan &amp; Pay via UPI
                  </h3>
                  <p className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">
                    Works with GPay, PhonePe, Paytm, BHIM &amp; CRED
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setQrModal(null)}
                aria-label="Close UPI QR modal"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#E5E2DC]/50 hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-4 p-5 text-center">
              {qrModal.triggeredMobileIntent && (
                <p className="rounded-lg border border-[#15803D]/25 bg-[#DCFCE7]/60 px-3 py-2 text-[13px] font-medium text-[#15803D] dark:border-[#22C55E]/30 dark:bg-[#14532D]/40 dark:text-[#22C55E]">
                  Launched your UPI app. If your browser blocked the prompt, scan or copy the link below.
                </p>
              )}

              <div className="mx-auto inline-flex rounded-[10px] border border-[#E5E2DC] bg-white p-3.5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
                <QRCodeSVG
                  value={qrModal.upiUri}
                  size={200}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#18181B"
                />
              </div>

              <div className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-3.5 text-left dark:border-[#2E2C29] dark:bg-[#141413]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[13px] font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Paying to {qrModal.payee} (from {qrModal.payer})
                    </span>
                    <span className="font-mono text-sm font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                      {qrModal.upiId}
                    </span>
                  </div>
                  <span className="font-mono text-lg font-bold text-[#15803D] tabular-nums dark:text-[#22C55E]">
                    {formatInrAmount(qrModal.amount)}
                  </span>
                </div>
                <p className="mt-1.5 text-[13px] text-[#57534E] dark:text-[#A8A29E]">
                  Note: <span className="font-medium">{qrModal.note}</span>
                </p>
              </div>

              <p className="rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2 text-left text-[13px] leading-relaxed font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
                {!qrModal.upiVerifiedInSource
                  ? 'Warning: This UPI ID was inferred rather than matched verbatim in your text. '
                  : ''}
                Double-check the recipient&apos;s banking name and ₹ amount inside GPay/PhonePe before entering your UPI PIN.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy('modal-upi-uri', qrModal.upiUri, 'UPI payment link copied!')
                  }
                  className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2 text-sm font-semibold text-[#18181B] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
                >
                  {copiedId === 'modal-upi-uri' ? (
                    <>
                      <Check className="h-4 w-4 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                      <span className="text-[#15803D] dark:text-[#22C55E]">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[#78716C]" aria-hidden="true" />
                      <span>Copy UPI Link</span>
                    </>
                  )}
                </button>

                <a
                  href={buildWhatsAppPaymentReminderUrl({
                    debtor: qrModal.payer,
                    creditor: qrModal.payee,
                    amount: qrModal.amount,
                    upiId: qrModal.upiId,
                    note: qrModal.note,
                    upiUri: qrModal.upiUri,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(24,24,27,0.06)] transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                  <span>Send Payment Link to WhatsApp</span>
                </a>
              </div>
            </div>
          </>
        )}
      </AccessibleDialog>
    </>
  );
}
