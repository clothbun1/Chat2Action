import { ArrowUp, FileArchive, IndianRupee, Mic } from 'lucide-react';
import type { SeoRoutePath } from '../seo/routes';

interface WorkflowToolsHubProps {
  onSelectRoute: (path: SeoRoutePath, scrollToTarget?: 'workspace' | 'modes') => void;
}

export function WorkflowToolsHub({ onSelectRoute }: WorkflowToolsHubProps) {
  return (
    <section
      id="workflow-tools"
      aria-labelledby="workflow-tools-heading"
      className="mx-auto mt-12 max-w-6xl scroll-mt-20 sm:mt-14"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold tracking-wide text-[#059669] dark:text-[#34D399] rose:text-[#E11D48]">
          Use-Case Solutions &amp; Utilities
        </p>
        <h2
          id="workflow-tools-heading"
          className="mt-1.5 font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
        >
          Specialized WhatsApp Workflows &amp; Free Tools
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
          Jump straight into dedicated modes for regional voice notes, huge group chat archives, INR bill splits, shop orders, and group roasts.
        </p>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Column 1: WhatsApp Voice Note to Text & Action */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-colors duration-200 hover:border-emerald-300 dark:border-[#1E293B] dark:bg-[#111827] dark:hover:border-emerald-700/70 rose:border-[#FECDD3] rose:bg-white rose:hover:border-rose-300">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399] rose:bg-rose-50 rose:text-[#E11D48]">
                <Mic className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                WhatsApp Voice Note to Text &amp; Action
              </span>
            </div>

            <h3 className="mt-4 font-[var(--font-display)] text-base font-bold leading-snug tracking-tight text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              Convert WhatsApp Voice Note to Text Online (Hinglish &amp; .opus)
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Upload raw Android <code className="font-mono text-xs">.opus</code>/<code className="font-mono text-xs">.ogg</code> or iPhone <code className="font-mono text-xs">.m4a</code> voice messages and convert Hinglish, Hindi, or English speech into clean action items, deadlines, and replies—no login required.
            </p>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-3.5 dark:border-[#1E293B] rose:border-[#FECDD3]/60">
            <a
              href="/whatsapp-voice-note-to-text"
              onClick={(e) => {
                e.preventDefault();
                onSelectRoute('/whatsapp-voice-note-to-text', 'workspace');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] underline-offset-4 transition-colors hover:underline dark:text-[#34D399] rose:text-[#E11D48]"
            >
              <span>Open Voice Note Converter</span>
              <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </article>

        {/* Column 2: Exported Chat Analyzer & Task Extractor */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-colors duration-200 hover:border-emerald-300 dark:border-[#1E293B] dark:bg-[#111827] dark:hover:border-emerald-700/70 rose:border-[#FECDD3] rose:bg-white rose:hover:border-rose-300">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399] rose:bg-rose-50 rose:text-[#E11D48]">
                <FileArchive className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                Exported Chat Analyzer &amp; Task Extractor
              </span>
            </div>

            <h3 className="mt-4 font-[var(--font-display)] text-base font-bold leading-snug tracking-tight text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              Summarize Exported WhatsApp Group Chats (.txt &amp; .zip)
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Drop an exported <code className="font-mono text-xs">.txt</code> or <code className="font-mono text-xs">.zip</code> WhatsApp group history to extract tasks, decode corporate jargon, and catch up on 500+ unread messages in seconds.
            </p>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-3.5 dark:border-[#1E293B] rose:border-[#FECDD3]/60">
            <a
              href="/whatsapp-chat-summarizer"
              onClick={(e) => {
                e.preventDefault();
                onSelectRoute('/whatsapp-chat-summarizer', 'workspace');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] underline-offset-4 transition-colors hover:underline dark:text-[#34D399] rose:text-[#E11D48]"
            >
              <span>Analyze Group Chat</span>
              <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </article>

        {/* Column 3: India-First Business, Split & Fun Tools */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-colors duration-200 hover:border-emerald-300 dark:border-[#1E293B] dark:bg-[#111827] dark:hover:border-emerald-700/70 rose:border-[#FECDD3] rose:bg-white rose:hover:border-rose-300">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399] rose:bg-rose-50 rose:text-[#E11D48]">
                <IndianRupee className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                India-First Business, Split &amp; Fun Tools
              </span>
            </div>

            <h3 className="mt-4 font-[var(--font-display)] text-base font-bold leading-snug tracking-tight text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              WhatsApp Khata Split Calculator, Vyapar Order Parser &amp; Group Roast
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              Automatically calculate trip and group splits in INR (₹), parse shop orders and quantities for small businesses, or generate a shareable Group Drama Meter roast card for friends.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-[#1E293B] rose:border-[#FECDD3]/60">
            <a
              href="/whatsapp-khata-split"
              onClick={(e) => {
                e.preventDefault();
                onSelectRoute('/whatsapp-khata-split', 'modes');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] underline-offset-4 transition-colors hover:underline dark:text-[#34D399] rose:text-[#E11D48]"
            >
              <span>Explore Indian Group Modes</span>
              <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>

            <div className="flex items-center gap-2 text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
              <a
                href="/whatsapp-trip-planner"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectRoute('/whatsapp-trip-planner', 'modes');
                }}
                className="hover:text-[#059669] hover:underline dark:hover:text-[#34D399] rose:hover:text-[#E11D48]"
              >
                Trip
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/whatsapp-vyapar-order"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectRoute('/whatsapp-vyapar-order', 'modes');
                }}
                className="hover:text-[#059669] hover:underline dark:hover:text-[#34D399] rose:hover:text-[#E11D48]"
              >
                Vyapar
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/whatsapp-group-roast"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectRoute('/whatsapp-group-roast', 'modes');
                }}
                className="hover:text-[#059669] hover:underline dark:hover:text-[#34D399] rose:hover:text-[#E11D48]"
              >
                Roast
              </a>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
