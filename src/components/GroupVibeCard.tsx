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
      className="scroll-mt-20 scroll-mb-28 rounded-2xl bg-gradient-to-br from-rose-500/80 via-amber-400/75 to-[#25D366]/80 p-[1.5px] shadow-md"
    >
      <div className="rounded-[15px] bg-gradient-to-br from-[#090D16] via-[#111827] to-[#1A1021] p-5 text-slate-100 sm:p-6">
        {/* Header Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-rose-300">
              Friends Gossip Recap · Roast &amp; Drama Meter
            </p>
            <h2 className="mt-0.5 text-lg font-bold tracking-tight text-white">
              Group Vibe &amp; MVP Stats
            </h2>
          </div>

          <div className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-200 tabular-nums whitespace-nowrap">
            <Flame className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span>🔥 Drama Level: {score}/10</span>
          </div>
        </div>

        {/* Visual 10-Step Drama Meter Gauge + Verdict */}
        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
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
                ? 'bg-slate-700/50'
                : idx < 4
                  ? 'bg-[#25D366]'
                  : idx < 7
                    ? 'bg-amber-400'
                    : 'bg-rose-500';
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className={`h-2.5 rounded-full transition-colors ${toneClass}`}
                />
              );
            })}
          </div>

          <p className="mt-3 text-sm leading-relaxed font-semibold text-white">
            &ldquo;{stats.drama_verdict}&rdquo;
          </p>
        </div>

        {/* 3-Card MVP Awards Grid */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {stats.mvp_awards.slice(0, 3).map((award, idx) => {
            const accentBorder =
              idx === 0
                ? 'border-emerald-500/35'
                : idx === 1
                  ? 'border-rose-500/35'
                  : 'border-amber-400/35';
            const titleColor =
              idx === 0
                ? 'text-[#34D399]'
                : idx === 1
                  ? 'text-rose-300'
                  : 'text-amber-300';

            return (
              <article
                key={`${award.title}-${idx}`}
                className={`flex flex-col justify-between rounded-xl border ${accentBorder} bg-white/[0.04] p-3.5`}
              >
                <div>
                  <p className={`text-xs font-bold ${titleColor}`}>{award.title}</p>
                  <p className="mt-1.5 text-sm font-extrabold tracking-tight text-white">
                    {award.winner || 'Mystery Member'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">{award.reason}</p>
                </div>
              </article>
            );
          })}
        </div>

        {/* Footer: Viral Watermark + Share & Download Actions */}
        <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[11px] text-slate-400">
            Analyzed by Chat2Action · {brandHost}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-slate-950 whitespace-nowrap shadow-xs transition-colors hover:bg-[#1EBE5D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-3.5 w-3.5 shrink-0"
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
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:border-amber-300/60 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-60"
            >
              {isExportingPng ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Rendering PNG...</span>
                </>
              ) : savedPng ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#34D399]" aria-hidden="true" />
                  <span>Saved Story Card!</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Download Story Card (.png)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
