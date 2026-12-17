import { ArrowUp, IndianRupee, Mic, Plane } from 'lucide-react';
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
        className="no-print mx-auto mt-8 max-w-[780px] rounded-[10px] border border-[#E4E2DD] bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#15803D] dark:text-[#22C55E]">
                <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Voice Note Transcription Guide</span>
              </div>
              <span aria-hidden="true" className="text-[#D6D3CD] dark:text-[#2E2C29]">·</span>
              <span className="font-mono text-[13px] text-[#57534E] dark:text-[#A8A29E]">
                Updated Dec 2026
              </span>
            </div>
            <h2
              id="seo-voice-heading"
              className="text-lg font-bold tracking-tight text-[#18181B] sm:text-xl dark:text-[#F4F3EF]"
            >
              Android .opus &amp; iPhone .m4a Hinglish Voice Note Transcription
            </h2>
            <p className="text-[15px] leading-[1.6] text-[#57534E] sm:text-base dark:text-[#A8A29E]">
              WhatsApp saves Android voice messages as <code className="font-mono text-[13px]">.opus</code>/<code className="font-mono text-[13px]">.ogg</code> files and iPhone voice notes as <code className="font-mono text-[13px]">.m4a</code> audio. Chat2Action converts them directly in your browser without needing server audio storage, accurately transcribing natural Hinglish, Hindi, Marathi, Tamil, Telugu, Bengali, Gujarati, and English into structured tasks and replies.
            </p>
            <p className="text-[15px] leading-[1.6] text-[#57534E] sm:text-base dark:text-[#A8A29E]">
              On Android Chrome, install Chat2Action to your home screen to get direct <strong>Android Share Target</strong> support—forward any WhatsApp audio clip straight from WhatsApp into Chat2Action with zero manual downloading.
            </p>
          </div>
          <button
            type="button"
            onClick={onFocusWorkspace}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534]"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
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
        className="no-print mx-auto mt-8 max-w-[780px] rounded-[10px] border border-[#E4E2DD] bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#15803D] dark:text-[#22C55E]">
                <Plane className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Group Trip Itinerary Planner</span>
              </div>
              <span aria-hidden="true" className="text-[#D6D3CD] dark:text-[#2E2C29]">·</span>
              <span className="font-mono text-[13px] text-[#57534E] dark:text-[#A8A29E]">
                Updated Dec 2026
              </span>
            </div>
            <h2
              id="seo-trip-heading"
              className="text-lg font-bold tracking-tight text-[#18181B] sm:text-xl dark:text-[#F4F3EF]"
            >
              Turn 500-Message Goa &amp; Manali Group Chats into Clear Itineraries
            </h2>
            <p className="text-[15px] leading-[1.6] text-[#57534E] sm:text-base dark:text-[#A8A29E]">
              Indian group trip threads mix train/flight timings, Airbnb advance payments, unresolved destination debates, and random banter. Chat2Action scans your pasted thread or exported <code className="font-mono text-[13px]">.txt</code>/<code className="font-mono text-[13px]">.zip</code> chat to lock down confirmed travel dates, booking owners (tickets, hotel, scooty/cab), packing checklists, and 1-tap WhatsApp polls for undecided items.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadTripSample}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534]"
          >
            <span>Try with a messy Goa trip chat</span>
          </button>
        </div>
      </section>
    );
  }

  if (activeRoutePath === '/whatsapp-khata-split') {
    return (
      <section
        aria-labelledby="seo-khata-heading"
        className="no-print mx-auto mt-8 max-w-[780px] rounded-[10px] border border-[#E4E2DD] bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#15803D] dark:text-[#22C55E]">
                <IndianRupee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Indian Group Expense &amp; Khata Guide</span>
              </div>
              <span aria-hidden="true" className="text-[#D6D3CD] dark:text-[#2E2C29]">·</span>
              <span className="font-mono text-[13px] text-[#57534E] dark:text-[#A8A29E]">
                Updated Dec 2026
              </span>
            </div>
            <h2
              id="seo-khata-heading"
              className="text-lg font-bold tracking-tight text-[#18181B] sm:text-xl dark:text-[#F4F3EF]"
            >
              Track Who Paid Whom, Handle Unequal Splits &amp; Settle Balances in ₹
            </h2>
            <p className="text-[15px] leading-[1.6] text-[#57534E] sm:text-base dark:text-[#A8A29E]">
              Paste messy dinner, cab, toll, or trip messages—including exclusions like <em>&ldquo;Amit doesn&rsquo;t drink, exclude him from the bar bill&rdquo;</em> or custom rupee shares. Chat2Action calculates exact INR (₹) balances per person, minimizes the number of transfers, and generates ready-to-share WhatsApp Khata summaries plus 1-tap UPI payment links and QR codes.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadKhataSample}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534]"
          >
            <IndianRupee className="h-4 w-4" aria-hidden="true" />
            <span>Load Sample Split</span>
          </button>
        </div>
      </section>
    );
  }

  return null;
}

