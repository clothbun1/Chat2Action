import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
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
  FileText,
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
  Sparkles,
  Store,
  Table2,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CommandModeHint,
  DetectedCategory,
  ExtractedTask,
  ExtractionResult,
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
  generateIcsCalendar,
} from '../utils/exportTools';
import { compareIndianDates } from '../utils/temporal';
import type { NavSectionId } from './BottomNav';
import { DecisionsPollsCard } from './DecisionsPollsCard';
import { GroupVibeCard } from './GroupVibeCard';
import { KhataCard } from './KhataCard';
import {
  DukanOrderView,
  OfficeCorporateExtras,
  SocietyTicketView,
  StudentAssignmentView,
} from './ModeOutputs';
import { SkeletonDashboard } from './SkeletonDashboard';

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
}

type PriorityFilter = 'All' | TaskPriority;

const EMPTY_REPLIES: Record<ReplyTone, string> = {
  professional_english: '',
  selected_dialect_romanized: '',
  native_script: '',
  respectful_boss: '',
  vendor_client: '',
  casual_bro: '',
  polite_rejection: '',
  whatsapp_bullet_summary: '',
};

function getInitials(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length === 0) return '?';
  if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
  return `${cleaned[0][0]}${cleaned[1][0]}`.toUpperCase();
}

function getPriorityStyles(priority: TaskPriority) {
  switch (priority) {
    case 'High':
      return {
        classes:
          'border-rose-200/80 bg-[#FFF1F2] text-[#E11D48] dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300',
        Icon: AlertTriangle,
      };
    case 'Medium':
      return {
        classes:
          'border-amber-200/80 bg-amber-50 text-[#D97706] dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300',
        Icon: Clock,
      };
    case 'Low':
    default:
      return {
        classes:
          'border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300',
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
          'border-emerald-200 bg-emerald-50 text-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-[#25D366]',
      };
    case 'Office / Corporate':
      return {
        Icon: Briefcase,
        classes:
          'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300',
      };
    case 'Expense & Splits':
      return {
        Icon: IndianRupee,
        classes:
          'border-indigo-200 bg-indigo-50 text-[#4F46E5] dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300',
      };
    case 'Society / RWA / Tenant':
      return {
        Icon: Building2,
        classes:
          'border-rose-200 bg-[#FFF1F2] text-[#E11D48] dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300',
      };
    case 'Student / Assignment':
      return {
        Icon: GraduationCap,
        classes:
          'border-indigo-200 bg-indigo-50 text-[#4F46E5] dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300',
      };
    case 'General Chat':
    default:
      return {
        Icon: MessageSquare,
        classes:
          'border-[#E2E8F0] bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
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
}: OutputDashboardProps) {
  const prefersReducedMotion = useReducedMotion();

  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('All');
  const [sortByDate, setSortByDate] = useState<boolean>(true);
  const [activeReplyTab, setActiveReplyTab] = useState<ReplyTone>('respectful_boss');
  const [editedReplies, setEditedReplies] = useState<Record<ReplyTone, string>>(EMPTY_REPLIES);
  const [showTranscript, setShowTranscript] = useState(false);

  const [copiedTsv, setCopiedTsv] = useState(false);
  const [copiedFormattedText, setCopiedFormattedText] = useState(false);
  const [copiedReply, setCopiedReply] = useState(false);
  const [copiedHighlightKey, setCopiedHighlightKey] = useState<string | null>(null);
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null);

  // Inline task editing state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAssignee, setEditAssignee] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('Medium');

  // "+ Add Task" quick-add form state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addDesc, setAddDesc] = useState('');
  const [addAssignee, setAddAssignee] = useState('');
  const [addAmount, setAddAmount] = useState('');
  const [addDeadline, setAddDeadline] = useState('');
  const [addPriority, setAddPriority] = useState<TaskPriority>('Medium');

  useEffect(() => {
    if (result) {
      setEditedReplies({
        professional_english: result.draft_replies.professional_english || '',
        selected_dialect_romanized: result.draft_replies.selected_dialect_romanized || '',
        native_script: result.draft_replies.native_script || '',
        respectful_boss: result.draft_replies.respectful_boss || '',
        vendor_client: result.draft_replies.vendor_client || '',
        casual_bro: result.draft_replies.casual_bro || '',
        polite_rejection: result.draft_replies.polite_rejection || '',
        whatsapp_bullet_summary: result.draft_replies.whatsapp_bullet_summary || '',
      });
      setPriorityFilter('All');
      setSortByDate(true);
      setShowTranscript(false);
      setCalendarNotice(null);
      setCopiedReply(false);
      setCopiedTsv(false);
      setCopiedFormattedText(false);
      setEditingTaskId(null);
      setIsAddOpen(false);
      setAddDesc('');
      setAddAssignee('');
      setAddAmount('');
      setAddDeadline('');
      setAddPriority('Medium');

      if (result.detected_category === 'Vendor / Dukan Order') {
        setActiveReplyTab('vendor_client');
      } else if (result.detected_category === 'Expense & Splits') {
        setActiveReplyTab('selected_dialect_romanized');
      } else {
        setActiveReplyTab('respectful_boss');
      }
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

  const sortedEvents = [...result.key_dates_events].sort((a, b) =>
    compareIndianDates(a.deadline_standardized, b.deadline_standardized),
  );

  const hasNativeScript = editedReplies.native_script.trim().length > 0;
  const romanizedLabel =
    result.detected_language === 'Hinglish' || result.detected_language === 'English'
      ? 'Natural Hinglish'
      : `Natural ${result.detected_language}`;

  const replyTabs: Array<{
    key: ReplyTone;
    label: string;
    hint: string;
  }> = [
    {
      key: 'respectful_boss',
      label: 'Formal / Sir Mode',
      hint: 'Courteous Indian corporate response with clear timelines.',
    },
    {
      key: 'selected_dialect_romanized',
      label: romanizedLabel,
      hint: 'Warm, natural everyday WhatsApp phrasing.',
    },
    {
      key: 'vendor_client',
      label: 'Vendor Confirmation',
      hint: 'Crisp confirmation covering items, ₹ amounts, and delivery deadlines.',
    },
    {
      key: 'polite_rejection',
      label: 'Polite Decline',
      hint: 'Culturally soft pushback without sounding blunt.',
    },
    {
      key: 'whatsapp_bullet_summary',
      label: 'WhatsApp Summary',
      hint: 'Ready-to-paste *bold* recap bullets for groups.',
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
  const whatsappReplyUrl = `https://wa.me/?text=${encodeURIComponent(activeReplyText)}`;
  const whatsappChecklistUrl = `https://wa.me/?text=${encodeURIComponent(
    formatChecklistForWhatsApp(result),
  )}`;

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

  const handleCopyFormattedText = async () => {
    if (totalTasks === 0) return;
    const txt = formatTasksAsPlainText(result);
    const ok = await copyToClipboard(txt);
    if (ok) {
      setCopiedFormattedText(true);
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
  };

  const cancelEditingTask = () => {
    setEditingTaskId(null);
  };

  const saveEditingTask = (original: ExtractedTask) => {
    const trimmedDesc = editDesc.trim();
    if (!trimmedDesc) return;

    onEditTask({
      ...original,
      task_description: trimmedDesc,
      assignee: editAssignee.trim() || 'Self',
      amount_inr: parseAmountInput(editAmount),
      deadline_standardized: editDeadline.trim() || 'Not specified',
      priority: editPriority,
    });
    setEditingTaskId(null);
  };

  const handleAddQuickTask = () => {
    const trimmedDesc = addDesc.trim();
    if (!trimmedDesc) return;

    onAddTask({
      task_description: trimmedDesc,
      assignee: addAssignee.trim() || 'Self',
      amount_inr: parseAmountInput(addAmount),
      deadline_standardized: addDeadline.trim() || 'Not specified',
      priority: addPriority,
    });

    setAddDesc('');
    setAddAssignee('');
    setAddAmount('');
    setAddDeadline('');
    setAddPriority('Medium');
    setIsAddOpen(false);
  };

  const categoryMeta = getCategoryMeta(result.detected_category);
  const CategoryIcon = categoryMeta.Icon;

  return (
    <motion.div
      id="results-bento"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="scroll-mt-20 space-y-5"
    >
      {/* TOP ROW BENTO: Executive Summary & Key Dates */}
      <div className="space-y-5">
        <section
          aria-label="Executive summary and key dates"
          className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${categoryMeta.classes}`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <CategoryIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{result.detected_category}</span>
              </span>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                <span className="font-semibold text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
                  {result.summary.detected_language || result.detected_language}
                </span>
                <span aria-hidden="true">·</span>
                <span>{totalTasks} {totalTasks === 1 ? 'task' : 'tasks'}</span>
                {highPriorityCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#E11D48] dark:text-rose-400">
                      {highPriorityCount} urgent
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                Executive Summary
              </h2>

              {onSwitchOutputLanguageAndReextract && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                    <Languages className="h-3 w-3 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                    <span>Output:</span>
                  </span>
                  {(
                    [
                      { value: 'english', label: 'English' },
                      { value: 'hinglish', label: 'Hinglish' },
                      { value: 'hindi_devanagari', label: 'हिंदी' },
                      { value: 'same_as_input', label: 'Same as Input' },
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
                        className={`inline-flex min-h-[28px] cursor-pointer items-center rounded-lg border px-2 py-0.5 text-[11px] leading-snug font-medium whitespace-nowrap transition-colors disabled:cursor-default ${
                          activeLang
                            ? 'border-emerald-300 bg-emerald-50 font-semibold text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#34D399] rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-emerald-300 hover:text-[#059669] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:text-[#34D399] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359] rose:hover:text-[#E11D48]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              {typeof result.summary === 'string' ? result.summary : result.summary.english}
            </p>

            {typeof result.summary !== 'string' &&
              result.summary.original_language &&
              result.summary.original_language.trim() !== result.summary.english.trim() && (
                <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 p-3.5 transition-colors duration-200 dark:border-[#1E293B] dark:bg-[#090D16]/75 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/75">
                  <span className="block text-[11px] font-semibold tracking-wide text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
                    {result.summary.detected_language.toLowerCase() === 'english'
                      ? 'Key Takeaway'
                      : `In ${result.summary.detected_language || result.detected_language}`}
                  </span>
                  <p className="mt-1 text-sm leading-relaxed text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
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
                <div className="mt-3.5 space-y-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/55 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/25 rose:border-[#FECDD3] rose:bg-rose-50/75">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wide text-[#059669] uppercase dark:text-[#10B981] rose:text-[#E11D48]">
                      {result.document_highlights.document_type || 'Extracted Document Highlights'}
                    </span>
                  </div>

                  {result.document_highlights.pnr_number || result.document_highlights.travel_summary ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-start gap-2">
                        <Ticket
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          {result.document_highlights.pnr_number && (
                            <p className="font-mono font-bold text-[#0F172A] tabular-nums dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                              PNR: {result.document_highlights.pnr_number}
                            </p>
                          )}
                          {result.document_highlights.travel_summary && (
                            <p className="text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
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
                        className="inline-flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] whitespace-nowrap hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                      >
                        {copiedHighlightKey === 'pnr' ? (
                          <>
                            <Check className="h-3 w-3 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            <span>Copy PNR</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : null}

                  {result.document_highlights.event_venue ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-start gap-2">
                        <MapPin
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                            Venue: {result.document_highlights.event_venue}
                          </p>
                          {result.document_highlights.dress_code_or_notes && (
                            <p className="text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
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
                        className="inline-flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] whitespace-nowrap hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                      >
                        {copiedHighlightKey === 'venue' ? (
                          <>
                            <Check className="h-3 w-3 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            <span>Copy Venue</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : null}

                  {typeof result.document_highlights.bill_total_inr === 'number' &&
                  result.document_highlights.bill_total_inr > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <Receipt
                          className="h-4 w-4 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                            {result.document_highlights.bill_vendor
                              ? `${result.document_highlights.bill_vendor} Total: `
                              : 'Bill Total: '}
                          </span>
                          <span className="font-mono font-bold text-[#059669] tabular-nums dark:text-[#10B981] rose:text-[#E11D48]">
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
                        className="inline-flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] whitespace-nowrap hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                      >
                        {copiedHighlightKey === 'bill-total' ? (
                          <>
                            <Check className="h-3 w-3 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            <span>Copy Total</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : null}
                </div>
              )}

            {result.language_confidence_signals.length > 0 && (
              <p className="mt-2.5 text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                Context cues: {result.language_confidence_signals.join(', ')}
              </p>
            )}

            {result.transcript && (
              <div className="mt-3.5 border-t border-slate-100 pt-3 dark:border-[#1E293B] rose:border-[#FECDD3]/70">
                <button
                  type="button"
                  onClick={() => setShowTranscript((prev) => !prev)}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#059669] hover:underline dark:text-[#10B981] rose:text-[#E11D48]"
                >
                  <span>{showTranscript ? 'Hide transcript / OCR text' : 'View transcript / OCR text'}</span>
                  {showTranscript ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                {showTranscript && (
                  <p className="mt-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#475569] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60 rose:text-[#645359]">
                    {result.transcript}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Highlighted Key Dates & Events Badges */}
          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-[#1E293B] rose:border-[#FECDD3]/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8] rose:text-[#645359]">
                Key Dates &amp; Events
              </h3>
              <button
                type="button"
                disabled={totalTasks === 0 && result.key_dates_events.length === 0}
                onClick={handleDownloadIcs}
                className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#059669] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:text-[#10B981] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50 rose:hover:text-[#E11D48]"
              >
                <CalendarPlus className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                <span>Export .ics</span>
              </button>
            </div>

            {sortedEvents.length > 0 ? (
              <div className="mt-2.5 space-y-2">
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
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3 py-2 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30 rose:border-[#FECDD3] rose:bg-rose-50/75"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                              {ev.event}
                            </span>
                            <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#059669] tabular-nums shadow-2xs dark:bg-[#090D16] dark:text-[#10B981] rose:bg-white rose:text-[#E11D48]">
                              {ev.deadline_standardized}
                            </span>
                          </div>
                          {evVenue && (
                            <p className="flex items-center gap-1 text-[11px] text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{evVenue}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyHighlight(`ev-${index}`, evCopyText, 'Event details copied!')
                          }
                          className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#0F172A] whitespace-nowrap hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                        >
                          {copiedHighlightKey === `ev-${index}` ? (
                            <>
                              <Check className="h-3 w-3 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3 text-slate-400" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <a
                          href={buildEventGoogleCalendarUrl(ev, result)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#059669] whitespace-nowrap transition-colors hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#090D16] dark:text-[#10B981] rose:border-rose-300 rose:bg-white rose:text-[#E11D48] rose:hover:bg-rose-50"
                        >
                          <CalendarPlus className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>+ Calendar</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                No standalone calendar events detected — task deadlines are listed in the Action Board below.
              </p>
            )}

            {calendarNotice && (
              <p role="status" className="mt-2 text-xs font-medium text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
                {calendarNotice}
              </p>
            )}
          </div>
        </section>

        {/* Group Catch-Up & Unresolved Decisions Poll Builder */}
        <DecisionsPollsCard
          decisions={result.unresolved_decisions ?? []}
          isGroupModeHighlighted={
            contextHint === 'trip' || contextHint === 'gossip' || contextHint === 'family'
          }
          onShowToast={onShowToast}
        />

        {/* Dedicated Khata & Split Settlement Card */}
        <KhataCard
          khata={
            result.payments_and_khata ?? {
              has_payment_info: false,
              settlement_summary: '',
              participants_all: [],
              transactions: [],
              expenses: [],
              upi_contacts: [],
            }
          }
          onToggleSettled={onToggleTransactionSettled}
          onUpdateKhata={onUpdateKhata}
          onLoadSampleSplit={onLoadSampleSplit}
          onShowToast={onShowToast}
          isHighlighted={highlightedSection === 'khata-upi'}
        />
      </div>

      {/* AUTO-DETECTED CATEGORY DETAILS (WHEN PRESENT) */}
      {result.detected_category === 'Vendor / Dukan Order' && result.dukan_data && (
        <DukanOrderView data={result.dukan_data} />
      )}
      {result.detected_category === 'Society / RWA / Tenant' && result.society_data && (
        <SocietyTicketView data={result.society_data} />
      )}
      {result.detected_category === 'Office / Corporate' && result.office_data && (
        <OfficeCorporateExtras data={result.office_data} />
      )}
      {result.detected_category === 'Student / Assignment' && result.student_data && (
        <StudentAssignmentView data={result.student_data} />
      )}

      {/* MIDDLE ROW BENTO: Interactive Action Board + Top-Right Export Toolbar */}
      <section
        id="action-board"
        aria-label="Interactive Action Board"
        className={`scroll-mt-20 scroll-mb-28 overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-200 hover:shadow-md dark:bg-[#111827] rose:bg-white ${
          highlightedSection === 'action-board'
            ? 'border-[#059669] ring-2 ring-[#25D366]/70 shadow-[0_0_0_4px_rgba(37,211,102,0.16)] dark:border-[#10B981] rose:border-[#E11D48] rose:ring-[#E11D48]/35'
            : 'border-[#E2E8F0] dark:border-[#1E293B] rose:border-[#FECDD3]'
        }`}
      >
        {/* Top Header + Integrated Export Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between dark:border-[#1E293B] rose:border-[#FECDD3]/70">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              Action Board
            </h2>
            {totalTasks > 0 && (
              <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                {completedCount}/{totalTasks} done
              </span>
            )}
            <button
              type="button"
              onClick={() => setIsAddOpen((prev) => !prev)}
              aria-expanded={isAddOpen}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-xs font-semibold text-[#059669] whitespace-nowrap transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#10B981] dark:hover:bg-emerald-950 rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48] rose:hover:bg-rose-100 rose:focus-visible:outline-[#E11D48]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Add Task</span>
            </button>
          </div>

          {/* Integrated Top-Right Export Toolbar */}
          {totalTasks > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsappChecklistUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap shadow-xs transition-all hover:bg-[#1EBE5D] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.8 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36.2 0 .4.01.57.01.18 0 .43-.07.67.51.24.59.82 2.02.9 2.17.07.15.12.32.02.51-.1.19-.15.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
                </svg>
                <span>Share on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleCopyTableTsv}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3 py-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap transition-colors hover:bg-emerald-100/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#10B981] dark:hover:bg-emerald-950/80 rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48] rose:hover:bg-rose-100"
              >
                {copiedTsv ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Copied for Excel/Sheets!</span>
                  </>
                ) : (
                  <>
                    <Table2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Copy for Sheets/Excel</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                <span>Download CSV</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadIcs}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-[#059669] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:border-emerald-800 dark:hover:bg-slate-800 dark:hover:text-[#10B981] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50 rose:hover:text-[#E11D48]"
              >
                <CalendarPlus className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                <span>Download Calendar (.ics)</span>
              </button>

              <button
                type="button"
                onClick={handleCopyFormattedText}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#645359] rose:hover:bg-rose-50"
              >
                {copiedFormattedText ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                    <span className="text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">Copied Text</span>
                  </>
                ) : (
                  <>
                    <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Sub-Toolbar: Priority Filters + Sort Toggle */}
        {totalTasks > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F8FAFC]/70 px-5 py-2.5 dark:border-[#1E293B] dark:bg-[#090D16]/60 rose:border-[#FECDD3]/60 rose:bg-[#FFF1F2]/50">
            <div
              role="group"
              aria-label="Filter tasks by priority"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-200/60 p-0.5 dark:bg-[#111827] rose:bg-rose-100/70"
            >
              {(['All', 'High', 'Medium', 'Low'] as PriorityFilter[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriorityFilter(level)}
                  className={`min-h-[30px] cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    priorityFilter === level
                      ? 'bg-white text-[#0F172A] shadow-2xs dark:bg-[#1E293B] dark:text-[#F8FAFC] rose:bg-white rose:text-[#E11D48]'
                      : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:text-[#1E1B1E]'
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
              className={`min-h-[30px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                sortByDate
                  ? 'border-emerald-200 bg-emerald-50 text-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#10B981] rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]'
              }`}
            >
              {sortByDate ? 'Sorted by Date' : 'Original Order'}
            </button>
          </div>
        )}

        {/* "+ Add Task" Quick-Add Inline Form */}
        {isAddOpen && (
          <div className="border-b border-emerald-200/70 bg-emerald-50/40 px-4 py-3.5 sm:px-5 dark:border-[#1E293B] dark:bg-emerald-950/15 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/70">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label htmlFor="add-task-desc" className="sr-only">
                  Task description
                </label>
                <input
                  id="add-task-desc"
                  type="text"
                  autoFocus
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
                  className="min-h-[38px] w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:placeholder:text-slate-500 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="add-task-assignee" className="sr-only">
                  Assignee
                </label>
                <input
                  id="add-task-assignee"
                  type="text"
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
                  className="min-h-[38px] w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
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
                    value={addAmount}
                    onChange={(e) => setAddAmount(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddQuickTask();
                      } else if (e.key === 'Escape') {
                        setIsAddOpen(false);
                      }
                    }}
                    placeholder="₹ Amount"
                    className="min-h-[38px] w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A] placeholder:font-sans placeholder:text-slate-400 focus:border-[#059669] focus:outline-none dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
                  />
                </div>

                <div>
                  <label htmlFor="add-task-deadline" className="sr-only">
                    Deadline
                  </label>
                  <input
                    id="add-task-deadline"
                    type="text"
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
                    className="min-h-[38px] w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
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
                    className="min-h-[38px] w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-2 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#059669] focus:outline-none dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="min-h-[34px] cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#475569] hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!addDesc.trim()}
                onClick={handleAddQuickTask}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-[#059669] px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#10B981] dark:text-slate-950 rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
          </div>
        )}

        {/* Interactive Checklist Rows */}
        {displayedTasks.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
            {totalTasks === 0
              ? 'No concrete action items were detected — click "+ Add Task" above to add one.'
              : `No ${priorityFilter} priority tasks in this extraction.`}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-[#1E293B] rose:divide-[#FECDD3]/60">
            {displayedTasks.map((task) => {
              const priorityMeta = getPriorityStyles(task.priority);
              const PriorityIcon = priorityMeta.Icon;
              const isChecked = Boolean(task.completed);
              const isEditing = editingTaskId === task.id;

              return (
                <li
                  key={task.id}
                  className="group flex items-start gap-2.5 px-4 py-4 transition-colors hover:bg-[#F8FAFC]/80 sm:px-5 dark:hover:bg-[#090D16]/40 rose:hover:bg-[#FFF1F2]/60"
                >
                  {/* Custom Animated Checkbox (always clickable) */}
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={
                      isChecked
                        ? `Mark "${task.task_description}" as incomplete`
                        : `Mark "${task.task_description}" as complete`
                    }
                    aria-pressed={isChecked}
                    className="-ml-1.5 flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] rose:focus-visible:outline-[#E11D48]"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-200 ${
                        isChecked
                          ? 'scale-105 border-[#059669] bg-[#059669] text-white shadow-xs dark:border-[#10B981] dark:bg-[#10B981] dark:text-slate-950 rose:border-[#E11D48] rose:bg-[#E11D48] rose:text-white'
                          : 'border-slate-300 bg-white text-transparent hover:border-[#059669] dark:border-slate-600 dark:bg-[#090D16] rose:border-rose-300 rose:bg-white rose:hover:border-[#E11D48]'
                      }`}
                    >
                      <Check
                        className={`h-3.5 w-3.5 stroke-[3] transition-transform duration-200 ${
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
                            className="min-h-[36px] w-full rounded-xl border border-[#059669]/60 bg-white px-3 py-1.5 text-sm font-medium text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15 dark:border-[#10B981]/50 dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#E11D48]/60 rose:bg-white rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label htmlFor={`edit-assignee-${task.id}`} className="sr-only">
                            Assignee
                          </label>
                          <input
                            id={`edit-assignee-${task.id}`}
                            type="text"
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
                            className="min-h-[36px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/50 rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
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
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveEditingTask(task);
                              } else if (e.key === 'Escape') {
                                cancelEditingTask();
                              }
                            }}
                            placeholder="₹ Amount (optional)"
                            className="min-h-[36px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs text-[#0F172A] placeholder:font-sans focus:border-[#059669] focus:bg-white focus:outline-none dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/50 rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <label htmlFor={`edit-deadline-${task.id}`} className="sr-only">
                            Deadline
                          </label>
                          <input
                            id={`edit-deadline-${task.id}`}
                            type="text"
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
                            className="min-h-[34px] w-44 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs text-[#0F172A] placeholder:font-sans focus:border-[#059669] focus:bg-white focus:outline-none dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/50 rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
                          />

                          <label htmlFor={`edit-priority-${task.id}`} className="sr-only">
                            Priority
                          </label>
                          <select
                            id={`edit-priority-${task.id}`}
                            value={editPriority}
                            onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                            className="min-h-[34px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A] focus:border-[#059669] focus:outline-none dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/50 rose:text-[#1E1B1E] rose:focus:border-[#E11D48]"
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
                            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-[#059669] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#10B981] dark:text-slate-950 rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditingTask}
                            aria-label="Cancel editing task"
                            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#475569] hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1 pt-2">
                        <p
                          className={`text-sm font-medium leading-relaxed transition-all duration-200 ${
                            isChecked
                              ? 'text-slate-400 line-through dark:text-slate-500 rose:text-[#645359]/60'
                              : 'text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]'
                          }`}
                        >
                          {task.task_description}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {/* Soft Rose / Amber / Sky Priority Pill */}
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${priorityMeta.classes}`}
                          >
                            <PriorityIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{task.priority}</span>
                          </span>

                          {/* Assignee Avatar Initials Pill */}
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-0.5 pr-2.5 pl-1 text-xs font-medium text-[#0F172A] whitespace-nowrap dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]">
                            <span
                              aria-hidden="true"
                              className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 text-[9px] font-bold text-[#0F172A] dark:bg-[#1E293B] dark:text-[#F8FAFC] rose:bg-rose-100 rose:text-[#E11D48]"
                            >
                              {getInitials(task.assignee)}
                            </span>
                            <span>{task.assignee}</span>
                          </span>

                          {/* ₹ Amount Highlight Chip */}
                          {typeof task.amount_inr === 'number' && task.amount_inr > 0 && (
                            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#4F46E5] whitespace-nowrap tabular-nums dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300 rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48]">
                              ₹{task.amount_inr.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                          )}

                          {/* Standardized DD/MM/YYYY Deadline Tag */}
                          <span
                            title={task.deadline_relative_label || undefined}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-0.5 font-mono text-xs font-medium text-[#059669] whitespace-nowrap tabular-nums dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#10B981] rose:border-[#FECDD3] rose:bg-rose-50/80 rose:text-[#E11D48]"
                          >
                            <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{task.deadline_standardized}</span>
                          </span>

                          {/* Original Colloquial Phrase */}
                          {task.deadline_raw && (
                            <span className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-xs text-[#475569] whitespace-nowrap dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]">
                              Said: &ldquo;{task.deadline_raw}&rdquo;
                            </span>
                          )}

                          {task.dependencies && task.dependencies.toLowerCase() !== 'none' && (
                            <span className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                              · Depends on: {task.dependencies}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Calendar, Edit & Delete Task Actions */}
                      <div className="flex shrink-0 items-center gap-1 pt-1 opacity-85 transition-opacity sm:opacity-60 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                        <a
                          href={buildGoogleCalendarUrl(task, result)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Add to Google Calendar"
                          aria-label={`Add "${task.task_description}" to Google Calendar`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-emerald-50 hover:text-[#059669] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:text-[#94A3B8] dark:hover:bg-emerald-950/50 dark:hover:text-[#10B981] rose:text-[#645359] rose:hover:bg-rose-100/70 rose:hover:text-[#E11D48]"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => startEditingTask(task)}
                          aria-label={`Edit task "${task.task_description}"`}
                          title="Edit task"
                          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-slate-100 hover:text-[#059669] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:text-[#94A3B8] dark:hover:bg-slate-800 dark:hover:text-[#10B981] rose:text-[#645359] rose:hover:bg-rose-100/70 rose:hover:text-[#E11D48]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete task "${task.task_description}"`}
                          title="Delete task"
                          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:text-[#94A3B8] dark:hover:bg-rose-950/40 dark:hover:text-rose-400 rose:text-[#645359] rose:hover:bg-rose-100 rose:hover:text-[#E11D48]"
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
          <div className="border-t border-slate-100 bg-[#F8FAFC]/50 px-4 py-2.5 sm:px-5 dark:border-[#1E293B] dark:bg-[#090D16]/40 rose:border-[#FECDD3]/60 rose:bg-[#FFF1F2]/40">
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#475569] transition-colors hover:bg-white hover:text-[#059669] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:text-[#94A3B8] dark:hover:bg-[#111827] dark:hover:text-[#10B981] rose:text-[#645359] rose:hover:bg-white rose:hover:text-[#E11D48]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add missed task...</span>
            </button>
          </div>
        )}
      </section>

      {/* VIRAL GROUP VIBE & MVP STATS MINI-CARD (Friends Gossip Mode) */}
      <GroupVibeCard stats={result.group_vibe_stats} onShowToast={onShowToast} />

      {/* BOTTOM ROW BENTO: Reply Drafts Studio with WhatsApp Chat Bubble Preview */}
      <section
        id="reply-drafts"
        aria-label="Reply Drafts Studio"
        className={`scroll-mt-20 scroll-mb-28 rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6 dark:bg-[#111827] rose:bg-white ${
          highlightedSection === 'reply-drafts'
            ? 'border-[#059669] ring-2 ring-[#25D366]/70 shadow-[0_0_0_4px_rgba(37,211,102,0.16)] dark:border-[#10B981] rose:border-[#E11D48] rose:ring-[#E11D48]/35'
            : 'border-[#E2E8F0] dark:border-[#1E293B] rose:border-[#FECDD3]'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              Reply Drafts Studio
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              {activeReplyMeta.hint}
            </p>
          </div>

          <span className="inline-flex items-center self-start rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#475569] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/70 rose:text-[#645359]">
            {result.detected_category} · {result.detected_language}
          </span>
        </div>

        {/* Segmented Tone Tabs */}
        <div
          role="tablist"
          aria-label="Reply tone style"
          className="mt-4 inline-flex w-full flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-[#090D16] rose:bg-rose-100/60"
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
                className={`min-h-[36px] flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white font-semibold text-[#0F172A] shadow-xs dark:bg-[#111827] dark:text-[#F8FAFC] rose:bg-white rose:text-[#E11D48]'
                    : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:text-[#1E1B1E]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* WhatsApp-Chat-Bubble Styled Preview Box */}
        <div className="mt-4 rounded-2xl rounded-tr-xs border border-emerald-200/80 bg-[#E7FFDB]/70 p-4 shadow-2xs transition-colors duration-200 dark:border-emerald-900/60 dark:bg-emerald-950/35 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/80">
          <label htmlFor="reply-studio-editor" className="sr-only">
            Editable WhatsApp reply draft
          </label>
          <textarea
            id="reply-studio-editor"
            rows={4}
            value={activeReplyText}
            onChange={(e) => {
              const val = e.target.value;
              const targetKey = activeReplyMeta.key;
              setEditedReplies((prev) => ({
                ...prev,
                [targetKey]: val,
              }));
            }}
            className={`w-full resize-y border-0 bg-transparent text-[#0F172A] placeholder:text-slate-400 focus:outline-none dark:text-[#F8FAFC] rose:text-[#1E1B1E] ${
              activeReplyMeta.key === 'native_script'
                ? 'text-[15.5px] leading-relaxed'
                : 'text-sm leading-relaxed'
            }`}
          />

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-emerald-200/60 pt-2 text-[11px] text-[#475569] dark:border-emerald-900/40 dark:text-[#94A3B8] rose:border-[#FECDD3]/70 rose:text-[#645359]">
            <span>Click text above to fine-tune before sending</span>
            <span className="inline-flex items-center gap-1 font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              <span>Ready</span>
              <CheckCheck className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
            </span>
          </div>
        </div>

        {/* One-Click Copy & Send via WhatsApp Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyActiveReply}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] whitespace-nowrap shadow-xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50"
          >
            {copiedReply ? (
              <>
                <Check className="h-4 w-4 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                <span className="text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]" aria-hidden="true" />
                <span>Copy Reply</span>
              </>
            )}
          </button>

          <a
            href={whatsappReplyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-slate-950 whitespace-nowrap shadow-xs transition-all hover:bg-[#1EBE5D] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Send via WhatsApp</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
          </a>
        </div>
      </section>
    </motion.div>
  );
}
