import { ArrowRight, Check, IndianRupee } from 'lucide-react';

interface BeforeAfterShowcaseProps {
  onLoadExample: (sampleText: string) => void;
}

export const BEFORE_AFTER_SAMPLE_TEXT = `Rohan: Bhai kal 7 baje Kasol bus hai ISBT Kashmiri Gate se, sab 6:30 tak pahunch jaana.
Rohan: Maine ₹2,400 cab ka advance de diya hai (Rohan, Ananya, Kabir split = ₹800 each).
Ananya: Done! Main JBL speaker aur powerbank leke aa rahi hu.
Kabir: Bhai return tickets Sunday night ke abhi tak book nahi hue, train dekhein ya Volvo?`;

export function BeforeAfterShowcase({ onLoadExample }: BeforeAfterShowcaseProps) {
  return (
    <section
      id="before-after-example"
      aria-labelledby="before-after-heading"
      className="no-print mx-auto mt-10 max-w-[780px] scroll-mt-20"
    >
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="before-after-heading"
            className="text-lg font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]"
          >
            From messy group chat to ready-to-act plan
          </h2>
          <p className="mt-1 text-[15px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
            Real Hinglish input on the left, structured tasks and ₹ Khata split on the right.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onLoadExample(BEFORE_AFTER_SAMPLE_TEXT)}
          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E2DD] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#15803D] shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:border-[#15803D] hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#22C55E] dark:hover:border-[#22C55E]"
        >
          <span>Try this example</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Left Side: Messy WhatsApp Input */}
        <article className="flex flex-col justify-between rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
          <div>
            <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#ECEAE4] pb-2.5 dark:border-[#2E2C29]">
              <span className="font-mono text-xs font-semibold tracking-wider text-[#57534E] uppercase truncate dark:text-[#A8A29E]">
                Before · Messy WhatsApp Chat
              </span>
              <span className="shrink-0 font-mono text-[13px] font-medium text-[#57534E] tabular-nums whitespace-nowrap dark:text-[#A8A29E]">
                4 msgs
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-[12px] rounded-tl-[2px] border border-[#D3E5D7] bg-[#ECFDF3]/70 px-3.5 py-2.5 dark:border-[#22C55E]/25 dark:bg-[#14532D]/20">
                <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-[#15803D] dark:text-[#22C55E]">Rohan</span>
                  <span className="shrink-0 font-mono text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                    10:42 PM
                  </span>
                </div>
                <p className="text-[15px] leading-relaxed text-[#18181B] dark:text-[#F4F3EF]">
                  &ldquo;Bhai kal 7 baje Kasol bus hai, Rohan ₹2,400 cab ka de chuka hai, aur Ananya ko speaker lana hai. Return Sunday ka abhi decide karna hai.&rdquo;
                </p>
              </div>

              <div className="rounded-[12px] rounded-tl-[2px] border border-[#E8E5DF] bg-[#FAF9F6] px-3.5 py-2.5 dark:border-[#2E2C29] dark:bg-[#141413]">
                <div className="mb-0.5 flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Ananya</span>
                  <span className="shrink-0 font-mono text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                    10:44 PM
                  </span>
                </div>
                <p className="text-[15px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                  &ldquo;Done, speaker &amp; powerbank mere bag mein hai.&rdquo;
                </p>
              </div>
            </div>
          </div>

          <p className="mt-3.5 border-t border-[#ECEAE4] pt-2.5 text-sm leading-relaxed text-[#57534E] dark:border-[#2E2C29] dark:text-[#A8A29E]">
            Mixed Hinglish dates, embedded ₹ expenses, and half-decided return plans.
          </p>
        </article>

        {/* Right Side: Clean Structured Output */}
        <article className="flex flex-col justify-between rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
          <div>
            <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#ECEAE4] pb-2.5 dark:border-[#2E2C29]">
              <span className="font-mono text-xs font-semibold tracking-wider text-[#15803D] uppercase truncate dark:text-[#22C55E]">
                After · Action Items &amp; Deadlines
              </span>
              <span className="shrink-0 font-mono text-[13px] font-medium text-[#57534E] tabular-nums whitespace-nowrap dark:text-[#A8A29E]">
                2 tasks · 1 split
              </span>
            </div>

            <div className="divide-y divide-[#F0EEE9] dark:divide-[#2E2C29]">
              <div className="flex items-start gap-2.5 py-2.5 first:pt-0">
                <span
                  aria-hidden="true"
                  className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] bg-[#15803D] text-white"
                >
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                    Board Kasol bus (report 6:30 AM)
                  </p>
                  <p className="mt-0.5 font-mono text-[13px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                    All · Tomorrow 07:00 AM
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 py-2.5">
                <span
                  aria-hidden="true"
                  className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border border-[#15803D]/40 bg-[#ECFDF3] text-[#15803D] dark:border-[#22C55E]/40 dark:bg-[#14532D]/40 dark:text-[#22C55E]"
                >
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                    Pack JBL speaker &amp; powerbank
                  </p>
                  <p className="mt-0.5 font-mono text-[13px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                    Owner: Ananya · Before departure
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-[#ECFDF3] text-[#15803D] dark:bg-[#14532D]/40 dark:text-[#22C55E]">
                    <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-[15px] font-medium text-[#18181B] dark:text-[#F4F3EF]">
                    Cab split · Paid by Rohan
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[13px] font-bold text-[#15803D] tabular-nums whitespace-nowrap dark:text-[#22C55E]">
                  ₹2,400 (₹800/head)
                </span>
              </div>
            </div>
          </div>

          <p className="mt-3.5 border-t border-[#ECEAE4] pt-2.5 text-sm leading-relaxed text-[#57534E] dark:border-[#2E2C29] dark:text-[#A8A29E]">
            Plus ready-to-copy WhatsApp poll for Sunday return &amp; 1-tap UPI settle links.
          </p>
        </article>
      </div>
    </section>
  );
}
