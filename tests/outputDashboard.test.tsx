import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { KhataCard } from '../src/components/KhataCard';
import { OutputDashboard } from '../src/components/OutputDashboard';
import type { ExtractionResult } from '../src/types';
import { SAMPLE_KHATA_EXTRACTION_RESULT } from '../src/utils/khataSplit';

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

  it('renders sleek 1-line empty state in KhataCard when no expenses exist', () => {
    const html = renderToStaticMarkup(
      <KhataCard
        khata={BANGALORE_ESCALATION_RESULT.payments_and_khata}
        onToggleSettled={noop}
      />,
    );

    expect(html).toContain('See who paid, who owes, and copy a ready UPI reminder.');
    expect(html).toContain('No expenses detected in this chat.');
    expect(html).toContain('Add Expense');
    expect(html).not.toContain('Sample Split');
    expect(html).not.toContain('WHO PAYS WHOM');
  });

  it('renders 3-tier scannable layout in KhataCard when expenses exist', () => {
    const html = renderToStaticMarkup(
      <KhataCard
        khata={SAMPLE_KHATA_EXTRACTION_RESULT.payments_and_khata}
        onToggleSettled={noop}
      />,
    );

    expect(html).toContain('See who paid, who owes, and copy a ready UPI reminder.');
    expect(html).toContain('Total Spent');
    expect(html).toContain('₹5,600');
    expect(html).toContain('People');
    expect(html).toContain('Transfers Needed');
    expect(html).toContain('3 UPI payments');
    expect(html).toContain('WHO PAYS WHOM');
    expect(html).toContain('Copy Reminder');
    expect(html).toContain('See how the math works (per person)');
    expect(html).toContain('Gets back');
    expect(html).toContain('Owes');
    expect(html).toContain('excluded from Drinks');
    expect(html).toContain('Add your UPI ID to include payment details in WhatsApp reminders');
    expect(html).toContain('Copy Hisab for WhatsApp');
    expect(html).toContain('View itemized expenses (3)');
    expect(html).toContain('Exclude someone:');
    expect(html).toContain('Edit amount in INR for Innova Cab');
    expect(html).not.toContain('Sample Split');
  });

  it('renders live scannable UPI QR card with white quiet zone when a valid UPI ID is present', () => {
    const store = new Map<string, string>([['chat2action_upi_id', 'test@okicici']]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => store.set(key, val),
        removeItem: (key: string) => store.delete(key),
      },
    });

    try {
      const html = renderToStaticMarkup(
        <KhataCard
          khata={SAMPLE_KHATA_EXTRACTION_RESULT.payments_and_khata}
          onToggleSettled={noop}
        />,
      );

      expect(html).toContain('data-testid="live-upi-qr-card"');
      expect(html).toContain('<svg');
      expect(html).toContain('bg-white p-3');
      expect(html).toContain('test@okicici');
      expect(html).toContain('Scan with GPay • PhonePe • Paytm');
      expect(html).toContain('Hide QR');
      expect(html).toContain('Share QR to WhatsApp');
      expect(html).toContain('bg-[#15803D]');
      expect(html).toContain('Download QR');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('renders Deposit, Refund, and Direct Pay badges plus clear advance/refund math in KhataCard', () => {
    const html = renderToStaticMarkup(
      <KhataCard
        khata={{
          has_payment_info: true,
          settlement_summary: 'Villa advance & refund',
          participants_all: ['Rohan', 'Ananya', 'Kabir'],
          expenses: [
            {
              id: 'dep-1',
              type: 'deposit',
              title: 'Goa Villa Advance',
              description: 'Goa Villa Advance',
              paidBy: 'Rohan',
              paid_by: 'Rohan',
              amount: 5000,
              split_type: 'equal',
              included_participants: ['Rohan', 'Ananya', 'Kabir'],
            },
            {
              id: 'ref-1',
              type: 'refund',
              linkedTo: 'Goa Villa Advance',
              title: 'Villa Partial Refund',
              description: 'Villa Partial Refund',
              paidBy: 'Rohan',
              paid_by: 'Rohan',
              amount: 2000,
              split_type: 'equal',
              included_participants: ['Rohan', 'Ananya', 'Kabir'],
            },
            {
              id: 'set-1',
              type: 'settlement',
              title: 'Sent on GPay',
              description: 'Sent on GPay',
              paidBy: 'Ananya',
              paid_by: 'Ananya',
              amount: 1000,
              split_type: 'equal',
              included_participants: ['Rohan'],
            },
          ],
          transactions: [],
          upi_contacts: [],
        }}
        onToggleSettled={noop}
      />,
    );

    expect(html).toContain('Deposit');
    expect(html).toContain('Refund');
    expect(html).toContain('−₹2,000');
    expect(html).toContain('Linked to Goa Villa Advance');
    expect(html).toContain('Direct Pay');
    expect(html).toContain('Ananya → Rohan');
    expect(html).toContain('Paid ₹5,000 (advance) − Refunded ₹2,000 − Received ₹1,000 − Share ₹1,000 =');
    expect(html).toContain('+₹1,000 (Gets back)');
  });

  it('renders Udaipur stress-test KhataCard with exact 3 settlements, Deposit/Refund/Direct Pay badges, and exclusions', () => {
    const html = renderToStaticMarkup(
      <KhataCard
        khata={{
          has_payment_info: true,
          settlement_summary: 'Udaipur trip hisab',
          participants_all: ['Rohan', 'Amit', 'Sneha', 'Priya'],
          expenses: [
            {
              id: 'udaipur-villa-advance',
              type: 'deposit',
              title: 'Airbnb Villa Advance',
              description: 'Airbnb Villa Advance',
              amount: 12000,
              paidBy: 'Rohan',
              paid_by: 'Rohan',
              splitBetween: ['Rohan', 'Amit', 'Sneha', 'Priya'],
              included_participants: ['Rohan', 'Amit', 'Sneha', 'Priya'],
              split_type: 'equal',
            },
            {
              id: 'udaipur-flight-cab',
              type: 'expense',
              title: 'Flight Cab',
              description: 'Flight Cab',
              amount: 2000,
              paidBy: 'Amit',
              paid_by: 'Amit',
              splitBetween: ['Amit', 'Priya'],
              included_participants: ['Amit', 'Priya'],
              split_type: 'equal',
            },
            {
              id: 'udaipur-ambrai-dinner',
              type: 'expense',
              title: 'Dinner at Ambrai',
              description: 'Dinner at Ambrai',
              amount: 3600,
              paidBy: 'Sneha',
              paid_by: 'Sneha',
              splitBetween: ['Rohan', 'Amit', 'Sneha'],
              included_participants: ['Rohan', 'Amit', 'Sneha'],
              excluded: ['Priya'],
              reason: "didn't have alcohol/dinner",
              split_type: 'equal',
            },
            {
              id: 'udaipur-gpay-transfer',
              type: 'settlement',
              linkedTo: 'Airbnb Villa Advance',
              title: 'GPay Villa Advance Transfer',
              description: 'GPay Villa Advance Transfer',
              amount: 1500,
              paidBy: 'Priya',
              paid_by: 'Priya',
              splitBetween: ['Rohan'],
              included_participants: ['Rohan'],
              split_type: 'equal',
            },
            {
              id: 'udaipur-deposit-refund',
              type: 'refund',
              linkedTo: 'Airbnb Villa Advance',
              title: 'Security Deposit Refund',
              description: 'Security Deposit Refund',
              amount: 2000,
              paidBy: 'Rohan',
              paid_by: 'Rohan',
              splitBetween: ['Rohan', 'Amit', 'Sneha', 'Priya'],
              included_participants: ['Rohan', 'Amit', 'Sneha', 'Priya'],
              split_type: 'equal',
            },
            {
              id: 'udaipur-petrol',
              type: 'expense',
              title: 'Petrol',
              description: 'Petrol',
              amount: 2400,
              paidBy: 'Amit',
              paid_by: 'Amit',
              splitBetween: ['Rohan', 'Amit', 'Sneha'],
              included_participants: ['Rohan', 'Amit', 'Sneha'],
              excluded: ['Priya'],
              reason: 'came by train',
              split_type: 'custom_amounts',
              custom_shares: { Rohan: 1200, Amit: 600, Sneha: 600 },
            },
          ],
          transactions: [],
          upi_contacts: [],
        }}
        onToggleSettled={noop}
      />,
    );

    expect(html).toContain('₹18,000');
    expect(html).toContain('3 UPI payments');
    expect(html).toContain('₹2,000');
    expect(html).toContain('₹900');
    expect(html).toContain('₹700');
    expect(html).toContain('Deposit');
    expect(html).toContain('Refund');
    expect(html).toContain('−₹2,000');
    expect(html).toContain('Direct Pay');
    expect(html).toContain('Priya → Rohan');
    expect(html).toContain('Linked to Airbnb Villa Advance');
    expect(html).toContain('Excludes Priya');
    expect(html).toContain('Paid ₹12,000 (advance) − Refunded ₹2,000 − Received ₹1,500 − Share ₹4,900');
    expect(html).toContain('+₹3,600 (Gets back)');
    expect(html).toContain('−₹900 (Owes)');
    expect(html).toContain('−₹700 (Owes)');
    expect(html).toContain('−₹2,000 (Owes)');
  });

  it('renders voice-note extraction with collapsed transcript toggle, tasks with owners/deadlines, and ready-to-send replies', () => {
    const voiceResult: ExtractionResult = {
      ...BANGALORE_ESCALATION_RESULT,
      transcript: 'VOICE_TRANSCRIPT_SECRET_LINE_FOR_COLLAPSED_CHECK',
    };

    const actionsHtml = renderToStaticMarkup(
      <OutputDashboard
        result={voiceResult}
        resultKey={2}
        isLoading={false}
        onToggleTask={noop}
        onEditTask={noop}
        onAddTask={noop}
        onDeleteTask={noop}
        onToggleTransactionSettled={noop}
        activeTab="actions"
        hasUploadedMedia={true}
      />,
    );

    expect(actionsHtml).toContain('View transcript / OCR text');
    expect(actionsHtml).toContain('aria-expanded="false"');
    expect(actionsHtml).not.toContain('VOICE_TRANSCRIPT_SECRET_LINE_FOR_COLLAPSED_CHECK');
    expect(actionsHtml).toContain('Sneha');
    expect(actionsHtml).toContain('Today 7:00 PM');
    expect(actionsHtml).toContain('Add Expense');
    expect(actionsHtml).not.toContain('Sample Split');

    const repliesHtml = renderToStaticMarkup(
      <OutputDashboard
        result={voiceResult}
        resultKey={2}
        isLoading={false}
        onToggleTask={noop}
        onEditTask={noop}
        onAddTask={noop}
        onDeleteTask={noop}
        onToggleTransactionSettled={noop}
        activeTab="replies"
        hasUploadedMedia={true}
      />,
    );

    expect(repliesHtml).toContain('Ready-to-Send Replies');
    expect(repliesHtml).toContain('Hi Karthik, noted on the 10:30 AM client demo.');
    expect(repliesHtml).toContain('Open in WhatsApp');
  });

  it('enforces warm light mode, min-h-[100dvh], zero duplicates, single-line scrollable tabs, 16px inputs, and wa.me sharing', () => {
    const appHtml = renderToStaticMarkup(<App />);
    expect(appHtml).toContain('bg-[#FAF9F6]');
    expect(appHtml).toContain('text-[#18181B]');
    expect(appHtml).toContain('min-h-[100dvh]');
    expect(appHtml).not.toContain('min-h-screen');
    expect(appHtml.match(/Paste screenshot \(Ctrl\+V \/ ⌘V\)/g) ?? []).toHaveLength(1);
    expect(appHtml).not.toContain('+ +');
    expect(appHtml).toContain('text-[16px]');

    const dashboardHtml = renderToStaticMarkup(
      <OutputDashboard
        result={BANGALORE_ESCALATION_RESULT}
        resultKey={3}
        isLoading={false}
        onToggleTask={noop}
        onEditTask={noop}
        onAddTask={noop}
        onDeleteTask={noop}
        onToggleTransactionSettled={noop}
        onSwitchOutputLanguageAndReextract={noop}
        activeTab="replies"
        hasUploadedMedia={false}
      />,
    );

    expect(dashboardHtml.match(/Output Language:/g) ?? []).toHaveLength(1);
    expect(dashboardHtml).toContain('flex-nowrap');
    expect(dashboardHtml).toContain('overflow-x-auto');
    expect(dashboardHtml).toContain('whitespace-nowrap');
    expect(dashboardHtml).toContain('min-h-[38px]');
    expect(dashboardHtml).toContain('https://wa.me/?text=');
    expect(dashboardHtml).toContain('text-[16px]');
  });

  it('renders 3-way Reply Tone switcher (Polite | Direct | Witty) above the speech bubble with smart category defaults', () => {
    const toneResult: ExtractionResult = {
      ...BANGALORE_ESCALATION_RESULT,
      detected_category: 'Society / RWA / Tenant',
      draft_replies: {
        ...BANGALORE_ESCALATION_RESULT.draft_replies,
        polite: 'Ji Uncle, hum Saturday 6 PM ko zaroor aayenge.',
        direct: 'Confirmed for Saturday 6 PM.',
        witty: 'Samosa counter pe milte hain Saturday 6 PM!',
        native_script: '',
        whatsapp_bullet_summary: '*Event:* Saturday 6 PM',
      },
      office_data: undefined,
    };

    const politeDefaultHtml = renderToStaticMarkup(
      <OutputDashboard
        result={toneResult}
        resultKey={10}
        isLoading={false}
        onToggleTask={noop}
        onEditTask={noop}
        onAddTask={noop}
        onDeleteTask={noop}
        onToggleTransactionSettled={noop}
        activeTab="replies"
        hasUploadedMedia={false}
      />,
    );

    expect(politeDefaultHtml).toContain('Reply Tone');
    expect(politeDefaultHtml).toContain('aria-label="Reply Tone"');
    expect(politeDefaultHtml).toContain('>Polite</button>');
    expect(politeDefaultHtml).toContain('>Direct</button>');
    expect(politeDefaultHtml).toContain('>Witty</button>');
    expect(politeDefaultHtml).not.toContain('>Formal</button>');
    expect(politeDefaultHtml).not.toContain('>Decline</button>');
    expect(politeDefaultHtml.indexOf('aria-label="Reply Tone"')).toBeLessThan(
      politeDefaultHtml.indexOf('id="reply-studio-editor"'),
    );
    expect(politeDefaultHtml).toContain('Ji Uncle, hum Saturday 6 PM ko zaroor aayenge.');

    const directDefaultHtml = renderToStaticMarkup(
      <OutputDashboard
        result={{ ...toneResult, detected_category: 'Expense & Splits' }}
        resultKey={11}
        isLoading={false}
        onToggleTask={noop}
        onEditTask={noop}
        onAddTask={noop}
        onDeleteTask={noop}
        onToggleTransactionSettled={noop}
        activeTab="replies"
        hasUploadedMedia={false}
      />,
    );
    expect(directDefaultHtml).toContain('Confirmed for Saturday 6 PM.');

    const wittyDefaultHtml = renderToStaticMarkup(
      <OutputDashboard
        result={toneResult}
        resultKey={12}
        isLoading={false}
        onToggleTask={noop}
        onEditTask={noop}
        onAddTask={noop}
        onDeleteTask={noop}
        onToggleTransactionSettled={noop}
        contextHint="gossip"
        activeTab="replies"
        hasUploadedMedia={false}
      />,
    );
    expect(wittyDefaultHtml).toContain('Samosa counter pe milte hain Saturday 6 PM!');
  });
});
