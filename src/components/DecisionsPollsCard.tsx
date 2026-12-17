import { useState } from 'react';
import {
  Check,
  Copy,
  ListChecks,
  MessageCircle,
  Vote,
} from 'lucide-react';
import type { UnresolvedDecision } from '../types';
import { copyToClipboard } from '../utils/exportTools';
import {
  buildWhatsAppPollShareUrl,
  formatAllWhatsAppPollsText,
  formatWhatsAppPollText,
  sanitizePollText,
} from '../utils/pollFormatter';

interface DecisionsPollsCardProps {
  decisions: UnresolvedDecision[];
  isGroupModeHighlighted?: boolean;
  onShowToast?: (message: string) => void;
}

export function DecisionsPollsCard({
  decisions,
  isGroupModeHighlighted = false,
  onShowToast,
}: DecisionsPollsCardProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedPreviewOptions, setSelectedPreviewOptions] = useState<Record<number, number>>({});

  if (!decisions || decisions.length === 0) {
    return null;
  }

  const handleCopy = async (key: string, text: string, toastMessage: string) => {
    const ok = await copyToClipboard(sanitizePollText(text));
    if (ok) {
      setCopiedKey(key);
      onShowToast?.(toastMessage);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    }
  };

  const allPollsText = formatAllWhatsAppPollsText(decisions);
  const openCountLabel = `${decisions.length} Open ${
    decisions.length === 1 ? 'Decision' : 'Decisions'
  }`;

  return (
    <section
      id="decisions-polls"
      aria-label="Decisions and Unresolved Questions"
      className={`no-print rounded-[12px] border bg-[#FFFFFF] p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors duration-150 sm:p-6 dark:bg-[#1E1D1B] ${
        isGroupModeHighlighted
          ? 'border-[#D97706] ring-1 ring-[#D97706]/30 dark:border-amber-600/70'
          : 'border-[#E4E2DD] dark:border-[#2E2C29]'
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E2DD] bg-[#FDFCFA] text-[#57534E] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E]">
            <Vote className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
                Decisions &amp; Unresolved Questions
              </h2>
              <span className="inline-flex items-center rounded-[5px] bg-[#F4F3EF] px-2 py-0.5 font-mono text-[13px] font-medium text-[#44403C] tabular-nums whitespace-nowrap dark:bg-[#272522] dark:text-[#E4E4E7]">
                {openCountLabel}
              </span>
            </div>
            <p className="mt-0.5 text-[15px] leading-relaxed text-[#78716C] dark:text-[#A8A29E]">
              Turn open debates into ready-to-paste WhatsApp polls to lock final plans.
            </p>
          </div>
        </div>

        {decisions.length > 1 && (
          <button
            type="button"
            onClick={() =>
              void handleCopy(
                'copy-all-polls',
                allPollsText,
                `Copied all ${decisions.length} WhatsApp polls!`,
              )
            }
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#E4E2DD] bg-[#FDFCFA] px-3 py-1.5 text-sm font-semibold text-[#18181B] whitespace-nowrap transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
          >
            {copiedKey === 'copy-all-polls' ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                <span className="text-[#15803D]">Copied ✓</span>
              </>
            ) : (
              <>
                <ListChecks className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
                <span>Copy All Polls</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Unresolved Debate Sub-Cards */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {decisions.map((decision, idx) => {
          const pollText = formatWhatsAppPollText(decision);
          const whatsappUrl = buildWhatsAppPollShareUrl(pollText);
          const copyBtnKey = `poll-${idx}`;
          const isCopied = copiedKey === copyBtnKey;
          const selectedOptIdx = selectedPreviewOptions[idx];

          return (
            <article
              key={`${decision.topic}-${idx}`}
              className="flex flex-col justify-between rounded-[10px] border border-[#E4E2DD] bg-[#FDFCFA] p-4 transition-colors duration-150 dark:border-[#2E2C29] dark:bg-[#141413]"
            >
              <div>
                {/* 1. Topic & Context */}
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] sm:text-base font-bold text-[#18181B] dark:text-[#F4F3EF]">
                      {sanitizePollText(decision.topic)}
                    </h3>
                    <span className="shrink-0 font-mono text-[13px] font-medium text-[#78716C] tabular-nums dark:text-[#A8A29E]">
                      #{idx + 1}
                    </span>
                  </div>
                  <p className="text-[15px] leading-[1.6] text-[#57534E] dark:text-[#A8A29E]">
                    {sanitizePollText(decision.context)}
                  </p>
                </div>

                {/* 2. Visual Poll Preview Box */}
                <div className="mt-3.5 rounded-[8px] border border-[#E4E2DD] bg-white p-3.5 dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
                  <p className="text-[15px] sm:text-base font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                    {sanitizePollText(decision.poll_question)}
                  </p>

                  <div
                    role="radiogroup"
                    aria-label={`Poll preview for ${sanitizePollText(decision.topic)}`}
                    className="mt-2.5 space-y-1.5"
                  >
                    {decision.poll_options.slice(0, 5).map((option, optIdx) => {
                      const isSelected = selectedOptIdx === optIdx;
                      const cleanOption = sanitizePollText(option);
                      return (
                        <button
                          key={`${optIdx}-${cleanOption}`}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() =>
                            setSelectedPreviewOptions((prev) => ({
                              ...prev,
                              [idx]: optIdx,
                            }))
                          }
                          className={`flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-[15px] transition-colors ${
                            isSelected
                              ? 'border-[#15803D] bg-[#F0FDF4] font-semibold text-[#15803D] dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-[#22C55E]'
                              : 'border-[#E4E2DD] bg-[#FAF9F6] text-[#18181B] hover:border-[#D6D3CD] hover:bg-white dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#E4E4E7] dark:hover:bg-[#1E1D1B]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              isSelected
                                ? 'border-[#15803D] bg-[#15803D] dark:border-[#16A34A] dark:bg-[#16A34A]'
                                : 'border-[#D6D3CD] bg-white dark:border-[#3F3F46] dark:bg-[#1E1D1B]'
                            }`}
                          >
                            {isSelected && (
                              <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            )}
                          </span>
                          <span className="flex-1 leading-snug">{cleanOption}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. 1-Click Action Buttons */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(copyBtnKey, pollText, 'WhatsApp poll copied!')
                  }
                  className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E4E2DD] bg-white px-3 py-2 text-sm font-semibold text-[#18181B] whitespace-nowrap transition-colors hover:border-[#15803D]/50 hover:bg-[#FAF9F6] hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF] dark:hover:border-emerald-700 dark:hover:text-[#22C55E]"
                >
                  {isCopied ? (
                    <>
                      <Check
                        className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#22C55E]"
                        aria-hidden="true"
                      />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 shrink-0 text-[#57534E] dark:text-[#A8A29E]" aria-hidden="true" />
                      <span>Copy WhatsApp Poll Text</span>
                    </>
                  )}
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Send Poll to WhatsApp</span>
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
