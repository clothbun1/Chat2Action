export interface WhatsAppCleanResult {
  cleanedText: string;
  didClean: boolean;
  didStripClutter: boolean;
  invisibleMarksRemoved: number;
  timestampsRemoved: number;
  noiseLinesRemoved: number;
}

const INVISIBLE_UNICODE_REGEX = /[\u200E\u200F\u202A-\u202E\uFEFF]/g;

// Matches iOS bracket timestamps at the start of a line:
// e.g. "[10:42 AM, 09/12/2026] Amit:" or "[09/12/2026, 22:15:05] +91 98765 43210:"
const IOS_TIMESTAMP_PREFIX_REGEX =
  /^\s*\[(?:\d{1,4}[./-]\d{1,2}[./-]\d{2,4}[,\s]+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?|\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?[,\s]+\d{1,4}[./-]\d{1,2}[./-]\d{2,4})\]\s*/i;

// Matches Android dash timestamps at the start of a line:
// e.g. "09/12/2026, 10:42 am - Amit:" or "09/12/26, 22:15 - Rohit:" or "10:42 am, 09/12/2026 - Amit:"
const ANDROID_TIMESTAMP_PREFIX_REGEX =
  /^\s*(?:\d{1,4}[./-]\d{1,2}[./-]\d{2,4}[,\s]+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?|\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?[,\s]+\d{1,4}[./-]\d{1,2}[./-]\d{2,4})\s*[-–—]\s*/i;

const SENDER_LINE_REGEX = /^([^:\n]{1,80}):\s*(.*)$/;

const ENCRYPTION_SYSTEM_LINE_REGEX =
  /^Messages and calls are end-to-end encrypted\b/i;

const NOISE_BODY_REGEX =
  /^(?:<Media omitted>|(?:image|sticker|video|audio|voice|gif|document|contact card)\s+omitted|\(file attached\)|This message was deleted\.?|You deleted this message\.?|null)$/i;

const INLINE_FILE_ATTACHED_SUFFIX_REGEX = /\s*\(file attached\)\s*$/i;

export function cleanWhatsAppChatDetailed(rawText: string): WhatsAppCleanResult {
  if (!rawText) {
    return {
      cleanedText: '',
      didClean: false,
      didStripClutter: false,
      invisibleMarksRemoved: 0,
      timestampsRemoved: 0,
      noiseLinesRemoved: 0,
    };
  }

  // Normalize line endings and iOS narrow/non-breaking spaces inside timestamps
  let working = rawText.replace(/\r\n?/g, '\n').replace(/[\u00A0\u202F]/g, ' ');

  const invisibleMatches = working.match(INVISIBLE_UNICODE_REGEX);
  const invisibleMarksRemoved = invisibleMatches ? invisibleMatches.length : 0;
  if (invisibleMarksRemoved > 0) {
    working = working.replace(INVISIBLE_UNICODE_REGEX, '');
  }

  const lines = working.split('\n');
  const cleanedLines: string[] = [];
  let timestampsRemoved = 0;
  let noiseLinesRemoved = 0;

  for (const rawLine of lines) {
    let line = rawLine;

    if (IOS_TIMESTAMP_PREFIX_REGEX.test(line)) {
      line = line.replace(IOS_TIMESTAMP_PREFIX_REGEX, '');
      timestampsRemoved += 1;
    } else if (ANDROID_TIMESTAMP_PREFIX_REGEX.test(line)) {
      line = line.replace(ANDROID_TIMESTAMP_PREFIX_REGEX, '');
      timestampsRemoved += 1;
    }

    const trimmedLine = line.trim();

    if (trimmedLine.length === 0) {
      cleanedLines.push('');
      continue;
    }

    if (ENCRYPTION_SYSTEM_LINE_REGEX.test(trimmedLine) || NOISE_BODY_REGEX.test(trimmedLine)) {
      noiseLinesRemoved += 1;
      continue;
    }

    const senderMatch = trimmedLine.match(SENDER_LINE_REGEX);
    if (senderMatch) {
      const sender = senderMatch[1].trim();
      const body = senderMatch[2].trim();

      if (ENCRYPTION_SYSTEM_LINE_REGEX.test(body) || NOISE_BODY_REGEX.test(body)) {
        noiseLinesRemoved += 1;
        continue;
      }

      if (INLINE_FILE_ATTACHED_SUFFIX_REGEX.test(body)) {
        const strippedBody = body.replace(INLINE_FILE_ATTACHED_SUFFIX_REGEX, '').trim();
        noiseLinesRemoved += 1;
        if (!strippedBody) {
          continue;
        }
        cleanedLines.push(`${sender}: ${strippedBody}`);
        continue;
      }

      cleanedLines.push(`${sender}: ${body}`);
      continue;
    }

    if (INLINE_FILE_ATTACHED_SUFFIX_REGEX.test(trimmedLine)) {
      const stripped = trimmedLine.replace(INLINE_FILE_ATTACHED_SUFFIX_REGEX, '').trim();
      noiseLinesRemoved += 1;
      if (!stripped) {
        continue;
      }
      cleanedLines.push(stripped);
      continue;
    }

    cleanedLines.push(line.replace(/[ \t]+$/g, ''));
  }

  const collapsed = cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const normalizedOriginal = rawText.replace(/\r\n?/g, '\n').trim();
  const didClean = collapsed !== normalizedOriginal;
  const didStripClutter =
    invisibleMarksRemoved > 0 || timestampsRemoved > 0 || noiseLinesRemoved > 0;

  return {
    cleanedText: collapsed,
    didClean,
    didStripClutter,
    invisibleMarksRemoved,
    timestampsRemoved,
    noiseLinesRemoved,
  };
}

export function cleanWhatsAppChat(rawText: string): string {
  return cleanWhatsAppChatDetailed(rawText).cleanedText;
}
