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
          'border-emerald-200 bg-emerald-50 text-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#10B981] rose:border-rose-200 rose:bg-rose-50 rose:text-[#E11D48]',
      };
    case 'advance':
      return {
        label: 'Advance',
        classes:
          'border-amber-200 bg-amber-50 text-[#D97706] dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300',
      };
    case 'reimbursement':
      return {
        label: 'Reimburse',
        classes:
          'border-indigo-200 bg-indigo-50 text-[#4F46E5] dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300',
      };
    case 'direct_bill':
    default:
      return {
        label: 'Bill',
        classes:
          'border-amber-200 bg-amber-50 text-[#D97706] dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300',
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
  const [localSettledMap, setLocalSettledMap] = useState<Record<string, boolean>>({});
  const [missingUpiHintId, setMissingUpiHintId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrModal, setQrModal] = useState<UpiQrModalState | null>(null);

  // "+ Add Person" inline form state
  const [isAddPersonOpen, setIsAddPersonOpen] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonUpi, setNewPersonUpi] = useState('');

  // "+ Add Manual Expense" inline form state
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [newExpDesc, setNewExpDesc] = useState('');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [newExpPaidBy, setNewExpPaidBy] = useState('');
  const [newExpIncluded, setNewExpIncluded] = useState<string[]>([]);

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
    setMissingUpiHintId(null);
    setQrModal(null);
    setIsAddPersonOpen(false);
    setIsAddExpenseOpen(false);
    // Reset transient modal/hint states only when a brand-new expense extraction arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [khata.settlement_summary]);

  useEffect(() => {
    if (!qrModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQrModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [qrModal]);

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

    setQrModal({
      settlementId: row.id,
      payer: row.payer,
      payee: row.payee,
      amount: row.amount,
      upiId: rawUpi,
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
    setIsAddExpenseOpen((prev) => !prev);
  };

  const handleSubmitManualExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDesc = newExpDesc.trim();
    const parsedAmount = Number(newExpAmount.replace(/[₹,\s]/g, ''));
    const cleanPayer = newExpPaidBy.trim() || ledger.participantsAll[0] || 'You';
    if (!cleanDesc) {
      onShowToast?.('Enter an item description (e.g. Auto Rickshaw or Dinner).');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      onShowToast?.('Enter a valid amount greater than ₹0.');
      return;
    }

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
    setIsAddExpenseOpen(false);
    onShowToast?.(`Added "${cleanDesc}" (₹${newItem.amount}) to Khata!`);
  };

  const handleSubmitAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newPersonName.trim();
    const cleanUpi = newPersonUpi.trim();
    if (!cleanName) {
      onShowToast?.('Enter a name to add to the group.');
      return;
    }
    if (cleanUpi && !isValidUpiHandle(cleanUpi)) {
      onShowToast?.('Enter a valid UPI ID (e.g. name@okicici) or leave it blank.');
      return;
    }

    const alreadyExists = ledger.participantsAll.some(
      (p) => normalizePersonKey(p) === normalizePersonKey(cleanName),
    );
    const nextParticipantsAll = alreadyExists
      ? ledger.participantsAll
      : [...ledger.participantsAll, cleanName];

    const nextContacts = [...(effectiveKhata.upi_contacts ?? [])];
    if (cleanUpi) {
      const idx = nextContacts.findIndex(
        (c) => normalizePersonKey(c.name) === normalizePersonKey(cleanName),
      );
      if (idx !== -1) {
        nextContacts[idx] = { ...nextContacts[idx], upi_id: cleanUpi };
      } else {
        nextContacts.push({ name: cleanName, upi_id: cleanUpi, phone: null });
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
    });

    setNewPersonName('');
    setNewPersonUpi('');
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
        aria-label="Khata and Split Settlement"
        className={`scroll-mt-20 scroll-mb-28 flex h-full flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-200 hover:shadow-md dark:bg-[#111827] rose:bg-white ${
          isHighlighted
            ? 'border-[#059669] ring-2 ring-[#25D366]/70 shadow-[0_0_0_4px_rgba(37,211,102,0.16)] dark:border-[#10B981] rose:border-[#E11D48] rose:ring-[#E11D48]/35'
            : 'border-[#E2E8F0] dark:border-[#1E293B] rose:border-[#FECDD3]'
        }`}
      >
        {/* Header */}
        <div className="border-b border-slate-100 bg-gradient-to-br from-emerald-50/65 via-white to-indigo-50/40 px-5 py-4 transition-colors duration-200 dark:border-[#1E293B] dark:from-emerald-950/30 dark:via-[#111827] dark:to-indigo-950/25 rose:border-[#FECDD3]/70 rose:from-rose-50/85 rose:via-white rose:to-amber-50/40">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  hasAnyKhataData
                    ? 'bg-[#128C7E] text-white shadow-xs dark:bg-[#059669] rose:bg-[#E11D48]'
                    : 'bg-slate-100 text-[#475569] dark:bg-[#090D16] dark:text-[#94A3B8] rose:bg-rose-100/70 rose:text-[#645359]'
                }`}
              >
                <IndianRupee className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-[#0F172A] sm:text-lg dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                  Khata &amp; Split Settlement
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                  Item-level exclusions, unequal splits, minimum UPI transfers &amp; QR
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onLoadSampleSplit && (
                <button
                  type="button"
                  onClick={onLoadSampleSplit}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#128C7E] whitespace-nowrap shadow-2xs transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] dark:border-emerald-800 dark:bg-[#090D16] dark:text-[#25D366] dark:hover:bg-emerald-950/60 rose:border-[#FECDD3] rose:bg-white rose:text-[#E11D48] rose:hover:bg-rose-50"
                >
                  <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Test with Sample Split</span>
                </button>
              )}

              {hasAnyKhataData ? (
                <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-white">
                  <div>
                    <span className="block text-[10px] font-semibold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8] rose:text-[#645359]">
                      Total Spend
                    </span>
                    <span className="font-mono text-sm font-bold text-[#059669] tabular-nums dark:text-[#25D366] rose:text-[#E11D48]">
                      {formatInrAmount(ledger.totalGroupSpendInr)}
                    </span>
                  </div>

                  {ledger.perPersonFairShareInr !== null && ledger.participantsAll.length > 1 && (
                    <>
                      <span className="h-6 w-px bg-slate-200 dark:bg-slate-700 rose:bg-rose-200" aria-hidden="true" />
                      <div>
                        <span className="block text-[10px] font-semibold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8] rose:text-[#645359]">
                          Fair Share ({ledger.participantsAll.length})
                        </span>
                        <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                          {formatInrAmount(ledger.perPersonFairShareInr)}/person
                        </span>
                      </div>
                    </>
                  )}

                  {ledger.hasUnequalSplitsOrExclusions && (
                    <>
                      <span className="h-6 w-px bg-slate-200 dark:bg-slate-700 rose:bg-rose-200" aria-hidden="true" />
                      <div>
                        <span className="block text-[10px] font-semibold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8] rose:text-[#645359]">
                          Split Mode
                        </span>
                        <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                          Custom / Itemized
                        </span>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <span className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[#475569] tabular-nums dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]">
                  ₹0
                </span>
              )}
            </div>
          </div>

          {effectiveKhata.settlement_summary ? (
            <p className="mt-2.5 text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              {effectiveKhata.settlement_summary}
            </p>
          ) : !hasAnyKhataData ? (
            <p className="mt-2.5 text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              No expenses, splits, vendor advances, or UPI requests were detected in this chat.
            </p>
          ) : null}
        </div>

        {/* Main Content */}
        {hasAnyKhataData || ledger.participantsAll.length > 0 ? (
          <div className="flex-1 divide-y divide-slate-100 dark:divide-[#1E293B] rose:divide-[#FECDD3]/60">
            {/* 1. Interactive Expense Breakdown Section */}
            <div className="px-5 py-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-semibold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8] rose:text-[#645359]">
                    Expense Breakdown ({ledger.normalizedExpenses.length}{' '}
                    {ledger.normalizedExpenses.length === 1 ? 'item' : 'items'})
                  </h3>
                  {ledger.participantsAll.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                      <span aria-hidden="true">·</span>
                      <Users className="h-3.5 w-3.5 shrink-0 text-[#128C7E] dark:text-[#25D366] rose:text-[#E11D48]" aria-hidden="true" />
                      <span>{ledger.participantsAll.join(', ')}</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddPersonOpen((prev) => !prev)}
                    aria-expanded={isAddPersonOpen}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50"
                  >
                    <UserPlus className="h-3.5 w-3.5 shrink-0 text-[#128C7E] dark:text-[#25D366] rose:text-[#E11D48]" aria-hidden="true" />
                    <span>+ Add Person</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenAddExpense}
                    aria-expanded={isAddExpenseOpen}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-xs font-semibold text-[#128C7E] whitespace-nowrap transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-[#25D366] dark:hover:bg-emerald-950 rose:border-[#FECDD3] rose:bg-rose-50 rose:text-[#E11D48] rose:hover:bg-rose-100"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>+ Add Manual Expense</span>
                  </button>
                </div>
              </div>

              {/* Inline "+ Add Person" Form */}
              {isAddPersonOpen && (
                <form
                  onSubmit={handleSubmitAddPerson}
                  className="mb-3 flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:flex-row sm:items-center dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60"
                >
                  <input
                    type="text"
                    value={newPersonName}
                    onChange={(e) => setNewPersonName(e.target.value)}
                    placeholder="Person name (e.g. Rohan)"
                    aria-label="Person name"
                    className="min-h-[38px] flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                  />
                  <input
                    type="text"
                    value={newPersonUpi}
                    onChange={(e) => setNewPersonUpi(e.target.value)}
                    placeholder="Optional UPI ID (e.g. rohan@ybl)"
                    aria-label="Optional UPI ID"
                    className="min-h-[38px] flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] placeholder:font-sans focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      className="min-h-[38px] cursor-pointer rounded-lg bg-[#128C7E] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#0E7468] dark:bg-[#059669] rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddPersonOpen(false)}
                      className="min-h-[38px] cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Inline "+ Add Manual Expense" Form */}
              {isAddExpenseOpen && (
                <form
                  onSubmit={handleSubmitManualExpense}
                  className="mb-3 space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/45 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/75"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={newExpDesc}
                      onChange={(e) => setNewExpDesc(e.target.value)}
                      placeholder="Item (e.g. Toll & Parking)"
                      aria-label="Expense item description"
                      className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={newExpAmount}
                      onChange={(e) => setNewExpAmount(e.target.value)}
                      placeholder="Amount in ₹ (e.g. 600)"
                      aria-label="Expense amount in INR"
                      className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] placeholder:font-sans focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                    />
                    {ledger.participantsAll.length > 0 ? (
                      <select
                        value={newExpPaidBy}
                        onChange={(e) => setNewExpPaidBy(e.target.value)}
                        aria-label="Who paid this expense"
                        className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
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
                        value={newExpPaidBy}
                        onChange={(e) => setNewExpPaidBy(e.target.value)}
                        placeholder="Paid by (e.g. Rahul)"
                        aria-label="Who paid this expense"
                        className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                      />
                    )}
                  </div>

                  {ledger.participantsAll.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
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
                            className={`inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              checked
                                ? 'border-emerald-300 bg-emerald-50 text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#25D366] rose:border-rose-300 rose:bg-rose-100 rose:text-[#E11D48]'
                                : 'border-dashed border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-[#111827] dark:text-slate-500'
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
                      className="min-h-[34px] cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#475569] hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="min-h-[34px] cursor-pointer rounded-lg bg-[#128C7E] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#0E7468] dark:bg-[#059669] rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
                    >
                      Save Expense
                    </button>
                  </div>
                </form>
              )}

              {/* Interactive Expense Rows */}
              {ledger.expenseBreakdowns.length > 0 ? (
                <div className="divide-y divide-slate-100 rounded-xl border border-[#E2E8F0] bg-white dark:divide-[#1E293B] dark:border-[#1E293B] dark:bg-[#111827] rose:divide-[#FECDD3]/60 rose:border-[#FECDD3] rose:bg-white">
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
                        {/* Row Header: Item, Paid By, Amount, Split Mode Selector */}
                        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                                {item.description}
                              </span>
                              <span className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                                Paid by <strong className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">{item.paid_by}</strong>
                              </span>
                              {excludedParticipants.length > 0 && (
                                <span className="text-xs font-medium text-[#D97706] dark:text-amber-300 rose:text-[#E11D48]">
                                  · Excluded: {excludedParticipants.join(', ')}
                                  {item.excluded_reason ? ` (${item.excluded_reason})` : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            {/* Split Mode Selector per Item */}
                            <div
                              role="group"
                              aria-label={`Split mode for ${item.description}`}
                              className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-[#090D16] rose:bg-rose-100/70"
                            >
                              {(
                                [
                                  { value: 'equal', label: 'Equal' },
                                  { value: 'custom_amounts', label: 'Exact ₹' },
                                  { value: 'shares', label: 'Shares/Units' },
                                ] as Array<{ value: ExpenseSplitType; label: string }>
                              ).map((opt) => {
                                const isActive = item.split_type === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => handleChangeSplitType(breakdown, opt.value)}
                                    aria-pressed={isActive}
                                    className={`min-h-[30px] cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                                      isActive
                                        ? 'bg-white text-[#0F172A] shadow-2xs dark:bg-[#1E293B] dark:text-[#F8FAFC] rose:bg-white rose:text-[#E11D48]'
                                        : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>

                            {item.split_type === 'percentages' && (
                              <span className="text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-300">
                                % Mode
                              </span>
                            )}

                            <span className="font-mono text-base font-bold text-[#059669] tabular-nums dark:text-[#25D366] rose:text-[#E11D48]">
                              {formatInrAmount(item.amount)}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(item.id)}
                              aria-label={`Remove ${item.description}`}
                              title="Remove expense"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-[#E11D48] dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {/* Interactive Participant Pill Toggles */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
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
                                  className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] ${
                                    isIncluded
                                      ? 'border-emerald-300 bg-emerald-50/90 text-[#059669] hover:bg-emerald-100/80 dark:border-emerald-800 dark:bg-emerald-950/55 dark:text-[#25D366] rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48]'
                                      : 'border-dashed border-slate-300 bg-slate-50/70 text-[#475569] opacity-75 hover:opacity-100 dark:border-slate-700 dark:bg-[#090D16] dark:text-[#94A3B8]'
                                  }`}
                                >
                                  <span aria-hidden="true" className="font-bold">
                                    {isIncluded ? '✓' : '✕'}
                                  </span>
                                  <span className={!isIncluded ? 'line-through' : ''}>{person}</span>
                                  {isIncluded && item.split_type === 'equal' && (
                                    <span className="font-mono text-[11px] opacity-80 tabular-nums">
                                      ({formatInrAmount(perPersonShareInr[person] ?? equalSharePreview)})
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {item.split_type === 'equal' && (
                            <span className="font-mono text-xs font-medium text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                              {formatInrAmount(equalSharePreview)}/person ({activeCount} included)
                            </span>
                          )}
                        </div>

                        {/* Inline Exact ₹ Inputs */}
                        {item.split_type === 'custom_amounts' && (
                          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/55">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              {item.included_participants.map((person) => (
                                <label
                                  key={person}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
                                >
                                  <span className="truncate font-medium text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                                    {person}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">₹</span>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={item.custom_shares?.[person] ?? ''}
                                      onChange={(e) =>
                                        handleCustomShareChange(item, person, e.target.value)
                                      }
                                      aria-label={`Exact rupee share for ${person} on ${item.description}`}
                                      className="w-20 rounded-md border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums focus:border-[#128C7E] focus:outline-none dark:border-slate-700 dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3]"
                                    />
                                  </div>
                                </label>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              {Math.abs(remainingToAssignInr) <= 0.01 ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#059669] dark:text-[#25D366]">
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Remaining to assign: ₹0</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#E11D48] dark:text-rose-400">
                                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>
                                    {remainingToAssignInr > 0
                                      ? `Remaining to assign: ${formatInrAmount(remainingToAssignInr)}`
                                      : `Over-assigned by ${formatInrAmount(Math.abs(remainingToAssignInr))}`}
                                  </span>
                                </span>
                              )}
                              <span className="font-mono text-[11px] text-[#475569] tabular-nums dark:text-[#94A3B8]">
                                Assigned {formatInrAmount(breakdown.assignedTotalInr)} / {formatInrAmount(item.amount)}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Inline Shares / Units Multipliers */}
                        {item.split_type === 'shares' && (
                          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/55">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              {item.included_participants.map((person) => {
                                const currentUnits = item.custom_shares?.[person] ?? 1;
                                const computedRs = perPersonShareInr[person] ?? 0;
                                return (
                                  <div
                                    key={person}
                                    className="flex flex-col gap-1.5 rounded-lg border border-[#E2E8F0] bg-white p-2 text-xs dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="truncate font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                                        {person}
                                      </span>
                                      <span className="font-mono text-[11px] font-bold text-[#059669] tabular-nums dark:text-[#25D366] rose:text-[#E11D48]">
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
                                            className={`cursor-pointer rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                                              Math.abs(currentUnits - preset) < 0.01
                                                ? 'border-emerald-300 bg-emerald-50 text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#25D366] rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48]'
                                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] dark:border-slate-700 dark:bg-[#090D16] dark:text-[#94A3B8]'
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
                                        className="w-14 rounded-md border border-slate-200 bg-[#F8FAFC] px-1.5 py-0.5 text-right font-mono text-[11px] font-semibold text-[#0F172A] tabular-nums focus:border-[#128C7E] focus:outline-none dark:border-slate-700 dark:bg-[#090D16] dark:text-[#F8FAFC]"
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
                          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/55">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              {item.included_participants.map((person) => (
                                <label
                                  key={person}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
                                >
                                  <span className="truncate font-medium text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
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
                                      className="w-16 rounded-md border border-slate-200 bg-[#F8FAFC] px-1.5 py-1 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums focus:border-[#128C7E] focus:outline-none dark:border-slate-700 dark:bg-[#090D16] dark:text-[#F8FAFC]"
                                    />
                                    <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">%</span>
                                  </div>
                                </label>
                              ))}
                            </div>
                            <p className="font-mono text-[11px] font-medium text-[#475569] tabular-nums dark:text-[#94A3B8]">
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
                <p className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC]/60 px-4 py-3 text-xs text-[#475569] dark:border-[#1E293B] dark:bg-[#090D16]/60 dark:text-[#94A3B8]">
                  No itemized bills yet — click <strong>+ Add Manual Expense</strong> above to start splitting.
                </p>
              )}

              {/* Per-Person Paid vs Fair Share Summary Strip */}
              {ledger.personSummaries.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ledger.personSummaries.map((person) => (
                    <div
                      key={person.name}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/75 px-3 py-2 dark:border-[#1E293B] dark:bg-[#090D16]/75 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/55"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                          {person.name}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-bold tabular-nums ${
                            person.netBalanceInr > 0.01
                              ? 'text-[#059669] dark:text-[#25D366]'
                              : person.netBalanceInr < -0.01
                                ? 'text-[#E11D48] dark:text-rose-400'
                                : 'text-[#475569] dark:text-[#94A3B8]'
                          }`}
                        >
                          {person.netBalanceInr > 0.01
                            ? `+${formatInrAmount(person.netBalanceInr)}`
                            : person.netBalanceInr < -0.01
                              ? `-${formatInrAmount(Math.abs(person.netBalanceInr))}`
                              : '₹0'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                        <span>Share: {formatInrAmount(person.totalFairShareInr)}</span>
                        <span>Paid: {formatInrAmount(person.totalPaidInr)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Who Pays Whom (Minimum-Transaction Settlements) */}
            <div className="px-5 py-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-semibold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8] rose:text-[#645359]">
                    Who Pays Whom
                  </h3>
                  <span className="text-[11px] font-medium text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                    · {ledger.settlements.length}{' '}
                    {ledger.settlements.length === 1 ? 'transfer' : 'transfers'} needed
                  </span>
                </div>

                {hasAnyKhataData && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          'group-summary-copy',
                          groupSummaryText,
                          'Exclusion-aware Khata summary copied!',
                        )
                      }
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50"
                    >
                      {copiedId === 'group-summary-copy' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#059669] dark:text-[#25D366] rose:text-[#E11D48]" aria-hidden="true" />
                          <span className="text-[#059669] dark:text-[#25D366] rose:text-[#E11D48]">Summary Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>Copy Split Summary</span>
                        </>
                      )}
                    </button>

                    <a
                      href={groupSummaryWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-1 text-xs font-bold text-slate-950 whitespace-nowrap shadow-2xs transition-all hover:bg-[#1EBE5D] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>Share Full Summary on WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>

              {ledger.hasCustomSumMismatch && (
                <div
                  role="alert"
                  className="mb-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs font-medium text-[#D97706] dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    One or more items in Exact ₹ or % mode do not add up to the bill total yet. Adjust the inputs above so remaining equals ₹0.
                  </span>
                </div>
              )}

              {ledger.settlements.length > 0 ? (
                <ul className="space-y-3">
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
                        className={`space-y-3 rounded-xl border p-3.5 transition-colors ${
                          row.settled
                            ? 'border-emerald-200/80 bg-emerald-50/35 dark:border-emerald-900/50 dark:bg-emerald-950/20 rose:border-rose-200 rose:bg-rose-50/40'
                            : 'border-[#E2E8F0] bg-[#F8FAFC]/65 dark:border-[#1E293B] dark:bg-[#090D16]/65 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/45'
                        }`}
                      >
                        {/* Top Settlement Row: [Debtor] -> pays -> [Creditor] : ₹[Amount] */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                              <span className={row.settled ? 'line-through opacity-60' : ''}>
                                {row.payer}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                                <ArrowRight className="h-3.5 w-3.5 text-[#128C7E] dark:text-[#25D366] rose:text-[#E11D48]" aria-hidden="true" />
                                <span>pays</span>
                                <ArrowRight className="h-3.5 w-3.5 text-[#128C7E] dark:text-[#25D366] rose:text-[#E11D48]" aria-hidden="true" />
                              </span>
                              <span className={row.settled ? 'line-through opacity-60' : ''}>
                                {row.payee}
                              </span>
                              <span className="text-[#475569] dark:text-[#94A3B8]" aria-hidden="true">
                                :
                              </span>
                              <span
                                className={`font-mono text-base font-bold text-[#059669] tabular-nums dark:text-[#25D366] rose:text-[#E11D48] ${
                                  row.settled ? 'line-through opacity-55' : ''
                                }`}
                              >
                                {formatInrAmount(row.amount)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${typeMeta.classes}`}
                              >
                                {typeMeta.label}
                              </span>
                              <span className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                                {row.note}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  `amt-${row.id}`,
                                  row.amount.toFixed(2),
                                  'Settlement amount copied!',
                                )
                              }
                              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] whitespace-nowrap transition-colors hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50"
                            >
                              {copiedId === `amt-${row.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#059669] dark:text-[#25D366] rose:text-[#E11D48]" aria-hidden="true" />
                                  <span className="text-[#059669] dark:text-[#25D366] rose:text-[#E11D48]">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                  <span>Copy ₹</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRowSettlementToggle(row)}
                              aria-pressed={row.settled}
                              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                                row.settled
                                  ? 'border-emerald-300 bg-emerald-50 text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#25D366] rose:border-rose-300 rose:bg-rose-100/80 rose:text-[#E11D48]'
                                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359] rose:hover:bg-rose-50'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{row.settled ? 'Settled' : 'Settle'}</span>
                            </button>
                          </div>
                        </div>

                        {/* Inline Receiver UPI ID + Dual Action Buttons */}
                        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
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
                              value={currentUpi}
                              onChange={(e) => {
                                const val = e.target.value;
                                setUpiInputs((prev) => ({ ...prev, [row.id]: val }));
                                if (missingUpiHintId === row.id) {
                                  setMissingUpiHintId(null);
                                }
                              }}
                              placeholder="Enter receiver's UPI ID (e.g. rahul@okicici)"
                              aria-invalid={isMissingHint}
                              className={`min-h-[40px] w-full rounded-xl border bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-[#111827] dark:text-[#F8FAFC] dark:placeholder:text-slate-500 rose:bg-white rose:text-[#1E1B1E] rose:placeholder:text-[#645359]/60 ${
                                isMissingHint
                                  ? 'border-rose-500 ring-2 ring-rose-500/20 focus:border-rose-600'
                                  : 'border-[#E2E8F0] focus:border-[#128C7E] focus:ring-[#25D366]/20 dark:border-[#1E293B] dark:focus:border-[#25D366] rose:border-[#FECDD3] rose:focus:border-[#E11D48] rose:focus:ring-[#E11D48]/15'
                              }`}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openQrForRow(row, true)}
                              className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#128C7E] px-3.5 py-2 text-xs font-bold text-white whitespace-nowrap shadow-xs transition-all hover:bg-[#0E7468] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] sm:flex-initial dark:bg-[#059669] dark:hover:bg-[#047857] rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
                            >
                              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Pay via UPI App</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openQrForRow(row, false)}
                              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-[#128C7E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:border-emerald-700 dark:hover:text-[#25D366] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50 rose:hover:text-[#E11D48]"
                            >
                              <QrCode className="h-3.5 w-3.5 shrink-0 text-[#128C7E] dark:text-[#25D366] rose:text-[#E11D48]" aria-hidden="true" />
                              <span>Show QR</span>
                            </button>

                            <a
                              href={waReminderUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Share reminder on WhatsApp to ${row.payer}`}
                              title="Share Reminder on WhatsApp"
                              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-[#25D366] px-2.5 py-2 text-slate-950 shadow-2xs transition-all hover:bg-[#1EBE5D] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
                            >
                              <WhatsAppIcon className="h-4 w-4 shrink-0" />
                            </a>
                          </div>
                        </div>

                        {isMissingHint && (
                          <p
                            role="alert"
                            className="flex items-center gap-1.5 text-xs font-medium text-[#E11D48] dark:text-rose-400"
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
                <p className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-4 py-3 text-xs font-medium text-[#059669] dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-[#25D366] rose:border-rose-200 rose:bg-rose-50/70 rose:text-[#E11D48]">
                  All expenses are already balanced — zero pending settlements!
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-7 text-center">
            <p className="max-w-md text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Any ₹ expenses, group splits, exclusions, or UPI IDs detected in your chat will appear here with automatic fair-share math and 1-tap UPI QR links.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleOpenAddExpense}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>+ Add Manual Expense</span>
              </button>

              {onLoadSampleSplit && (
                <button
                  type="button"
                  onClick={onLoadSampleSplit}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2 text-xs font-semibold text-[#128C7E] transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-[#25D366] rose:border-[#FECDD3] rose:bg-rose-50 rose:text-[#E11D48]"
                >
                  <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Test with Sample Split</span>
                </button>
              )}
            </div>

            {isAddExpenseOpen && (
              <form
                onSubmit={handleSubmitManualExpense}
                className="mt-2 w-full max-w-xl space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/45 p-3.5 text-left dark:border-emerald-900/50 dark:bg-emerald-950/20 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/75"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={newExpDesc}
                    onChange={(e) => setNewExpDesc(e.target.value)}
                    placeholder="Item (e.g. Cab)"
                    aria-label="Expense item description"
                    className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC]"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={newExpAmount}
                    onChange={(e) => setNewExpAmount(e.target.value)}
                    placeholder="Amount in ₹"
                    aria-label="Expense amount in INR"
                    className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] placeholder:font-sans focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC]"
                  />
                  <input
                    type="text"
                    value={newExpPaidBy}
                    onChange={(e) => setNewExpPaidBy(e.target.value)}
                    placeholder="Paid by (e.g. Rahul)"
                    aria-label="Who paid this expense"
                    className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#128C7E] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC]"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddExpenseOpen(false)}
                    className="min-h-[34px] cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#475569]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[34px] cursor-pointer rounded-lg bg-[#128C7E] px-3.5 py-1 text-xs font-semibold text-white"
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
      {qrModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upi-qr-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setQrModal(null)}
        >
          <div
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-emerald-50/70 to-white px-5 py-4 dark:border-[#1E293B] dark:from-emerald-950/35 dark:to-[#111827] rose:border-[#FECDD3]/70 rose:from-rose-50/80 rose:to-white">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#128C7E] text-white dark:bg-[#059669] rose:bg-[#E11D48]">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3
                    id="upi-qr-modal-title"
                    className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
                  >
                    Scan &amp; Pay via UPI
                  </h3>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                    Works with GPay, PhonePe, Paytm, BHIM &amp; CRED
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setQrModal(null)}
                aria-label="Close UPI QR modal"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#475569] transition-colors hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] dark:text-[#94A3B8] dark:hover:bg-slate-800 dark:hover:text-white rose:text-[#645359] rose:hover:bg-rose-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-4 p-5 text-center">
              {qrModal.triggeredMobileIntent && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] font-medium text-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-[#25D366] rose:border-rose-200 rose:bg-rose-50 rose:text-[#E11D48]">
                  Launched your UPI app. If your browser blocked the prompt, scan or copy the link below.
                </p>
              )}

              <div className="mx-auto inline-flex rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs">
                <QRCodeSVG
                  value={qrModal.upiUri}
                  size={200}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0f172a"
                />
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                      Paying to {qrModal.payee} (from {qrModal.payer})
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                      {qrModal.upiId}
                    </span>
                  </div>
                  <span className="font-mono text-lg font-bold text-[#059669] tabular-nums dark:text-[#25D366] rose:text-[#E11D48]">
                    {formatInrAmount(qrModal.amount)}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                  Note: <span className="font-medium">{qrModal.note}</span>
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy('modal-upi-uri', qrModal.upiUri, 'UPI payment link copied!')
                  }
                  className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50"
                >
                  {copiedId === 'modal-upi-uri' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#059669] dark:text-[#25D366] rose:text-[#E11D48]" aria-hidden="true" />
                      <span className="text-[#059669] dark:text-[#25D366] rose:text-[#E11D48]">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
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
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-bold text-slate-950 shadow-xs transition-all hover:bg-[#1EBE5D] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                  <span>Send Payment Link to WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
