import { ArrowRight, ArrowUp } from 'lucide-react';

interface ExportGuideSectionProps {
  onGoToUpload: () => void;
}

const EXPORT_STEPS = [
  {
    badge: '01',
    title: 'Step 1: Tap Group Name',
    image: '/assets/aistudio/step1-group-name.png',
    alt: 'WhatsApp group chat screen highlighting the group name Chat2action in the top bar',
    description: 'Open your group chat and tap on the Group Name or Icon at the top.',
  },
  {
    badge: '02',
    title: 'Step 2: Tap the 3 Dots (···)',
    image: '/assets/aistudio/step2-three-dots.png',
    alt: 'WhatsApp Group Info screen highlighting the three dots menu icon in the top right corner',
    description: 'On the Group Info screen, tap the three dots icon (···) in the top right corner.',
  },
  {
    badge: '03',
    title: "Step 3: Tap 'Export Chat'",
    image: '/assets/aistudio/step3-export-chat.png',
    alt: 'WhatsApp popup menu highlighting the Export chat option',
    description:
      "Select 'Export chat' from the menu. Tap 'Without Media' to download the .txt chat file instantly.",
  },
] as const;

export function ExportGuideSection({ onGoToUpload }: ExportGuideSectionProps) {
  return (
    <section
      id="export-guide"
      aria-labelledby="export-guide-heading"
      className="mx-auto mt-12 max-w-6xl scroll-mt-20 sm:mt-14"
    >
      <div className="relative overflow-hidden rounded-3xl border border-[#128C7E]/35 bg-gradient-to-br from-[#0A141D] via-[#0F2427] to-[#0B2D28] p-5 shadow-xl sm:p-8">
        {/* Subtle Ambient Emerald Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#25D366]/10 blur-3xl"
        />

        {/* Section Header */}
        <div className="relative mx-auto max-w-2xl text-center">
          <h2
            id="export-guide-heading"
            className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-white sm:text-3xl"
          >
            How to Export a WhatsApp Group Chat
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Follow these 3 quick steps to download your chat history and paste or upload it here
          </p>
        </div>

        {/* 3 Visual Step Cards */}
        <div className="relative mt-9 grid grid-cols-1 gap-7 md:grid-cols-3 md:gap-6">
          {EXPORT_STEPS.map((step, index) => (
            <div key={step.badge} className="relative flex flex-col">
              <article className="relative flex h-full flex-col rounded-2xl border border-[#128C7E]/45 bg-[#10262A]/85 p-4 pt-7 shadow-md transition-all duration-200 hover:border-[#25D366]/65 hover:bg-[#122D32]/90">
                {/* Numbered Step Badge */}
                <span className="absolute -top-4 left-1/2 inline-flex h-8 min-w-[2.25rem] -translate-x-1/2 items-center justify-center rounded-full border border-[#25D366]/60 bg-gradient-to-b from-[#25D366] to-[#128C7E] px-2.5 font-mono text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/25">
                  {step.badge}
                </span>

                {/* Phone Screenshot Frame */}
                <div className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#091217] shadow-inner">
                  <img
                    src={step.image}
                    alt={step.alt}
                    loading="lazy"
                    className="block h-auto w-full object-cover"
                  />
                </div>

                {/* Step Copy */}
                <div className="mt-4 flex flex-1 flex-col text-center">
                  <h3 className="font-[var(--font-display)] text-base font-bold tracking-tight text-white">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-[13px]">
                    {step.description}
                  </p>
                </div>
              </article>

              {/* Desktop Directional Arrow between Step Cards */}
              {index < EXPORT_STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -right-5 z-10 hidden -translate-y-1/2 items-center justify-center md:flex"
                >
                  <ArrowRight className="h-4 w-4 text-[#25D366]/80" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Quick Tip Footer Banner */}
        <div className="relative mt-7 flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#128C7E]/45 bg-[#0C1D22]/90 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <p className="text-xs leading-relaxed text-slate-200 sm:text-[13px]">
            <span className="font-semibold text-white">💡 Quick Tip:</span> Save the exported{' '}
            <code className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[11px] text-[#25D366]">
              .txt
            </code>{' '}
            file, then drag &amp; drop it or paste it in the input area above! (No media needed, just text).
          </p>

          <a
            href="#voice-note"
            onClick={(e) => {
              e.preventDefault();
              onGoToUpload();
            }}
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#128C7E] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#25D366] hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Go to Upload Box</span>
          </a>
        </div>
      </div>
    </section>
  );
}
