export type ChatSlicePreset = 'last_24h' | 'last_7d' | 'last_200';

export interface ParsedChatMessage {
  index: number;
  timestampMs: number | null;
  dateKey: string | null;
  cleanedText: string;
  rawLineCount: number;
}

export interface ParsedWhatsAppExport {
  fileName: string;
  source: 'txt' | 'zip';
  fileSizeBytes?: number;
  totalRawLines: number;
  totalRawChars: number;
  totalMessages: number;
  timestampedMessages: number;
  earliestMs: number | null;
  latestMs: number | null;
  dateOrder: 'DMY' | 'MDY' | 'YMD';
  messages: ParsedChatMessage[];
}

export interface ChatSliceResult {
  preset: ChatSlicePreset;
  slicedText: string;
  selectedMessageCount: number;
  totalMatchingMessages: number;
  wasCappedForLimit: boolean;
  charCount: number;
  estimatedTokensSavedPct: number;
  windowStartMs: number | null;
  windowEndMs: number | null;
}

interface RawHeaderMatch {
  p1: number;
  p2: number;
  p3: number;
  isIsoYmd: boolean;
  hour: number;
  minute: number;
  second: number;
  ampm: 'am' | 'pm' | null;
  body: string;
}

const INVISIBLE_UNICODE_REGEX = /[\u200E\u200F\u202A-\u202E\uFEFF]/g;

const ENCRYPTION_SYSTEM_LINE_REGEX =
  /^Messages and calls are end-to-end encrypted\b/i;

const NOISE_BODY_REGEX =
  /^(?:<Media omitted>|(?:image|sticker|video|audio|voice|gif|document|contact card)\s+omitted|\(file attached\)|This message was deleted\.?|You deleted this message\.?|null)$/i;

const INLINE_FILE_ATTACHED_SUFFIX_REGEX = /\s*\(file attached\)\s*$/i;
const SENDER_LINE_REGEX = /^([^:\n]{1,80}):\s*(.*)$/;

// Date followed by time in brackets (iOS) or dash (Android):
// [09/12/2026, 10:42:15 AM] Amit: hi
// 09/12/2026, 10:42 am - Amit: hi
// 2026-12-09, 22:15 - Amit: hi
const DATE_FIRST_HEADER_REGEX =
  /^\s*(\[)?(\d{1,4})[./-](\d{1,2})[./-](\d{2,4})[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap])\.?m\.?)?\s*(?:\]|[-–—])\s*(.*)$/i;

// Time followed by date (some localized iOS/Android exports):
// [10:42 AM, 09/12/2026] Amit: hi
// 10:42 am, 09/12/2026 - Amit: hi
const TIME_FIRST_HEADER_REGEX =
  /^\s*(\[)?(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap])\.?m\.?)?[,\s]+(\d{1,4})[./-](\d{1,2})[./-](\d{2,4})\s*(?:\]|[-–—])\s*(.*)$/i;

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseHeaderLine(line: string): RawHeaderMatch | null {
  const dateFirst = line.match(DATE_FIRST_HEADER_REGEX);
  if (dateFirst) {
    const rawP1 = dateFirst[2];
    const p1 = Number(rawP1);
    const p2 = Number(dateFirst[3]);
    const p3 = Number(dateFirst[4]);
    const hour = Number(dateFirst[5]);
    const minute = Number(dateFirst[6]);
    const second = dateFirst[7] ? Number(dateFirst[7]) : 0;
    const rawAmpm = dateFirst[8]?.toLowerCase();
    const ampm: 'am' | 'pm' | null = rawAmpm === 'a' ? 'am' : rawAmpm === 'p' ? 'pm' : null;
    return {
      p1,
      p2,
      p3,
      isIsoYmd: rawP1.length === 4,
      hour,
      minute,
      second,
      ampm,
      body: dateFirst[9] ?? '',
    };
  }

  const timeFirst = line.match(TIME_FIRST_HEADER_REGEX);
  if (timeFirst) {
    const hour = Number(timeFirst[2]);
    const minute = Number(timeFirst[3]);
    const second = timeFirst[4] ? Number(timeFirst[4]) : 0;
    const rawAmpm = timeFirst[5]?.toLowerCase();
    const ampm: 'am' | 'pm' | null = rawAmpm === 'a' ? 'am' : rawAmpm === 'p' ? 'pm' : null;
    const rawP1 = timeFirst[6];
    const p1 = Number(rawP1);
    const p2 = Number(timeFirst[7]);
    const p3 = Number(timeFirst[8]);
    return {
      p1,
      p2,
      p3,
      isIsoYmd: rawP1.length === 4,
      hour,
      minute,
      second,
      ampm,
      body: timeFirst[9] ?? '',
    };
  }

  return null;
}

function normalizeYear(rawYear: number): number {
  if (rawYear >= 1000) return rawYear;
  return rawYear >= 70 ? 1900 + rawYear : 2000 + rawYear;
}

function buildTimestampMs(header: RawHeaderMatch, dateOrder: 'DMY' | 'MDY' | 'YMD'): number | null {
  let year: number;
  let month: number;
  let day: number;

  if (header.isIsoYmd || dateOrder === 'YMD') {
    year = normalizeYear(header.p1);
    month = header.p2;
    day = header.p3;
  } else if (dateOrder === 'MDY') {
    month = header.p1;
    day = header.p2;
    year = normalizeYear(header.p3);
  } else {
    day = header.p1;
    month = header.p2;
    year = normalizeYear(header.p3);
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  let hour = header.hour;
  if (header.ampm === 'pm' && hour < 12) {
    hour += 12;
  } else if (header.ampm === 'am' && hour === 12) {
    hour = 0;
  }

  if (hour < 0 || hour > 23 || header.minute < 0 || header.minute > 59 || header.second < 0 || header.second > 59) {
    return null;
  }

  const dt = new Date(year, month - 1, day, hour, header.minute, header.second, 0);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }

  return dt.getTime();
}

function detectDateOrder(headers: RawHeaderMatch[]): 'DMY' | 'MDY' | 'YMD' {
  if (headers.length === 0) return 'DMY';

  const isoCount = headers.filter((h) => h.isIsoYmd).length;
  if (isoCount > headers.length / 2) return 'YMD';

  let dmyEvidence = 0;
  let mdyEvidence = 0;

  for (const h of headers) {
    if (h.isIsoYmd) continue;
    if (h.p1 > 12 && h.p2 <= 12) dmyEvidence += 1;
    if (h.p2 > 12 && h.p1 <= 12) mdyEvidence += 1;
  }

  if (dmyEvidence > 0 && mdyEvidence === 0) return 'DMY';
  if (mdyEvidence > 0 && dmyEvidence === 0) return 'MDY';
  if (dmyEvidence !== mdyEvidence) return dmyEvidence > mdyEvidence ? 'DMY' : 'MDY';

  // Ambiguous (all numbers <= 12): compare chronological monotonicity across headers
  let dmyInversions = 0;
  let mdyInversions = 0;
  let prevDmy: number | null = null;
  let prevMdy: number | null = null;

  for (const h of headers.slice(0, 400)) {
    const tsDmy = buildTimestampMs(h, 'DMY');
    const tsMdy = buildTimestampMs(h, 'MDY');
    if (tsDmy !== null) {
      if (prevDmy !== null && tsDmy < prevDmy) dmyInversions += 1;
      prevDmy = tsDmy;
    }
    if (tsMdy !== null) {
      if (prevMdy !== null && tsMdy < prevMdy) mdyInversions += 1;
      prevMdy = tsMdy;
    }
  }

  if (mdyInversions < dmyInversions) return 'MDY';
  return 'DMY';
}

function cleanMessageLines(lines: string[]): string | null {
  const cleanedLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      if (cleanedLines.length > 0) cleanedLines.push('');
      continue;
    }

    if (ENCRYPTION_SYSTEM_LINE_REGEX.test(trimmed) || NOISE_BODY_REGEX.test(trimmed)) {
      continue;
    }

    if (i === 0) {
      const senderMatch = trimmed.match(SENDER_LINE_REGEX);
      if (senderMatch) {
        const sender = senderMatch[1].trim();
        const body = senderMatch[2].trim();
        if (ENCRYPTION_SYSTEM_LINE_REGEX.test(body) || NOISE_BODY_REGEX.test(body)) {
          continue;
        }
        if (INLINE_FILE_ATTACHED_SUFFIX_REGEX.test(body)) {
          const stripped = body.replace(INLINE_FILE_ATTACHED_SUFFIX_REGEX, '').trim();
          if (!stripped) continue;
          cleanedLines.push(`${sender}: ${stripped}`);
          continue;
        }
        cleanedLines.push(`${sender}: ${body}`);
        continue;
      }
    }

    if (INLINE_FILE_ATTACHED_SUFFIX_REGEX.test(trimmed)) {
      const stripped = trimmed.replace(INLINE_FILE_ATTACHED_SUFFIX_REGEX, '').trim();
      if (!stripped) continue;
      cleanedLines.push(stripped);
      continue;
    }

    cleanedLines.push(lines[i].replace(/[ \t]+$/g, ''));
  }

  const joined = cleanedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return joined.length > 0 ? joined : null;
}

export function formatShortDate(ms: number): string {
  const dt = new Date(ms);
  const day = String(dt.getDate()).padStart(2, '0');
  const mon = SHORT_MONTHS[dt.getMonth()] ?? '';
  const year = dt.getFullYear();
  return `${day} ${mon} ${year}`;
}

export function formatShortDateSpan(startMs: number | null, endMs: number | null): string {
  if (startMs === null || endMs === null) return '';
  const startDt = new Date(startMs);
  const endDt = new Date(endMs);

  const sameDay =
    startDt.getFullYear() === endDt.getFullYear() &&
    startDt.getMonth() === endDt.getMonth() &&
    startDt.getDate() === endDt.getDate();

  if (sameDay) {
    return `${String(endDt.getDate()).padStart(2, '0')} ${SHORT_MONTHS[endDt.getMonth()]} ${endDt.getFullYear()}`;
  }

  const sameYear = startDt.getFullYear() === endDt.getFullYear();
  const left = sameYear
    ? `${String(startDt.getDate()).padStart(2, '0')} ${SHORT_MONTHS[startDt.getMonth()]}`
    : formatShortDate(startMs);
  const right = formatShortDate(endMs);
  return `${left} – ${right}`;
}

export function parseWhatsAppExport(
  rawText: string,
  meta: { fileName: string; source: 'txt' | 'zip'; fileSizeBytes?: number },
): ParsedWhatsAppExport {
  const normalized = rawText
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(INVISIBLE_UNICODE_REGEX, '');

  const rawLines = normalized.split('\n');
  const parsedHeaders: Array<RawHeaderMatch | null> = rawLines.map((line) => parseHeaderLine(line));
  const validHeaders = parsedHeaders.filter((h): h is RawHeaderMatch => h !== null);
  const dateOrder = detectDateOrder(validHeaders);

  interface PendingBlock {
    timestampMs: number | null;
    lines: string[];
    rawLineCount: number;
  }

  const blocks: PendingBlock[] = [];
  let current: PendingBlock | null = null;
  let earliestMs: number | null = null;
  let latestMs: number | null = null;

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const header = parsedHeaders[i];

    if (header) {
      if (current) blocks.push(current);
      const ts = buildTimestampMs(header, dateOrder);
      if (ts !== null) {
        if (earliestMs === null || ts < earliestMs) earliestMs = ts;
        if (latestMs === null || ts > latestMs) latestMs = ts;
      }
      current = {
        timestampMs: ts,
        lines: [header.body],
        rawLineCount: 1,
      };
    } else if (current) {
      current.lines.push(line);
      current.rawLineCount += 1;
    } else if (line.trim().length > 0) {
      current = {
        timestampMs: null,
        lines: [line],
        rawLineCount: 1,
      };
    }
  }
  if (current) blocks.push(current);

  const messages: ParsedChatMessage[] = [];
  let timestampedMessages = 0;

  for (const block of blocks) {
    const cleanedText = cleanMessageLines(block.lines);
    if (!cleanedText) continue;

    if (block.timestampMs !== null) {
      timestampedMessages += 1;
    }

    messages.push({
      index: messages.length,
      timestampMs: block.timestampMs,
      dateKey: block.timestampMs !== null ? formatShortDate(block.timestampMs) : null,
      cleanedText,
      rawLineCount: block.rawLineCount,
    });
  }

  return {
    fileName: meta.fileName,
    source: meta.source,
    fileSizeBytes: meta.fileSizeBytes,
    totalRawLines: rawLines.filter((l) => l.trim().length > 0).length,
    totalRawChars: rawText.length,
    totalMessages: messages.length,
    timestampedMessages,
    earliestMs,
    latestMs,
    dateOrder,
    messages,
  };
}

function formatMessagesWithCompactDates(messages: ParsedChatMessage[]): string {
  if (messages.length === 0) return '';
  const parts: string[] = [];
  let lastDateKey: string | null = null;

  for (const msg of messages) {
    if (msg.dateKey && msg.dateKey !== lastDateKey) {
      parts.push(`--- ${msg.dateKey} ---`);
      lastDateKey = msg.dateKey;
    }
    parts.push(msg.cleanedText);
  }

  return parts.join('\n').trim();
}

export function sliceWhatsAppExport(
  parsed: ParsedWhatsAppExport,
  preset: ChatSlicePreset,
  maxChars = 12000,
): ChatSliceResult {
  const endMs = parsed.latestMs;
  let matching: ParsedChatMessage[] = [];
  let windowStartMs: number | null = null;

  if (preset === 'last_24h') {
    if (endMs !== null) {
      const cutoff = endMs - 24 * 60 * 60 * 1000;
      matching = parsed.messages.filter((m) => m.timestampMs !== null && m.timestampMs >= cutoff);
      windowStartMs = matching[0]?.timestampMs ?? cutoff;
    } else {
      matching = parsed.messages.slice(-80);
    }
  } else if (preset === 'last_7d') {
    if (endMs !== null) {
      const cutoff = endMs - 7 * 24 * 60 * 60 * 1000;
      matching = parsed.messages.filter((m) => m.timestampMs !== null && m.timestampMs >= cutoff);
      windowStartMs = matching[0]?.timestampMs ?? cutoff;
    } else {
      matching = parsed.messages.slice(-200);
    }
  } else {
    matching = parsed.messages.slice(-200);
    const firstTs = matching.find((m) => m.timestampMs !== null)?.timestampMs ?? null;
    windowStartMs = firstTs;
  }

  const totalMatchingMessages = matching.length;

  // Trim oldest messages cleanly on message boundaries if exceeding maxChars
  let kept = matching;
  let slicedText = formatMessagesWithCompactDates(kept);
  let wasCappedForLimit = false;

  if (slicedText.length > maxChars && kept.length > 1) {
    wasCappedForLimit = true;
    // Binary/linear trim from the front (oldest) to preserve the most recent messages within maxChars
    let lo = 1;
    let hi = kept.length - 1;
    let bestStart = kept.length - 1;

    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const candidate = formatMessagesWithCompactDates(kept.slice(mid));
      if (candidate.length <= maxChars) {
        bestStart = mid;
        hi = mid - 1;
      } else {
        lo = mid + 1;
      }
    }

    kept = kept.slice(bestStart);
    slicedText = formatMessagesWithCompactDates(kept);
  }

  if (slicedText.length > maxChars) {
    wasCappedForLimit = true;
    slicedText = slicedText.slice(-maxChars).trimStart();
  }

  const keptStartTs = kept.find((m) => m.timestampMs !== null)?.timestampMs ?? windowStartMs;
  const keptEndTs =
    [...kept].reverse().find((m) => m.timestampMs !== null)?.timestampMs ?? endMs;

  const estimatedTokensSavedPct =
    parsed.totalRawChars > 0 && slicedText.length < parsed.totalRawChars
      ? Math.max(0, Math.min(99, Math.round((1 - slicedText.length / parsed.totalRawChars) * 100)))
      : 0;

  return {
    preset,
    slicedText,
    selectedMessageCount: kept.length,
    totalMatchingMessages,
    wasCappedForLimit,
    charCount: slicedText.length,
    estimatedTokensSavedPct,
    windowStartMs: keptStartTs,
    windowEndMs: keptEndTs,
  };
}

export function pickDefaultSlicePreset(parsed: ParsedWhatsAppExport): ChatSlicePreset {
  if (parsed.timestampedMessages === 0) {
    return 'last_200';
  }
  const sevenDaySlice = sliceWhatsAppExport(parsed, 'last_7d');
  if (sevenDaySlice.totalMatchingMessages >= 10) {
    return 'last_7d';
  }
  return parsed.totalMessages > 200 ? 'last_7d' : 'last_200';
}
