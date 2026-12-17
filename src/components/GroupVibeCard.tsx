import { useState } from 'react';
import { Check, Download, Flame, Loader2 } from 'lucide-react';
import type { GroupVibeStats } from '../types';
import {
  buildGroupVibeWhatsAppShareUrl,
  exportGroupVibeCardPng,
  getDisplayBrandHost,
} from '../utils/groupVibeCard';

interface GroupVibeCardProps {
  stats?: GroupVibeStats | null;
  onShowToast?: (msg: string) => void;
}

export function GroupVibeCard({ stats, onShowToast }: GroupVibeCardProps) {
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [savedPng, setSavedPng] = useState(false);

  if (!stats || !Array.isArray(stats.mvp_awards) || stats.mvp_awards.length === 0) {
    return null;
  }

  const score = Math.max(1, Math.min(10, Math.round(stats.drama_score || 5)));
  const brandHost = getDisplayBrandHost();
  const whatsappUrl = buildGroupVibeWhatsAppShareUrl(stats);

  const handleDownloadPng = async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    try {
      await exportGroupVibeCardPng(stats, brandHost);
      setSavedPng(true);
      onShowToast?.('Story card PNG saved!');
      window.setTimeout(() => setSavedPng(false), 2400);
    } catch {
      onShowToast?.('Unable to export story card PNG. Please try again.');
    } finally {
      setIsExportingPng(false);
    }
  };

  return (
    <section
      id="group-vibe-roast"
      aria-label="Group Vibe and MVP Stats"
      className="no-print scroll-mt-20 scroll-mb-28 rounded-[10px] border border-[#2E2C29] bg-[#1E1D1B] p-5 text-[#F4F3EF] shadow-[0_1px_2px_rgba(24,24,27,0.08)] sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold tracking-wide text-[#A8A29E]">
            Friends Gossip Recap · Roast &amp; Drama Meter
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-white">
            Group Vibe &amp; MVP Stats
          </h2>
        </div>

        <div className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[13px] font-bold text-amber-200 tabular-nums whitespace-nowrap">
          <Flame className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          <span>🔥 Drama Level: {score}/10</span>
        </div>
      </div>

      {/* Visual 10-Step Drama Meter Gauge + Verdict */}
      <div className="mt-4 rounded-lg border border-[#2E2C29] bg-[#141413] p-4">
        <div
          role="meter"
          aria-label="Group Drama Meter"
          aria-valuemin={1}
          aria-valuemax={10}
          aria-valuenow={score}
          className="grid grid-cols-10 gap-1.5"
        >
          {Array.from({ length: 10 }, (_, idx) => {
            const filled = idx < score;
            const toneClass = !filled
              ? 'bg-[#272522]'
              : idx < 4
                ? 'bg-[#16A34A]'
                : idx < 7
                  ? 'bg-amber-400'
                  : 'bg-rose-500';
            return (
              <span
                key={idx}
                aria-hidden="true"
                className={`h-2 rounded-sm transition-colors ${toneClass}`}
              />
            );
          })}
        </div>

        <p className="mt-3 text-[15px] sm:text-base leading-[1.6] font-semibold text-white">
          &ldquo;{stats.drama_verdict}&rdquo;
        </p>
      </div>

      {/* 3-Card MVP Awards Grid */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {stats.mvp_awards.slice(0, 3).map((award, idx) => {
          const accentBorder =
            idx === 0
              ? 'border-emerald-600/40'
              : idx === 1
                ? 'border-rose-500/35'
                : 'border-amber-500/35';
          const titleColor =
            idx === 0
              ? 'text-[#22C55E]'
              : idx === 1
                ? 'text-rose-300'
                : 'text-amber-300';

          return (
            <article
              key={`${award.title}-${idx}`}
              className={`flex flex-col justify-between rounded-lg border ${accentBorder} bg-[#141413] p-3.5`}
            >
              <div>
                <p className={`text-[13px] font-bold ${titleColor}`}>{award.title}</p>
                <p className="mt-1.5 text-[15px] sm:text-base font-extrabold tracking-tight text-white">
                  {award.winner || 'Mystery Member'}
                </p>
                <p className="mt-1 text-[15px] leading-[1.55] text-[#A8A29E]">{award.reason}</p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Footer: Viral Watermark + Share & Download Actions */}
      <div className="mt-5 flex flex-col gap-3 border-t border-[#2E2C29] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-mono text-[13px] text-[#A8A29E]">
          Analyzed by Chat2Action · {brandHost}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-4 w-4 shrink-0"
              aria-hidden="true"
            >
              <path d="M12.03 2C6.51 2 2.02 6.49 2.02 12c0 1.93.55 3.81 1.59 5.44L2 22l4.69-1.55A9.94 9.94 0 0012.03 22c5.52 0 10-4.49 10-10S17.55 2 12.03 2zm5.82 14.12c-.25.7-1.45 1.33-2.01 1.41-.51.08-1.15.11-1.86-.12-.44-.14-.99-.32-1.7-.63-2.99-1.29-4.94-4.32-5.09-4.52-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.38.79-.38h.57c.18 0 .43-.07.67.51.25.6.84 2.05.91 2.2.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.05 1.14 1.01 2.1 1.33 2.4 1.48.3.15.48.13.66-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.08.13.08.73-.17 1.43z" />
            </svg>
            <span>Share Roast to WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            disabled={isExportingPng}
            className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#3F3F46] bg-[#272522] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:border-[#52525B] hover:bg-[#3F3F46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
          >
            {isExportingPng ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Rendering PNG...</span>
              </>
            ) : savedPng ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
                <span>Saved Story Card!</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Download Story Card (.png)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
