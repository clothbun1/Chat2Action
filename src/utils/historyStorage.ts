import type {
  CommandModeHint,
  ExtractionResult,
  RecentHistoryEntry,
  RecentHistoryMode,
  RecentHistorySourceType,
} from '../types';

export const RECENT_HISTORY_STORAGE_KEY = 'chat2action_recent_history';
export const MAX_RECENT_HISTORY_ENTRIES = 5;

export function commandHintToHistoryMode(hint: CommandModeHint): RecentHistoryMode {
  switch (hint) {
    case 'trip':
      return 'Trip Group';
    case 'gossip':
      return 'Friends Gossip';
    case 'family':
      return 'Family Group';
    case 'office':
      return 'Office Group';
    case 'dukan':
      return 'Vyapar / Order';
    case 'khata':
      return 'Khata & Splits';
    case 'auto':
    default:
      return 'General';
  }
}

export function historyModeToCommandHint(mode: RecentHistoryMode): CommandModeHint {
  switch (mode) {
    case 'Trip Group':
      return 'trip';
    case 'Friends Gossip':
      return 'gossip';
    case 'Family Group':
      return 'family';
    case 'Office Group':
    case 'Office':
      return 'office';
    case 'Vyapar / Order':
      return 'dukan';
    case 'Khata & Splits':
      return 'khata';
    case 'General':
    default:
      return 'auto';
  }
}

export function formatHistoryTimestamp(date: Date = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
    return formatted.replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
  } catch {
    return date.toLocaleString();
  }
}

export function buildPreviewTitle(
  sourceType: RecentHistorySourceType,
  chatText: string,
  audioFileName?: string,
): string {
  if (sourceType === 'voice') {
    const cleanName = (audioFileName || 'Audio Recording').trim();
    return `Voice Note: ${cleanName}`;
  }
  if (sourceType === 'image') {
    const cleanName = (audioFileName || 'Pasted Screenshot.png').trim();
    if (/^\d+\s+Screenshots?\b/i.test(cleanName)) {
      return cleanName;
    }
    return `Screenshot: ${cleanName}`;
  }
  const normalized = chatText.replace(/\s+/g, ' ').trim();
  if (normalized.length <= 50) {
    return normalized || 'Untitled WhatsApp chat';
  }
  return `${normalized.slice(0, 49).trimEnd()}…`;
}

export function getHistoryTotalAmountInr(extractedData: ExtractionResult): number {
  const expenses = extractedData.payments_and_khata?.expenses;
  if (Array.isArray(expenses) && expenses.length > 0) {
    const expSum = expenses.reduce(
      (sum, exp) => sum + (typeof exp.amount === 'number' && Number.isFinite(exp.amount) ? exp.amount : 0),
      0,
    );
    if (expSum > 0) return expSum;
  }

  const transactions = extractedData.payments_and_khata?.transactions;
  if (Array.isArray(transactions) && transactions.length > 0) {
    const txSum = transactions.reduce(
      (sum, tx) => sum + (typeof tx.amount === 'number' && Number.isFinite(tx.amount) ? tx.amount : 0),
      0,
    );
    if (txSum > 0) return txSum;
  }

  const orders = extractedData.dukan_data?.orders;
  if (Array.isArray(orders) && orders.length > 0) {
    const orderSum = orders.reduce((sum, item) => {
      if (typeof item.total_inr === 'number' && Number.isFinite(item.total_inr)) {
        return sum + item.total_inr;
      }
      if (typeof item.unit_price_inr === 'number' && Number.isFinite(item.unit_price_inr)) {
        return sum + item.unit_price_inr * (item.quantity || 1);
      }
      return sum;
    }, 0);
    if (orderSum > 0) return orderSum;
  }

  if (Array.isArray(extractedData.tasks)) {
    const taskAmountSum = extractedData.tasks.reduce(
      (sum, task) =>
        sum +
        (typeof task.amount_inr === 'number' && Number.isFinite(task.amount_inr) ? task.amount_inr : 0),
      0,
    );
    if (taskAmountSum > 0) return taskAmountSum;
  }

  if (
    typeof extractedData.document_highlights?.bill_total_inr === 'number' &&
    Number.isFinite(extractedData.document_highlights.bill_total_inr) &&
    extractedData.document_highlights.bill_total_inr > 0
  ) {
    return extractedData.document_highlights.bill_total_inr;
  }

  return 0;
}

export function formatHistoryQuickSummary(entry: RecentHistoryEntry): string {
  const taskCount = Array.isArray(entry.extractedData.tasks) ? entry.extractedData.tasks.length : 0;
  const taskLabel = `${taskCount} ${taskCount === 1 ? 'Task' : 'Tasks'}`;
  const totalInr = getHistoryTotalAmountInr(entry.extractedData);

  if (totalInr > 0) {
    return `${taskLabel} · ₹${totalInr.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
  return taskLabel;
}

function isValidHistoryEntry(item: unknown): item is RecentHistoryEntry {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<RecentHistoryEntry>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.createdAt === 'string' &&
    typeof candidate.mode === 'string' &&
    (candidate.sourceType === 'text' || candidate.sourceType === 'voice' || candidate.sourceType === 'image') &&
    typeof candidate.previewTitle === 'string' &&
    typeof candidate.originalInputText === 'string' &&
    Boolean(candidate.extractedData && typeof candidate.extractedData === 'object')
  );
}

function normalizeHistoryEntrySummary(entry: RecentHistoryEntry): RecentHistoryEntry {
  const rawSummary: unknown = entry.extractedData?.summary;
  if (rawSummary && typeof rawSummary === 'object' && 'english' in rawSummary) {
    return entry;
  }
  const fallbackText = typeof rawSummary === 'string' ? rawSummary : '';
  return {
    ...entry,
    extractedData: {
      ...entry.extractedData,
      summary: {
        english: fallbackText || 'No summary generated.',
        original_language: null,
        detected_language: entry.extractedData?.detected_language || 'English',
      },
    },
  };
}

export function loadRecentHistory(): RecentHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidHistoryEntry)
      .slice(0, MAX_RECENT_HISTORY_ENTRIES)
      .map(normalizeHistoryEntrySummary);
  } catch {
    return [];
  }
}

export function saveRecentHistory(entries: RecentHistoryEntry[]): RecentHistoryEntry[] {
  const capped = entries.slice(0, MAX_RECENT_HISTORY_ENTRIES);
  if (typeof window === 'undefined') return capped;
  try {
    window.localStorage.setItem(RECENT_HISTORY_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage quota or private-browsing exceptions gracefully.
  }
  return capped;
}

export function appendHistoryEntry(params: {
  mode: RecentHistoryMode;
  sourceType: RecentHistorySourceType;
  chatText: string;
  audioFileName?: string;
  extractedData: ExtractionResult;
}): RecentHistoryEntry[] {
  const now = new Date();
  const entry: RecentHistoryEntry = {
    id: Date.now().toString(),
    createdAt: formatHistoryTimestamp(now),
    mode: params.mode,
    sourceType: params.sourceType,
    previewTitle: buildPreviewTitle(params.sourceType, params.chatText, params.audioFileName),
    originalInputText: params.sourceType === 'text' ? params.chatText : '',
    extractedData: params.extractedData,
  };

  const existing = loadRecentHistory();
  const next = [entry, ...existing].slice(0, MAX_RECENT_HISTORY_ENTRIES);
  return saveRecentHistory(next);
}

export function updateHistoryEntry(
  entryId: string,
  extractedData: ExtractionResult,
): RecentHistoryEntry[] {
  const existing = loadRecentHistory();
  const idx = existing.findIndex((item) => item.id === entryId);
  if (idx === -1) return existing;

  const updated = existing.map((item) =>
    item.id === entryId ? { ...item, extractedData } : item,
  );
  return saveRecentHistory(updated);
}

export function clearRecentHistory(): RecentHistoryEntry[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(RECENT_HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
  }
  return [];
}

export async function clearAllLocalAppData(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const localKeys = [
      RECENT_HISTORY_STORAGE_KEY,
      'chat2action_session_id',
      'chat2action_theme',
      'chat2action-theme',
      'chat2action_upi_id',
    ];
    for (const key of localKeys) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }

  try {
    const sessionKeys = ['chat2action_attribution', 'chat2action_temp_gemini_key'];
    for (const key of sessionKeys) {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore sessionStorage access errors
  }

  if ('caches' in window) {
    try {
      await window.caches.delete('chat2action-share-target-v1');
    } catch {
      // Ignore Cache Storage deletion failures
    }
  }
}
