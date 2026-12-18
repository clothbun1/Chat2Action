import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Check,
  Clock,
  Copy,
  ExternalLink,
  GraduationCap,
  Info,
  MessageCircle,
  Milestone,
  Package,
  Store,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  DukanModeOutput,
  OfficeModeOutput,
  SocietyModeOutput,
  SocietyUrgencyLevel,
  StudentModeOutput,
  SubmissionPlatform,
} from '../types';
import { copyToClipboard } from '../utils/exportTools';
import { parseIndianDateString } from '../utils/temporal';

function formatInr(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) return '—';
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function ReplyActionBar({
  text,
  whatsappLabel,
}: {
  text: string;
  whatsappLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#E4E2DD] bg-white px-4 py-2 text-sm font-semibold text-[#18181B] whitespace-nowrap transition-colors hover:bg-[#F7F6F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
      >
        {copied ? (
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
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
      >
        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{whatsappLabel}</span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
      </a>
    </div>
  );
}

/* ============================================================================
 * 1. DUKAN / VENDOR ORDER VIEW
 * ============================================================================ */
export function DukanOrderView({ data }: { data: DukanModeOutput }) {
  const [invoiceDraft, setInvoiceDraft] = useState(data.vendor_reply_draft);

  useEffect(() => {
    setInvoiceDraft(data.vendor_reply_draft);
  }, [data.vendor_reply_draft]);

  const computedOrderSum = data.orders.reduce((acc, item) => {
    if (typeof item.total_inr === 'number' && Number.isFinite(item.total_inr)) {
      return acc + item.total_inr;
    }
    if (typeof item.unit_price_inr === 'number' && Number.isFinite(item.unit_price_inr)) {
      return acc + item.unit_price_inr * item.quantity;
    }
    return acc;
  }, 0);

  return (
    <section
      id="mode-workspace-card"
      aria-label="Dukan order details"
      className="space-y-4 rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-150 sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E2DD] bg-[#FDFCFA] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#22C55E]">
            <Store className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
              Vendor Order Sheet
            </h2>
            <p className="mt-0.5 text-sm text-[#78716C] dark:text-[#A8A29E]">
              Delivery: {data.delivery_deadline}
            </p>
          </div>
        </div>

        {computedOrderSum > 0 && (
          <div className="text-right">
            <span className="block text-[13px] font-medium text-[#57534E] dark:text-[#A8A29E]">
              Estimated Bill
            </span>
            <span className="font-mono text-base sm:text-lg font-bold text-[#15803D] tabular-nums dark:text-[#22C55E]">
              {formatInr(computedOrderSum)}
            </span>
          </div>
        )}
      </div>

      {/* Itemized Order Table */}
      <div className="overflow-x-auto rounded-lg border border-[#E4E2DD] dark:border-[#2E2C29]">
        <table className="w-full min-w-[460px] text-left text-[15px]">
          <thead className="border-b border-[#E4E2DD] bg-[#FAF9F6] font-mono text-xs uppercase tracking-wider text-[#57534E] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]">
            <tr>
              <th className="px-3.5 py-2.5 font-semibold">Item</th>
              <th className="px-3.5 py-2.5 font-semibold">Quantity</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Rate</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E2DD] dark:divide-[#2E2C29]">
            {data.orders.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3.5 py-4 text-center text-[#57534E] dark:text-[#A8A29E]">
                  No line items detected in this order message.
                </td>
              </tr>
            ) : (
              data.orders.map((item, idx) => (
                <tr key={`${item.item_name}-${idx}`} className="hover:bg-[#FAF9F6] dark:hover:bg-[#141413]/60">
                  <td className="px-3.5 py-2.5 font-medium text-[#18181B] dark:text-[#F4F3EF]">
                    <div className="flex items-center gap-2">
                      <Package className="h-3.5 w-3.5 shrink-0 text-[#57534E] dark:text-[#A8A29E]" aria-hidden="true" />
                      <span>{item.item_name}</span>
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                    {formatInr(item.unit_price_inr)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-[#18181B] tabular-nums dark:text-[#F4F3EF]">
                    {formatInr(
                      item.total_inr ??
                        (item.unit_price_inr !== null ? item.unit_price_inr * item.quantity : null),
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Payment Status Grid */}
      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-3.5 text-sm sm:grid-cols-4 dark:border-[#2E2C29] dark:bg-[#141413]">
        <div>
          <dt className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">Payment Mode</dt>
          <dd className="mt-0.5 font-semibold text-[#18181B] dark:text-[#F4F3EF]">
            {data.payment_terms.payment_method}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">Advance Paid</dt>
          <dd className="mt-0.5 font-mono font-semibold text-[#15803D] tabular-nums dark:text-[#22C55E]">
            {formatInr(data.payment_terms.advance_paid)}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">Balance Pending</dt>
          <dd className="mt-0.5 font-mono font-semibold text-amber-700 tabular-nums dark:text-amber-300">
            {formatInr(data.payment_terms.balance_pending)}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">Payment Due</dt>
          <dd className="mt-0.5 font-medium text-[#18181B] dark:text-[#F4F3EF]">
            {data.payment_terms.payment_due_date}
          </dd>
        </div>
      </dl>

      {/* Editable WhatsApp Order Confirmation Receipt */}
      <div className="no-print border-t border-[#ECEAE4] pt-4 dark:border-[#2E2C29]">
        <label
          htmlFor="dukan-invoice-draft"
          className="mb-1.5 block font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]"
        >
          Order Confirmation Receipt (WhatsApp Draft)
        </label>
        <textarea
          id="dukan-invoice-draft"
          rows={4}
          value={invoiceDraft}
          onChange={(e) => setInvoiceDraft(e.target.value)}
          className="w-full resize-y rounded-[12px] rounded-tl-[2px] border border-[#D3E5D7] bg-[#ECFDF3]/60 p-3.5 font-mono text-[16px] leading-[1.6] text-[#18181B] focus:border-[#15803D] focus:outline-none md:text-[15px] dark:border-[#22C55E]/30 dark:bg-[#14532D]/25 dark:text-[#F4F3EF]"
        />
        <ReplyActionBar text={invoiceDraft} whatsappLabel="Open in WhatsApp" />
      </div>
    </section>
  );
}

/* ============================================================================
 * 2. SOCIETY / RWA / TENANT VIEW
 * ============================================================================ */
function getUrgencyBadgeClasses(urgency: SocietyUrgencyLevel) {
  switch (urgency) {
    case 'Urgent / Hazard':
      return {
        classes:
          'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300',
        Icon: AlertTriangle,
      };
    case 'Standard':
      return {
        classes:
          'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300',
        Icon: Clock,
      };
    case 'Informational':
    default:
      return {
        classes:
          'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300',
        Icon: Info,
      };
  }
}

export function SocietyTicketView({ data }: { data: SocietyModeOutput }) {
  const [ackDraft, setAckDraft] = useState(data.acknowledgment_reply);

  useEffect(() => {
    setAckDraft(data.acknowledgment_reply);
  }, [data.acknowledgment_reply]);

  const urgencyMeta = getUrgencyBadgeClasses(data.urgency_level);
  const UrgencyIcon = urgencyMeta.Icon;

  return (
    <section
      id="mode-workspace-card"
      aria-label="Society service ticket"
      className="space-y-4 rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-150 sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E2DD] bg-[#FDFCFA] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#22C55E]">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
              Society Service Ticket
            </h2>
            <p className="mt-0.5 text-sm text-[#78716C] dark:text-[#A8A29E]">
              Assigned to:{' '}
              <span className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                {data.action_owner}
              </span>
            </p>
          </div>
        </div>

        {/* Ticket Badges: Flat/Unit, Category, Urgency */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md border border-[#E4E2DD] bg-[#FAF9F6] px-2.5 py-1 font-mono text-[13px] font-bold text-[#18181B] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]">
            Unit: {data.flat_or_unit_number}
          </span>
          <span className="inline-flex items-center rounded-md border border-[#15803D]/25 bg-[#F0FDF4] px-2.5 py-1 text-[13px] font-semibold text-[#15803D] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#22C55E]">
            {data.ticket_category}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[13px] font-semibold ${urgencyMeta.classes}`}
          >
            <UrgencyIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{data.urgency_level}</span>
          </span>
        </div>
      </div>

      <div className="rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-3.5 dark:border-[#2E2C29] dark:bg-[#141413]">
        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
          Issue Summary
        </span>
        <p className="mt-1 text-[15px] sm:text-base font-medium leading-[1.6] text-[#18181B] dark:text-[#F4F3EF]">
          {data.issue_summary}
        </p>
      </div>

      <div className="no-print border-t border-[#ECEAE4] pt-4 dark:border-[#2E2C29]">
        <label
          htmlFor="society-ack-draft"
          className="mb-1.5 block font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]"
        >
          Resident / RWA Acknowledgment Draft
        </label>
        <textarea
          id="society-ack-draft"
          rows={3}
          value={ackDraft}
          onChange={(e) => setAckDraft(e.target.value)}
          className="w-full resize-y rounded-[12px] rounded-tl-[2px] border border-[#D3E5D7] bg-[#ECFDF3]/60 p-3.5 text-[16px] md:text-base leading-[1.6] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#22C55E]/30 dark:bg-[#14532D]/25 dark:text-[#F4F3EF]"
        />
        <ReplyActionBar text={ackDraft} whatsappLabel="Open in WhatsApp" />
      </div>
    </section>
  );
}

/* ============================================================================
 * 3. OFFICE / CORPORATE SLANG VIEW (People to Loop, Milestones, Corporate Reply)
 * ============================================================================ */
export function OfficeCorporateExtras({ data }: { data: OfficeModeOutput }) {
  const [corpDraft, setCorpDraft] = useState(data.corporate_reply_draft);

  useEffect(() => {
    setCorpDraft(data.corporate_reply_draft);
  }, [data.corporate_reply_draft]);

  const hasLoop = data.people_to_loop.length > 0;
  const hasMilestones = data.milestones.length > 0;

  return (
    <section
      id="mode-workspace-card"
      aria-label="Corporate loop-ins and milestones"
      className="space-y-4 rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-150 sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
    >
      {(hasLoop || hasMilestones) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* People to Loop */}
          <div className="rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-3.5 dark:border-[#2E2C29] dark:bg-[#141413]">
            <div className="mb-2 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
              <Users className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
              <span>People to Loop / Consult</span>
            </div>
            {hasLoop ? (
              <div className="flex flex-wrap gap-1.5">
                {data.people_to_loop.map((person, idx) => (
                  <span
                    key={`${person}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E2DD] bg-white px-2.5 py-1 text-sm font-medium text-[#18181B] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                    <span>{person}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
                No additional colleagues mentioned to CC.
              </p>
            )}
          </div>

          {/* Corporate Milestones */}
          <div className="rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-3.5 dark:border-[#2E2C29] dark:bg-[#141413]">
            <div className="mb-2 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
              <Milestone className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
              <span>Corporate Milestones</span>
            </div>
            {hasMilestones ? (
              <ul className="space-y-1.5">
                {data.milestones.map((m, idx) => (
                  <li
                    key={`${m.title}-${idx}`}
                    className="flex items-baseline justify-between gap-2 text-[15px]"
                  >
                    <span className="font-medium text-[#18181B] dark:text-[#F4F3EF]">{m.title}</span>
                    <span className="shrink-0 font-mono text-[13px] text-[#15803D] tabular-nums dark:text-[#22C55E]">
                      {m.when}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
                No formal milestones specified.
              </p>
            )}
          </div>
        </div>
      )}

      {corpDraft && (
        <div className={`no-print ${hasLoop || hasMilestones ? 'border-t border-[#ECEAE4] pt-4 dark:border-[#2E2C29]' : ''}`}>
          <label
            htmlFor="office-corporate-draft"
            className="mb-1.5 block font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]"
          >
            Corporate Acknowledgment Draft
          </label>
          <textarea
            id="office-corporate-draft"
            rows={3}
            value={corpDraft}
            onChange={(e) => setCorpDraft(e.target.value)}
            className="w-full resize-y rounded-[12px] rounded-tl-[2px] border border-[#D3E5D7] bg-[#ECFDF3]/60 p-3.5 text-[16px] md:text-base leading-[1.6] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#22C55E]/30 dark:bg-[#14532D]/25 dark:text-[#F4F3EF]"
          />
          <ReplyActionBar text={corpDraft} whatsappLabel="Open in WhatsApp" />
        </div>
      )}
    </section>
  );
}

/* ============================================================================
 * 4. STUDENT / ASSIGNMENT VIEW
 * ============================================================================ */
function getCountdownLabel(timestamp: string, iso?: string): string {
  let targetMs: number | null = null;
  if (iso) {
    const parsed = new Date(iso).getTime();
    if (!Number.isNaN(parsed)) targetMs = parsed;
  }
  if (targetMs === null) {
    const parsedIndian = parseIndianDateString(timestamp);
    if (parsedIndian) {
      targetMs = new Date(parsedIndian.timestampMs).getTime();
    }
  }
  if (targetMs === null) return 'Upcoming';

  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) return 'Due / Passed';
  const totalHours = Math.round(diffMs / (1000 * 60 * 60));
  if (totalHours < 24) return `In ${Math.max(1, totalHours)}h`;
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `In ${days}d ${remHours}h` : `In ${days}d`;
}

function getPlatformClasses(platform: SubmissionPlatform): string {
  switch (platform) {
    case 'Portal':
      return 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300';
    case 'Email':
      return 'border-[#15803D]/25 bg-[#F0FDF4] text-[#15803D] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#22C55E]';
    case 'Physical':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300';
    default:
      return 'border-[#E4E2DD] bg-[#FAF9F6] text-[#57534E] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]';
  }
}

export function StudentAssignmentView({ data }: { data: StudentModeOutput }) {
  const [groupDraft, setGroupDraft] = useState(data.group_reply_draft);

  useEffect(() => {
    setGroupDraft(data.group_reply_draft);
  }, [data.group_reply_draft]);

  return (
    <section
      id="mode-workspace-card"
      aria-label="Student assignment breakdown"
      className="space-y-4 rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-150 sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E2DD] bg-[#FDFCFA] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#22C55E]">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
              Subject / Module
            </span>
            <h2 className="text-base font-bold text-[#18181B] dark:text-[#F4F3EF]">
              {data.subject_or_module}
            </h2>
          </div>
        </div>
      </div>

      {/* Deadline Countdown Timeline */}
      <div>
        <h3 className="mb-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
          Deadline Countdown Timeline
        </h3>
        {data.deadlines.length === 0 ? (
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
            No explicit submission deadlines found.
          </p>
        ) : (
          <ol className="relative ml-2 space-y-3 border-l border-[#E4E2DD] pl-4 dark:border-[#2E2C29]">
            {data.deadlines.map((dl, idx) => {
              const countdown = getCountdownLabel(dl.submission_timestamp, dl.iso_datetime);
              return (
                <li key={`${dl.deliverable_name}-${idx}`} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#15803D] dark:border-[#1E1D1B] dark:bg-[#22C55E]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-3.5 py-2.5 dark:border-[#2E2C29] dark:bg-[#141413]">
                    <div>
                      <p className="text-[15px] sm:text-base font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                        {dl.deliverable_name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[13px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                        <CalendarClock className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
                        <span>{dl.submission_timestamp}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[13px] font-semibold text-[#15803D] tabular-nums dark:text-[#22C55E]">
                        {countdown}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[13px] font-medium ${getPlatformClasses(
                          dl.submission_platform,
                        )}`}
                      >
                        {dl.submission_platform}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Viva Details */}
      {data.viva_details.has_viva && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Viva Schedule
            </span>
            <span className="font-mono text-[13px] font-semibold text-amber-800 tabular-nums dark:text-amber-300">
              {data.viva_details.date_time}
            </span>
          </div>
          {data.viva_details.topics && (
            <p className="mt-1 text-[15px] leading-[1.6] text-amber-900/90 dark:text-amber-100/90">
              Topics: {data.viva_details.topics}
            </p>
          )}
        </div>
      )}

      {/* Assignment Allocation Table */}
      <div>
        <h3 className="mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
          Group Member Responsibilities
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#E4E2DD] dark:border-[#2E2C29]">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-[#E4E2DD] bg-[#FAF9F6] font-mono text-xs uppercase tracking-wider text-[#57534E] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Member</th>
                <th className="px-3.5 py-2.5 font-semibold">Assigned Part / Chapter</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E2DD] dark:divide-[#2E2C29]">
              {data.group_member_responsibilities.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-3.5 py-4 text-center text-[#57534E] dark:text-[#A8A29E]">
                    No individual group allocations detected.
                  </td>
                </tr>
              ) : (
                data.group_member_responsibilities.map((row, idx) => (
                  <tr key={`${row.member_name}-${idx}`} className="hover:bg-[#FAF9F6] dark:hover:bg-[#141413]/60">
                    <td className="px-3.5 py-2.5 font-semibold text-[#18181B] whitespace-nowrap dark:text-[#F4F3EF]">
                      {row.member_name}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#57534E] dark:text-[#A8A29E]">
                      {row.assigned_part_or_chapter}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Group Reply Draft */}
      <div className="no-print border-t border-[#ECEAE4] pt-4 dark:border-[#2E2C29]">
        <label
          htmlFor="student-group-draft"
          className="mb-1.5 block font-mono text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]"
        >
          Group Chat Reply Draft
        </label>
        <textarea
          id="student-group-draft"
          rows={3}
          value={groupDraft}
          onChange={(e) => setGroupDraft(e.target.value)}
          className="w-full resize-y rounded-[12px] rounded-tl-[2px] border border-[#D3E5D7] bg-[#ECFDF3]/60 p-3.5 text-[16px] md:text-base leading-[1.6] text-[#18181B] focus:border-[#15803D] focus:outline-none dark:border-[#22C55E]/30 dark:bg-[#14532D]/25 dark:text-[#F4F3EF]"
        />
        <ReplyActionBar text={groupDraft} whatsappLabel="Open in WhatsApp" />
      </div>
    </section>
  );
}
