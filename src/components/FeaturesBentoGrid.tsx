import {
  ArrowUpRight,
  Calendar,
  FileArchive,
  IndianRupee,
  MessageSquareQuote,
  Mic,
  ShieldCheck,
} from 'lucide-react';

interface FeaturesBentoGridProps {
  onTryFeature: () => void;
}

const FEATURES = [
  {
    id: 'hinglish-voice',
    title: 'Hinglish & Voice Note AI',
    description:
      "Upload .opus, .m4a, or .mp3 WhatsApp voice notes or paste messy Hinglish chats—understands 'kal subah', 'parso', and regional context.",
    Icon: Mic,
  },
  {
    id: 'smart-khata',
    title: 'Smart Khata & UPI Splits',
    description:
      'Automatically detects ₹ amounts, advance payments, and who owes whom—complete with one-tap UPI settlement links.',
    Icon: IndianRupee,
  },
  {
    id: 'reply-studio',
    title: '3-Tone Indian Reply Studio',
    description:
      'Generates ready-to-send replies in Formal Sir Mode, Natural Hinglish, and Vendor Order Confirmation with one-tap WhatsApp sharing.',
    Icon: MessageSquareQuote,
  },
  {
    id: 'txt-zip-imports',
    title: 'Direct .txt & .zip Chat Imports',
    description:
      'Drop exported WhatsApp _chat.txt or .zip archives directly—automatically strips repetitive timestamps and trims long histories locally.',
    Icon: FileArchive,
  },
  {
    id: 'sheets-csv-calendar',
    title: '1-Click Sheets, CSV & Calendar',
    description:
      'Copy tasks straight into Excel/Google Sheets, download UTF-8 ₹ CSVs, or export deadlines to Google & Apple Calendar (.ics).',
    Icon: Calendar,
  },
  {
    id: 'private-pwa',
    title: '100% Private & Installable PWA',
    description:
      "Chats are processed in memory and saved only in your browser's local storage. Install on Android to share directly from WhatsApp.",
    Icon: ShieldCheck,
  },
] as const;

export function FeaturesBentoGrid({ onTryFeature }: FeaturesBentoGridProps) {
  return (
    <section
      id="key-features"
      aria-labelledby="key-features-heading"
      className="mx-auto mt-12 max-w-6xl scroll-mt-20 sm:mt-14"
    >
      {/* Centered Section Header */}
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center rounded-full border border-emerald-200/90 bg-emerald-50/90 px-3 py-1 text-xs font-semibold text-[#059669] dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-[#10B981] rose:border-[#FECDD3] rose:bg-white rose:text-[#E11D48]">
          Built for Indian Workflows
        </span>

        <h2
          id="key-features-heading"
          className="mt-3 font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
        >
          Everything You Need to Turn Chaos into Clarity
        </h2>

        <p className="mt-2.5 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
          Zero server storage. Instant extraction from WhatsApp forwards, voice notes, and exported chats.
        </p>
      </div>

      {/* Responsive 6-Card Bento Grid */}
      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ id, title, description, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={onTryFeature}
            className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300/90 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] active:scale-[0.99] dark:border-[#1E293B] dark:bg-[#111827] dark:hover:border-emerald-700/70 dark:focus-visible:outline-[#10B981] rose:border-[#FECDD3] rose:bg-white rose:hover:border-rose-300 rose:focus-visible:outline-[#E11D48]"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] transition-colors duration-200 group-hover:bg-[#059669] group-hover:text-white dark:bg-emerald-950/60 dark:text-[#10B981] dark:group-hover:bg-[#10B981] dark:group-hover:text-slate-950 rose:bg-rose-50 rose:text-[#E11D48] rose:group-hover:bg-[#E11D48] rose:group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>

                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 dark:text-[#10B981] rose:text-[#E11D48]">
                  <span>Try it</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              <h3 className="mt-4 font-[var(--font-display)] text-base font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                {title}
              </h3>

              <p className="mt-1.5 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                {description}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
