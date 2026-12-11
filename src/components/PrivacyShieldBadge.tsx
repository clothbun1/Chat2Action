import { useEffect, useId, useRef, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';

export function PrivacyShieldBadge() {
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
      className="relative mt-3 inline-flex justify-center"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={popoverId}
        onClick={() => setIsPinnedOpen((prev) => !prev)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        className="inline-flex min-h-[34px] cursor-pointer items-center gap-2 rounded-full border border-emerald-300/80 bg-emerald-50/75 px-3.5 py-1.5 text-xs font-semibold text-[#047857] shadow-2xs backdrop-blur-sm transition-all duration-150 hover:border-emerald-400 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-emerald-500/35 dark:bg-emerald-950/50 dark:text-[#34D399] dark:hover:border-emerald-400/50 dark:hover:bg-emerald-950/75 rose:border-emerald-300/85 rose:bg-emerald-50/85 rose:text-[#047857] rose:hover:bg-emerald-100/75"
      >
        <Lock className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#25D366]" aria-hidden="true" />
        <span className="whitespace-nowrap">100% Ephemeral — Zero Chats Stored on Server</span>
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669] opacity-85 dark:text-[#25D366]" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          id={popoverId}
          role="tooltip"
          className="absolute top-full left-1/2 z-40 mt-2 w-[min(90vw,21rem)] -translate-x-1/2 rounded-xl border border-emerald-200 bg-white p-3.5 text-left shadow-lg transition-opacity duration-150 dark:border-emerald-800/70 dark:bg-[#111827] rose:border-emerald-200 rose:bg-white"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#059669] dark:bg-emerald-950/80 dark:text-[#25D366]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <p className="text-xs leading-relaxed text-[#334155] dark:text-[#CBD5E1] rose:text-[#374151]">
              Your chats and voice notes are processed in memory and immediately discarded. Nothing is saved to any database.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
