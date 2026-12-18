import { describe, expect, it } from 'vitest';
import type { ExtractionResult } from '../src/types';
import {
  formatChecklistForWhatsApp,
  formatTasksAsCsv,
  formatTasksAsPlainText,
  formatTasksAsTsv,
  formatWhatsAppSafeText,
} from '../src/utils/exportTools';

const SAMPLE_RESULT: ExtractionResult = {
  detected_category: 'General Chat',
  detected_language: 'Hinglish',
  language_confidence_signals: [],
  summary: {
    english: '## Weekly Sync &amp; Rohan&#39;s **Goa** plan',
    original_language: null,
    detected_language: 'Hinglish',
  },
  transcript: '',
  tasks: [
    {
      id: 't1',
      task_description: '=cmd|\' /C calc\'!A0',
      assignee: '+SUM(1,2)',
      amount_inr: 500,
      deadline_raw: '',
      deadline_standardized: '-1+1',
      deadline_relative_label: 'Today',
      priority: 'High',
      completed: false,
    },
    {
      id: 't2',
      task_description: '@evil_macro("test")',
      assignee: 'Rohan',
      amount_inr: null,
      deadline_raw: '',
      deadline_standardized: 'Not specified',
      deadline_relative_label: 'Not specified',
      priority: 'Medium',
      completed: false,
    },
  ],
  key_dates_events: [],
  draft_replies: {
    polite: 'Sure &amp; noted — sending &quot;final&quot; deck.',
    direct: 'Sending the final deck by 5 PM.',
    witty: 'Haan **done** hai bhai, chai ke saath deck bhi ready!',
    professional_english: 'Sure &amp; noted — sending &quot;final&quot; deck.',
    selected_dialect_romanized: 'Haan **done** hai bhai.',
    native_script: '',
    respectful_boss: 'Noted sir.',
    vendor_client: 'Confirmed.',
    casual_bro: 'Cool bro.',
    polite_rejection: 'Not today.',
    whatsapp_bullet_summary: '### Bullets\n• Send **deck** &amp; invoice',
  },
  payments_and_khata: {
    has_payment_info: false,
    settlement_summary: '',
    transactions: [],
  },
};

describe('exportTools spreadsheet formula neutralization', () => {
  it('neutralizes formula prefixes (=, +, -, @) in CSV cells', () => {
    const csv = formatTasksAsCsv(SAMPLE_RESULT);
    expect(csv).toContain("\"'=cmd|'");
    expect(csv).toContain("\"'+SUM(1,2)\"");
    expect(csv).toContain("\"'-1+1\"");
    expect(csv).toContain("\"'@evil_macro(\"\"test\"\")\"");
  });

  it('neutralizes formula prefixes in TSV cells for Excel/Google Sheets', () => {
    const tsv = formatTasksAsTsv(SAMPLE_RESULT);
    expect(tsv).toContain("'=cmd|");
    expect(tsv).toContain("'+SUM(1,2)");
    expect(tsv).toContain("'-1+1");
    expect(tsv).toContain("'@evil_macro(");
  });
});

describe('exportTools WhatsApp formatting and entity decoding', () => {
  it('strips raw # headings, converts **bold** to WhatsApp *bold*, and decodes HTML entities', () => {
    const cleaned = formatWhatsAppSafeText(
      '## Plan &amp; Agenda\nRohan&#39;s &quot;urgent&quot; **bill**\n\n\n\nNext line',
    );
    expect(cleaned).toBe('Plan & Agenda\nRohan\'s "urgent" *bill*\n\nNext line');
    expect(cleaned).not.toContain('#');
    expect(cleaned).not.toContain('&amp;');
    expect(cleaned).not.toContain('&#39;');
    expect(cleaned).not.toContain('**');
  });

  it('formats Copy Full Summary and Share to WhatsApp with crisp *bold* and zero broken entities', () => {
    const fullSummary = formatTasksAsPlainText(SAMPLE_RESULT);
    expect(fullSummary).toContain('📋 *Chat2Action Summary*');
    expect(fullSummary).toContain("Weekly Sync & Rohan's *Goa* plan");
    expect(fullSummary).toContain('*Polite:* Sure & noted — sending "final" deck.');
    expect(fullSummary).toContain('*Direct:* Sending the final deck by 5 PM.');
    expect(fullSummary).toContain('*Witty:* Haan *done* hai bhai, chai ke saath deck bhi ready!');
    expect(fullSummary).toContain('*deck* & invoice');
    expect(fullSummary).not.toContain('==============================');
    expect(fullSummary).not.toContain('&amp;');
    expect(fullSummary).not.toContain('###');

    const waChecklist = formatChecklistForWhatsApp(SAMPLE_RESULT);
    expect(waChecklist).toContain('📌 *Action Items & Next Steps*');
    expect(waChecklist).toContain("Weekly Sync & Rohan's *Goa* plan");
    expect(waChecklist).toContain('_Generated via Chat2Action_');
    expect(waChecklist).not.toContain('---------------------------');
    expect(waChecklist).not.toContain('&amp;');
    expect(waChecklist).not.toContain('##');
  });
});
