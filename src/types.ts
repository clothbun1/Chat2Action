export type TaskPriority = 'High' | 'Medium' | 'Low';

export type DetectedCategory =
  | 'Vendor / Dukan Order'
  | 'Office / Corporate'
  | 'Expense & Splits'
  | 'Society / RWA / Tenant'
  | 'Student / Assignment'
  | 'General Chat';

export type CommandModeHint =
  | 'auto'
  | 'trip'
  | 'gossip'
  | 'family'
  | 'office'
  | 'dukan'
  | 'khata';

export type DialectPreset =
  | 'auto'
  | 'tanglish'
  | 'manglish'
  | 'marathi_english'
  | 'bengali_english';

export type OutputLanguage =
  | 'english'
  | 'hinglish'
  | 'hindi_devanagari'
  | 'same_as_input';

export type DetectedLanguage =
  | 'Hinglish'
  | 'Manglish'
  | 'Tanglish'
  | 'Marathi-English'
  | 'Bengali-English'
  | 'English';

export interface ExtractedTask {
  id: string;
  task_description: string;
  assignee: string;
  amount_inr?: number | null;
  deadline_raw: string;
  deadline_standardized: string;
  deadline_relative_label: string;
  deadline_iso?: string;
  priority: TaskPriority;
  dependencies?: string;
  completed?: boolean;
}

export interface KeyDateEvent {
  event: string;
  deadline_raw: string;
  deadline_standardized: string;
  deadline_relative_label: string;
  iso_datetime?: string;
  venue?: string;
}

export interface DraftReplies {
  polite?: string;
  direct?: string;
  witty?: string;
  professional_english: string;
  selected_dialect_romanized: string;
  native_script: string;
  respectful_boss: string;
  vendor_client: string;
  casual_bro: string;
  polite_rejection: string;
  whatsapp_bullet_summary: string;
}

export type PaymentTransactionType = 'split' | 'advance' | 'reimbursement' | 'direct_bill';

export type ExpenseSplitType =
  | 'equal'
  | 'custom_amounts'
  | 'percentages'
  | 'shares'
  | 'exact'
  | 'percentage';

export type KhataEntryType = 'expense' | 'deposit' | 'refund' | 'settlement';

export interface KhataExpenseItem {
  id: string;
  type?: KhataEntryType;
  linkedTo?: string | null;
  description: string;
  title?: string;
  paid_by: string;
  paidBy?: string;
  /** @deprecated Legacy alias kept for backward compatibility with cached history entries */
  payer?: string;
  amount: number;
  split_type: ExpenseSplitType;
  splitType?: ExpenseSplitType;
  included_participants: string[];
  splitBetween?: string[];
  excluded?: string[];
  /** @deprecated Legacy alias kept for backward compatibility with cached history entries */
  participants?: string[];
  excluded_reason?: string | null;
  reason?: string | null;
  custom_shares?: Record<string, number> | null;
  customShares?: Record<string, number> | null;
}

export interface KhataUpiContact {
  name: string;
  upi_id: string | null;
  phone?: string | null;
}

export interface PaymentTransaction {
  id: string;
  payer: string;
  payee: string;
  amount: number;
  type: PaymentTransactionType;
  upi_id: string | null;
  note: string;
  settled?: boolean;
}

export interface PaymentsAndKhata {
  has_payment_info: boolean;
  settlement_summary: string;
  participants_all?: string[];
  transactions: PaymentTransaction[];
  expenses?: KhataExpenseItem[];
  upi_contacts?: KhataUpiContact[];
  verified_upi_ids?: string[];
}

export interface DukanOrderItem {
  item_name: string;
  quantity: number;
  unit: string;
  unit_price_inr: number | null;
  total_inr: number | null;
}

export interface DukanPaymentTerms {
  advance_paid: number | null;
  balance_pending: number | null;
  payment_method: 'Cash' | 'UPI' | 'NEFT' | 'COD' | 'Not specified';
  payment_due_date: string;
}

export interface DukanModeOutput {
  orders: DukanOrderItem[];
  payment_terms: DukanPaymentTerms;
  delivery_deadline: string;
  vendor_reply_draft: string;
}

export type SocietyTicketCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Carparking'
  | 'Security'
  | 'Garbage'
  | 'General Notice';

export type SocietyUrgencyLevel = 'Urgent / Hazard' | 'Standard' | 'Informational';

export interface SocietyModeOutput {
  ticket_category: SocietyTicketCategory;
  flat_or_unit_number: string;
  issue_summary: string;
  urgency_level: SocietyUrgencyLevel;
  action_owner: string;
  acknowledgment_reply: string;
}

export interface OfficeActionItem {
  action: string;
  owner: string;
  deadline: string;
  dependencies: string;
}

export interface OfficeMilestone {
  title: string;
  when: string;
}

export interface OfficeModeOutput {
  action_items: OfficeActionItem[];
  people_to_loop: string[];
  milestones: OfficeMilestone[];
  corporate_reply_draft: string;
}

export type SubmissionPlatform = 'Portal' | 'Email' | 'Physical' | 'Not specified';

export interface StudentDeadlineItem {
  deliverable_name: string;
  submission_timestamp: string;
  submission_platform: SubmissionPlatform;
  iso_datetime?: string;
}

export interface StudentVivaDetails {
  has_viva: boolean;
  date_time: string;
  topics: string;
}

export interface StudentResponsibility {
  member_name: string;
  assigned_part_or_chapter: string;
}

export interface StudentModeOutput {
  subject_or_module: string;
  deadlines: StudentDeadlineItem[];
  viva_details: StudentVivaDetails;
  group_member_responsibilities: StudentResponsibility[];
  group_reply_draft: string;
}

export interface BilingualSummary {
  english: string;
  original_language: string | null;
  detected_language: string;
}

export interface DocumentHighlights {
  document_type?:
    | 'WhatsApp Screenshot'
    | 'Kacha Bill / Receipt'
    | 'Society Circular'
    | 'Wedding / Event Invite'
    | 'Travel PNR / Ticket'
    | 'Other Document'
    | null;
  event_venue?: string | null;
  dress_code_or_notes?: string | null;
  pnr_number?: string | null;
  travel_summary?: string | null;
  bill_total_inr?: number | null;
  bill_vendor?: string | null;
}

export interface UnresolvedDecision {
  topic: string;
  context: string;
  poll_question: string;
  poll_options: string[];
}

export interface GroupVibeMvpAward {
  title: string;
  winner: string;
  reason: string;
}

export interface GroupVibeStats {
  drama_score: number;
  drama_verdict: string;
  mvp_awards: GroupVibeMvpAward[];
}

export interface ExtractionResult {
  detected_category: DetectedCategory;
  detected_language: DetectedLanguage;
  output_language?: OutputLanguage;
  language_confidence_signals: string[];
  summary: BilingualSummary;
  tasks: ExtractedTask[];
  key_dates_events: KeyDateEvent[];
  unresolved_decisions?: UnresolvedDecision[];
  group_vibe_stats?: GroupVibeStats | null;
  draft_replies: DraftReplies;
  payments_and_khata: PaymentsAndKhata;
  document_highlights?: DocumentHighlights;
  transcript?: string;
  dukan_data?: DukanModeOutput;
  society_data?: SocietyModeOutput;
  office_data?: OfficeModeOutput;
  student_data?: StudentModeOutput;
}

export type InputMode = 'text' | 'audio' | 'image';
export type ReplyTone = keyof DraftReplies;
export type AppTheme = 'light' | 'dark' | 'rose';

export type RecentHistoryMode =
  | 'General'
  | 'Trip Group'
  | 'Friends Gossip'
  | 'Family Group'
  | 'Office Group'
  | 'Office'
  | 'Vyapar / Order'
  | 'Khata & Splits';
export type RecentHistorySourceType = 'text' | 'voice' | 'image';

export interface RecentHistoryEntry {
  id: string;
  createdAt: string;
  mode: RecentHistoryMode;
  sourceType: RecentHistorySourceType;
  previewTitle: string;
  originalInputText: string;
  extractedData: ExtractionResult;
}

