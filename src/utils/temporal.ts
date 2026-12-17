import type { KeyDateEvent, OfficeMilestone } from '../types';

export function formatIstReferenceTimestamp(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    weekday: 'long',
  }).formatToParts(date);

  const lookup = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';

  const day = lookup('day');
  const month = lookup('month');
  const year = lookup('year');
  const hour = lookup('hour');
  const minute = lookup('minute');
  const dayPeriod = lookup('dayPeriod').toUpperCase() || 'AM';
  const weekday = lookup('weekday');

  return `${day}/${month}/${year} ${hour}:${minute} ${dayPeriod}, ${weekday}`;
}

export interface ParsedIndianDate {
  timestampMs: number;
  hasTime: boolean;
  isoString: string;
}

/**
 * Parses strict DD/MM/YYYY, DD/MM/YYYY hh:mm A, or DD/MM/YYYY, hh:mm A
 * safely across month and year boundaries without US MM/DD confusion.
 */
export function parseIndianDateString(raw?: string): ParsedIndianDate | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'not specified') return null;

  const pad = (n: number) => String(n).padStart(2, '0');

  // Support relative "Today" / "Tomorrow" inputs (optionally followed by time)
  const relMatch = trimmed.match(
    /^(today|tomorrow)(?:[,\s]+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?)?$/i,
  );
  if (relMatch) {
    const base = new Date();
    if (relMatch[1].toLowerCase() === 'tomorrow') {
      base.setDate(base.getDate() + 1);
    }
    let hour24 = 10;
    let minute = 0;
    let hasTime = false;
    if (relMatch[2]) {
      const parsedTime = parseClockParts(relMatch[2], relMatch[3], relMatch[4]);
      if (!parsedTime) return null;
      hour24 = parsedTime.hour24;
      minute = parsedTime.minute;
      hasTime = true;
    }
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate(), hour24, minute, 0, 0);
    const isoDate = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    return {
      timestampMs: dt.getTime(),
      hasTime,
      isoString: hasTime ? `${isoDate}T${pad(hour24)}:${pad(minute)}:00` : isoDate,
    };
  }

  // Strict Indian DD/MM/YYYY (e.g., "09/12/2026" -> 9 Dec 2026, NEVER Sept 12)
  const match = trimmed.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?)?/i,
  );
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  let hour24 = 23;
  let minute = 59;
  let hasTime = false;

  if (match[4]) {
    const parsedTime = parseClockParts(match[4], match[5], match[6]);
    if (!parsedTime) return null;
    hour24 = parsedTime.hour24;
    minute = parsedTime.minute;
    hasTime = true;
  }

  const dt = new Date(year, month - 1, day, hour24, minute, 0, 0);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }

  const isoDate = `${year}-${pad(month)}-${pad(day)}`;
  const isoString = hasTime
    ? `${isoDate}T${pad(hour24)}:${pad(minute)}:00`
    : isoDate;

  return {
    timestampMs: dt.getTime(),
    hasTime,
    isoString,
  };
}

function parseClockParts(
  hourStr: string,
  minuteStr?: string,
  periodStr?: string,
): { hour24: number; minute: number } | null {
  const rawHour = Number(hourStr);
  const minute = minuteStr ? Number(minuteStr) : 0;
  if (!Number.isFinite(rawHour) || !Number.isFinite(minute) || minute < 0 || minute > 59) {
    return null;
  }

  if (periodStr) {
    if (rawHour < 1 || rawHour > 12) return null;
    const period = periodStr.toUpperCase();
    const hour24 = period === 'AM' ? (rawHour === 12 ? 0 : rawHour) : rawHour === 12 ? 12 : rawHour + 12;
    return { hour24, minute };
  }

  if (!minuteStr) {
    // Bare number without AM/PM or ":MM" is ambiguous — only treat HH:MM as 24h time
    return null;
  }
  if (rawHour < 0 || rawHour > 23) return null;
  return { hour24: rawHour, minute };
}

export function compareIndianDates(a?: string, b?: string): number {
  const parsedA = parseIndianDateString(a);
  const parsedB = parseIndianDateString(b);

  if (parsedA && parsedB) {
    return parsedA.timestampMs - parsedB.timestampMs;
  }
  if (parsedA && !parsedB) return -1;
  if (!parsedA && parsedB) return 1;
  return 0;
}

const MERGE_STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'for',
  'to',
  'on',
  'by',
  'at',
  'of',
  'in',
  'with',
  'and',
  'or',
]);

function normalizeEventTitle(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function tokenizeEventTitle(text: string): string[] {
  return normalizeEventTitle(text)
    .split(' ')
    .filter((token) => token.length > 1 && !MERGE_STOP_WORDS.has(token));
}

function areSimilarEvents(aTitle: string, bTitle: string): boolean {
  const normA = normalizeEventTitle(aTitle);
  const normB = normalizeEventTitle(bTitle);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  if (normA.length >= 4 && normB.includes(normA)) return true;
  if (normB.length >= 4 && normA.includes(normB)) return true;

  const tokensA = tokenizeEventTitle(aTitle);
  const tokensB = tokenizeEventTitle(bTitle);
  if (tokensA.length === 0 || tokensB.length === 0) return false;

  const setB = new Set(tokensB);
  const sharedCount = tokensA.filter((token) => setB.has(token)).length;
  const overlapRatio = sharedCount / Math.min(tokensA.length, tokensB.length);
  return overlapRatio >= 0.75;
}

export function mergeDatesAndMilestones(
  events: KeyDateEvent[] = [],
  milestones: OfficeMilestone[] = [],
): KeyDateEvent[] {
  const merged: KeyDateEvent[] = events.map((ev) => ({ ...ev }));

  for (const milestone of milestones) {
    const title = milestone.title?.trim();
    if (!title) continue;
    const when = milestone.when?.trim() || 'Not specified';

    const existing = merged.find((ev) => areSimilarEvents(ev.event, title));
    if (existing) {
      if (
        (!existing.deadline_standardized ||
          existing.deadline_standardized.toLowerCase() === 'not specified') &&
        when.toLowerCase() !== 'not specified'
      ) {
        existing.deadline_standardized = when;
        existing.deadline_relative_label = when;
      }
      continue;
    }

    merged.push({
      event: title,
      deadline_raw: '',
      deadline_standardized: when,
      deadline_relative_label: when,
    });
  }

  return merged.sort((a, b) =>
    compareIndianDates(a.deadline_standardized, b.deadline_standardized),
  );
}

