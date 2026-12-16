import { describe, expect, it } from 'vitest';
import type { ExtractionResult } from '../src/types';
import { formatTasksAsCsv, formatTasksAsTsv } from '../src/utils/exportTools';

const SAMPLE_RESULT: ExtractionResult = {
  detected_category: 'General Chat',
  detected_language: 'Hinglish',
  language_confidence_signals: [],
  summary: {
    english: 'Sample summary',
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
    professional_english: '',
    selected_dialect_romanized: '',
    native_script: '',
    respectful_boss: '',
    vendor_client: '',
    casual_bro: '',
    polite_rejection: '',
    whatsapp_bullet_summary: '',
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
