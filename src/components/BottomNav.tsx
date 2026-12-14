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
  { id: 'action-board', label: 'Action Items', mobileLabel: 'Actions', Icon: ListChecks },
  { id: 'khata-upi', label: 'Khata & ₹ Splits', mobileLabel: 'Khata & ₹', Icon: IndianRupee },
  { id: 'reply-drafts', label: 'Ready Replies', mobileLabel: 'Replies', Icon: MessageSquareQuote },
];

export function BottomNav({ activeSection, onQuickJump }: BottomNavProps) {
  return (
    <footer
      aria-label="Quick Jump navigation"
      className="no-print pointer-events-auto fixed inset-x-0 bottom-0 z-40 border-t border-[#E4E2DD] bg-[#FAF9F6]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm transition-colors duration-200 md:static md:mt-10 md:pb-0 dark:border-[#2E2C29] dark:bg-[#141413]/95"
    >
      <div className="mx-auto flex max-w-[780px] flex-col items-center justify-between gap-4 px-2 py-1.5 sm:px-4 md:flex-row md:py-3">
        <span className="hidden text-xs font-medium text-[#57534E] md:inline dark:text-[#A8A29E]">
          Chat2Action · Quick Jump
        </span>

        <nav
          aria-label="Quick section links"
          className="grid w-full grid-cols-4 gap-1 md:flex md:w-auto md:items-center md:gap-1.5"
        >
          {NAV_ITEMS.map(({ id, label, mobileLabel, Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'location' : undefined}
                onClick={() => onQuickJump(id)}
                className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] md:min-h-[36px] md:flex-row md:gap-1.5 md:px-3 md:py-1.5 md:text-xs ${
                  isActive
                    ? 'bg-white font-semibold text-[#15803D] shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:bg-[#1E1D1B] dark:text-[#22C55E]'
                    : 'text-[#57534E] hover:bg-white/70 hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:bg-[#1E1D1B] dark:hover:text-[#F4F3EF]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-[#15803D] dark:text-[#22C55E]'
                      : 'text-[#57534E] dark:text-[#A8A29E]'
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
