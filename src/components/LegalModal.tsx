import { FileText, ShieldCheck, Trash2, X } from 'lucide-react';
import { AccessibleDialog } from './AccessibleDialog';

export type LegalDocumentKind = 'privacy' | 'terms';

interface LegalModalProps {
  kind: LegalDocumentKind | null;
  onClose: () => void;
  onSwitchKind: (kind: LegalDocumentKind) => void;
  onDeleteAllLocalData: () => void;
}

export function LegalModal({
  kind,
  onClose,
  onSwitchKind,
  onDeleteAllLocalData,
}: LegalModalProps) {
  const isPrivacy = kind === 'privacy';

  return (
    <AccessibleDialog
      isOpen={kind !== null}
      onClose={onClose}
      ariaLabelledBy="legal-modal-title"
      panelClassName="w-full max-w-2xl overflow-hidden rounded-[12px] border border-[#E4E2DD] bg-white shadow-xl dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#E4E2DD] bg-[#FAF9F6] px-5 py-4 dark:border-[#2E2C29] dark:bg-[#141413]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D] dark:bg-[#14532D]/60 dark:text-[#22C55E]">
            {isPrivacy ? (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <h2
              id="legal-modal-title"
              className="text-base font-bold text-[#18181B] dark:text-[#F4F3EF]"
            >
              {isPrivacy ? 'Privacy Policy (Chat2Action)' : 'Terms of Service (Chat2Action)'}
            </h2>
            <p className="font-mono text-[13px] text-[#57534E] dark:text-[#A8A29E]">
              Last updated Dec 2026 · Zero-account ephemeral utility
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close legal dialog"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#E4E2DD]/50 hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#F4F3EF]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Document switcher tabs */}
      <div className="flex items-center gap-2 border-b border-[#ECEAE4] bg-[#FDFCFA] px-5 py-2.5 dark:border-[#2E2C29] dark:bg-[#141413]">
        <button
          type="button"
          onClick={() => onSwitchKind('privacy')}
          className={`cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${
            isPrivacy
              ? 'bg-[#DCFCE7]/80 text-[#15803D] dark:bg-[#14532D]/50 dark:text-[#22C55E]'
              : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
          }`}
        >
          Privacy Policy
        </button>
        <button
          type="button"
          onClick={() => onSwitchKind('terms')}
          className={`cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${
            !isPrivacy
              ? 'bg-[#DCFCE7]/80 text-[#15803D] dark:bg-[#14532D]/50 dark:text-[#22C55E]'
              : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
          }`}
        >
          Terms of Service
        </button>
      </div>

      <div className="max-h-[65vh] space-y-4 overflow-y-auto px-5 py-4 text-[15px] leading-[1.6] text-[#57534E] sm:text-base dark:text-[#A8A29E]">
        {isPrivacy ? (
          <>
            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                1. Zero Server Database &amp; Ephemeral Processing
              </h3>
              <p>
                Chat2Action has no user accounts and no database. When you click{' '}
                <strong>Extract Tasks &amp; Draft Reply</strong>, your pasted chat, voice note, or
                compressed screenshot is sent transiently over HTTPS through our stateless API proxy
                to the Google Gemini API solely to extract structured tasks, splits, and replies,
                then immediately discarded from server memory.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                2. Client-Side PII Redaction &amp; Media Preparation
              </h3>
              <p>
                Before anything leaves your browser, <strong>Auto-Mask Sensitive Info</strong>{' '}
                (enabled by default for pasted text) replaces detected phone numbers, bank/card
                digits, and email addresses locally. Voice notes (<code className="font-mono">.opus</code>,{' '}
                <code className="font-mono">.m4a</code>) and screenshots are decoded or resized in
                your browser prior to upload.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                3. Data Stored Locally in Your Browser
              </h3>
              <p>
                Only your device holds preferences and up to 5 recent extractions in{' '}
                <code className="font-mono">localStorage</code> /{' '}
                <code className="font-mono">sessionStorage</code> (theme choice, local history,
                anonymous browser session ID for rate-limit fairness, and optional UTM referral tags).
                No third-party ad trackers or analytics cookies are used.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                4. Your Deletion Rights (DPDP Aligned)
              </h3>
              <p>
                Because Chat2Action never stores personal chats on its servers, clearing your browser
                state permanently erases all stored items on your device. You can wipe everything
                below in one click.
              </p>
            </section>
          </>
        ) : (
          <>
            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                1. Purpose &amp; Acceptable Use
              </h3>
              <p>
                Chat2Action is provided as a free productivity utility to organize personal, trip,
                family, and small-business messages into checklists, expense splits, and draft
                replies. You must only upload messages, screenshots, or voice notes you have the
                right to process, and must not attempt automated abuse or bypassing of rate limits.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                2. Verify AI Outputs, ₹ Math &amp; UPI Handles
              </h3>
              <p>
                Structured tasks, dates, bill totals, and UPI IDs are extracted by an automated AI
                model and may occasionally misread handwriting, colloquial slang, or complex splits.
                Always verify payee UPI handles, banking names, and rupee amounts inside your UPI
                app (GPay, PhonePe, Paytm, BHIM) before authorizing any payment.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                3. Availability &amp; Liability
              </h3>
              <p>
                Chat2Action is provided &ldquo;as is&rdquo; without warranties of uninterrupted
                availability or financial accuracy. We are not a payment intermediary and do not
                process or custody money transfers.
              </p>
            </section>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E2DD] bg-[#FAF9F6] px-5 py-3.5 dark:border-[#2E2C29] dark:bg-[#141413]">
        <button
          type="button"
          onClick={() => {
            onDeleteAllLocalData();
            onClose();
          }}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 dark:border-red-900/60 dark:bg-[#1E1D1B] dark:text-red-300 dark:hover:bg-red-950/30"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Delete All Local Browser Data</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-lg bg-[#15803D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534]"
        >
          Close
        </button>
      </div>
    </AccessibleDialog>
  );
}
