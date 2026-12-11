import { useEffect, useState } from 'react';

const STATUS_STEPS = [
  'Listening & reading Hinglish context...',
  'Extracting tasks, deadlines & ₹ amounts...',
  'Drafting polite WhatsApp replies...',
] as const;

export function SkeletonDashboard() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    setStepIndex(0);
    const interval = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % STATUS_STEPS.length);
    }, 2000);

    return () => window.clearInterval(interval);
  }, []);

  return (
    <div
      aria-busy="true"
      aria-label="Extracting actions and drafting replies"
      className="space-y-5"
    >
      {/* Live Status Micro-Indicator */}
      <div className="flex justify-center sm:justify-start">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-2.5 rounded-full border border-emerald-200/80 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#0F172A] shadow-xs transition-colors duration-200 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#25D366] opacity-75 rose:bg-[#E11D48]" />
            <span className="relative inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-[#059669] dark:bg-[#10B981] rose:bg-[#E11D48]" />
          </span>
          <span className="transition-opacity duration-200">{STATUS_STEPS[stepIndex]}</span>
        </div>
      </div>

      {/* Top Row (2-Column Grid on Desktop: 60% Executive Summary + 40% Khata & UPI) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[3fr_2fr]">
        {/* Left Card: Executive Summary Skeleton */}
        <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-colors duration-200 sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white">
          <div
            aria-hidden="true"
            className="animate-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-slate-100/40 to-transparent dark:via-slate-800/20 rose:via-rose-100/40"
          />
          <div className="relative flex items-center justify-between gap-2">
            <div className="h-5 w-40 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-4 w-24 animate-pulse rounded-md bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          </div>

          {/* 3 Staggered Text Lines */}
          <div className="relative mt-4 space-y-2.5">
            <div className="h-3.5 w-full animate-pulse rounded bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          </div>

          {/* 2 Pill-Shaped Date Badge Placeholders */}
          <div className="relative mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-[#1E293B] rose:border-[#FECDD3]/60">
            <div className="h-7 w-40 animate-pulse rounded-full bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-7 w-36 animate-pulse rounded-full bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          </div>
        </div>

        {/* Right Card: Khata & UPI Skeleton */}
        <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-colors duration-200 sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white">
          <div
            aria-hidden="true"
            className="animate-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-slate-100/40 to-transparent dark:via-slate-800/20 rose:via-rose-100/40"
          />
          <div className="relative flex items-center justify-between gap-2">
            <div className="h-4 w-24 animate-pulse rounded-md bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-8 w-32 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          </div>

          {/* 2 Compact Split-Item Bars */}
          <div className="relative mt-5 space-y-3">
            <div className="h-12 w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          </div>
        </div>
      </div>

      {/* Middle Row: Action Board Skeleton */}
      <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-colors duration-200 sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white">
        <div
          aria-hidden="true"
          className="animate-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-slate-100/40 to-transparent dark:via-slate-800/20 rose:via-rose-100/40"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-[#1E293B] rose:border-[#FECDD3]/60">
          <div className="h-5 w-36 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          <div className="flex flex-wrap gap-2">
            <div className="h-8 w-32 animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-8 w-32 animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-8 w-24 animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          </div>
        </div>

        <div className="relative divide-y divide-slate-100 dark:divide-[#1E293B] rose:divide-[#FECDD3]/60">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="flex flex-1 items-start gap-3">
                <div className="mt-0.5 h-5 w-5 shrink-0 animate-pulse rounded-md bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-11/12 max-w-md animate-pulse rounded bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
                  <div className="h-3.5 w-3/5 max-w-xs animate-pulse rounded bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2 pl-8 sm:pl-0">
                <div className="h-6 w-16 animate-pulse rounded-full bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
                <div className="h-6 w-24 animate-pulse rounded-full bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Row: Reply Drafts Skeleton */}
      <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-colors duration-200 sm:p-6 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white">
        <div
          aria-hidden="true"
          className="animate-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-slate-100/40 to-transparent dark:via-slate-800/20 rose:via-rose-100/40"
        />
        <div className="relative h-5 w-40 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />

        <div className="relative mt-4 flex flex-wrap gap-2">
          <div className="h-9 w-32 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          <div className="h-9 w-32 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
        </div>

        <div className="relative mt-4 flex h-28 flex-col justify-between rounded-xl border border-slate-200/70 bg-slate-100/60 p-4 dark:border-[#1E293B] dark:bg-[#090D16]/60 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/70">
          <div className="space-y-2">
            <div className="h-3.5 w-5/6 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          </div>
          <div className="flex justify-end">
            <div className="h-8 w-36 animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800 rose:bg-rose-200/60" />
          </div>
        </div>
      </div>
    </div>
  );
}
