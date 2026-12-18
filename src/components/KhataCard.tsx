import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  IndianRupee,
  Loader2,
  Plus,
  QrCode,
  Receipt,
  Share2,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  ExpenseSplitType,
  KhataExpenseItem,
  PaymentsAndKhata,
} from '../types';
import { AccessibleDialog } from './AccessibleDialog';
import { HisabReceiptSurface } from './HisabReceiptSurface';
import {
  canShareCardImageFiles,
  downloadCardElementAsPng,
  shareCardElementAsPng,
} from '../utils/exportCardImage';
import { copyToClipboard } from '../utils/exportTools';
import {
  renderQrSvgToPngBlob,
  shareUpiQrToWhatsApp,
  triggerPngBlobDownload,
} from '../utils/qrShare';
import {
  buildKhataWhatsAppGroupSummary,
  buildUpiIntentUri,
  buildWhatsAppPaymentReminderUrl,
  calculateKhataBalances,
  formatInrAmount,
  isValidUpiHandle,
  normalizePersonKey,
  type ComputedExpenseBreakdown,
  type ComputedSettlement,
} from '../utils/khataSplit';

const SAVED_UPI_STORAGE_KEY = 'chat2action_upi_id';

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

function readStoredUpiId(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(SAVED_UPI_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function writeStoredUpiId(value: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = value.trim();
    if (trimmed) {
      window.localStorage.setItem(SAVED_UPI_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(SAVED_UPI_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or restricted browsing errors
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
  onShowToast,
  isHighlighted = false,
}: KhataCardProps) {
  const [localKhata, setLocalKhata] = useState<PaymentsAndKhata>(khata);
  const [savedUpiId, setSavedUpiId] = useState<string>(() => readStoredUpiId());
  const [showGeneralQr, setShowGeneralQr] = useState<boolean>(true);
  const [localSettledMap, setLocalSettledMap] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrModal, setQrModal] = useState<UpiQrModalState | null>(null);
  const [generalShareNotice, setGeneralShareNotice] = useState<string | null>(null);
  const [modalShareNotice, setModalShareNotice] = useState<string | null>(null);
  const [receiptExportState, setReceiptExportState] = useState<'idle' | 'downloading' | 'sharing'>('idle');
  const [savedReceiptPng, setSavedReceiptPng] = useState(false);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);
  const [canNativeShareImage, setCanNativeShareImage] = useState(false);
  const generalQrWrapperRef = useRef<HTMLDivElement | null>(null);
  const modalQrWrapperRef = useRef<HTMLDivElement | null>(null);
  const hisabReceiptExportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCanNativeShareImage(canShareCardImageFiles());
  }, []);

  // "+ Add Person" inline form state (inside itemized breakdown)
  const [isAddPersonOpen, setIsAddPersonOpen] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonUpi, setNewPersonUpi] = useState('');
  const [personFormError, setPersonFormError] = useState<string | null>(null);

  // "+ Add Expense" 3-field inline drawer state
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [newExpDesc, setNewExpDesc] = useState('');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [newExpPaidBy, setNewExpPaidBy] = useState('');
  const [expenseFormError, setExpenseFormError] = useState<string | null>(null);
  const [amountDrafts, setAmountDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setLocalKhata(khata);
  }, [khata]);

  const effectiveKhata = onUpdateKhata ? khata : localKhata;

  const commitKhataChange = (nextKhata: PaymentsAndKhata) => {
    setLocalKhata(nextKhata);
    onUpdateKhata?.(nextKhata);
  };

  const ledger = useMemo(
    () => calculateKhataBalances(effectiveKhata, localSettledMap),
    [effectiveKhata, localSettledMap],
  );

  useEffect(() => {
    setLocalSettledMap({});
    setQrModal(null);
    setIsAddPersonOpen(false);
    setIsAddExpenseOpen(false);
    setPersonFormError(null);
    setExpenseFormError(null);
    setAmountDrafts({});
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

  const resolveEffectiveUpiForRow = (row: ComputedSettlement): string => {
    const rowUpi = (row.upi_id ?? '').trim();
    if (isValidUpiHandle(rowUpi)) return rowUpi;
    const personalUpi = savedUpiId.trim();
    if (isValidUpiHandle(personalUpi)) return personalUpi;
    return '';
  };

  const openQrForRow = (row: ComputedSettlement, triggerNativeUpi: boolean) => {
    const rawUpi = resolveEffectiveUpiForRow(row);
    if (!isValidUpiHandle(rawUpi)) {
      onShowToast?.('Add a valid UPI ID below to pay or generate a QR code.');
      return;
    }

    const upiUri = buildUpiIntentUri({
      upiId: rawUpi,
      receiverName: row.payee,
      amount: row.amount,
      note: 'Group Khata Settlement',
    });

    const isMobile = isMobileBrowser();
    if (triggerNativeUpi && isMobile) {
      triggerTopLevelUpiIntent(upiUri);
    }

    const isVerified = Boolean(row.upi_verified_in_source || rawUpi === savedUpiId.trim());

    setModalShareNotice(null);
    setQrModal({
      settlementId: row.id,
      payer: row.payer,
      payee: row.payee,
      amount: row.amount,
      upiId: rawUpi,
      upiVerifiedInSource: isVerified,
      note: 'Group Khata Settlement',
      upiUri,
      triggeredMobileIntent: triggerNativeUpi && isMobile,
    });
  };

  const trimmedSavedUpi = savedUpiId.trim();
  const hasValidSavedUpi = isValidUpiHandle(trimmedSavedUpi);
  const generalUpiUri = useMemo(() => {
    if (!hasValidSavedUpi) return '';
    return buildUpiIntentUri({
      upiId: trimmedSavedUpi,
      receiverName: 'Chat2Action Split',
    });
  }, [hasValidSavedUpi, trimmedSavedUpi]);

  const handleDownloadGeneralQr = async () => {
    if (!hasValidSavedUpi) return;
    const pngBlob = await renderQrSvgToPngBlob({
      containerEl: generalQrWrapperRef.current,
      upiId: trimmedSavedUpi,
    });
    if (pngBlob) {
      triggerPngBlobDownload(pngBlob, 'upi-khata-qr.png');
      onShowToast?.('UPI QR PNG downloaded — ready to share on WhatsApp!');
    }
  };

  const handleShareGeneralQr = async () => {
    if (!hasValidSavedUpi) return;
    const pngBlob = await renderQrSvgToPngBlob({
      containerEl: generalQrWrapperRef.current,
      upiId: trimmedSavedUpi,
    });
    if (!pngBlob) return;

    const result = await shareUpiQrToWhatsApp({
      pngBlob,
      captionText: `Scan to pay via UPI (${trimmedSavedUpi})`,
      fileName: 'upi-khata-qr.png',
      title: 'UPI Khata Settlement',
    });

    if (result === 'fallback_saved') {
      const msg = 'QR saved & caption copied — paste into WhatsApp!';
      setGeneralShareNotice(msg);
      onShowToast?.(msg);
      setTimeout(() => setGeneralShareNotice((prev) => (prev === msg ? null : prev)), 3500);
    }
  };

  const handleDownloadModalQr = async () => {
    if (!qrModal) return;
    const pngBlob = await renderQrSvgToPngBlob({
      containerEl: modalQrWrapperRef.current,
      upiId: qrModal.upiId,
      headline: `${formatInrAmount(qrModal.amount)} to ${qrModal.payee}`,
    });
    if (pngBlob) {
      triggerPngBlobDownload(pngBlob, 'upi-khata-qr.png');
      onShowToast?.('Settlement QR PNG downloaded — ready to share on WhatsApp!');
    }
  };

  const handleShareModalQr = async () => {
    if (!qrModal) return;
    const pngBlob = await renderQrSvgToPngBlob({
      containerEl: modalQrWrapperRef.current,
      upiId: qrModal.upiId,
      headline: `${formatInrAmount(qrModal.amount)} to ${qrModal.payee}`,
    });
    if (!pngBlob) return;

    const result = await shareUpiQrToWhatsApp({
      pngBlob,
      captionText: `Scan to pay ${formatInrAmount(qrModal.amount)} via UPI (${qrModal.upiId})`,
      fileName: 'upi-khata-qr.png',
      title: 'UPI Khata Settlement',
    });

    if (result === 'fallback_saved') {
      const msg = 'QR saved & caption copied — paste into WhatsApp!';
      setModalShareNotice(msg);
      onShowToast?.(msg);
      setTimeout(() => setModalShareNotice((prev) => (prev === msg ? null : prev)), 3500);
    }
  };

  const handleDownloadHisabReceiptPng = async () => {
    if (receiptExportState !== 'idle' || !hisabReceiptExportRef.current) return;
    setReceiptExportState('downloading');
    try {
      await downloadCardElementAsPng(
        hisabReceiptExportRef.current,
        'chat2action-hisab-receipt.png',
        { backgroundColor: '#FAF9F6', width: 380 },
      );
      setSavedReceiptPng(true);
      onShowToast?.('Hisab Receipt PNG downloaded!');
      window.setTimeout(() => setSavedReceiptPng(false), 2400);
    } catch {
      onShowToast?.('Unable to export Hisab Receipt PNG. Please try again.');
    } finally {
      setReceiptExportState('idle');
    }
  };

  const handleShareHisabReceiptPng = async () => {
    if (receiptExportState !== 'idle' || !hisabReceiptExportRef.current) return;
    setReceiptExportState('sharing');
    try {
      const outcome = await shareCardElementAsPng(
        hisabReceiptExportRef.current,
        'chat2action-hisab-receipt.png',
        'Chat2Action Summary',
        { backgroundColor: '#FAF9F6', width: 380 },
      );
      if (outcome === 'shared') {
        onShowToast?.('Hisab Receipt shared!');
      } else if (outcome === 'fallback_downloaded') {
        onShowToast?.('Hisab Receipt PNG downloaded — share directly on WhatsApp!');
      }
    } catch {
      onShowToast?.('Unable to share Hisab Receipt image. Please try again.');
    } finally {
      setReceiptExportState('idle');
    }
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
    } else if (item.split_type === 'custom_amounts' || item.split_type === 'percentages') {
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
      const basePct = Math.floor(10000 / count) / 100;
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

  const handleExpenseAmountChange = (expenseId: string, rawValue: string) => {
    setAmountDrafts((prev) => ({ ...prev, [expenseId]: rawValue }));
    const cleaned = rawValue.trim();
    if (cleaned === '') return;
    const numeric = Number(cleaned);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 10_000_000) return;
    const rounded = Math.round(numeric * 100) / 100;
    updateExpensesList((list) =>
      list.map((exp) =>
        exp.id === expenseId
          ? {
              ...exp,
              amount: rounded,
            }
          : exp,
      ),
    );
  };

  const handleExpenseAmountBlur = (expenseId: string) => {
    setAmountDrafts((prev) => {
      if (!(expenseId in prev)) return prev;
      const next = { ...prev };
      delete next[expenseId];
      return next;
    });
  };

  const handleDeleteExpense = (expenseId: string) => {
    updateExpensesList((list) => list.filter((exp) => exp.id !== expenseId));
    onShowToast?.('Expense removed.');
  };

  const handleOpenAddExpense = () => {
    setNewExpDesc('');
    setNewExpAmount('');
    setNewExpPaidBy(ledger.participantsAll[0] || '');
    setExpenseFormError(null);
    setIsAddExpenseOpen((prev) => !prev);
  };

  const handleSubmitManualExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDesc = newExpDesc.trim();
    const parsedAmount = Number(newExpAmount.replace(/[₹,\s]/g, ''));
    const cleanPayer = newExpPaidBy.trim() || ledger.participantsAll[0] || 'You';
    if (!cleanDesc) {
      setExpenseFormError('Enter what this expense was for (e.g. Cab to station).');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 10_000_000) {
      setExpenseFormError('Enter a valid amount between ₹1 and ₹1,00,00,000.');
      return;
    }
    setExpenseFormError(null);

    const updatedParticipants = Array.from(
      new Set([...ledger.participantsAll, cleanPayer]),
    );

    const newItem: KhataExpenseItem = {
      id: `exp-manual-${Date.now().toString(36)}`,
      description: cleanDesc,
      paid_by: cleanPayer,
      amount: Math.round(parsedAmount * 100) / 100,
      split_type: 'equal',
      included_participants: updatedParticipants,
      excluded_reason: null,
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
    setNewExpPaidBy('');
    setExpenseFormError(null);
    setIsAddExpenseOpen(false);
    onShowToast?.(`Added "${cleanDesc}" (${formatInrAmount(newItem.amount)}) and recalculated.`);
  };

  const handleSubmitAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newPersonName.trim();
    const cleanUpi = newPersonUpi.trim();
    if (!cleanName) {
      setPersonFormError('Enter a name to add to the group.');
      return;
    }
    if (cleanUpi && !isValidUpiHandle(cleanUpi)) {
      setPersonFormError('Enter a valid UPI ID (e.g. name@okicici) or leave it blank.');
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
    onShowToast?.(`${cleanName} added to group.`);
  };

  const hasAnyKhataData = ledger.hasExpenses || ledger.hasSettlements;
  const peopleCount = ledger.participantsAll.length || ledger.personSummaries.length;
  const transferCount = ledger.settlements.length;
  const showsSimplificationGain =
    ledger.naiveTransferCount > transferCount && transferCount > 0;

  const groupSummaryText = useMemo(
    () => buildKhataWhatsAppGroupSummary(ledger, {}, savedUpiId),
    [ledger, savedUpiId],
  );
  const groupSummaryWaUrl = `https://wa.me/?text=${encodeURIComponent(groupSummaryText)}`;

  const renderManualExpenseForm = () => (
    <form
      onSubmit={handleSubmitManualExpense}
      className="animate-panel-enter no-print space-y-2.5 rounded-[10px] border border-[#E4E2DD] bg-[#FAF9F6] p-3.5 dark:border-[#2E2C29] dark:bg-[#141413]"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label
            htmlFor="khata-exp-desc"
            className="mb-1 block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]"
          >
            What for?
          </label>
          <input
            id="khata-exp-desc"
            type="text"
            autoFocus
            maxLength={120}
            value={newExpDesc}
            onChange={(e) => {
              setNewExpDesc(e.target.value);
              if (expenseFormError) setExpenseFormError(null);
            }}
            placeholder="e.g., Cab to station"
            className="min-h-[40px] w-full rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 text-[16px] text-[#18181B] placeholder:text-[#A8A29E] focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="khata-exp-amt"
            className="mb-1 block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]"
          >
            Amount (₹)
          </label>
          <input
            id="khata-exp-amt"
            type="number"
            step="0.01"
            min="1"
            max="10000000"
            value={newExpAmount}
            onChange={(e) => {
              setNewExpAmount(e.target.value);
              if (expenseFormError) setExpenseFormError(null);
            }}
            placeholder="600"
            className="min-h-[40px] w-full rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 font-mono text-[16px] text-[#18181B] placeholder:font-sans placeholder:text-[#A8A29E] focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor="khata-exp-payer"
            className="mb-1 block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]"
          >
            Paid by
          </label>
          <input
            id="khata-exp-payer"
            type="text"
            maxLength={60}
            list="khata-participants-list"
            value={newExpPaidBy}
            onChange={(e) => setNewExpPaidBy(e.target.value)}
            placeholder={ledger.participantsAll[0] || 'e.g., Rahul'}
            className="min-h-[40px] w-full rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 text-[16px] text-[#18181B] placeholder:text-[#A8A29E] focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
          />
          {ledger.participantsAll.length > 0 && (
            <datalist id="khata-participants-list">
              {ledger.participantsAll.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          )}
        </div>
      </div>

      {expenseFormError && (
        <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
          {expenseFormError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setExpenseFormError(null);
            setIsAddExpenseOpen(false);
          }}
          className="min-h-[36px] cursor-pointer rounded-lg border border-[#E4E2DD] bg-white px-3.5 py-1 text-sm font-medium text-[#57534E] transition-colors hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="min-h-[36px] cursor-pointer rounded-lg bg-[#15803D] px-4 py-1 text-sm font-semibold text-white transition-colors hover:bg-[#166534]"
        >
          Add &amp; Recalculate
        </button>
      </div>
    </form>
  );

  return (
    <>
      <section
        id="khata-upi"
        aria-label="Khata and Splits"
        className={`scroll-mt-20 scroll-mb-28 overflow-hidden rounded-[12px] border bg-[#FFFFFF] shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-200 dark:bg-[#1E1D1B] ${
          isHighlighted
            ? 'border-[#15803D] ring-2 ring-[#15803D]/25 dark:border-[#22C55E] dark:ring-[#22C55E]/25'
            : 'border-[#E8E5DF] dark:border-[#2E2C29]'
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE4] px-5 py-4 dark:border-[#2E2C29]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#E8E5DF] bg-[#FAF9F6] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#22C55E]">
              <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                Khata &amp; Splits
              </h2>
              <p className="mt-0.5 text-[15px] leading-snug text-[#57534E] dark:text-[#A8A29E]">
                See who paid, who owes, and copy a ready UPI reminder.
              </p>
            </div>
          </div>

          {hasAnyKhataData && (
            <button
              type="button"
              onClick={handleOpenAddExpense}
              aria-expanded={isAddExpenseOpen}
              className="no-print inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#15803D]/25 bg-[#ECFDF3] px-3 py-1 text-[13px] font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:border-[#15803D]/40 hover:bg-[#DCFCE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-[#22C55E]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Add Expense</span>
            </button>
          )}
        </div>

        {/* Empty State: Sleek 1-Line Bar */}
        {!hasAnyKhataData ? (
          <div className="space-y-3 px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px] text-[#57534E] dark:text-[#A8A29E]">
                No expenses detected in this chat.
              </p>
              <button
                type="button"
                onClick={handleOpenAddExpense}
                aria-expanded={isAddExpenseOpen}
                className="no-print inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#15803D]/25 bg-[#ECFDF3] px-3 py-1 text-[13px] font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:border-[#15803D]/40 hover:bg-[#DCFCE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-[#22C55E]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Add Expense</span>
              </button>
            </div>
            {isAddExpenseOpen && renderManualExpenseForm()}
          </div>
        ) : (
          <div className="divide-y divide-[#ECEAE4] dark:divide-[#2E2C29]">
            {/* Inline Manual Add Expense Drawer (when opened from header) */}
            {isAddExpenseOpen && <div className="p-5">{renderManualExpenseForm()}</div>}

            {/* TIER 1: Top Hero Strip (Final Answer First) */}
            <div className="grid grid-cols-3 divide-x divide-[#ECEAE4] bg-[#FAF9F6] dark:divide-[#2E2C29] dark:bg-[#141413]">
              <div className="px-3 py-3 sm:px-5 sm:py-3.5">
                <span className="block font-mono text-xs font-medium uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                  Total Spent
                </span>
                <span className="mt-1 block font-mono text-base font-bold text-[#15803D] tabular-nums sm:text-xl dark:text-[#22C55E]">
                  {formatInrAmount(ledger.totalGroupSpendInr)}
                </span>
              </div>

              <div className="px-3 py-3 sm:px-5 sm:py-3.5">
                <span className="block font-mono text-xs font-medium uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                  People
                </span>
                <span className="mt-1 block font-mono text-base font-bold text-[#18181B] tabular-nums sm:text-xl dark:text-[#F4F3EF]">
                  {peopleCount}
                </span>
              </div>

              <div className="px-3 py-3 sm:px-5 sm:py-3.5">
                <span className="block font-mono text-xs font-medium uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                  Transfers Needed
                </span>
                <span className="mt-1 block font-mono text-base font-bold text-[#18181B] tabular-nums sm:text-xl dark:text-[#F4F3EF]">
                  {transferCount} {transferCount === 1 ? 'UPI payment' : 'UPI payments'}
                </span>
                {showsSimplificationGain && (
                  <span className="mt-0.5 block text-[11px] font-medium text-[#15803D] dark:text-[#22C55E]">
                    Only {transferCount} {transferCount === 1 ? 'payment' : 'payments'} instead of{' '}
                    {ledger.naiveTransferCount}
                  </span>
                )}
              </div>
            </div>

            {/* TIER 2: Primary Section — WHO PAYS WHOM */}
            <div className="space-y-4 px-5 py-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                  WHO PAYS WHOM
                </h3>
                {ledger.settlements.length > 0 && (
                  <span className="font-mono text-[13px] text-[#78716C] tabular-nums dark:text-[#A8A29E]">
                    {ledger.settlements.filter((s) => !s.settled).length} pending
                  </span>
                )}
              </div>

              {ledger.hasCustomSumMismatch && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-[8px] border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-sm font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Exact ₹ or % split values below don&apos;t add up to the bill total yet.
                  </span>
                </div>
              )}

              {ledger.settlements.length > 0 ? (
                <ul className="divide-y divide-[#F0EEE9] rounded-[10px] border border-[#E4E2DD] bg-[#FDFCFA] dark:divide-[#2E2C29] dark:border-[#2E2C29] dark:bg-[#141413]">
                  {ledger.settlements.map((row) => {
                    const effectiveUpi = resolveEffectiveUpiForRow(row);
                    const hasValidUpi = isValidUpiHandle(effectiveUpi);

                    return (
                      <li
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-2 text-[15px] font-semibold text-[#18181B] sm:text-base dark:text-[#F4F3EF]">
                          <span className={row.settled ? 'text-[#78716C] line-through' : ''}>
                            {row.payer}
                          </span>
                          <ArrowRight
                            className="h-4 w-4 shrink-0 text-[#78716C] dark:text-[#A8A29E]"
                            aria-hidden="true"
                          />
                          <span className={row.settled ? 'text-[#78716C] line-through' : ''}>
                            {row.payee}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span
                            className={`font-mono text-base font-bold text-[#15803D] tabular-nums sm:text-lg dark:text-[#22C55E] ${
                              row.settled ? 'line-through opacity-55' : ''
                            }`}
                          >
                            {formatInrAmount(row.amount)}
                          </span>

                          <div className="no-print flex flex-wrap items-center gap-1.5">
                            {hasValidUpi && (
                              <button
                                type="button"
                                onClick={() => openQrForRow(row, false)}
                                title={`Show UPI QR (${effectiveUpi})`}
                                aria-label={`Show UPI QR for ${row.payer} to ${row.payee}`}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-[#E4E2DD] bg-white px-2 text-xs font-semibold text-[#18181B] transition-colors hover:border-[#15803D]/40 hover:text-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF] dark:hover:text-[#22C55E]"
                              >
                                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>QR</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                const reminderMsg = `Hi ${row.payer}, please pay ${formatInrAmount(row.amount)} to ${row.payee}${
                                  effectiveUpi ? ` via UPI (${effectiveUpi})` : ''
                                } for Group Khata Settlement.`;
                                void handleCopy(
                                  `row-reminder-${row.id}`,
                                  reminderMsg,
                                  `Copied reminder for ${row.payer}!`,
                                );
                              }}
                              aria-label={`Copy reminder for ${row.payer} to pay ${row.payee}`}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-[#E4E2DD] bg-white px-2.5 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#15803D]/40 hover:text-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E] dark:hover:text-[#22C55E]"
                            >
                              {copiedId === `row-reminder-${row.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                                  <span className="text-[#15803D] dark:text-[#22C55E]">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Copy Reminder</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRowSettlementToggle(row)}
                              aria-pressed={row.settled}
                              className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border px-2.5 text-xs font-semibold transition-colors ${
                                row.settled
                                  ? 'border-[#15803D]/35 bg-[#ECFDF3] text-[#15803D] dark:border-[#22C55E]/40 dark:bg-[#14532D]/50 dark:text-[#22C55E]'
                                  : 'border-[#E4E2DD] bg-white text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{row.settled ? 'Settled' : 'Mark Paid'}</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-[8px] border border-[#15803D]/25 bg-[#ECFDF3]/60 px-4 py-3 text-[15px] font-medium text-[#15803D] dark:border-[#22C55E]/30 dark:bg-[#14532D]/25 dark:text-[#22C55E]">
                  All settled — nobody owes anything right now.
                </p>
              )}

              {/* Compact Optional UPI Input + Live Scannable QR + Copy Hisab for WhatsApp */}
              <div className="no-print space-y-3 pt-1">
                <div>
                  <label
                    htmlFor="khata-personal-upi-input"
                    className="mb-1.5 block text-[13px] font-medium text-[#57534E] dark:text-[#A8A29E]"
                  >
                    Add your UPI ID to include payment details in WhatsApp reminders
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="khata-personal-upi-input"
                      type="text"
                      maxLength={80}
                      value={savedUpiId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSavedUpiId(val);
                        writeStoredUpiId(val);
                        if (isValidUpiHandle(val)) {
                          setShowGeneralQr(true);
                        }
                      }}
                      placeholder="e.g. yourname@okicici (optional)"
                      className="min-h-[40px] min-w-0 w-full flex-1 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-3 py-1.5 font-mono text-[16px] text-[#18181B] placeholder:font-sans placeholder:text-[#A8A29E] focus:border-[#15803D] focus:bg-white focus:outline-none sm:w-auto sm:min-w-[200px] md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                    />
                    {hasValidSavedUpi && (
                      <button
                        type="button"
                        onClick={() => setShowGeneralQr((prev) => !prev)}
                        aria-expanded={showGeneralQr}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#15803D]/25 bg-[#ECFDF3] px-3.5 py-1.5 text-[13px] font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:border-[#15803D]/40 hover:bg-[#DCFCE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-[#22C55E]"
                      >
                        <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{showGeneralQr ? 'Hide QR' : 'Show QR'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {hasValidSavedUpi && showGeneralQr && (
                  <div className="animate-panel-enter flex flex-wrap items-center gap-4 pt-1">
                    <div
                      ref={generalQrWrapperRef}
                      data-testid="live-upi-qr-card"
                      className="inline-flex flex-col items-center gap-2 rounded-[10px] border border-[#E4E2DD] bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                    >
                      <QRCodeSVG
                        value={generalUpiUri}
                        size={156}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#18181B"
                        includeMargin={true}
                      />
                      <span className="font-mono text-xs font-semibold text-[#18181B]">
                        {trimmedSavedUpi}
                      </span>
                      <span className="text-[11px] text-[#57534E]">
                        Scan with GPay • PhonePe • Paytm
                      </span>
                    </div>

                    <div className="flex flex-col items-start gap-2.5">
                      <p className="max-w-xs text-[13px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                        Generated locally on your device. Anyone in the group can scan this to pay{' '}
                        <span className="font-mono font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                          {trimmedSavedUpi}
                        </span>
                        .
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleShareGeneralQr()}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[7px] bg-[#15803D] px-3.5 py-1.5 text-[13px] font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>Share QR to WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadGeneralQr()}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#E4E2DD] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#18181B] whitespace-nowrap transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
                        >
                          <Download className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                          <span>Download QR</span>
                        </button>
                      </div>
                      {generalShareNotice && (
                        <p
                          role="status"
                          className="text-xs font-medium text-[#15803D] dark:text-[#22C55E]"
                        >
                          {generalShareNotice}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div data-no-export="true" className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        'group-summary-copy',
                        groupSummaryText,
                        'Hisab copied for WhatsApp!',
                      )
                    }
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[#E8E5DF] bg-white px-4 py-2 text-sm font-semibold text-[#18181B] whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
                  >
                    {copiedId === 'group-summary-copy' ? (
                      <>
                        <Check className="h-4 w-4 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                        <span className="text-[#15803D] dark:text-[#22C55E]">Copied ✓</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-[#57534E] dark:text-[#A8A29E]" aria-hidden="true" />
                        <span>Copy Hisab for WhatsApp</span>
                      </>
                    )}
                  </button>

                  <a
                    href={groupSummaryWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[8px] bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
                  >
                    <WhatsAppIcon className="h-4 w-4 shrink-0" />
                    <span>Share on WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleDownloadHisabReceiptPng()}
                    disabled={receiptExportState !== 'idle'}
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[#18181B] bg-[#18181B] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#27272A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18181B] disabled:opacity-60 dark:border-[#F4F3EF] dark:bg-[#F4F3EF] dark:text-[#18181B] dark:hover:bg-[#E4E2DD]"
                  >
                    {receiptExportState === 'downloading' ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                        <span>Rendering PNG...</span>
                      </>
                    ) : savedReceiptPng ? (
                      <>
                        <Check className="h-4 w-4 shrink-0 text-[#22C55E] dark:text-[#15803D]" aria-hidden="true" />
                        <span>Saved Receipt!</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Download Hisab Receipt (PNG)</span>
                      </>
                    )}
                  </button>

                  {canNativeShareImage && (
                    <button
                      type="button"
                      onClick={() => void handleShareHisabReceiptPng()}
                      disabled={receiptExportState !== 'idle'}
                      className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[#15803D]/30 bg-[#ECFDF3] px-4 py-2 text-sm font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:bg-[#DCFCE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:opacity-60 dark:border-[#22C55E]/40 dark:bg-[#14532D]/40 dark:text-[#22C55E]"
                    >
                      {receiptExportState === 'sharing' ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                          <span>Rendering PNG...</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Share Image</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowReceiptPreview((prev) => !prev)}
                    aria-expanded={showReceiptPreview}
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-[#E8E5DF] bg-[#FAF9F6] px-3.5 py-2 text-sm font-semibold text-[#57534E] whitespace-nowrap transition-colors hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]"
                  >
                    <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{showReceiptPreview ? 'Hide Receipt' : 'Preview Receipt'}</span>
                  </button>
                </div>

                {showReceiptPreview && (
                  <div className="animate-panel-enter rounded-[10px] border border-[#E8E5DF] bg-[#FAF9F6] p-4 dark:border-[#2E2C29] dark:bg-[#141413]">
                    <HisabReceiptSurface ledger={ledger} upiId={trimmedSavedUpi} />
                  </div>
                )}

                {/* Dedicated Fixed-380px Offscreen Capture Surface for Deterministic Dark-Mode-Safe PNG Export */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none fixed top-0 -left-[9999px] opacity-100"
                >
                  <div
                    ref={hisabReceiptExportRef}
                    data-testid="hisab-receipt-export-surface"
                    className="w-[380px]"
                  >
                    <HisabReceiptSurface
                      ledger={ledger}
                      upiId={trimmedSavedUpi}
                      fixedExportWidth
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* TIER 3: WHY? — EACH PERSON'S BALANCE (Collapsible Plain-English Breakdown) */}
            {ledger.personSummaries.length > 0 && (
              <details className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#18181B] transition-colors hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#F4F3EF] dark:hover:text-[#22C55E] [&::-webkit-details-marker]:hidden">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                      WHY?
                    </span>
                    <span>See how the math works (per person)</span>
                  </div>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[#57534E] transition-transform duration-200 group-open:rotate-180 dark:text-[#A8A29E]"
                    aria-hidden="true"
                  />
                </summary>

                <div className="mt-3.5 space-y-3">
                  <ul className="divide-y divide-[#F0EEE9] rounded-[10px] border border-[#E4E2DD] bg-[#FAF9F6] dark:divide-[#2E2C29] dark:border-[#2E2C29] dark:bg-[#141413]">
                    {ledger.personSummaries.map((person) => {
                      const isPositive = person.netBalance > 0.005;
                      const isNegative = person.netBalance < -0.005;
                      const balanceFormatted = isPositive
                        ? `+${formatInrAmount(person.netBalance)}`
                        : isNegative
                          ? `−${formatInrAmount(Math.abs(person.netBalance))}`
                          : '₹0';
                      const balanceRoleLabel = isPositive
                        ? 'Gets back'
                        : isNegative
                          ? 'Owes'
                          : 'Even';
                      const skippedSummary =
                        person.excludedFrom.length > 0
                          ? ` (skipped ${person.excludedFrom.map((e) => e.title).join(', ')})`
                          : '';
                      const paidSegment = `Paid ${formatInrAmount(person.grossPaidInr)}${
                        person.hasDepositPaid ? ' (advance)' : ''
                      }`;
                      const refundedSegment =
                        person.refundedInr > 0.005
                          ? ` − Refunded ${formatInrAmount(person.refundedInr)}`
                          : '';
                      const directSentSegment =
                        person.directSentInr > 0.005
                          ? ` + Sent ${formatInrAmount(person.directSentInr)}`
                          : '';
                      const directReceivedSegment =
                        person.directReceivedInr > 0.005
                          ? ` − Received ${formatInrAmount(person.directReceivedInr)}`
                          : '';

                      return (
                        <li
                          key={person.name}
                          className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5 text-[14px] text-[#18181B] dark:text-[#F4F3EF]"
                        >
                          <div className="font-mono text-[13px] leading-relaxed tabular-nums sm:text-[14px]">
                            <span className="font-sans font-bold">{person.name}:</span>{' '}
                            <span className="text-[#57534E] dark:text-[#A8A29E]">
                              {paidSegment}
                              {refundedSegment}
                              {directSentSegment}
                              {directReceivedSegment} − Share {formatInrAmount(person.totalShare)}
                              {skippedSummary} =
                            </span>{' '}
                            <span
                              className={`font-bold ${
                                isPositive
                                  ? 'text-[#15803D] dark:text-[#22C55E]'
                                  : isNegative
                                    ? 'text-[#991B1B] dark:text-red-400'
                                    : 'text-[#57534E] dark:text-[#A8A29E]'
                              }`}
                            >
                              {balanceFormatted} ({balanceRoleLabel})
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {(ledger.exclusionNotes.length > 0 || ledger.unequalSplitNotes.length > 0) && (
                    <div className="space-y-1 text-[13px] italic leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                      {ledger.exclusionNotes.map((note, idx) => (
                        <p key={`${note.title}-${idx}`}>
                          *{note.people.join(', ')}{' '}
                          {note.people.length === 1 ? 'was' : 'were'} excluded from {note.title} (
                          {formatInrAmount(note.amount)})
                          {note.reason ? ` (${note.reason})` : ' as mentioned in the chat'}.
                        </p>
                      ))}
                      {ledger.unequalSplitNotes.map((uNote, idx) => (
                        <p key={`${uNote.title}-${idx}`}>
                          *{uNote.title} ({formatInrAmount(uNote.amount)}) uses a custom{' '}
                          {uNote.splitType === 'shares'
                            ? 'share weight'
                            : uNote.splitType === 'percentages'
                              ? 'percentage'
                              : 'exact ₹'}{' '}
                          split.
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </details>
            )}

            {/* TIER 4: Collapsible Breakdown — View itemized expenses (N) */}
            <details className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#18181B] transition-colors hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#F4F3EF] dark:hover:text-[#22C55E] [&::-webkit-details-marker]:hidden">
                <span>View itemized expenses ({ledger.expenseBreakdowns.length})</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-[#57534E] transition-transform duration-200 group-open:rotate-180 dark:text-[#A8A29E]"
                  aria-hidden="true"
                />
              </summary>

              <div className="mt-4 space-y-4">
                <div className="no-print flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-[#57534E] dark:text-[#A8A29E]">
                    Edit any ₹ amount or tap a name to exclude someone — settlements update instantly.
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsAddPersonOpen((prev) => !prev)}
                    aria-expanded={isAddPersonOpen}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#E4E2DD] bg-[#FAF9F6] px-3 py-1 text-[13px] font-medium text-[#44403C] whitespace-nowrap transition-colors hover:bg-[#F4F3EF] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#E4E4E7]"
                  >
                    <UserPlus className="h-3.5 w-3.5 shrink-0 text-[#57534E]" aria-hidden="true" />
                    <span>Add Person</span>
                  </button>
                </div>

                {isAddPersonOpen && (
                  <form
                    onSubmit={handleSubmitAddPerson}
                    className="no-print space-y-2 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-3 dark:border-[#2E2C29] dark:bg-[#141413]"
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
                        className="min-h-[38px] flex-1 rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 text-[16px] text-[#18181B] focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                      />
                      <input
                        type="text"
                        maxLength={80}
                        value={newPersonUpi}
                        onChange={(e) => {
                          setNewPersonUpi(e.target.value);
                          if (personFormError) setPersonFormError(null);
                        }}
                        placeholder="Optional UPI ID"
                        aria-label="Optional UPI ID"
                        className="min-h-[38px] flex-1 rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 font-mono text-[16px] text-[#18181B] placeholder:font-sans focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="submit"
                          className="min-h-[38px] cursor-pointer rounded-lg bg-[#15803D] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#166534]"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPersonFormError(null);
                            setIsAddPersonOpen(false);
                          }}
                          className="min-h-[38px] cursor-pointer rounded-lg border border-[#E4E2DD] bg-white px-3.5 py-1.5 text-sm font-medium text-[#57534E] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]"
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

                {ledger.expenseBreakdowns.length > 0 ? (
                  <div className="divide-y divide-[#F0EEE9] border-t border-[#ECEAE4] dark:divide-[#2E2C29] dark:border-[#2E2C29]">
                    {ledger.expenseBreakdowns.map((breakdown) => {
                      const { item, excludedParticipants, perPersonShareInr, remainingToAssignInr } =
                        breakdown;
                      const entryType = item.type ?? 'expense';
                      const isDeposit = entryType === 'deposit';
                      const isRefund = entryType === 'refund';
                      const isDirectPay = entryType === 'settlement';
                      const directReceiver = item.included_participants[0] || item.paid_by;
                      const activeCount = item.included_participants.length || 1;
                      const equalSharePreview = item.amount / activeCount;

                      return (
                        <div key={item.id} className="space-y-2.5 py-3.5 first:pt-3 last:pb-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                                  {item.description}
                                </span>
                                {isDeposit && (
                                  <span className="rounded-[5px] border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-[12px] font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                                    Deposit
                                  </span>
                                )}
                                {isRefund && (
                                  <>
                                    <span className="rounded-[5px] border border-emerald-200/80 bg-[#ECFDF3] px-2 py-0.5 text-[12px] font-semibold text-[#15803D] dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-[#22C55E]">
                                      Refund
                                    </span>
                                    <span className="font-mono text-[13px] font-semibold text-[#15803D] tabular-nums dark:text-[#22C55E]">
                                      −{formatInrAmount(item.amount)}
                                    </span>
                                  </>
                                )}
                                {isDirectPay && (
                                  <span className="rounded-[5px] border border-[#E4E2DD] bg-[#F4F3EF] px-2 py-0.5 text-[12px] font-semibold text-[#57534E] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#D4D4D8]">
                                    Direct Pay
                                  </span>
                                )}
                                {isDirectPay ? (
                                  <span className="rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] text-[#44403C] dark:bg-[#272522] dark:text-[#E4E4E7]">
                                    {item.paid_by} → {directReceiver}
                                  </span>
                                ) : (
                                  <span className="rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] text-[#44403C] dark:bg-[#272522] dark:text-[#E4E4E7]">
                                    {isRefund ? `Refunded to ${item.paid_by}` : `Paid by ${item.paid_by}`}
                                  </span>
                                )}
                                {item.linkedTo && (
                                  <span className="text-[13px] text-[#78716C] dark:text-[#A8A29E]">
                                    · Linked to {item.linkedTo}
                                  </span>
                                )}
                                {!isDirectPay && excludedParticipants.length > 0 && (
                                  <span className="text-[13px] font-medium text-[#78716C] dark:text-amber-300">
                                    · Excludes {excludedParticipants.join(', ')}
                                    {item.excluded_reason ? ` (${item.excluded_reason})` : ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {!isDirectPay && (
                                <div
                                  role="group"
                                  aria-label={`Split mode for ${item.description}`}
                                  className="no-print inline-flex items-center gap-0.5 rounded-[6px] border border-[#E4E2DD] bg-[#F4F3EF] p-0.5 dark:border-[#2E2C29] dark:bg-[#141413]"
                                >
                                  {(
                                    [
                                      { value: 'equal', label: 'Equal' },
                                      { value: 'custom_amounts', label: 'Exact ₹' },
                                      { value: 'percentages', label: '%' },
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
                              )}

                              <label className="no-print inline-flex items-center gap-1 rounded-[6px] border border-[#E4E2DD] bg-[#FAF9F6] px-2 py-1 focus-within:border-[#15803D] focus-within:bg-white dark:border-[#2E2C29] dark:bg-[#141413]">
                                <span
                                  className={`text-[13px] font-semibold ${
                                    isRefund
                                      ? 'text-[#15803D] dark:text-[#22C55E]'
                                      : 'text-[#57534E] dark:text-[#A8A29E]'
                                  }`}
                                >
                                  {isRefund ? '−₹' : '₹'}
                                </span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="1"
                                  max="10000000"
                                  value={amountDrafts[item.id] ?? String(item.amount)}
                                  onBlur={() => handleExpenseAmountBlur(item.id)}
                                  onChange={(e) => handleExpenseAmountChange(item.id, e.target.value)}
                                  aria-label={`Edit amount in INR for ${item.description}`}
                                  className="w-20 bg-transparent text-right font-mono text-[16px] font-bold text-[#18181B] tabular-nums focus:outline-none md:text-[15px] dark:text-[#F4F3EF]"
                                />
                              </label>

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

                          {isDirectPay ? (
                            <p className="no-print text-xs text-[#78716C] dark:text-[#A8A29E]">
                              Direct transfer from {item.paid_by} to {directReceiver} — applied directly without splitting across the group.
                            </p>
                          ) : (
                            <div className="no-print flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="mr-1 text-xs font-medium text-[#78716C] dark:text-[#A8A29E]">
                                  Exclude someone:
                                </span>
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
                                      className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-md border px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                                        isIncluded
                                          ? 'border-[#15803D]/30 bg-[#ECFDF3] text-[#15803D] hover:bg-[#DCFCE7] dark:border-emerald-800 dark:bg-emerald-950/55 dark:text-[#22C55E]'
                                          : 'border-dashed border-[#D6D3CD] bg-[#FAF9F6] text-[#57534E] opacity-75 hover:opacity-100 dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]'
                                      }`}
                                    >
                                      <span aria-hidden="true">{isIncluded ? '✓' : '✕'}</span>
                                      <span className={!isIncluded ? 'line-through' : ''}>{person}</span>
                                      {isIncluded && item.split_type === 'equal' && (
                                        <span className="font-mono text-[12px] opacity-80 tabular-nums">
                                          ({isRefund ? '−' : ''}
                                          {formatInrAmount(perPersonShareInr[person] ?? equalSharePreview)})
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {!isDirectPay && item.split_type === 'custom_amounts' && (
                            <div className="no-print space-y-2 rounded-lg bg-[#FAF9F6] p-3 dark:bg-[#141413]">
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
                                        className="w-22 rounded-md border border-[#E5E2DC] bg-[#FAF9F6] px-2 py-1 text-right font-mono text-[16px] font-semibold text-[#18181B] tabular-nums focus:border-[#15803D] focus:bg-white focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                                      />
                                    </div>
                                  </label>
                                ))}
                              </div>
                              <p className="font-mono text-xs font-medium text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                                {Math.abs(remainingToAssignInr) <= 0.01
                                  ? 'Assigned total matches ₹'
                                  : `Remaining to assign: ${formatInrAmount(remainingToAssignInr)}`}
                              </p>
                            </div>
                          )}

                          {!isDirectPay && item.split_type === 'percentages' && (
                            <div className="no-print space-y-2 rounded-lg bg-[#FAF9F6] p-3 dark:bg-[#141413]">
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                {item.included_participants.map((person) => {
                                  const computedRs = perPersonShareInr[person] ?? 0;
                                  return (
                                    <label
                                      key={person}
                                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-sm dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
                                    >
                                      <div className="min-w-0">
                                        <span className="block truncate font-medium text-[#18181B] dark:text-[#F4F3EF]">
                                          {person}
                                        </span>
                                        <span className="font-mono text-xs text-[#15803D] tabular-nums dark:text-[#22C55E]">
                                          {formatInrAmount(computedRs)}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="number"
                                          step="0.5"
                                          min="0"
                                          max="100"
                                          value={item.custom_shares?.[person] ?? ''}
                                          onChange={(e) =>
                                            handleCustomShareChange(item, person, e.target.value)
                                          }
                                          aria-label={`Percentage share for ${person} on ${item.description}`}
                                          className="w-18 rounded-md border border-[#E5E2DC] bg-[#FAF9F6] px-2 py-1 text-right font-mono text-[16px] font-semibold text-[#18181B] tabular-nums focus:border-[#15803D] focus:bg-white focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                                        />
                                        <span className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">%</span>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {!isDirectPay && item.split_type === 'shares' && (
                            <div className="no-print grid grid-cols-1 gap-2 rounded-lg bg-[#FAF9F6] p-3 sm:grid-cols-2 lg:grid-cols-4 dark:bg-[#141413]">
                              {item.included_participants.map((person) => {
                                const currentUnits = item.custom_shares?.[person] ?? 1;
                                const computedRs = perPersonShareInr[person] ?? 0;
                                return (
                                  <div
                                    key={person}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-2 text-sm dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
                                  >
                                    <div className="min-w-0">
                                      <span className="block truncate font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                                        {person}
                                      </span>
                                      <span className="font-mono text-xs text-[#15803D] tabular-nums dark:text-[#22C55E]">
                                        {formatInrAmount(computedRs)}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        value={currentUnits}
                                        onChange={(e) =>
                                          handleCustomShareChange(item, person, e.target.value)
                                        }
                                        aria-label={`Units multiplier for ${person} on ${item.description}`}
                                        className="w-18 rounded-md border border-[#E5E2DC] bg-[#FAF9F6] px-2 py-1 text-right font-mono text-[16px] font-semibold text-[#18181B] tabular-nums focus:border-[#15803D] focus:bg-white focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                                      />
                                      <span className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">x</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="border-t border-[#ECEAE4] pt-3 text-[15px] text-[#57534E] dark:border-[#2E2C29] dark:text-[#A8A29E]">
                    No itemized expenses added yet.
                  </p>
                )}

                {ledger.personSummaries.length > 0 && (
                  <div className="overflow-x-auto rounded-[8px] border border-[#E4E2DD] bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#141413]">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#ECEAE4] font-mono text-xs uppercase tracking-wider text-[#78716C] dark:border-[#2E2C29] dark:text-[#A8A29E]">
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold">Person</th>
                          <th className="px-3 py-2.5 text-right font-semibold">Paid</th>
                          <th className="px-3 py-2.5 text-right font-semibold">Share</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EEE9] dark:divide-[#2E2C29]">
                        {ledger.personSummaries.map((person) => (
                          <tr key={person.name}>
                            <td className="px-3.5 py-2.5 font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                              {person.name}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                              {formatInrAmount(person.totalPaidInr)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                              {formatInrAmount(person.totalFairShareInr)}
                            </td>
                            <td
                              className={`px-3.5 py-2.5 text-right font-mono font-bold tabular-nums ${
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
            </details>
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
                    Works with GPay, PhonePe, Paytm &amp; BHIM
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

            <div className="space-y-4 p-5 text-center">
              {qrModal.triggeredMobileIntent && (
                <p className="rounded-lg border border-[#15803D]/25 bg-[#DCFCE7]/60 px-3 py-2 text-[13px] font-medium text-[#15803D] dark:border-[#22C55E]/30 dark:bg-[#14532D]/40 dark:text-[#22C55E]">
                  Launched your UPI app. If blocked, scan or copy the link below.
                </p>
              )}

              <div
                ref={modalQrWrapperRef}
                className="mx-auto inline-flex flex-col items-center gap-2 rounded-[10px] border border-[#E4E2DD] bg-white p-3.5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
              >
                <QRCodeSVG
                  value={qrModal.upiUri}
                  size={200}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#18181B"
                  includeMargin={true}
                />
                <span className="font-mono text-xs font-semibold text-[#18181B]">
                  {qrModal.upiId}
                </span>
                <span className="text-[11px] text-[#57534E]">
                  Scan with GPay • PhonePe • Paytm
                </span>
              </div>

              <div className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-3.5 text-left dark:border-[#2E2C29] dark:bg-[#141413]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[13px] font-medium text-[#57534E] dark:text-[#A8A29E]">
                      {qrModal.payer} → {qrModal.payee}
                    </span>
                    <span className="font-mono text-sm font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                      {formatInrAmount(qrModal.amount)} to {qrModal.upiId}
                    </span>
                  </div>
                  <span className="font-mono text-lg font-bold text-[#15803D] tabular-nums dark:text-[#22C55E]">
                    {formatInrAmount(qrModal.amount)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void handleDownloadModalQr()}
                    className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2 text-sm font-semibold text-[#18181B] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                  >
                    <Download className="h-4 w-4 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                    <span>Download QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareModalQr()}
                    className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(24,24,27,0.06)] transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
                  >
                    <WhatsAppIcon className="h-4 w-4 shrink-0" />
                    <span>Share QR to WhatsApp</span>
                  </button>
                </div>

                {modalShareNotice && (
                  <p
                    role="status"
                    className="rounded-lg border border-[#15803D]/25 bg-[#ECFDF3] px-3 py-2 text-[13px] font-medium text-[#15803D] dark:border-[#22C55E]/30 dark:bg-[#14532D]/35 dark:text-[#22C55E]"
                  >
                    {modalShareNotice}
                  </p>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => openQrForRow({
                      id: qrModal.settlementId,
                      payer: qrModal.payer,
                      payee: qrModal.payee,
                      amount: qrModal.amount,
                      type: 'split',
                      upi_id: qrModal.upiId,
                      upi_verified_in_source: qrModal.upiVerifiedInSource,
                      note: qrModal.note,
                      settled: false,
                      isDerivedFromExpenses: true,
                    }, true)}
                    className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-3 py-1.5 text-[13px] font-medium text-[#57534E] transition-colors hover:text-[#18181B] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]"
                  >
                    <Smartphone className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                    <span>Open UPI App</span>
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
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-3 py-1.5 text-[13px] font-medium text-[#57534E] transition-colors hover:text-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:text-[#22C55E]"
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" />
                    <span>Send Text Reminder</span>
                  </a>
                </div>
              </div>
            </div>
          </>
        )}
      </AccessibleDialog>
    </>
  );
}
