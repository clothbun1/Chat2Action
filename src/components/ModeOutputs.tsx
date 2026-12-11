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
        className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
            <span className="text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">Copied!</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]" aria-hidden="true" />
            <span>Copy Reply</span>
          </>
        )}
      </button>

      <a
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-slate-950 whitespace-nowrap shadow-xs transition-colors hover:bg-[#1EBE5D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
      >
        <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{whatsappLabel}</span>
        <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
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
      className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981] rose:bg-rose-100 rose:text-[#E11D48]">
            <Store className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              Vendor Order Sheet
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Delivery: {data.delivery_deadline}
            </p>
          </div>
        </div>

        {computedOrderSum > 0 && (
          <div className="text-right">
            <span className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Estimated Bill
            </span>
            <span className="font-mono text-base font-bold text-[#059669] tabular-nums dark:text-[#10B981] rose:text-[#E11D48]">
              {formatInr(computedOrderSum)}
            </span>
          </div>
        )}
      </div>

      {/* Itemized Order Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] rose:border-[#FECDD3]">
        <table className="w-full min-w-[460px] text-left text-xs">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/70 rose:text-[#645359]">
            <tr>
              <th className="px-3.5 py-2.5 font-semibold">Item</th>
              <th className="px-3.5 py-2.5 font-semibold">Quantity</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Rate</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#1E293B] rose:divide-rose-100">
            {data.orders.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3.5 py-4 text-center text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                  No line items detected in this order message.
                </td>
              </tr>
            ) : (
              data.orders.map((item, idx) => (
                <tr key={`${item.item_name}-${idx}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 rose:hover:bg-rose-50/50">
                  <td className="px-3.5 py-2.5 font-medium text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                    <div className="flex items-center gap-2">
                      <Package className="h-3.5 w-3.5 shrink-0 text-slate-400 rose:text-rose-400" aria-hidden="true" />
                      <span>{item.item_name}</span>
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                    {formatInr(item.unit_price_inr)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-[#0F172A] tabular-nums dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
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
      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3.5 text-xs sm:grid-cols-4 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60">
        <div>
          <dt className="text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">Payment Mode</dt>
          <dd className="mt-0.5 font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
            {data.payment_terms.payment_method}
          </dd>
        </div>
        <div>
          <dt className="text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">Advance Paid</dt>
          <dd className="mt-0.5 font-mono font-semibold text-[#059669] tabular-nums dark:text-[#10B981] rose:text-[#E11D48]">
            {formatInr(data.payment_terms.advance_paid)}
          </dd>
        </div>
        <div>
          <dt className="text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">Balance Pending</dt>
          <dd className="mt-0.5 font-mono font-semibold text-amber-700 tabular-nums dark:text-amber-300">
            {formatInr(data.payment_terms.balance_pending)}
          </dd>
        </div>
        <div>
          <dt className="text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">Payment Due</dt>
          <dd className="mt-0.5 font-medium text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
            {data.payment_terms.payment_due_date}
          </dd>
        </div>
      </dl>

      {/* Editable WhatsApp Order Confirmation Receipt */}
      <div className="border-t border-slate-100 pt-4 dark:border-[#1E293B] rose:border-rose-100">
        <label
          htmlFor="dukan-invoice-draft"
          className="mb-1.5 block text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
        >
          Order Confirmation Receipt (WhatsApp Draft)
        </label>
        <textarea
          id="dukan-invoice-draft"
          rows={4}
          value={invoiceDraft}
          onChange={(e) => setInvoiceDraft(e.target.value)}
          className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3 font-mono text-xs leading-relaxed text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:focus:border-[#10B981] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60 rose:text-[#1E1B1E] rose:focus:border-[#E11D48] rose:focus:bg-white"
        />
        <ReplyActionBar text={invoiceDraft} whatsappLabel="Share Invoice via WhatsApp" />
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
      className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981] rose:bg-rose-100 rose:text-[#E11D48]">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              Society Service Ticket
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Assigned to:{' '}
              <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                {data.action_owner}
              </span>
            </p>
          </div>
        </div>

        {/* Ticket Badges: Flat/Unit, Category, Urgency */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold text-[#0F172A] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-[#FFF1F2] rose:text-[#1E1B1E]">
            Unit: {data.flat_or_unit_number}
          </span>
          <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#10B981] rose:border-rose-200 rose:bg-rose-100/70 rose:text-[#E11D48]">
            {data.ticket_category}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold ${urgencyMeta.classes}`}
          >
            <UrgencyIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{data.urgency_level}</span>
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3.5 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
          Issue Summary
        </span>
        <p className="mt-1 text-sm font-medium leading-relaxed text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
          {data.issue_summary}
        </p>
      </div>

      <div className="border-t border-slate-100 pt-4 dark:border-[#1E293B] rose:border-rose-100">
        <label
          htmlFor="society-ack-draft"
          className="mb-1.5 block text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
        >
          Resident / RWA Acknowledgment Draft
        </label>
        <textarea
          id="society-ack-draft"
          rows={3}
          value={ackDraft}
          onChange={(e) => setAckDraft(e.target.value)}
          className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3 text-sm leading-relaxed text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:focus:border-[#10B981] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60 rose:text-[#1E1B1E] rose:focus:border-[#E11D48] rose:focus:bg-white"
        />
        <ReplyActionBar text={ackDraft} whatsappLabel="Send Ticket Reply on WhatsApp" />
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
      className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
    >
      {(hasLoop || hasMilestones) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* People to Loop */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3.5 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              <Users className="h-3.5 w-3.5 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
              <span>People to Loop / Consult</span>
            </div>
            {hasLoop ? (
              <div className="flex flex-wrap gap-1.5">
                {data.people_to_loop.map((person, idx) => (
                  <span
                    key={`${person}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
                  >
                    <UserCheck className="h-3 w-3 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                    <span>{person}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                No additional colleagues mentioned to CC.
              </p>
            )}
          </div>

          {/* Corporate Milestones */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3.5 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              <Milestone className="h-3.5 w-3.5 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
              <span>Corporate Milestones</span>
            </div>
            {hasMilestones ? (
              <ul className="space-y-1.5">
                {data.milestones.map((m, idx) => (
                  <li
                    key={`${m.title}-${idx}`}
                    className="flex items-baseline justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">{m.title}</span>
                    <span className="shrink-0 font-mono text-[11px] text-[#059669] tabular-nums dark:text-[#10B981] rose:text-[#E11D48]">
                      {m.when}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                No formal milestones specified.
              </p>
            )}
          </div>
        </div>
      )}

      {corpDraft && (
        <div className={hasLoop || hasMilestones ? 'border-t border-slate-100 pt-4 dark:border-[#1E293B] rose:border-rose-100' : ''}>
          <label
            htmlFor="office-corporate-draft"
            className="mb-1.5 block text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
          >
            Corporate Acknowledgment Draft
          </label>
          <textarea
            id="office-corporate-draft"
            rows={3}
            value={corpDraft}
            onChange={(e) => setCorpDraft(e.target.value)}
            className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3 text-sm leading-relaxed text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:focus:border-[#10B981] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60 rose:text-[#1E1B1E] rose:focus:border-[#E11D48] rose:focus:bg-white"
          />
          <ReplyActionBar text={corpDraft} whatsappLabel="Send Corporate Reply" />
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
      return 'border-emerald-200 bg-emerald-50 text-[#0E7266] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300';
    case 'Physical':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300';
    default:
      return 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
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
      className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981] rose:bg-rose-100 rose:text-[#E11D48]">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Subject / Module
            </span>
            <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              {data.subject_or_module}
            </h2>
          </div>
        </div>
      </div>

      {/* Deadline Countdown Timeline */}
      <div>
        <h3 className="mb-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
          Deadline Countdown Timeline
        </h3>
        {data.deadlines.length === 0 ? (
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
            No explicit submission deadlines found.
          </p>
        ) : (
          <ol className="relative ml-2 space-y-3 border-l border-emerald-200 pl-4 dark:border-emerald-900/70 rose:border-rose-200">
            {data.deadlines.map((dl, idx) => {
              const countdown = getCountdownLabel(dl.submission_timestamp, dl.iso_datetime);
              return (
                <li key={`${dl.deliverable_name}-${idx}`} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#059669] dark:border-[#111827] dark:bg-[#10B981] rose:border-white rose:bg-[#E11D48]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 px-3.5 py-2.5 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                        {dl.deliverable_name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                        <CalendarClock className="h-3.5 w-3.5 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
                        <span>{dl.submission_timestamp}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#059669] tabular-nums dark:text-[#10B981] rose:text-[#E11D48]">
                        {countdown}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${getPlatformClasses(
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
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
              Viva Schedule
            </span>
            <span className="font-mono text-xs font-semibold text-amber-800 tabular-nums dark:text-amber-300">
              {data.viva_details.date_time}
            </span>
          </div>
          {data.viva_details.topics && (
            <p className="mt-1 text-xs leading-relaxed text-amber-900/90 dark:text-amber-100/90">
              Topics: {data.viva_details.topics}
            </p>
          )}
        </div>
      )}

      {/* Assignment Allocation Table */}
      <div>
        <h3 className="mb-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
          Group Member Responsibilities
        </h3>
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] rose:border-[#FECDD3]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/70 rose:text-[#645359]">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Member</th>
                <th className="px-3.5 py-2.5 font-semibold">Assigned Part / Chapter</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E293B] rose:divide-rose-100">
              {data.group_member_responsibilities.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-3.5 py-4 text-center text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                    No individual group allocations detected.
                  </td>
                </tr>
              ) : (
                data.group_member_responsibilities.map((row, idx) => (
                  <tr key={`${row.member_name}-${idx}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 rose:hover:bg-rose-50/50">
                    <td className="px-3.5 py-2.5 font-semibold text-[#0F172A] whitespace-nowrap dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                      {row.member_name}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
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
      <div className="border-t border-slate-100 pt-4 dark:border-[#1E293B] rose:border-rose-100">
        <label
          htmlFor="student-group-draft"
          className="mb-1.5 block text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
        >
          Group Chat Reply Draft
        </label>
        <textarea
          id="student-group-draft"
          rows={3}
          value={groupDraft}
          onChange={(e) => setGroupDraft(e.target.value)}
          className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3 text-sm leading-relaxed text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:focus:border-[#10B981] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60 rose:text-[#1E1B1E] rose:focus:border-[#E11D48] rose:focus:bg-white"
        />
        <ReplyActionBar text={groupDraft} whatsappLabel="Share to Study Group" />
      </div>
    </section>
  );
}
