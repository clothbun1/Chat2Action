import { describe, expect, it } from 'vitest';
import { redactSensitiveInfo } from '../src/utils/piiRedactor';

describe('piiRedactor', () => {
  it('masks Indian phone numbers, emails, and bank/card accounts while preserving UPI IDs and ₹ amounts', () => {
    const input =
      'Call Priya at +91 98765 43210 or email priya.sharma@example.com. Send ₹12500 to rahul@okicici or A/C 1234-5678-9012-3456 and 987654321012.';
    const res = redactSensitiveInfo(input);

    expect(res.maskedText).toContain('[PHONE_MASKED]');
    expect(res.maskedText).toContain('[EMAIL_MASKED]');
    expect(res.maskedText).toContain('[ACCOUNT_MASKED]');
    expect(res.maskedText).toContain('rahul@okicici');
    expect(res.maskedText).toContain('₹12500');
    expect(res.counts.phones).toBe(1);
    expect(res.counts.emails).toBe(1);
    expect(res.counts.accounts).toBe(2);
    expect(res.totalMasked).toBe(4);
  });

  it('handles empty text safely', () => {
    const res = redactSensitiveInfo('');
    expect(res.maskedText).toBe('');
    expect(res.totalMasked).toBe(0);
  });
});
