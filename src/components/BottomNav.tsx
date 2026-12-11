import { FileAudio, IndianRupee, ListChecks, MessageSquareQuote } from 'lucide-react';

export type NavSectionId = 'voice-note' | 'action-board' | 'khata-upi' | 'reply-drafts';

interface BottomNavProps {
  activeSection: NavSectionId;
  onQuickJump: (sectionId: NavSectionId) => void;
}

const NAV_ITEMS: Array<{
  id: NavSectionId;
  label: string;
  mobileLabel?: string;
  Icon: typeof FileAudio;
}> = [
  { id: 'voice-note', label: 'Upload Voice Note', mobileLabel: 'Upload Audio', Icon: FileAudio },
  { id: 'action-board', label: 'Action Board', Icon: ListChecks },
  { id: 'khata-upi', label: 'Khata & UPI', Icon: IndianRupee },
  { id: 'reply-drafts', label: 'Reply Drafts', Icon: MessageSquareQuote },
];

export function BottomNav({ activeSection, onQuickJump }: BottomNavProps) {
  return (
    <footer
      aria-label="Quick Jump navigation"
      className="pointer-events-auto fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-colors duration-200 md:static md:mt-12 md:pb-0 dark:border-[#1E293B] dark:bg-[#090D16]/90 rose:border-[#FECDD3] rose:bg-white/90"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-2 py-1.5 sm:px-6 md:flex-row md:py-3.5">
        <span className="hidden text-xs font-medium text-[#475569] md:inline dark:text-[#94A3B8] rose:text-[#645359]">
          Chat2Action · Quick Jump
        </span>

        <nav
          aria-label="Quick section links"
          className="grid w-full grid-cols-4 gap-1 md:flex md:w-auto md:items-center md:gap-2"
        >
          {NAV_ITEMS.map(({ id, label, mobileLabel, Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'location' : undefined}
                onClick={() => onQuickJump(id)}
                className={`flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] rose:focus-visible:outline-[#E11D48] md:min-h-[38px] md:flex-row md:gap-2 md:px-3.5 md:py-2 md:text-xs ${
                  isActive
                    ? 'bg-emerald-50 font-semibold text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981] rose:bg-rose-100/80 rose:text-[#E11D48]'
                    : 'text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#111827] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:bg-rose-100/60 rose:hover:text-[#1E1B1E]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]'
                      : 'text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]'
                  }`}
                  aria-hidden="true"
                />
                {mobileLabel ? (
                  <>
                    <span className="md:hidden">{mobileLabel}</span>
                    <span className="hidden md:inline">{label}</span>
                  </>
                ) : (
                  <span>{label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </footer>
  );
}
