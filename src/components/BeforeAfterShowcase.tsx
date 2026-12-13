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
      className="mx-auto mt-10 max-w-[780px] scroll-mt-20"
    >
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="before-after-heading"
            className="text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]"
          >
            From messy group chat to ready-to-act plan
          </h2>
          <p className="mt-0.5 text-xs text-[#57534E] dark:text-[#A1A1AA]">
            Real Hinglish input on the left, structured tasks and ₹ Khata split on the right.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onLoadExample(BEFORE_AFTER_SAMPLE_TEXT)}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#15803D] shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:border-[#15803D] hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#27272A] dark:bg-[#18181B] dark:text-[#4ADE80] dark:hover:border-[#4ADE80]"
        >
          <span>Try this example</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {/* Left Side: Messy WhatsApp Input */}
        <article className="flex flex-col justify-between rounded-[10px] border border-[#E5E2DC] bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#27272A] dark:bg-[#18181B]">
          <div>
            <div className="mb-3 flex items-center justify-between border-b border-[#E5E2DC] pb-2 dark:border-[#27272A]">
              <span className="text-[11px] font-semibold tracking-wide text-[#57534E] uppercase dark:text-[#A1A1AA]">
                Before · Messy WhatsApp Chat
              </span>
              <span className="font-mono text-[11px] text-[#57534E] tabular-nums dark:text-[#A1A1AA]">
                4 msgs
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-3 py-2.5 dark:border-[#27272A] dark:bg-[#121214]">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">Rohan</span>
                  <span className="font-mono text-[#57534E] tabular-nums dark:text-[#A1A1AA]">
                    10:42 PM
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-[#18181B] dark:text-[#F4F4F5]">
                  &ldquo;Bhai kal 7 baje Kasol bus hai, Rohan ₹2,400 cab ka de chuka hai, aur Ananya ko speaker lana hai. Return Sunday ka abhi decide karna hai.&rdquo;
                </p>
              </div>

              <div className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-3 py-2 dark:border-[#27272A] dark:bg-[#121214]">
                <div className="mb-0.5 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">Ananya</span>
                  <span className="font-mono text-[#57534E] tabular-nums dark:text-[#A1A1AA]">
                    10:44 PM
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#A1A1AA]">
                  &ldquo;Done, speaker &amp; powerbank mere bag mein hai.&rdquo;
                </p>
              </div>
            </div>
          </div>

          <p className="mt-3 border-t border-[#E5E2DC] pt-2.5 text-[11px] text-[#57534E] dark:border-[#27272A] dark:text-[#A1A1AA]">
            Mixed Hinglish dates, embedded ₹ expenses, and half-decided return plans.
          </p>
        </article>

        {/* Right Side: Clean Structured Output */}
        <article className="flex flex-col justify-between rounded-[10px] border border-[#E5E2DC] bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#27272A] dark:bg-[#18181B]">
          <div>
            <div className="mb-3 flex items-center justify-between border-b border-[#E5E2DC] pb-2 dark:border-[#27272A]">
              <span className="text-[11px] font-semibold tracking-wide text-[#15803D] uppercase dark:text-[#4ADE80]">
                After · Action Items &amp; Deadlines
              </span>
              <span className="font-mono text-[11px] text-[#57534E] tabular-nums dark:text-[#A1A1AA]">
                2 tasks · 1 split
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-start gap-2.5 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-3 py-2 dark:border-[#27272A] dark:bg-[#121214]">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-[#15803D] bg-[#15803D] text-white"
                >
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    Board Kasol bus (report 6:30 AM)
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#57534E] tabular-nums dark:text-[#A1A1AA]">
                    All · Tomorrow 07:00 AM
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] px-3 py-2 dark:border-[#27272A] dark:bg-[#121214]">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-[#E5E2DC] bg-white dark:border-[#3F3F46] dark:bg-[#18181B]"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    Pack JBL speaker &amp; powerbank
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#57534E] tabular-nums dark:text-[#A1A1AA]">
                    Owner: Ananya · Before departure
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 dark:border-[#27272A] dark:bg-[#121214]">
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
                  <span className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                    Cab split · Paid by Rohan
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#15803D] tabular-nums dark:text-[#4ADE80]">
                  ₹2,400 (₹800/head)
                </span>
              </div>
            </div>
          </div>

          <p className="mt-3 border-t border-[#E5E2DC] pt-2.5 text-[11px] text-[#57534E] dark:border-[#27272A] dark:text-[#A1A1AA]">
            Plus ready-to-copy WhatsApp poll for Sunday return &amp; 1-tap UPI settle links.
          </p>
        </article>
      </div>
    </section>
  );
}
