import { ArrowUp, IndianRupee, Mic, Plane, Sparkles } from 'lucide-react';
import type { SeoRoutePath } from '../seo/routes';

interface ProgrammaticSeoSectionProps {
  activeRoutePath: SeoRoutePath;
  onFocusWorkspace: () => void;
  onLoadTripSample: () => void;
  onLoadKhataSample: () => void;
}

export function ProgrammaticSeoSection({
  activeRoutePath,
  onFocusWorkspace,
  onLoadTripSample,
  onLoadKhataSample,
}: ProgrammaticSeoSectionProps) {
  if (activeRoutePath === '/whatsapp-voice-note-to-text') {
    return (
      <section
        aria-labelledby="seo-voice-heading"
        className="mx-auto mt-8 max-w-4xl rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#059669] dark:text-[#34D399] rose:text-[#E11D48]">
              <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Voice Note Transcription Guide</span>
            </div>
            <h2
              id="seo-voice-heading"
              className="font-[var(--font-display)] text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
            >
              Android .opus &amp; iPhone .m4a Hinglish Voice Note Transcription
            </h2>
            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              WhatsApp saves Android voice messages as <code className="font-mono text-xs">.opus</code>/<code className="font-mono text-xs">.ogg</code> files and iPhone voice notes as <code className="font-mono text-xs">.m4a</code> audio. Chat2Action converts them directly in your browser without needing server audio storage, accurately transcribing natural Hinglish, Hindi, Marathi, Tamil, Telugu, Bengali, Gujarati, and English into structured tasks and replies.
            </p>
            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              On Android Chrome, install Chat2Action to your home screen to unlock direct <strong>Android Share Target</strong> integration—forward any WhatsApp audio clip straight from WhatsApp into Chat2Action with zero manual downloading.
            </p>
          </div>
          <button
            type="button"
            onClick={onFocusWorkspace}
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#047857] dark:bg-[#10B981] dark:text-slate-950 rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Voice Note</span>
          </button>
        </div>
      </section>
    );
  }

  if (activeRoutePath === '/whatsapp-trip-planner') {
    return (
      <section
        aria-labelledby="seo-trip-heading"
        className="mx-auto mt-8 max-w-4xl rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#059669] dark:text-[#34D399] rose:text-[#E11D48]">
              <Plane className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Group Trip Itinerary Workflow</span>
            </div>
            <h2
              id="seo-trip-heading"
              className="font-[var(--font-display)] text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
            >
              Turn 500-Message Goa &amp; Manali Group Chats into Clear Itineraries
            </h2>
            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Indian group trip threads mix train/flight timings, Airbnb advance payments, unresolved destination debates, and random banter. Chat2Action scans your pasted thread or exported <code className="font-mono text-xs">.txt</code>/<code className="font-mono text-xs">.zip</code> chat to lock down confirmed travel dates, booking owners (tickets, hotel, scooty/cab), packing checklists, and 1-tap WhatsApp polls for undecided items.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadTripSample}
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#047857] dark:bg-[#10B981] dark:text-slate-950 rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Load Goa/Manali Trip Sample</span>
          </button>
        </div>
      </section>
    );
  }

  if (activeRoutePath === '/whatsapp-khata-split') {
    return (
      <section
        aria-labelledby="seo-khata-heading"
        className="mx-auto mt-8 max-w-4xl rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#059669] dark:text-[#34D399] rose:text-[#E11D48]">
              <IndianRupee className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Indian Group Expense &amp; Khata Guide</span>
            </div>
            <h2
              id="seo-khata-heading"
              className="font-[var(--font-display)] text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
            >
              Track Who Paid Whom, Handle Unequal Splits &amp; Settle Balances in ₹
            </h2>
            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Paste messy dinner, cab, toll, or trip messages—including exclusions like <em>&ldquo;Amit doesn&rsquo;t drink, exclude him from the bar bill&rdquo;</em> or custom rupee shares. Chat2Action calculates exact INR (₹) balances per person, minimizes the number of transfers, and generates ready-to-share WhatsApp Khata summaries plus 1-tap UPI payment links and QR codes.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadKhataSample}
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#047857] dark:bg-[#10B981] dark:text-slate-950 rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
          >
            <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Load Sample Split</span>
          </button>
        </div>
      </section>
    );
  }

  return null;
}
