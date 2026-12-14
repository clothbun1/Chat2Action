import { useEffect, useState } from 'react';

export const HUMAN_LOADING_MESSAGES = [
  'Skipping the Good Morning forwards...',
  'Listening to the voice note...',
  'Sorting out who owes whom in ₹...',
  'Drafting a reply that actually sounds like you...',
] as const;

export function SkeletonDashboard() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    setStepIndex(0);
    const interval = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % HUMAN_LOADING_MESSAGES.length);
    }, 2000);

    return () => window.clearInterval(interval);
  }, []);

  return (
    <div
      aria-busy="true"
      aria-label="Extracting actions and drafting replies"
      className="no-print space-y-4"
    >
      <div className="flex justify-center sm:justify-start">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-2 rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#15803D] dark:bg-[#22C55E]" aria-hidden="true" />
          <span>{HUMAN_LOADING_MESSAGES[stepIndex]}</span>
        </div>
      </div>

      {/* Top Summary Skeleton */}
      <div className="rounded-[12px] border border-[#E4E2DD] bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 w-40 animate-pulse rounded-lg bg-[#E4E2DD]/70 dark:bg-[#272522]" />
          <div className="h-4 w-24 animate-pulse rounded-lg bg-[#E4E2DD]/70 dark:bg-[#272522]" />
        </div>
        <div className="mt-4 space-y-2.5">
          <div className="h-3.5 w-full animate-pulse rounded bg-[#E4E2DD]/70 dark:bg-[#272522]" />
          <div className="h-3.5 w-11/12 animate-pulse rounded bg-[#E4E2DD]/70 dark:bg-[#272522]" />
          <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#E4E2DD]/70 dark:bg-[#272522]" />
        </div>
      </div>

      {/* Action Items & Deadlines Skeleton */}
      <div className="rounded-[12px] border border-[#E4E2DD] bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE4] pb-4 dark:border-[#2E2C29]">
          <div className="h-5 w-36 animate-pulse rounded-lg bg-[#E4E2DD]/70 dark:bg-[#272522]" />
          <div className="flex flex-wrap gap-2">
            <div className="h-8 w-28 animate-pulse rounded-lg bg-[#E4E2DD]/70 dark:bg-[#272522]" />
            <div className="h-8 w-28 animate-pulse rounded-lg bg-[#E4E2DD]/70 dark:bg-[#272522]" />
          </div>
        </div>

        <div className="divide-y divide-[#F0EEE9] dark:divide-[#2E2C29]">
          {[1, 2, 3].map((row) => (
            <div key={row} className="flex items-start gap-3 py-4">
              <div className="mt-0.5 h-5 w-5 shrink-0 animate-pulse rounded bg-[#E4E2DD]/70 dark:bg-[#272522]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-11/12 max-w-md animate-pulse rounded bg-[#E4E2DD]/70 dark:bg-[#272522]" />
                <div className="h-3.5 w-3/5 max-w-xs animate-pulse rounded bg-[#E4E2DD]/70 dark:bg-[#272522]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
