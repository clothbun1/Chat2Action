import type { ExtractedTask, ExtractionResult, KeyDateEvent } from '../types';
import { buildAttributedShareUrl } from './attribution';
import { parseIndianDateString } from './temporal';

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below for restricted iframe contexts
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const succeeded = document.execCommand('copy');
    document.body.removeChild(textarea);
    return succeeded;
  } catch {
    return false;
  }
}

function getEnglishSummary(summary: ExtractionResult['summary']): string {
  if (typeof summary === 'string') return summary;
  return summary?.english || '';
}

function getOriginalSummary(summary: ExtractionResult['summary']): string | null {
  if (!summary || typeof summary === 'string') return null;
  const orig = summary.original_language?.trim();
  return orig && orig.toLowerCase() !== 'null' ? orig : null;
}

export function formatTasksAsMarkdown(result: ExtractionResult): string {
  const lines: string[] = [];
  lines.push('## Chat2Action Summary');
  lines.push(getEnglishSummary(result.summary));
  const origSummary = getOriginalSummary(result.summary);
  if (origSummary) {
    lines.push(`**${result.summary.detected_language || result.detected_language}:** ${origSummary}`);
  }
  lines.push('');

  lines.push('## Action Items');
  if (result.tasks.length === 0) {
    lines.push('_No specific action items found._');
  } else {
    for (const task of result.tasks) {
      const check = task.completed ? 'x' : ' ';
      const saidPart = task.deadline_raw ? ` | Said: "${task.deadline_raw}"` : '';
      lines.push(
        `- [${check}] **[${task.priority}]** ${task.task_description} _(Assignee: ${task.assignee} | Due: ${task.deadline_standardized}${saidPart})_`,
      );
    }
  }

  if (result.key_dates_events.length > 0) {
    lines.push('');
    lines.push('## Key Dates & Events');
    for (const item of result.key_dates_events) {
      const saidPart = item.deadline_raw ? ` (Said: "${item.deadline_raw}")` : '';
      const venuePart = item.venue ? ` @ ${item.venue}` : '';
      lines.push(`- **${item.event}** — ${item.deadline_standardized}${venuePart}${saidPart}`);
    }
  }

  return lines.join('\n');
}

export function formatTasksAsPlainText(result: ExtractionResult): string {
  const lines: string[] = [];
  lines.push('CHAT2ACTION — ACTION CHECKLIST');
  lines.push('==============================');
  lines.push('');
  lines.push(`Summary: ${getEnglishSummary(result.summary)}`);
  const origSummary = getOriginalSummary(result.summary);
  if (origSummary) {
    lines.push(`${result.summary.detected_language || result.detected_language} Summary: ${origSummary}`);
  }
  lines.push('');
  lines.push('Action Items:');
  if (result.tasks.length === 0) {
    lines.push('  (No action items extracted)');
  } else {
    result.tasks.forEach((task, idx) => {
      const status = task.completed ? 'Done' : 'Pending';
      const amount = resolveTaskAmountLabel(task, result);
      lines.push(
        `  ${idx + 1}. [${status}] [${task.priority.toUpperCase()}] ${task.task_description}`,
      );
      const saidPart = task.deadline_raw ? ` | Said: "${task.deadline_raw}"` : '';
      lines.push(
        `     Assignee: ${task.assignee} | Amount: ${amount} | Due: ${task.deadline_standardized}${saidPart}`,
      );
    });
  }

  if (result.key_dates_events.length > 0) {
    lines.push('');
    lines.push('Key Dates & Events:');
    result.key_dates_events.forEach((ev) => {
      lines.push(`  - ${ev.event} (${ev.deadline_standardized})`);
    });
  }

  lines.push('');
  lines.push(`Detected Language: ${result.detected_language}`);
  lines.push('Draft Replies:');
  lines.push(`  [Professional English] ${result.draft_replies.professional_english}`);
  lines.push(
    `  [${result.detected_language} (Romanized)] ${result.draft_replies.selected_dialect_romanized}`,
  );
  if (result.draft_replies.native_script) {
    lines.push(`  [Native Script] ${result.draft_replies.native_script}`);
  }
  lines.push(`  [Respectful Boss] ${result.draft_replies.respectful_boss}`);
  lines.push(`  [Vendor / Client] ${result.draft_replies.vendor_client}`);
  lines.push(`  [Casual Bro] ${result.draft_replies.casual_bro}`);
  lines.push(`  [Polite Decline] ${result.draft_replies.polite_rejection}`);
  lines.push(`  [WhatsApp Summary]\n${result.draft_replies.whatsapp_bullet_summary}`);

  return lines.join('\n');
}

function resolveTaskAmountLabel(
  task: ExtractedTask,
  result: ExtractionResult,
): string {
  if (typeof task.amount_inr === 'number' && Number.isFinite(task.amount_inr) && task.amount_inr > 0) {
    return `₹${task.amount_inr.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }

  const taskDescription = task.task_description;
  const assignee = task.assignee;
  const inlineMatch = taskDescription.match(/(?:₹|Rs\.?\s*)([\d,]+(?:\.\d+)?)/i);
  if (inlineMatch?.[1]) {
    const parsed = Number(inlineMatch[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      return `₹${parsed.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    }
  }

  const txs = result.payments_and_khata?.has_payment_info
    ? result.payments_and_khata.transactions
    : [];
  if (txs.length > 0) {
    const lowerDesc = taskDescription.toLowerCase();
    const lowerAssignee = assignee.toLowerCase();
    const matchedTx = txs.find(
      (tx) =>
        (lowerAssignee &&
          lowerAssignee !== 'unassigned / general' &&
          (tx.payer.toLowerCase().includes(lowerAssignee) ||
            tx.payee.toLowerCase().includes(lowerAssignee))) ||
        (tx.note && lowerDesc.includes(tx.note.toLowerCase())),
    );
    if (matchedTx) {
      return `₹${matchedTx.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    }
    if (
      txs.length === 1 &&
      /(pay|settle|advance|bill|upi|gpay|rupee|amount|cash|balance)/i.test(lowerDesc)
    ) {
      return `₹${txs[0].amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    }
  }

  return 'N/A';
}

export function formatChecklistForWhatsApp(result: ExtractionResult): string {
  const lines: string[] = ['📌 *Action Items & Next Steps*', ''];

  if (result.tasks.length === 0) {
    lines.push(`• *Task:* ${getEnglishSummary(result.summary)}`);
    lines.push('  - Assignee: Anyone');
    lines.push('  - Amount: N/A');
    lines.push('  - Deadline: Not specified');
    lines.push('  - Priority: Med');
  } else {
    result.tasks.forEach((task, idx) => {
      const assignee =
        !task.assignee || task.assignee === 'Unassigned / General' ? 'Anyone' : task.assignee;
      const amount = resolveTaskAmountLabel(task, result);
      const deadline =
        task.deadline_standardized && task.deadline_standardized !== 'Not specified'
          ? task.deadline_standardized
          : task.deadline_raw || 'Not specified';
      const priority = task.priority === 'Medium' ? 'Med' : task.priority;

      lines.push(`• *Task:* ${task.task_description}`);
      lines.push(`  - Assignee: ${assignee}`);
      lines.push(`  - Amount: ${amount}`);
      lines.push(`  - Deadline: ${deadline}`);
      lines.push(`  - Priority: ${priority}`);
      if (idx < result.tasks.length - 1) {
        lines.push('');
      }
    });
  }

  lines.push('');
  lines.push('---------------------------');
  lines.push('_Generated via Chat2Action_');
  lines.push(buildAttributedShareUrl('summary_footer'));

  return lines.join('\n');
}

function getTabularTaskRows(result: ExtractionResult): Array<[string, string, string, string, string]> {
  return result.tasks.map((task) => {
    const taskName = task.task_description || 'Untitled action item';
    const assignee =
      !task.assignee || task.assignee === 'Unassigned / General' ? 'Anyone' : task.assignee;
    const amount = resolveTaskAmountLabel(task, result);
    const deadline =
      task.deadline_standardized && task.deadline_standardized !== 'Not specified'
        ? task.deadline_standardized
        : task.deadline_raw || 'Not specified';
    const status = task.completed ? 'Done' : 'Pending';
    return [taskName, assignee, amount, deadline, status];
  });
}

function neutralizeSpreadsheetFormula(value: string): string {
  if (/^[\t\r=+\-@]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function sanitizeTsvCell(value: string): string {
  const cleaned = String(value).replace(/[\t\r\n]+/g, ' ').trim();
  return neutralizeSpreadsheetFormula(cleaned);
}

export function formatTasksAsTsv(result: ExtractionResult): string {
  const headers = ['Task', 'Assignee', 'Amount (₹)', 'Deadline', 'Status'];
  const rows = getTabularTaskRows(result);
  return [
    headers.map(sanitizeTsvCell).join('\t'),
    ...rows.map((row) => row.map(sanitizeTsvCell).join('\t')),
  ].join('\n');
}

function escapeCsvCell(value: string): string {
  const normalized = neutralizeSpreadsheetFormula(String(value).replace(/\r?\n/g, ' ').trim());
  return `"${normalized.replace(/"/g, '""')}"`;
}

export function formatTasksAsCsv(result: ExtractionResult): string {
  const headers = ['Task', 'Assignee', 'Amount (INR)', 'Deadline', 'Status'];
  const rows = getTabularTaskRows(result);
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function formatLocalCalendarStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function parseIsoDateTimeFallback(rawIso?: string): { start: Date; hasTime: boolean } | null {
  if (!rawIso) return null;
  const trimmed = rawIso.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 10, 0, 0, 0);
    if (Number.isNaN(dt.getTime())) return null;
    return { start: dt, hasTime: false };
  }

  const localIsoMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/,
  );
  if (localIsoMatch) {
    const dt = new Date(
      Number(localIsoMatch[1]),
      Number(localIsoMatch[2]) - 1,
      Number(localIsoMatch[3]),
      Number(localIsoMatch[4]),
      Number(localIsoMatch[5]),
      Number(localIsoMatch[6] || '0'),
      0,
    );
    if (Number.isNaN(dt.getTime())) return null;
    return { start: dt, hasTime: true };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return { start: parsed, hasTime: true };
}

/**
 * Resolves a 1-hour event window using strict Indian DD/MM/YYYY parsing first:
 * - Date + explicit time -> 1 hour starting at extracted time
 * - Date only -> 10:00 AM - 11:00 AM on that date
 * - No date specified -> tomorrow 10:00 AM - 11:00 AM
 */
function resolveCalendarWindow(
  deadlineStandardized?: string,
  deadlineIso?: string,
  deadlineRaw?: string,
): { start: Date; end: Date } {
  const parsedIndian =
    parseIndianDateString(deadlineStandardized) || parseIndianDateString(deadlineRaw);

  let start: Date;
  if (parsedIndian) {
    const dt = new Date(parsedIndian.timestampMs);
    if (!parsedIndian.hasTime) {
      dt.setHours(10, 0, 0, 0);
    }
    start = dt;
  } else {
    const parsedIso = parseIsoDateTimeFallback(deadlineIso);
    if (parsedIso) {
      start = parsedIso.start;
    } else {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(10, 0, 0, 0);
      start = tomorrow;
    }
  }

  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return { start, end };
}

export function buildGoogleCalendarUrl(task: ExtractedTask, result: ExtractionResult): string {
  const assignee =
    !task.assignee || task.assignee === 'Unassigned / General' ? 'Self' : task.assignee;
  const title = `${task.task_description} (Assignee: ${assignee})`;
  const { start, end } = resolveCalendarWindow(
    task.deadline_standardized,
    task.deadline_iso,
    task.deadline_raw,
  );
  const datesParam = `${formatLocalCalendarStamp(start)}/${formatLocalCalendarStamp(end)}`;
  const amountLabel = resolveTaskAmountLabel(task, result);

  const detailLines = [
    `Assignee: ${assignee}`,
    `Priority: ${task.priority}`,
    ...(amountLabel !== 'N/A' ? [`Amount: ${amountLabel}`] : []),
    ...(task.deadline_standardized && task.deadline_standardized !== 'Not specified'
      ? [`Deadline: ${task.deadline_standardized}`]
      : []),
    '',
    `Summary: ${getEnglishSummary(result.summary)}`,
  ];

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: datesParam,
    details: detailLines.join('\n'),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildEventGoogleCalendarUrl(
  ev: KeyDateEvent,
  result: ExtractionResult,
): string {
  const { start, end } = resolveCalendarWindow(
    ev.deadline_standardized,
    ev.iso_datetime,
    ev.deadline_raw,
  );
  const datesParam = `${formatLocalCalendarStamp(start)}/${formatLocalCalendarStamp(end)}`;
  const venue = ev.venue?.trim() || result.document_highlights?.event_venue?.trim() || '';
  const pnr = result.document_highlights?.pnr_number?.trim() || '';
  const travelSummary = result.document_highlights?.travel_summary?.trim() || '';

  const detailLines = [
    ...(ev.deadline_standardized && ev.deadline_standardized !== 'Not specified'
      ? [`When: ${ev.deadline_standardized}`]
      : []),
    ...(venue ? [`Venue / Station: ${venue}`] : []),
    ...(pnr ? [`PNR: ${pnr}`] : []),
    ...(travelSummary ? [`Travel Info: ${travelSummary}`] : []),
    ...(result.document_highlights?.dress_code_or_notes
      ? [`Notes: ${result.document_highlights.dress_code_or_notes}`]
      : []),
    '',
    `Summary: ${getEnglishSummary(result.summary)}`,
  ];

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.event,
    dates: datesParam,
    details: detailLines.join('\n'),
    ...(venue ? { location: venue } : {}),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function generateIcsCalendar(result: ExtractionResult): {
  icsContent: string;
  eventCount: number;
} {
  const nowStamp = formatIcsUtcStamp(new Date());
  const vevents: string[] = [];

  const pushEvent = (
    uidSuffix: string,
    summary: string,
    description: string,
    start: Date,
    end: Date,
    location?: string,
  ) => {
    const lines: string[] = [
      'BEGIN:VEVENT',
      `UID:chat2action-${Date.now()}-${uidSuffix}@chat2action.app`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${formatLocalCalendarStamp(start)}`,
      `DTEND:${formatLocalCalendarStamp(end)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      ...(location ? [`LOCATION:${escapeIcsText(location)}`] : []),
      `DESCRIPTION:${escapeIcsText(description)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Reminder',
      'TRIGGER:-PT30M',
      'END:VALARM',
      'END:VEVENT',
    ];
    vevents.push(lines.join('\r\n'));
  };

  result.key_dates_events.forEach((ev, idx) => {
    const { start, end } = resolveCalendarWindow(
      ev.deadline_standardized,
      ev.iso_datetime,
      ev.deadline_raw,
    );
    const location = ev.venue?.trim() || result.document_highlights?.event_venue?.trim() || '';
    pushEvent(
      `ev-${idx}`,
      ev.event,
      `Extracted by Chat2Action (${ev.deadline_standardized}${ev.deadline_raw ? ` · Said: "${ev.deadline_raw}"` : ''})\n\nContext: ${getEnglishSummary(result.summary)}`,
      start,
      end,
      location || undefined,
    );
  });

  result.tasks
    .filter((task) => !task.completed)
    .forEach((task, idx) => {
      const assignee =
        !task.assignee || task.assignee === 'Unassigned / General' ? 'Self' : task.assignee;
      const amountLabel = resolveTaskAmountLabel(task, result);
      const { start, end } = resolveCalendarWindow(
        task.deadline_standardized,
        task.deadline_iso,
        task.deadline_raw,
      );
      pushEvent(
        `task-${idx}`,
        `${task.task_description} (Assignee: ${assignee})`,
        `Assignee: ${assignee}\nPriority: ${task.priority}${amountLabel !== 'N/A' ? `\nAmount: ${amountLabel}` : ''}\nDeadline: ${task.deadline_standardized}${task.deadline_raw ? ` (Said: "${task.deadline_raw}")` : ''}\n\nSummary: ${getEnglishSummary(result.summary)}`,
        start,
        end,
      );
    });

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Chat2Action//IN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...vevents,
    'END:VCALENDAR',
  ].join('\r\n');

  return {
    icsContent,
    eventCount: vevents.length,
  };
}
