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
      className={`rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6 dark:bg-[#111827] rose:bg-white ${
        isGroupModeHighlighted
          ? 'border-amber-300/90 ring-1 ring-amber-200/70 dark:border-amber-700/70 dark:ring-amber-900/40 rose:border-rose-300 rose:ring-rose-200/70'
          : 'border-[#E2E8F0] dark:border-[#1E293B] rose:border-[#FECDD3]'
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-[#1E293B] rose:border-[#FECDD3]/70">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-200/90 bg-amber-50 text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300 rose:border-rose-200 rose:bg-rose-50 rose:text-[#E11D48]">
            <Vote className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold tracking-tight text-[#0F172A] sm:text-lg dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                Decisions &amp; Unresolved Questions
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums whitespace-nowrap dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300">
                {openCountLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Turn open group debates into ready-to-paste WhatsApp polls to lock final plans.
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
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap transition-colors hover:bg-emerald-100/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-[#34D399] dark:hover:bg-emerald-950 rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48] rose:hover:bg-rose-100"
          >
            {copiedKey === 'copy-all-polls' ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <ListChecks className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
              className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/75 p-4 transition-colors duration-150 dark:border-[#1E293B] dark:bg-[#090D16]/75 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/45"
            >
              <div>
                {/* 1. Topic & Context */}
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                      {sanitizePollText(decision.topic)}
                    </h3>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                      #{idx + 1}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                    {sanitizePollText(decision.context)}
                  </p>
                </div>

                {/* 2. Visual Poll Preview Box */}
                <div className="mt-3.5 rounded-xl border border-[#E2E8F0] bg-white p-3.5 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3]/80">
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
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
                          className={`flex min-h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                            isSelected
                              ? 'border-emerald-300 bg-emerald-50/80 font-semibold text-[#047857] dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-[#34D399] rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48]'
                              : 'border-slate-200/80 bg-[#F8FAFC]/70 text-[#334155] hover:border-slate-300 hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#090D16]/60 dark:text-[#CBD5E1] dark:hover:bg-slate-800/60 rose:border-[#FECDD3]/60 rose:bg-white rose:text-[#4A3B40]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              isSelected
                                ? 'border-[#059669] bg-[#059669] dark:border-[#10B981] dark:bg-[#10B981] rose:border-[#E11D48] rose:bg-[#E11D48]'
                                : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-[#111827]'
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
                  className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-[#059669] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:border-emerald-700 dark:hover:text-[#34D399] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50 rose:hover:text-[#E11D48]"
                >
                  {isCopied ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#34D399] rose:text-[#E11D48]"
                        aria-hidden="true"
                      />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                      <span>Copy WhatsApp Poll Text</span>
                    </>
                  )}
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shadow-2xs transition-colors hover:bg-[#1FB858] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:bg-[#10B981] dark:text-slate-950 dark:hover:bg-[#059669] dark:hover:text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
