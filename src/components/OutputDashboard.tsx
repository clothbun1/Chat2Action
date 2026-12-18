import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Flag,
  GraduationCap,
  IndianRupee,
  Languages,
  MapPin,
  MessageCircle,
  MessageSquare,
  Pencil,
  Plus,
  Receipt,
  Store,
  Table2,
  Ticket,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  CommandModeHint,
  DetectedCategory,
  ExtractedTask,
  ExtractionResult,
  KhataExpenseItem,
  OutputLanguage,
  PaymentsAndKhata,
  ReplyTone,
  TaskPriority,
} from '../types';
import {
  buildEventGoogleCalendarUrl,
  buildGoogleCalendarUrl,
  copyToClipboard,
  downloadCsvFile,
  downloadTextFile,
  formatChecklistForWhatsApp,
  formatTasksAsCsv,
  formatTasksAsPlainText,
  formatTasksAsTsv,
  formatWhatsAppSafeText,
  generateIcsCalendar,
} from '../utils/exportTools';
import { computeKhataSplitLedger, formatInrAmount } from '../utils/khataSplit';
import { compareIndianDates, mergeDatesAndMilestones } from '../utils/temporal';
import type { NavSectionId } from './BottomNav';
import { DecisionsPollsCard } from './DecisionsPollsCard';
import { GroupVibeCard } from './GroupVibeCard';
import { KhataCard } from './KhataCard';
import {
  DukanOrderView,
  SocietyTicketView,
  StudentAssignmentView,
} from './ModeOutputs';
import { SkeletonDashboard } from './SkeletonDashboard';

export type OutputTabId = 'actions' | 'khata' | 'replies' | 'dates_poll';

export interface NewTaskDraft {
  task_description: string;
  assignee: string;
  amount_inr: number | null;
  deadline_standardized: string;
  priority: TaskPriority;
}

interface OutputDashboardProps {
  result: ExtractionResult | null;
  resultKey: number;
  isLoading: boolean;
  onToggleTask: (taskId: string) => void;
  onEditTask: (updatedTask: ExtractedTask) => void;
  onAddTask: (newTask: NewTaskDraft) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleTransactionSettled: (txId: string) => void;
  onUpdateKhata?: (nextKhata: PaymentsAndKhata) => void;
  onLoadSampleSplit?: () => void;
  onShowToast?: (message: string) => void;
  contextHint?: CommandModeHint;
  outputLanguage?: OutputLanguage;
  onSwitchOutputLanguageAndReextract?: (lang: OutputLanguage) => void;
  highlightedSection?: NavSectionId | null;
  activeTab?: OutputTabId;
  onTabChange?: (tab: OutputTabId) => void;
  hasUploadedMedia?: boolean;
  openAddExpenseTrigger?: number;
}

type PriorityFilter = 'All' | TaskPriority;

const EMPTY_REPLIES: Record<ReplyTone, string> = {
  polite: '',
  direct: '',
  witty: '',
  professional_english: '',
  selected_dialect_romanized: '',
  native_script: '',
  respectful_boss: '',
  vendor_client: '',
  casual_bro: '',
  polite_rejection: '',
  whatsapp_bullet_summary: '',
};

function getPriorityStyles(priority: TaskPriority) {
  switch (priority) {
    case 'High':
      return {
        classes:
          'bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/50 dark:text-red-300',
        Icon: AlertTriangle,
      };
    case 'Medium':
      return {
        classes:
          'bg-[#F4F3EF] text-[#57534E] dark:bg-[#272522] dark:text-[#D4D4D8]',
        Icon: Clock,
      };
    case 'Low':
    default:
      return {
        classes:
          'bg-[#F4F3EF] text-[#78716C] dark:bg-[#272522] dark:text-[#A8A29E]',
        Icon: Flag,
      };
  }
}

function getCategoryMeta(category: DetectedCategory) {
  switch (category) {
    case 'Vendor / Dukan Order':
      return {
        Icon: Store,
        classes:
          'border-[#E4E2DD] bg-[#F4F3EF] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#22C55E]',
      };
    case 'Office / Corporate':
      return {
        Icon: Briefcase,
        classes:
          'border-[#E4E2DD] bg-[#F4F3EF] text-[#44403C] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#E4E4E7]',
      };
    case 'Expense & Splits':
      return {
        Icon: IndianRupee,
        classes:
          'border-[#E4E2DD] bg-[#F4F3EF] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#22C55E]',
      };
    case 'Society / RWA / Tenant':
      return {
        Icon: Building2,
        classes:
          'border-[#E4E2DD] bg-[#F4F3EF] text-[#44403C] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#E4E4E7]',
      };
    case 'Student / Assignment':
      return {
        Icon: GraduationCap,
        classes:
          'border-[#E4E2DD] bg-[#F4F3EF] text-[#44403C] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#E4E4E7]',
      };
    case 'General Chat':
    default:
      return {
        Icon: MessageSquare,
        classes:
          'border-[#E4E2DD] bg-[#F4F3EF] text-[#57534E] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#A8A29E]',
      };
  }
}

function parseAmountInput(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100) / 100;
}

function buildInitialReplies(result: ExtractionResult | null): Record<ReplyTone, string> {
  if (!result) return EMPTY_REPLIES;
  const isOffice = result.detected_category === 'Office / Corporate';
  const corpDraft = result.office_data?.corporate_reply_draft?.trim() || '';
  const vendorDraft = result.dukan_data?.vendor_reply_draft?.trim() || '';
  const societyDraft = result.society_data?.acknowledgment_reply?.trim() || '';
  const studentDraft = result.student_data?.group_reply_draft?.trim() || '';

  const politeDraft =
    (isOffice && corpDraft
      ? corpDraft
      : result.draft_replies.polite?.trim() ||
        result.draft_replies.respectful_boss?.trim() ||
        societyDraft ||
        result.draft_replies.professional_english?.trim() ||
        '');
  const directDraft =
    result.draft_replies.direct?.trim() ||
    result.draft_replies.vendor_client?.trim() ||
    vendorDraft ||
    result.draft_replies.selected_dialect_romanized?.trim() ||
    result.draft_replies.professional_english?.trim() ||
    '';
  const wittyDraft =
    result.draft_replies.witty?.trim() ||
    result.draft_replies.casual_bro?.trim() ||
    result.draft_replies.selected_dialect_romanized?.trim() ||
    studentDraft ||
    '';

  return {
    polite: politeDraft,
    direct: directDraft,
    witty: wittyDraft,
    professional_english: result.draft_replies.professional_english || politeDraft,
    selected_dialect_romanized:
      result.draft_replies.selected_dialect_romanized || studentDraft || directDraft,
    native_script: result.draft_replies.native_script || '',
    respectful_boss: politeDraft,
    vendor_client: result.draft_replies.vendor_client || vendorDraft || directDraft,
    casual_bro: result.draft_replies.casual_bro || wittyDraft,
    polite_rejection: result.draft_replies.polite_rejection || '',
    whatsapp_bullet_summary: result.draft_replies.whatsapp_bullet_summary || '',
  };
}

function getDefaultReplyTab(
  result: ExtractionResult | null,
  contextHint: CommandModeHint = 'auto',
): ReplyTone {
  if (contextHint === 'gossip' || result?.group_vibe_stats) return 'witty';
  if (
    result?.detected_category === 'Vendor / Dukan Order' ||
    result?.detected_category === 'Expense & Splits'
  ) {
    return 'direct';
  }
  return 'polite';
}

export function OutputDashboard({
  result,
  resultKey,
  isLoading,
  onToggleTask,
  onEditTask,
  onAddTask,
  onDeleteTask,
  onToggleTransactionSettled,
  onUpdateKhata,
  onLoadSampleSplit,
  onShowToast,
  contextHint = 'auto',
  outputLanguage = 'english',
  onSwitchOutputLanguageAndReextract,
  highlightedSection = null,
  activeTab,
  onTabChange,
  hasUploadedMedia = false,
  openAddExpenseTrigger = 0,
}: OutputDashboardProps) {
  const [internalTab, setInternalTab] = useState<OutputTabId>('actions');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('All');
  const [sortByDate, setSortByDate] = useState<boolean>(true);
  const [activeReplyTab, setActiveReplyTab] = useState<ReplyTone>(() =>
    getDefaultReplyTab(result, contextHint),
  );
  const [editedReplies, setEditedReplies] = useState<Record<ReplyTone, string>>(() =>
    buildInitialReplies(result),
  );
  const [showTranscript, setShowTranscript] = useState(false);

  const [copiedFullSummary, setCopiedFullSummary] = useState(false);
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [copiedFormattedText, setCopiedFormattedText] = useState(false);
  const [copiedReply, setCopiedReply] = useState(false);
  const [copiedHighlightKey, setCopiedHighlightKey] = useState<string | null>(null);
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null);

  const currentTab = activeTab ?? internalTab;
  const selectTab = (tab: OutputTabId) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  // Inline task editing state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAssignee, setEditAssignee] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('Medium');
  const [editAmountError, setEditAmountError] = useState<string | null>(null);

  // "+ Add Task" quick-add form state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addDesc, setAddDesc] = useState('');
  const [addAssignee, setAddAssignee] = useState('');
  const [addAmount, setAddAmount] = useState('');
  const [addDeadline, setAddDeadline] = useState('');
  const [addPriority, setAddPriority] = useState<TaskPriority>('Medium');
  const [addAmountError, setAddAmountError] = useState<string | null>(null);

  // Inline "+ Add Expense" bar when no Khata expenses exist
  const [isQuickExpenseOpen, setIsQuickExpenseOpen] = useState(false);
  const [quickExpDesc, setQuickExpDesc] = useState('');
  const [quickExpAmount, setQuickExpAmount] = useState('');
  const [quickExpPaidBy, setQuickExpPaidBy] = useState('');
  const [quickExpError, setQuickExpError] = useState<string | null>(null);

  useEffect(() => {
    if (openAddExpenseTrigger > 0) {
      setIsQuickExpenseOpen(true);
      setQuickExpError(null);
    }
  }, [openAddExpenseTrigger]);

  useEffect(() => {
    if (result) {
      setEditedReplies(buildInitialReplies(result));
      setPriorityFilter('All');
      setSortByDate(true);
      setShowTranscript(false);
      setCalendarNotice(null);
      setCopiedFullSummary(false);
      setCopiedReply(false);
      setCopiedTsv(false);
      setCopiedFormattedText(false);
      setEditingTaskId(null);
      setEditAmountError(null);
      setIsAddOpen(false);
      setAddDesc('');
      setAddAssignee('');
      setAddAmount('');
      setAddDeadline('');
      setAddPriority('Medium');
      setAddAmountError(null);
      setIsQuickExpenseOpen(false);
      setQuickExpDesc('');
      setQuickExpAmount('');
      setQuickExpPaidBy('');
      setQuickExpError(null);
      setActiveReplyTab(getDefaultReplyTab(result, contextHint));
    }
    // Reset workspace filters/tabs only when a genuinely new extraction or history entry loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);

  if (isLoading) {
    return (
      <div id="results-bento" className="scroll-mt-20">
        <SkeletonDashboard />
      </div>
    );
  }

  if (!result) {
    return null;
  }

  const totalTasks = result.tasks.length;
  const completedCount = result.tasks.filter((t) => t.completed).length;
  const highPriorityCount = result.tasks.filter((t) => t.priority === 'High').length;
  const priorityFilteredTasks =
    priorityFilter === 'All'
      ? result.tasks
      : result.tasks.filter((t) => t.priority === priorityFilter);

  const displayedTasks = sortByDate
    ? [...priorityFilteredTasks].sort((a, b) =>
        compareIndianDates(a.deadline_standardized, b.deadline_standardized),
      )
    : priorityFilteredTasks;

  const sortedEvents = mergeDatesAndMilestones(
    result.key_dates_events,
    result.office_data?.milestones,
  );
  const peopleToLoop = result.office_data?.people_to_loop ?? [];

  const hasNativeScript = editedReplies.native_script.trim().length > 0;

  const replyTabs: Array<{
    key: ReplyTone;
    label: string;
    hint: string;
  }> = [
    {
      key: 'polite',
      label: 'Polite',
      hint: 'Respectful, warm reply for relatives, RWA/societies, managers, or elders.',
    },
    {
      key: 'direct',
      label: 'Direct',
      hint: 'Crisp, clear, no-fluff reply stating the decision, time, or next step plainly.',
    },
    {
      key: 'witty',
      label: 'Witty',
      hint: 'Playful, relatable reply with light humor for college, friends, or trip groups.',
    },
    ...(hasNativeScript
      ? [
          {
            key: 'native_script' as const,
            label: 'Native Script',
            hint: `${result.detected_language} Unicode script draft.`,
          },
        ]
      : []),
  ];

  const activeReplyMeta = replyTabs.find((t) => t.key === activeReplyTab) ?? replyTabs[0];
  const activeReplyText = editedReplies[activeReplyMeta.key] || '';
  const whatsappReplyUrl = `https://wa.me/?text=${encodeURIComponent(
    formatWhatsAppSafeText(activeReplyText),
  )}`;
  const whatsappChecklistUrl = `https://wa.me/?text=${encodeURIComponent(
    formatChecklistForWhatsApp(result),
  )}`;

  const khataData = result.payments_and_khata ?? {
    has_payment_info: false,
    settlement_summary: '',
    participants_all: [],
    transactions: [],
    expenses: [],
    upi_contacts: [],
  };
  const khataOverview = computeKhataSplitLedger(khataData);
  const hasKhataExpenses =
    khataOverview.totalGroupSpendInr > 0 ||
    khataOverview.hasExpenses ||
    khataOverview.hasSettlements;
  const resolvedTab: OutputTabId =
    currentTab === 'khata' && !hasKhataExpenses ? 'actions' : currentTab;
  const datesPeopleCount =
    sortedEvents.length +
    peopleToLoop.length +
    (result.unresolved_decisions?.length ?? 0);

  const handleCopyFullSummary = async () => {
    const ok = await copyToClipboard(formatTasksAsPlainText(result));
    if (ok) {
      setCopiedFullSummary(true);
      onShowToast?.('Full summary copied!');
      setTimeout(() => setCopiedFullSummary(false), 2200);
    }
  };

  const handleCopyTableTsv = async () => {
    if (totalTasks === 0) return;
    const tsv = formatTasksAsTsv(result);
    const ok = await copyToClipboard(tsv);
    if (ok) {
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 2200);
    }
  };

  const handleDownloadCsv = () => {
    if (totalTasks === 0) return;
    const csv = formatTasksAsCsv(result);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`Chat2Action_Tasks_${dateStamp}.csv`, csv);
  };

  const handleCopyTaskList = async () => {
    if (totalTasks === 0) return;
    const lines = displayedTasks.map((task) => {
      const box = task.completed ? '[x]' : '[ ]';
      const owner = task.assignee ? `@${task.assignee}` : '@Self';
      const hasDue =
        task.deadline_standardized &&
        task.deadline_standardized.toLowerCase() !== 'not specified';
      const meta = hasDue ? `${owner}, ${task.deadline_standardized}` : owner;
      const amt =
        typeof task.amount_inr === 'number' && task.amount_inr > 0
          ? ` [₹${task.amount_inr.toLocaleString('en-IN', { maximumFractionDigits: 2 })}]`
          : '';
      return `- ${box} ${task.task_description}${amt} (${meta})`;
    });
    const ok = await copyToClipboard(lines.join('\n'));
    if (ok) {
      setCopiedFormattedText(true);
      onShowToast?.('Task list copied!');
      setTimeout(() => setCopiedFormattedText(false), 2000);
    }
  };

  const handleDownloadIcs = () => {
    const { icsContent, eventCount } = generateIcsCalendar(result);
    if (eventCount === 0) {
      setCalendarNotice('No active tasks or dates found to export.');
      onShowToast?.('No active tasks or dates found to export.');
      setTimeout(() => setCalendarNotice(null), 4000);
      return;
    }
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`Chat2Action_Deadlines_${dateStamp}.ics`, icsContent, 'text/calendar;charset=utf-8');
    const msg = 'Calendar (.ics) file downloaded — tap to open in Google or Apple Calendar.';
    setCalendarNotice(msg);
    onShowToast?.(msg);
    setTimeout(() => setCalendarNotice(null), 4000);
  };

  const handleCopyActiveReply = async () => {
    const ok = await copyToClipboard(activeReplyText);
    if (ok) {
      setCopiedReply(true);
      setTimeout(() => setCopiedReply(false), 2000);
    }
  };

  const handleCopyHighlight = async (key: string, text: string, label = 'Copied to clipboard!') => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedHighlightKey(key);
      onShowToast?.(label);
      setTimeout(() => setCopiedHighlightKey((prev) => (prev === key ? null : prev)), 2000);
    }
  };

  const startEditingTask = (task: ExtractedTask) => {
    setEditingTaskId(task.id);
    setEditDesc(task.task_description);
    setEditAssignee(task.assignee || '');
    setEditAmount(
      typeof task.amount_inr === 'number' && task.amount_inr > 0 ? String(task.amount_inr) : '',
    );
    setEditDeadline(task.deadline_standardized === 'Not specified' ? '' : task.deadline_standardized);
    setEditPriority(task.priority);
    setEditAmountError(null);
  };

  const cancelEditingTask = () => {
    setEditingTaskId(null);
    setEditAmountError(null);
  };

  const saveEditingTask = (original: ExtractedTask) => {
    const trimmedDesc = editDesc.trim();
    if (!trimmedDesc) return;

    const parsedEditAmount = parseAmountInput(editAmount);
    if (editAmount.trim() && parsedEditAmount === null) {
      setEditAmountError('Enter a valid amount greater than ₹0.');
      return;
    }
    setEditAmountError(null);

    onEditTask({
      ...original,
      task_description: trimmedDesc,
      assignee: editAssignee.trim() || 'Self',
      amount_inr: parsedEditAmount,
      deadline_standardized: editDeadline.trim() || 'Not specified',
      priority: editPriority,
    });
    setEditingTaskId(null);
  };

  const handleAddQuickTask = () => {
    const trimmedDesc = addDesc.trim();
    if (!trimmedDesc) return;

    const parsedAddAmount = parseAmountInput(addAmount);
    if (addAmount.trim() && parsedAddAmount === null) {
      setAddAmountError('Enter a valid amount greater than ₹0.');
      return;
    }
    setAddAmountError(null);

    onAddTask({
      task_description: trimmedDesc,
      assignee: addAssignee.trim() || 'Self',
      amount_inr: parsedAddAmount,
      deadline_standardized: addDeadline.trim() || 'Not specified',
      priority: addPriority,
    });

    setAddDesc('');
    setAddAssignee('');
    setAddAmount('');
    setAddDeadline('');
    setAddPriority('Medium');
    setAddAmountError(null);
    setIsAddOpen(false);
  };

  const categoryMeta = getCategoryMeta(result.detected_category);
  const CategoryIcon = categoryMeta.Icon;

  return (
    <div
      key={resultKey}
      id="results-bento"
      className="animate-panel-enter scroll-mt-20 space-y-5"
    >
      {/* SUMMARY HERO CARD */}
      <section
        aria-label="Quick summary and actions"
        className="rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-200 sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
              Quick Summary
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap ${categoryMeta.classes}`}
            >
              <CategoryIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{result.detected_category}</span>
            </span>
          </div>

          {onSwitchOutputLanguageAndReextract && (
            <div className="no-print flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-mono text-[12px] font-medium text-[#57534E] dark:text-[#A8A29E]">
                <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Output Language:</span>
              </span>
              {(
                [
                  { value: 'english', label: 'English' },
                  { value: 'hinglish', label: 'Hinglish' },
                  { value: 'hindi_devanagari', label: 'हिंदी' },
                ] as const
              ).map((opt) => {
                const activeLang = (result.output_language ?? outputLanguage) === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isLoading || activeLang}
                    onClick={() => onSwitchOutputLanguageAndReextract(opt.value)}
                    title={`Re-extract actions & replies in ${opt.label}`}
                    className={`inline-flex min-h-[28px] cursor-pointer items-center rounded-[6px] border px-2.5 py-0.5 text-[13px] leading-snug font-medium whitespace-nowrap transition-colors disabled:cursor-default ${
                      activeLang
                        ? 'border-[#15803D]/30 bg-[#ECFDF3] font-semibold text-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#22C55E]'
                        : 'border-[#E8E5DF] bg-[#FAF9F6] text-[#57534E] hover:border-[#D6D3CD] hover:text-[#18181B] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <p className="mt-4 text-[15px] leading-[1.6] text-[#18181B] sm:text-base dark:text-[#E4E4E7]">
          {typeof result.summary === 'string' ? result.summary : result.summary.english}
        </p>

        {typeof result.summary !== 'string' &&
          result.summary.original_language &&
          result.summary.original_language.trim() !== result.summary.english.trim() && (
            <div className="mt-3.5 border-t border-[#ECEAE4] pt-3.5 dark:border-[#2E2C29]">
              <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                {result.summary.detected_language.toLowerCase() === 'english'
                  ? 'Key Takeaway'
                  : `In ${result.summary.detected_language || result.detected_language}`}
              </span>
              <p className="mt-1 text-[15px] leading-[1.6] text-[#44403C] sm:text-base dark:text-[#F4F3EF]">
                {result.summary.original_language}
              </p>
            </div>
          )}

        {result.document_highlights &&
          (result.document_highlights.event_venue ||
            result.document_highlights.pnr_number ||
            result.document_highlights.travel_summary ||
            (typeof result.document_highlights.bill_total_inr === 'number' &&
              result.document_highlights.bill_total_inr > 0)) && (
            <div className="mt-3.5 space-y-2.5 border-t border-[#ECEAE4] pt-3.5 dark:border-[#2E2C29]">
              <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                {result.document_highlights.document_type || 'Extracted Document Highlights'}
              </span>

              {result.document_highlights.pnr_number || result.document_highlights.travel_summary ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-start gap-2">
                    <Ticket
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#22C55E]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      {result.document_highlights.pnr_number && (
                        <p className="font-mono font-bold text-[#18181B] tabular-nums dark:text-[#F4F3EF]">
                          PNR: {result.document_highlights.pnr_number}
                        </p>
                      )}
                      {result.document_highlights.travel_summary && (
                        <p className="text-[#57534E] dark:text-[#A8A29E]">
                          {result.document_highlights.travel_summary}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyHighlight(
                        'pnr',
                        [
                          result.document_highlights?.pnr_number
                            ? `PNR: ${result.document_highlights.pnr_number}`
                            : '',
                          result.document_highlights?.travel_summary || '',
                        ]
                          .filter(Boolean)
                          .join(' · '),
                        'PNR details copied!',
                      )
                    }
                    className="no-print inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#E8E5DF] bg-[#FAF9F6] px-2.5 py-1 text-[13px] font-semibold text-[#18181B] whitespace-nowrap hover:bg-[#F4F3EF] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                  >
                    {copiedHighlightKey === 'pnr' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#A8A29E]" aria-hidden="true" />
                        <span>Copy PNR</span>
                      </>
                    )}
                  </button>
                </div>
              ) : null}

              {result.document_highlights.event_venue ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-start gap-2">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#22C55E]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                        Venue: {result.document_highlights.event_venue}
                      </p>
                      {result.document_highlights.dress_code_or_notes && (
                        <p className="text-[#57534E] dark:text-[#A8A29E]">
                          {result.document_highlights.dress_code_or_notes}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyHighlight(
                        'venue',
                        result.document_highlights?.event_venue || '',
                        'Venue copied!',
                      )
                    }
                    className="no-print inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#E8E5DF] bg-[#FAF9F6] px-2.5 py-1 text-[13px] font-semibold text-[#18181B] whitespace-nowrap hover:bg-[#F4F3EF] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                  >
                    {copiedHighlightKey === 'venue' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#A8A29E]" aria-hidden="true" />
                        <span>Copy Venue</span>
                      </>
                    )}
                  </button>
                </div>
              ) : null}

              {typeof result.document_highlights.bill_total_inr === 'number' &&
              result.document_highlights.bill_total_inr > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <Receipt
                      className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#22C55E]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                        {result.document_highlights.bill_vendor
                          ? `${result.document_highlights.bill_vendor} Total: `
                          : 'Bill Total: '}
                      </span>
                      <span className="font-mono font-bold text-[#15803D] tabular-nums dark:text-[#22C55E]">
                        ₹
                        {result.document_highlights.bill_total_inr.toLocaleString('en-IN', {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyHighlight(
                        'bill-total',
                        String(result.document_highlights?.bill_total_inr ?? ''),
                        'Bill total copied!',
                      )
                    }
                    className="no-print inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#E8E5DF] bg-[#FAF9F6] px-2.5 py-1 text-[13px] font-semibold text-[#18181B] whitespace-nowrap hover:bg-[#F4F3EF] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                  >
                    {copiedHighlightKey === 'bill-total' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#A8A29E]" aria-hidden="true" />
                        <span>Copy Total</span>
                      </>
                    )}
                  </button>
                </div>
              ) : null}
            </div>
          )}

        {result.transcript && hasUploadedMedia && (
          <div className="mt-3.5 border-t border-[#ECEAE4] pt-3 dark:border-[#2E2C29]">
            <button
              type="button"
              onClick={() => setShowTranscript((prev) => !prev)}
              aria-expanded={showTranscript}
              className="no-print inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#15803D] hover:underline dark:text-[#22C55E]"
            >
              <span>{showTranscript ? 'Hide transcript / OCR text' : 'View transcript / OCR text'}</span>
              {showTranscript ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {showTranscript && (
              <p className="mt-2 border-t border-[#ECEAE4] pt-2.5 text-[15px] leading-[1.6] text-[#57534E] dark:border-[#2E2C29] dark:text-[#A8A29E]">
                {result.transcript}
              </p>
            )}
          </div>
        )}

        {/* Bold 1-Tap Summary Action Row */}
        <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEAE4] pt-4 dark:border-[#2E2C29]">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyFullSummary()}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[#E8E5DF] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#18181B] whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
            >
              {copiedFullSummary ? (
                <>
                  <Check className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                  <span className="text-[#15803D] dark:text-[#22C55E]">Copied ✓</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 shrink-0 text-[#57534E] dark:text-[#A8A29E]" aria-hidden="true" />
                  <span>Copy Full Summary</span>
                </>
              )}
            </button>

            <a
              href={whatsappChecklistUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[8px] bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Share to WhatsApp</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[13px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
            <span className="font-semibold text-[#15803D] dark:text-[#22C55E]">
              {result.summary.detected_language || result.detected_language}
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalTasks} {totalTasks === 1 ? 'task' : 'tasks'}</span>
            {highPriorityCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#991B1B] dark:text-red-400">
                  {highPriorityCount} urgent
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* SEGMENTED OUTPUT NAVIGATION TABS */}
      <nav aria-label="Extracted output sections" className="no-print space-y-2.5">
        <div className="flex w-full flex-nowrap items-center justify-between gap-2 rounded-[10px] border border-[#E8E5DF] bg-[#FFFFFF] p-1 shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
          <div
            role="tablist"
            aria-label="Output workspace tabs"
            className="flex min-w-0 flex-1 flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(
              [
                {
                  id: 'actions' as const,
                  label: `Tasks (${totalTasks})`,
                },
                {
                  id: 'replies' as const,
                  label: 'Replies',
                },
                ...(hasKhataExpenses
                  ? [
                      {
                        id: 'khata' as const,
                        label: `Khata (${formatInrAmount(khataOverview.totalGroupSpendInr)})`,
                      },
                    ]
                  : []),
                {
                  id: 'dates_poll' as const,
                  label:
                    datesPeopleCount > 0
                      ? `Dates & People (${datesPeopleCount})`
                      : 'Dates & People',
                },
              ] as const
            ).map((tab) => {
              const isActive = resolvedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectTab(tab.id)}
                  className={`min-h-[38px] flex-1 shrink-0 cursor-pointer rounded-[8px] border px-3.5 py-1.5 text-sm whitespace-nowrap tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] ${
                    isActive
                      ? 'border-[#15803D]/25 bg-[#ECFDF3] font-semibold text-[#15803D] dark:border-[#22C55E]/30 dark:bg-[#14532D]/40 dark:text-[#22C55E]'
                      : 'border-transparent text-[#57534E] font-medium hover:bg-[#FAF9F6] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:bg-[#141413] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {!hasKhataExpenses && (
            <button
              type="button"
              onClick={() => {
                setQuickExpError(null);
                setIsQuickExpenseOpen((prev) => !prev);
              }}
              aria-expanded={isQuickExpenseOpen}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 rounded-[7px] px-3.5 py-1.5 text-[13px] font-medium text-[#57534E] whitespace-nowrap transition-colors duration-150 hover:bg-[#FAF9F6] hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#A8A29E] dark:hover:bg-[#141413] dark:hover:text-[#22C55E]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Add Expense</span>
            </button>
          )}
        </div>

        {/* Compact Inline Add Expense Bar (when no expenses were detected) */}
        {!hasKhataExpenses && isQuickExpenseOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const cleanDesc = quickExpDesc.trim();
              const parsedAmt = parseAmountInput(quickExpAmount);
              const cleanPayer = quickExpPaidBy.trim() || 'You';
              if (!cleanDesc) {
                setQuickExpError('Enter what this expense was for (e.g. Cab to station).');
                return;
              }
              if (parsedAmt === null || parsedAmt <= 0 || parsedAmt > 10_000_000) {
                setQuickExpError('Enter a valid amount in ₹.');
                return;
              }
              const newItem: KhataExpenseItem = {
                id: `exp-manual-${Date.now().toString(36)}`,
                description: cleanDesc,
                paid_by: cleanPayer,
                amount: parsedAmt,
                split_type: 'equal',
                included_participants: [cleanPayer],
                excluded_reason: null,
                custom_shares: null,
              };
              const nextParticipants = Array.from(
                new Set([...(khataData.participants_all ?? []), cleanPayer]),
              );
              onUpdateKhata?.({
                ...khataData,
                has_payment_info: true,
                participants_all: nextParticipants,
                expenses: [...(khataData.expenses ?? []), newItem],
              });
              setQuickExpDesc('');
              setQuickExpAmount('');
              setQuickExpPaidBy('');
              setQuickExpError(null);
              setIsQuickExpenseOpen(false);
              selectTab('khata');
              onShowToast?.(`Added "${cleanDesc}" (${formatInrAmount(parsedAmt)}) and recalculated.`);
            }}
            className="animate-panel-enter space-y-3 rounded-[10px] border border-[#E8E5DF] bg-[#FFFFFF] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label
                  htmlFor="quick-exp-desc"
                  className="mb-1 block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]"
                >
                  What for?
                </label>
                <input
                  id="quick-exp-desc"
                  type="text"
                  autoFocus
                  maxLength={120}
                  value={quickExpDesc}
                  onChange={(e) => {
                    setQuickExpDesc(e.target.value);
                    if (quickExpError) setQuickExpError(null);
                  }}
                  placeholder="e.g., Cab to station"
                  className="min-h-[38px] w-full rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-3 py-1.5 text-[16px] text-[#18181B] placeholder:text-[#A8A29E] focus:border-[#15803D] focus:bg-white focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="quick-exp-amount"
                  className="mb-1 block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]"
                >
                  Amount (₹)
                </label>
                <input
                  id="quick-exp-amount"
                  type="number"
                  step="0.01"
                  min="1"
                  max="10000000"
                  value={quickExpAmount}
                  onChange={(e) => {
                    setQuickExpAmount(e.target.value);
                    if (quickExpError) setQuickExpError(null);
                  }}
                  placeholder="600"
                  className="min-h-[38px] w-full rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-3 py-1.5 font-mono text-[16px] text-[#18181B] placeholder:font-sans placeholder:text-[#A8A29E] focus:border-[#15803D] focus:bg-white focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="quick-exp-payer"
                  className="mb-1 block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]"
                >
                  Paid by
                </label>
                <input
                  id="quick-exp-payer"
                  type="text"
                  maxLength={60}
                  value={quickExpPaidBy}
                  onChange={(e) => setQuickExpPaidBy(e.target.value)}
                  placeholder="e.g., Rahul"
                  className="min-h-[38px] w-full rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-3 py-1.5 text-[16px] text-[#18181B] placeholder:text-[#A8A29E] focus:border-[#15803D] focus:bg-white focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuickExpError(null);
                  setIsQuickExpenseOpen(false);
                }}
                className="min-h-[36px] cursor-pointer rounded-lg border border-[#E4E2DD] bg-white px-3.5 py-1 text-sm font-medium text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[36px] cursor-pointer rounded-lg bg-[#15803D] px-4 py-1 text-sm font-semibold text-white transition-colors hover:bg-[#166534]"
              >
                Add &amp; Recalculate
              </button>
            </div>
            {quickExpError && (
              <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
                {quickExpError}
              </p>
            )}
          </form>
        )}
      </nav>

      {/* ACTIVE TAB CONTENT */}
      <div key={resolvedTab} className="animate-panel-enter">
        {resolvedTab === 'actions' && (
          <div className="space-y-5">
          {/* AUTO-DETECTED CATEGORY DETAILS (WHEN PRESENT) */}
          {result.detected_category === 'Vendor / Dukan Order' && result.dukan_data && (
            <DukanOrderView data={result.dukan_data} />
          )}
          {result.detected_category === 'Society / RWA / Tenant' && result.society_data && (
            <SocietyTicketView data={result.society_data} />
          )}
          {result.detected_category === 'Student / Assignment' && result.student_data && (
            <StudentAssignmentView data={result.student_data} />
          )}

          {/* Action Items & Deadlines */}
          <section
            id="action-board"
            aria-label="Action Items and Deadlines"
            className={`scroll-mt-20 scroll-mb-28 overflow-hidden rounded-[12px] border bg-[#FFFFFF] shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-200 dark:bg-[#1E1D1B] ${
              highlightedSection === 'action-board'
                ? 'border-[#15803D] ring-2 ring-[#15803D]/25 dark:border-[#22C55E] dark:ring-[#22C55E]/25'
                : 'border-[#E8E5DF] dark:border-[#2E2C29]'
            }`}
          >
        {/* Top Header + Integrated Export Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#ECEAE4] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#2E2C29]">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
              Action Items &amp; Deadlines
            </h2>
            {totalTasks > 0 && (
              <span className="rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] font-medium text-[#44403C] tabular-nums dark:bg-[#272522] dark:text-[#D4D4D8]">
                {completedCount}/{totalTasks} done
              </span>
            )}
            <button
              type="button"
              onClick={() => setIsAddOpen((prev) => !prev)}
              aria-expanded={isAddOpen}
              className="no-print inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[5px] border border-[#E4E2DD] bg-[#FDFCFA] px-2.5 py-0.5 text-[13px] font-medium text-[#44403C] whitespace-nowrap transition-colors hover:border-[#15803D]/40 hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#E4E4E7] dark:hover:text-[#22C55E]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Add Task</span>
            </button>
          </div>

          {/* Integrated Top-Right Stationery Actions */}
          {totalTasks > 0 && (
            <div className="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyTaskList}
                className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-[#E4E2DD] bg-[#FDFCFA] px-3 py-1 text-[13px] font-semibold text-[#18181B] whitespace-nowrap transition-colors hover:border-[#D6D3CD] hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
              >
                {copiedFormattedText ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                    <span className="text-[#15803D] dark:text-[#22C55E]">Copied ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0 text-[#57534E] dark:text-[#A8A29E]" aria-hidden="true" />
                    <span>Copy List</span>
                  </>
                )}
              </button>

              <a
                href={whatsappChecklistUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-[7px] bg-[#15803D] px-3.5 py-1 text-[13px] font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.8 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36.2 0 .4.01.57.01.18 0 .43-.07.67.51.24.59.82 2.02.9 2.17.07.15.12.32.02.51-.1.19-.15.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
                </svg>
                <span>Share</span>
              </a>

              <button
                type="button"
                onClick={handleCopyTableTsv}
                title="Copy table for Excel or Google Sheets"
                className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1 rounded-[7px] border border-[#E4E2DD] bg-white px-2.5 py-1 text-[13px] font-medium text-[#57534E] whitespace-nowrap transition-colors hover:bg-[#F4F3EF] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:bg-[#272522]"
              >
                {copiedTsv ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
                    <span className="text-[#15803D]">Sheets ✓</span>
                  </>
                ) : (
                  <>
                    <Table2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Sheets</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                title="Download CSV"
                className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1 rounded-[7px] border border-[#E4E2DD] bg-white px-2.5 py-1 text-[13px] font-medium text-[#57534E] whitespace-nowrap transition-colors hover:bg-[#F4F3EF] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:bg-[#272522]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadIcs}
                title="Download Calendar (.ics)"
                className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1 rounded-[7px] border border-[#E4E2DD] bg-white px-2.5 py-1 text-[13px] font-medium text-[#57534E] whitespace-nowrap transition-colors hover:bg-[#F4F3EF] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:bg-[#272522]"
              >
                <CalendarPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>.ics</span>
              </button>
            </div>
          )}
        </div>

        {/* Sub-Toolbar: Priority Filters + Sort Toggle */}
        {totalTasks > 0 && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] bg-[#FDFCFA] px-5 py-2.5 dark:border-[#2E2C29] dark:bg-[#141413]">
            <div
              role="group"
              aria-label="Filter tasks by priority"
              className="inline-flex items-center gap-1 rounded-[6px] border border-[#E4E2DD] bg-white p-0.5 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
            >
              {(['All', 'High', 'Medium', 'Low'] as PriorityFilter[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriorityFilter(level)}
                  className={`min-h-[30px] cursor-pointer rounded-[4px] px-3 py-0.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    priorityFilter === level
                      ? 'bg-[#F4F3EF] font-semibold text-[#18181B] dark:bg-[#272522] dark:text-[#F4F3EF]'
                      : 'text-[#78716C] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSortByDate((prev) => !prev)}
              aria-pressed={sortByDate}
              className={`min-h-[30px] cursor-pointer rounded-[6px] border px-3 py-0.5 font-mono text-[13px] font-medium whitespace-nowrap transition-colors ${
                sortByDate
                  ? 'border-[#D6D3CD] bg-[#F4F3EF] text-[#18181B] dark:border-[#3F3F46] dark:bg-[#272522] dark:text-[#F4F3EF]'
                  : 'border-[#E4E2DD] bg-white text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]'
              }`}
            >
              {sortByDate ? 'Sorted by Date' : 'Original Order'}
            </button>
          </div>
        )}

        {/* "+ Add Task" Quick-Add Inline Form */}
        {isAddOpen && (
          <div className="no-print border-b border-[#ECEAE4] bg-[#FDFCFA] px-4 py-3.5 sm:px-5 dark:border-[#2E2C29] dark:bg-[#141413]">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label htmlFor="add-task-desc" className="sr-only">
                  Task description
                </label>
                <input
                  id="add-task-desc"
                  type="text"
                  autoFocus
                  maxLength={240}
                  value={addDesc}
                  onChange={(e) => setAddDesc(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddQuickTask();
                    } else if (e.key === 'Escape') {
                      setIsAddOpen(false);
                    }
                  }}
                  placeholder="Task description (required)..."
                  className="min-h-[40px] w-full rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-[16px] text-[#18181B] placeholder:text-[#A8A29E] focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/15 md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:placeholder:text-[#71717A]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="add-task-assignee" className="sr-only">
                  Assignee
                </label>
                <input
                  id="add-task-assignee"
                  type="text"
                  maxLength={60}
                  value={addAssignee}
                  onChange={(e) => setAddAssignee(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddQuickTask();
                    } else if (e.key === 'Escape') {
                      setIsAddOpen(false);
                    }
                  }}
                  placeholder="Assignee (Self)"
                  className="min-h-[40px] w-full rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-[16px] text-[#18181B] placeholder:text-[#A8A29E] focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 sm:col-span-5">
                <div>
                  <label htmlFor="add-task-amount" className="sr-only">
                    Amount in INR
                  </label>
                  <input
                    id="add-task-amount"
                    type="text"
                    inputMode="decimal"
                    maxLength={16}
                    value={addAmount}
                    onChange={(e) => {
                      setAddAmount(e.target.value);
                      if (addAmountError) setAddAmountError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddQuickTask();
                      } else if (e.key === 'Escape') {
                        setIsAddOpen(false);
                      }
                    }}
                    placeholder="₹ Amount"
                    className="min-h-[40px] w-full rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 font-mono text-[16px] text-[#18181B] placeholder:font-sans placeholder:text-[#A8A29E] focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                  />
                </div>

                <div>
                  <label htmlFor="add-task-deadline" className="sr-only">
                    Deadline
                  </label>
                  <input
                    id="add-task-deadline"
                    type="text"
                    maxLength={60}
                    value={addDeadline}
                    onChange={(e) => setAddDeadline(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddQuickTask();
                      } else if (e.key === 'Escape') {
                        setIsAddOpen(false);
                      }
                    }}
                    placeholder="Deadline"
                    className="min-h-[40px] w-full rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-[16px] text-[#18181B] placeholder:text-[#A8A29E] focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                  />
                </div>

                <div>
                  <label htmlFor="add-task-priority" className="sr-only">
                    Priority
                  </label>
                  <select
                    id="add-task-priority"
                    value={addPriority}
                    onChange={(e) => setAddPriority(e.target.value as TaskPriority)}
                    className="min-h-[40px] w-full cursor-pointer rounded-lg border border-[#E5E2DC] bg-white px-2 py-1.5 text-[16px] font-medium text-[#18181B] focus:border-[#15803D] focus:outline-none md:text-sm dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
            </div>

            {addAmountError && (
              <p role="alert" className="mt-2 text-sm font-medium text-red-700 dark:text-red-300">
                {addAmountError}
              </p>
            )}

            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddAmountError(null);
                  setIsAddOpen(false);
                }}
                className="min-h-[36px] cursor-pointer rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-1 text-sm font-medium text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!addDesc.trim()}
                onClick={handleAddQuickTask}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg bg-[#15803D] px-4 py-1 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
          </div>
        )}

        {/* Interactive Checklist Rows */}
        {displayedTasks.length === 0 ? (
          <div className="px-5 py-8 text-center text-[15px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
            {totalTasks === 0
              ? 'No concrete action items were detected — click "+ Add Task" above to add one.'
              : `No ${priorityFilter} priority tasks in this extraction.`}
          </div>
        ) : (
          <ul className="divide-y divide-[#F0EEE9] dark:divide-[#2E2C29]">
            {displayedTasks.map((task) => {
              const priorityMeta = getPriorityStyles(task.priority);
              const PriorityIcon = priorityMeta.Icon;
              const isChecked = Boolean(task.completed);
              const isEditing = editingTaskId === task.id;

              return (
                <li
                  key={task.id}
                  className="group flex items-start gap-2.5 px-4 py-3.5 transition-colors hover:bg-[#FDFCFA] sm:px-5 dark:hover:bg-[#141413]"
                >
                  {/* Tactile Square Notebook Checkbox */}
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={
                      isChecked
                        ? `Mark "${task.task_description}" as incomplete`
                        : `Mark "${task.task_description}" as complete`
                    }
                    aria-pressed={isChecked}
                    className="-ml-1.5 flex min-h-[42px] min-w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
                  >
                    <span
                      className={`flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border transition-all duration-150 ${
                        isChecked
                          ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#22C55E] dark:bg-[#15803D]'
                          : 'border-[#A8A29E] bg-white text-transparent hover:border-[#15803D] dark:border-[#52525B] dark:bg-[#141413]'
                      }`}
                    >
                      <Check
                        className={`h-3.5 w-3.5 stroke-[3] transition-transform duration-150 ${
                          isChecked ? 'scale-100' : 'scale-0'
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  {isEditing ? (
                    <div className="min-w-0 flex-1 space-y-2.5 pt-1">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                        <div className="sm:col-span-6">
                          <label htmlFor={`edit-desc-${task.id}`} className="sr-only">
                            Task description
                          </label>
                          <input
                            id={`edit-desc-${task.id}`}
                            type="text"
                            autoFocus
                            maxLength={240}
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveEditingTask(task);
                              } else if (e.key === 'Escape') {
                                cancelEditingTask();
                              }
                            }}
                            placeholder="Task description"
                            className="min-h-[40px] w-full rounded-lg border border-[#15803D]/60 bg-white px-3 py-1.5 text-[16px] font-medium text-[#18181B] focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/15 md:text-[15px] dark:border-[#22C55E]/50 dark:bg-[#141413] dark:text-[#F4F3EF]"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label htmlFor={`edit-assignee-${task.id}`} className="sr-only">
                            Assignee
                          </label>
                          <input
                            id={`edit-assignee-${task.id}`}
                            type="text"
                            maxLength={60}
                            value={editAssignee}
                            onChange={(e) => setEditAssignee(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveEditingTask(task);
                              } else if (e.key === 'Escape') {
                                cancelEditingTask();
                              }
                            }}
                            placeholder="Assignee (e.g. Amit)"
                            className="min-h-[40px] w-full rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-3 py-1.5 text-[16px] text-[#18181B] focus:border-[#15803D] focus:bg-white focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label htmlFor={`edit-amount-${task.id}`} className="sr-only">
                            Amount in ₹
                          </label>
                          <input
                            id={`edit-amount-${task.id}`}
                            type="text"
                            inputMode="decimal"
                            maxLength={16}
                            value={editAmount}
                            onChange={(e) => {
                              setEditAmount(e.target.value);
                              if (editAmountError) setEditAmountError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveEditingTask(task);
                              } else if (e.key === 'Escape') {
                                cancelEditingTask();
                              }
                            }}
                            placeholder="₹ Amount (optional)"
                            className="min-h-[40px] w-full rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-3 py-1.5 font-mono text-[16px] text-[#18181B] placeholder:font-sans focus:border-[#15803D] focus:bg-white focus:outline-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                          <label htmlFor={`edit-deadline-${task.id}`} className="sr-only">
                            Deadline
                          </label>
                          <input
                            id={`edit-deadline-${task.id}`}
                            type="text"
                            maxLength={60}
                            value={editDeadline}
                            onChange={(e) => setEditDeadline(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveEditingTask(task);
                              } else if (e.key === 'Escape') {
                                cancelEditingTask();
                              }
                            }}
                            placeholder="Deadline (e.g. 12/12/2026)"
                            className="min-h-[38px] w-full flex-1 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-2.5 py-1 font-mono text-[16px] text-[#18181B] placeholder:font-sans focus:border-[#15803D] focus:bg-white focus:outline-none sm:w-48 sm:flex-none md:text-[15px] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                          />

                          <label htmlFor={`edit-priority-${task.id}`} className="sr-only">
                            Priority
                          </label>
                          <select
                            id={`edit-priority-${task.id}`}
                            value={editPriority}
                            onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                            className="min-h-[38px] cursor-pointer rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-2.5 py-1 text-[16px] font-medium text-[#18181B] focus:border-[#15803D] focus:outline-none md:text-sm dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => saveEditingTask(task)}
                            disabled={!editDesc.trim()}
                            aria-label="Save task changes"
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg bg-[#15803D] px-3.5 py-1 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditingTask}
                            aria-label="Cancel editing task"
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-[#E5E2DC] bg-white px-3 py-1 text-sm font-medium text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>
                      {editAmountError && (
                        <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
                          {editAmountError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1 pt-2">
                        <p
                          className={`text-[15px] sm:text-base font-medium leading-[1.55] transition-colors duration-150 ${
                            isChecked
                              ? 'text-[#78716C] line-through dark:text-[#71717A]'
                              : 'text-[#18181B] dark:text-[#F4F3EF]'
                          }`}
                        >
                          {task.task_description}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {/* Assignee Quiet Pill */}
                          <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] text-[#44403C] whitespace-nowrap dark:bg-[#272522] dark:text-[#E4E4E7]">
                            <span className="text-[#78716C] dark:text-[#A8A29E]">@</span>
                            <span>{task.assignee}</span>
                          </span>

                          {/* Standardized Deadline Quiet Pill */}
                          <span
                            title={task.deadline_relative_label || undefined}
                            className="inline-flex items-center gap-1 rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] text-[#44403C] whitespace-nowrap tabular-nums dark:bg-[#272522] dark:text-[#E4E4E7]"
                          >
                            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#78716C] dark:text-[#A8A29E]" aria-hidden="true" />
                            <span>{task.deadline_standardized}</span>
                          </span>

                          {/* ₹ Amount Quiet Stationery Pill */}
                          {typeof task.amount_inr === 'number' && task.amount_inr > 0 && (
                            <span className="inline-flex items-center rounded-[5px] bg-[#F2F8F3] px-2 py-0.5 font-mono text-[13px] font-semibold text-[#15803D] whitespace-nowrap tabular-nums dark:bg-[#14532D]/40 dark:text-[#22C55E]">
                              ₹{task.amount_inr.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                          )}

                          {/* Priority Quiet Tag */}
                          <span
                            className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 font-mono text-[13px] font-medium whitespace-nowrap ${priorityMeta.classes}`}
                          >
                            <PriorityIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{task.priority}</span>
                          </span>

                          {/* Original Colloquial Phrase */}
                          {task.deadline_raw && (
                            <span className="text-[13px] text-[#78716C] whitespace-nowrap dark:text-[#A8A29E]">
                              · Said: &ldquo;{task.deadline_raw}&rdquo;
                            </span>
                          )}

                          {task.dependencies && task.dependencies.toLowerCase() !== 'none' && (
                            <span className="text-[13px] text-[#78716C] dark:text-[#A8A29E]">
                              · Depends on: {task.dependencies}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Calendar, Edit & Delete Task Actions */}
                      <div className="no-print flex shrink-0 items-center gap-1 pt-1 opacity-85 transition-opacity sm:opacity-60 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                        <a
                          href={buildGoogleCalendarUrl(task, result)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Add to Google Calendar"
                          aria-label={`Add "${task.task_description}" to Google Calendar`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#57534E] transition-colors hover:bg-[#F4F3EF] hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#22C55E]"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => startEditingTask(task)}
                          aria-label={`Edit task "${task.task_description}"`}
                          title="Edit task"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[6px] text-[#57534E] transition-colors hover:bg-[#F4F3EF] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#F4F3EF]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete task "${task.task_description}"`}
                          title="Delete task"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[6px] text-[#57534E] transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:text-[#A8A29E] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Compact Quick-Add Footer Row */}
        {!isAddOpen && (
          <div className="no-print border-t border-[#ECEAE4] bg-[#FDFCFA] px-4 py-2 sm:px-5 dark:border-[#2E2C29] dark:bg-[#141413]">
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-sm font-medium text-[#57534E] transition-colors hover:bg-[#F4F3EF] hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#A8A29E] dark:hover:bg-[#1E1D1B] dark:hover:text-[#22C55E]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add missed task...</span>
            </button>
          </div>
        )}
          </section>
        </div>
      )}

      {resolvedTab === 'khata' && hasKhataExpenses && (
        <KhataCard
          khata={khataData}
          onToggleSettled={onToggleTransactionSettled}
          onUpdateKhata={onUpdateKhata}
          onLoadSampleSplit={onLoadSampleSplit}
          onShowToast={onShowToast}
          isHighlighted={highlightedSection === 'khata-upi'}
        />
      )}

      {resolvedTab === 'replies' && (
        <section
          id="reply-drafts"
          aria-label="Ready-to-Send Replies"
          className={`no-print scroll-mt-20 scroll-mb-28 rounded-[12px] border bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-200 sm:p-6 dark:bg-[#1E1D1B] ${
            highlightedSection === 'reply-drafts'
              ? 'border-[#15803D] ring-2 ring-[#15803D]/25 dark:border-[#22C55E] dark:ring-[#22C55E]/25'
              : 'border-[#E8E5DF] dark:border-[#2E2C29]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
            <div>
              <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                Ready-to-Send Replies
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#78716C] dark:text-[#A8A29E]">
                {activeReplyMeta.hint}
              </p>
            </div>

            <span className="inline-flex items-center self-start rounded-[6px] border border-[#E8E5DF] bg-[#FAF9F6] px-2.5 py-0.5 font-mono text-[13px] font-medium text-[#57534E] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]">
              {result.detected_category} · {result.detected_language}
            </span>
          </div>

          {/* 3-Way Reply Tone Switcher directly above the editable WhatsApp speech bubble */}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono text-[12px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
              Reply Tone
            </span>
            <div
              role="tablist"
              aria-label="Reply Tone"
              className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap rounded-[8px] border border-[#E8E5DF] bg-[#FAF9F6] p-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:w-auto [&::-webkit-scrollbar]:hidden dark:border-[#2E2C29] dark:bg-[#141413]"
            >
              {replyTabs.map((tab) => {
                const active = activeReplyMeta.key === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveReplyTab(tab.key);
                      setCopiedReply(false);
                    }}
                    className={`min-h-[38px] flex-1 shrink-0 cursor-pointer rounded-[6px] px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors duration-150 sm:flex-none ${
                      active
                        ? 'bg-[#ECFDF3] font-semibold text-[#15803D] shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:bg-[#1E1D1B] dark:text-[#22C55E]'
                        : 'font-medium text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable WhatsApp Speech Bubble */}
          <div
            key={activeReplyMeta.key}
            className="animate-panel-enter mt-4 rounded-[12px] rounded-tl-[2px] border border-[#D3E5D7] bg-[#ECFDF3]/60 p-4 text-[#18181B] transition-colors duration-150 dark:border-[#22C55E]/30 dark:bg-[#14532D]/25 dark:text-[#F4F3EF]"
          >
            <label htmlFor="reply-studio-editor" className="sr-only">
              Editable WhatsApp reply draft
            </label>
            <textarea
              id="reply-studio-editor"
              rows={4}
              maxLength={4000}
              value={activeReplyText}
              onChange={(e) => {
                const val = e.target.value;
                const targetKey = activeReplyMeta.key;
                setEditedReplies((prev) => ({
                  ...prev,
                  [targetKey]: val,
                }));
              }}
              className="w-full resize-y border-0 bg-transparent text-[16px] leading-[1.6] text-[#18181B] placeholder:text-[#A8A29E] focus:outline-none md:text-base dark:text-[#F4F3EF]"
            />

            <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#D3E5D7] pt-2 text-[13px] text-[#57534E] dark:border-[#22C55E]/20 dark:text-[#A8A29E]">
              <span>Edit any line directly inside the bubble</span>
              <span className="inline-flex items-center gap-1 font-mono text-[13px] font-medium text-[#57534E] dark:text-[#A8A29E]">
                <span>Ready</span>
                <CheckCheck className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
              </span>
            </div>
          </div>

          {/* Secondary Copy Text + Primary Open in WhatsApp Actions */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyActiveReply}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[8px] border border-[#E8E5DF] bg-white px-4 py-2 text-sm font-semibold text-[#18181B] whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
            >
              {copiedReply ? (
                <>
                  <Check className="h-4 w-4 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                  <span className="text-[#15803D] dark:text-[#22C55E]">Copied ✓</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#57534E] dark:text-[#A8A29E]" aria-hidden="true" />
                  <span>Copy Text</span>
                </>
              )}
            </button>

            <a
              href={whatsappReplyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Open in WhatsApp</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
            </a>
          </div>
        </section>
      )}

      {resolvedTab === 'dates_poll' && (
        <div className="space-y-5">
          {/* Key Dates & Events (Deduplicated with Corporate Milestones) */}
          <section
            aria-label="Key Dates and Events"
            className="rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-200 sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
              <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                Key Dates &amp; Events
              </h2>
              <button
                type="button"
                disabled={totalTasks === 0 && sortedEvents.length === 0}
                onClick={handleDownloadIcs}
                className="no-print inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#E8E5DF] bg-[#FAF9F6] px-3 py-1 text-[13px] font-medium text-[#44403C] whitespace-nowrap transition-colors hover:border-[#D6D3CD] hover:bg-[#F4F3EF] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#E4E4E7]"
              >
                <CalendarPlus className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                <span>Export .ics</span>
              </button>
            </div>

            {sortedEvents.length > 0 ? (
              <div className="mt-3 divide-y divide-[#F0EEE9] dark:divide-[#2E2C29]">
                {sortedEvents.map((ev, index) => {
                  const evVenue = ev.venue || result.document_highlights?.event_venue || '';
                  const evCopyText = [
                    ev.event,
                    ev.deadline_standardized !== 'Not specified' ? ev.deadline_standardized : '',
                    evVenue ? `Venue: ${evVenue}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <div
                      key={`${ev.event}-${index}`}
                      title={ev.deadline_raw ? `Said: "${ev.deadline_raw}"` : undefined}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-[15px] first:pt-1 last:pb-1"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <Calendar className="mt-1 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                              {ev.event}
                            </span>
                            <span className="rounded-[5px] bg-[#FAF9F6] px-2 py-0.5 font-mono text-[13px] font-medium text-[#44403C] tabular-nums dark:bg-[#272522] dark:text-[#E4E4E7]">
                              {ev.deadline_standardized}
                            </span>
                          </div>
                          {evVenue && (
                            <p className="flex items-center gap-1 text-[13px] text-[#57534E] dark:text-[#A8A29E]">
                              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{evVenue}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="no-print flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyHighlight(`ev-${index}`, evCopyText, 'Event details copied!')
                          }
                          className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-md border border-[#E8E5DF] bg-white px-2.5 py-1 text-[13px] font-medium text-[#18181B] whitespace-nowrap hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                        >
                          {copiedHighlightKey === `ev-${index}` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[#A8A29E]" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <a
                          href={buildEventGoogleCalendarUrl(ev, result)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#15803D]/30 bg-[#ECFDF3] px-2.5 py-1 text-[13px] font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:bg-[#DCFCE7] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#22C55E]"
                        >
                          <CalendarPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>+ Calendar</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-[15px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                No standalone calendar dates were detected in this message.
              </p>
            )}

            {calendarNotice && (
              <p role="status" className="mt-2.5 text-sm font-medium text-[#15803D] dark:text-[#22C55E]">
                {calendarNotice}
              </p>
            )}
          </section>

          {/* People to Loop (Merged from Office / Corporate mode) */}
          {peopleToLoop.length > 0 && (
            <section
              aria-label="People to Loop"
              className="rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-200 sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
            >
              <div className="flex items-center gap-2 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
                <Users className="h-4 w-4 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                  People to Loop ({peopleToLoop.length})
                </h2>
              </div>
              <div className="mt-3.5 flex flex-wrap gap-2">
                {peopleToLoop.map((person, idx) => (
                  <span
                    key={`${person}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#E4E2DD] bg-[#FAF9F6] px-3 py-1.5 text-sm font-medium text-[#18181B] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                    <span>{person}</span>
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Group Catch-Up & Unresolved Decisions Poll Builder */}
          <DecisionsPollsCard
            decisions={result.unresolved_decisions ?? []}
            isGroupModeHighlighted={
              contextHint === 'trip' || contextHint === 'gossip' || contextHint === 'family'
            }
            onShowToast={onShowToast}
          />

          {/* Viral Group Vibe & MVP Stats Mini-Card (Friends Gossip Mode) */}
          <GroupVibeCard stats={result.group_vibe_stats} onShowToast={onShowToast} />
        </div>
      )}
      </div>
    </div>
  );
}
