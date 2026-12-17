import { ArrowUp } from 'lucide-react';

interface ExportGuideSectionProps {
  onGoToUpload: () => void;
}

const EXPORT_STEPS = [
  {
    number: '01',
    title: 'Tap Group Name',
    image: '/assets/aistudio/step1-group-name.webp',
    alt: 'WhatsApp group chat screen highlighting the group name in the top bar',
    description: 'Open your WhatsApp group chat and tap the Group Name or icon at the top.',
  },
  {
    number: '02',
    title: 'Tap the 3 Dots (···)',
    image: '/assets/aistudio/step2-three-dots.webp',
    alt: 'WhatsApp Group Info screen highlighting the three dots menu icon in the top right corner',
    description: 'On the Group Info screen, tap the three dots menu (···) in the top right corner.',
  },
  {
    number: '03',
    title: "Select 'Export Chat' → Without Media",
    image: '/assets/aistudio/step3-export-chat.webp',
    alt: 'WhatsApp popup menu highlighting the Export chat option',
    description:
      "Tap 'Export chat' and choose 'Without Media' to save the lightweight .txt or .zip file.",
  },
] as const;

export function ExportGuideSection({ onGoToUpload }: ExportGuideSectionProps) {
  return (
    <section
      id="export-guide"
      aria-labelledby="export-guide-heading"
      className="no-print mx-auto mt-10 max-w-[780px] scroll-mt-20"
    >
      <div className="rounded-[10px] border border-[#E4E2DD] bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E2DD] pb-3.5 dark:border-[#2E2C29]">
          <div>
            <h2
              id="export-guide-heading"
              className="text-lg font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]"
            >
              How to export a WhatsApp group chat
            </h2>
            <p className="mt-1 text-[15px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
              Download the lightweight .txt file in 3 taps and drop it into the box above.
            </p>
          </div>

          <a
            href="#voice-note"
            onClick={(e) => {
              e.preventDefault();
              onGoToUpload();
            }}
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Go to Upload Box</span>
          </a>
        </div>

        <ol className="mt-4 divide-y divide-[#E4E2DD] dark:divide-[#2E2C29]">
          {EXPORT_STEPS.map((step) => (
            <li
              key={step.number}
              className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-7 min-w-[2rem] shrink-0 items-center justify-center rounded-md border border-[#E4E2DD] bg-[#FAF9F6] font-mono text-[13px] font-bold text-[#15803D] tabular-nums dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#22C55E]">
                  {step.number}
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-[15px] leading-[1.6] text-[#57534E] dark:text-[#A8A29E]">
                    {step.description}
                  </p>
                </div>
              </div>

              <div className="w-full shrink-0 overflow-hidden rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] sm:w-44 dark:border-[#2E2C29] dark:bg-[#141413]">
                <img
                  src={step.image}
                  alt={step.alt}
                  width={632}
                  height={589}
                  loading="lazy"
                  className="block h-24 w-full object-cover object-top"
                />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
