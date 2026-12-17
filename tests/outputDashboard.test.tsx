import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { OutputDashboard } from '../src/components/OutputDashboard';
import type { ExtractionResult } from '../src/types';

const BANGALORE_ESCALATION_RESULT: ExtractionResult = {
  detected_category: 'Office / Corporate',
  detected_language: 'Hinglish',
  output_language: 'english',
  language_confidence_signals: ['kal subah', 'ko', 'tak', 'deti hoon'],
  summary: {
    english: 'Client demo pre-poned to tomorrow 10:30 AM; Sneha fixing staging 500 error by 7 PM EOD and Rahul updating deck by 8 PM.',
    original_language: null,
    detected_language: 'Hinglish',
  },
  transcript: 'raw text',
  tasks: [
    {
      id: 'task-1',
      task_description: 'Fix staging checkout payment webhook timeout 500 error',
      assignee: 'Sneha',
      amount_inr: null,
      deadline_raw: '7 PM EOD tak',
      deadline_standardized: '17/12/2026, 07:00 PM',
      deadline_relative_label: 'Today 7:00 PM',
      priority: 'High',
      dependencies: 'None',
      completed: false,
    },
    {
      id: 'task-2',
      task_description: 'Update deck slides with new metrics and share via email',
      assignee: 'Rahul',
      amount_inr: null,
      deadline_raw: 'before 8 PM tonight',
      deadline_standardized: '17/12/2026, 08:00 PM',
      deadline_relative_label: 'Today 8:00 PM',
      priority: 'High',
      dependencies: 'None',
      completed: false,
    },
  ],
  key_dates_events: [
    {
      event: 'Client Demo',
      deadline_raw: 'kal subah 10:30 AM',
      deadline_standardized: '18/12/2026, 10:30 AM',
      deadline_relative_label: 'Tomorrow 10:30 AM',
    },
  ],
  unresolved_decisions: [],
  draft_replies: {
    professional_english: 'Noted, we will share the updated metrics and fix before the demo.',
    selected_dialect_romanized: 'Noted Karthik, 7 PM tak fix aur 8 PM tak deck share kar dete hain.',
    native_script: '',
    respectful_boss: 'Sure Karthik, noted.',
    vendor_client: 'Fix and deck updates will be ready ahead of the 10:30 AM demo.',
    casual_bro: 'On it, fixing webhook now!',
    polite_rejection: 'Could we shift the review by 30 mins if staging takes longer?',
    whatsapp_bullet_summary: '*Tasks:*\n- Sneha: Webhook fix by 7 PM\n- Rahul: Deck by 8 PM',
  },
  payments_and_khata: {
    has_payment_info: false,
    settlement_summary: '',
    participants_all: [],
    transactions: [],
    expenses: [],
    upi_contacts: [],
  },
  office_data: {
    action_items: [
      {
        action: 'Fix staging checkout 500 error',
        owner: 'Sneha',
        deadline: '17/12/2026, 07:00 PM',
        dependencies: 'None',
      },
    ],
    people_to_loop: ['Karthik (PM)', 'Sneha', 'Rahul'],
    milestones: [
      { title: 'Client Demo (Pre-poned)', when: '18/12/2026, 10:30 AM' },
    ],
    corporate_reply_draft: 'Hi Karthik, noted on the 10:30 AM client demo. Sneha is resolving the checkout webhook timeout by 7 PM EOD and Rahul will email the updated deck before 8 PM.',
  },
};

const noop = vi.fn();

describe('OutputDashboard presentation & deduplication', () => {
  it('renders priority-first tabs, hides empty Khata card, removes Corporate Milestones/Draft & context cues on Tasks tab', () => {
    const html = renderToStaticMarkup(
      <OutputDashboard
        result={BANGALORE_ESCALATION_RESULT}
        resultKey={1}
        isLoading={false}
        onToggleTask={noop}
        onEditTask={noop}
        onAddTask={noop}
        onDeleteTask={noop}
        onToggleTransactionSettled={noop}
        onSwitchOutputLanguageAndReextract={noop}
        activeTab="actions"
        hasUploadedMedia={false}
      />,
    );

    expect(html).toContain('Tasks (2)');
    expect(html).toContain('Replies');
    expect(html).toContain('Dates &amp; People (4)');
    expect(html).toContain('Add Expense');
    expect(html).not.toContain('Khata &amp; ₹ Splits');
    expect(html).not.toContain('Corporate Milestones');
    expect(html).not.toContain('Corporate Acknowledgment Draft');
    expect(html).not.toContain('Context cues:');
    expect(html).not.toContain('View transcript / OCR text');
    expect(html).not.toContain('Same as Input');
  });

  it('deduplicates Client Demo and displays People to Loop inside Dates & People tab', () => {
    const html = renderToStaticMarkup(
      <OutputDashboard
        result={BANGALORE_ESCALATION_RESULT}
        resultKey={1}
        isLoading={false}
        onToggleTask={noop}
        onEditTask={noop}
        onAddTask={noop}
        onDeleteTask={noop}
        onToggleTransactionSettled={noop}
        activeTab="dates_poll"
        hasUploadedMedia={true}
      />,
    );

    const demoMatches = html.match(/Client Demo/g) ?? [];
    expect(demoMatches).toHaveLength(1);
    expect(html).toContain('People to Loop (3)');
    expect(html).toContain('Karthik (PM)');
    expect(html).toContain('View transcript / OCR text');
  });

  it('shows marketing showcase and export guide on initial empty state', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('From messy group chat to ready-to-act plan');
    expect(html).toContain('How to export a WhatsApp group chat');
  });
});
