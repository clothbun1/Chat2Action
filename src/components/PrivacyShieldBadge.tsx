import { useEffect, useId, useRef, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';

interface PrivacyShieldBadgeProps {
  align?: 'left' | 'center';
}

export function PrivacyShieldBadge({ align = 'center' }: PrivacyShieldBadgeProps) {
  const [isPinnedOpen, setIsPinnedOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverId = useId();

  const isOpen = isPinnedOpen || isHovered;

  useEffect(() => {
    if (!isPinnedOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsPinnedOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPinnedOpen(false);
        setIsHovered(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPinnedOpen]);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative mt-3 inline-flex max-w-full ${align === 'left' ? 'justify-start' : 'justify-center'}`}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={popoverId}
        onClick={() => setIsPinnedOpen((prev) => !prev)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        className="inline-flex min-h-[34px] max-w-full cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 text-left text-[13px] font-medium text-[#57534E] shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:border-[#15803D]/50 hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]"
      >
        <Lock className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
        <span className="leading-snug sm:whitespace-nowrap">100% Ephemeral — Zero Chats Stored on Server</span>
      </button>

      {isOpen && (
        <div
          id={popoverId}
          role="tooltip"
          className={`absolute top-full z-40 mt-2 w-[min(90vw,22rem)] rounded-[10px] border border-[#E4E2DD] bg-white p-3.5 text-left shadow-[0_2px_8px_rgba(24,24,27,0.08)] dark:border-[#2E2C29] dark:bg-[#1E1D1B] ${
            align === 'left' ? 'left-0' : 'left-1/2 -translate-x-1/2'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#22C55E]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <p className="text-[14px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
              Your chats and voice notes are handled transiently in memory via Google Gemini API and immediately discarded. Nothing is written to any database.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
