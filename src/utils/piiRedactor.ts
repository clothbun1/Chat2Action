export interface PiiBreakdown {
  phones: number;
  accounts: number;
  emails: number;
}

export interface PiiRedactionResult {
  maskedText: string;
  totalMasked: number;
  counts: PiiBreakdown;
}

const CURRENCY_PREFIX_REGEX = /(?:₹|Rs\.?|INR)\s*$/i;

function isPrecededByCurrency(fullText: string, offset: number): boolean {
  if (offset <= 0) return false;
  const lookback = fullText.slice(Math.max(0, offset - 12), offset);
  return CURRENCY_PREFIX_REGEX.test(lookback);
}

/**
 * Pure client-side PII redaction filter.
 * Runs in the browser before any text payload leaves for /api/extract or Gemini.
 * Preserves currency amounts (₹ / Rs / INR) and UPI handles (e.g. name@okicici)
 * while scrubbing email addresses, Indian phone numbers, and 9-18 digit bank/card numbers.
 */
export function redactSensitiveInfo(text: string): PiiRedactionResult {
  if (!text) {
    return {
      maskedText: '',
      totalMasked: 0,
      counts: { phones: 0, accounts: 0, emails: 0 },
    };
  }

  let phones = 0;
  let accounts = 0;
  let emails = 0;

  // 1. Scrub email addresses first (TLD dot distinguishes emails from UPI IDs like name@okicici)
  let scrubbed = text.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    () => {
      emails += 1;
      return '[EMAIL_MASKED]';
    },
  );

  // 2. Scrub grouped 4-digit card / account sequences (e.g. 1234-5678-9012-3456 or 1234 5678 9012 3456)
  scrubbed = scrubbed.replace(
    /(?<![\dA-Za-z])\d{4}(?:[\s-]\d{4}){2,3}(?![\dA-Za-z])/g,
    (match, offset, fullStr) => {
      if (isPrecededByCurrency(fullStr, offset)) {
        return match;
      }
      accounts += 1;
      return '[ACCOUNT_MASKED]';
    },
  );

  // 3. Scrub Indian 10-digit mobile numbers starting with 6-9 (optional +91 / 91 / 0 prefix, spaces/hyphens)
  scrubbed = scrubbed.replace(
    /(?:(?<!\d)\+91[\s-]?|(?<![\dA-Za-z])(?:91[\s-]?|0)?)[6-9](?:[\s-]?\d){9}(?![\dA-Za-z])/g,
    (match, offset, fullStr) => {
      if (isPrecededByCurrency(fullStr, offset)) {
        return match;
      }
      phones += 1;
      return '[PHONE_MASKED]';
    },
  );

  // 4. Scrub standalone 9-to-18 digit numeric sequences (bank accounts, card numbers) not preceded by currency symbols
  scrubbed = scrubbed.replace(
    /(?<!\d)\d{9,18}(?!\d)/g,
    (match, offset, fullStr) => {
      if (isPrecededByCurrency(fullStr, offset)) {
        return match;
      }
      accounts += 1;
      return '[ACCOUNT_MASKED]';
    },
  );

  return {
    maskedText: scrubbed,
    totalMasked: phones + accounts + emails,
    counts: { phones, accounts, emails },
  };
}
