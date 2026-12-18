import { useEffect, useRef, useState } from 'react';
import { Check, Download, Loader2, Share2 } from 'lucide-react';
import type { GroupVibeMvpAward, GroupVibeStats } from '../types';
import {
  canShareCardImageFiles,
  downloadCardElementAsPng,
  shareCardElementAsPng,
} from '../utils/exportCardImage';
import { buildGroupVibeWhatsAppShareUrl } from '../utils/groupVibeCard';

interface GroupVibeCardProps {
  stats?: GroupVibeStats | null;
  onShowToast?: (msg: string) => void;
}

function getEditorialDateLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
      .format(new Date())
      .toUpperCase();
  } catch {
    return 'TODAY';
  }
}

function normalizeDramaScore100(rawScore: number): number {
  if (!Number.isFinite(rawScore) || rawScore <= 0) return 50;
  if (rawScore <= 10) {
    return Math.min(100, Math.max(10, Math.round(rawScore * 10)));
  }
  return Math.min(100, Math.max(1, Math.round(rawScore)));
}

function pickEditorialHighlights(awards: GroupVibeMvpAward[]): {
  mvp: GroupVibeMvpAward;
  cancelPick: GroupVibeMvpAward;
  extraNote: GroupVibeMvpAward | null;
} {
  const cancelIdx = awards.findIndex((a) =>
    /cancel|flake|drop|excuse|plan|bail/i.test(`${a.title} ${a.reason}`),
  );
  const mvpIdx = awards.findIndex((_, idx) => idx !== cancelIdx);

  const mvp = awards[mvpIdx >= 0 ? mvpIdx : 0] ?? {
    title: 'MVP of the Week',
    winner: 'Group Star',
    reason: 'Carried the entire chat thread single-handedly.',
  };

  const resolvedCancelIdx =
    cancelIdx >= 0 && cancelIdx !== (mvpIdx >= 0 ? mvpIdx : 0)
      ? cancelIdx
      : awards.length > 1
        ? 1
        : 0;

  const cancelPick = awards[resolvedCancelIdx] ?? {
    title: 'Most Likely to Cancel',
    winner: 'Mystery Member',
    reason: 'Will say "kal pakka" until the trip is already over.',
  };

  const usedIndices = new Set([mvpIdx >= 0 ? mvpIdx : 0, resolvedCancelIdx]);
  const extraIdx = awards.findIndex((_, idx) => !usedIndices.has(idx));

  return {
    mvp,
    cancelPick,
    extraNote: extraIdx >= 0 ? awards[extraIdx] : null,
  };
}

interface GazetteRoastSurfaceProps {
  stats: GroupVibeStats;
  dateLabel: string;
  fixedExportWidth?: boolean;
}

function GazetteRoastSurface({
  stats,
  dateLabel,
  fixedExportWidth = false,
}: GazetteRoastSurfaceProps) {
  const dramaScore100 = normalizeDramaScore100(stats.drama_score);
  const { mvp, cancelPick, extraNote } = pickEditorialHighlights(stats.mvp_awards);

  return (
    <div
      style={fixedExportWidth ? { width: '420px' } : undefined}
      className={`${
        fixedExportWidth ? 'w-[420px]' : 'mx-auto w-full max-w-[420px]'
      } border border-[#18181B] bg-[#FAF9F6] p-[3px] text-[#18181B] shadow-[0_2px_10px_rgba(24,24,27,0.06)]`}
    >
      <div className="border border-[#D6D3CD] bg-[#FAF9F6] px-5 py-5 text-[#18181B]">
        {/* Newspaper Masthead */}
        <header className="text-center">
          <p className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#57534E] uppercase">
            GROUP EDITION · {dateLabel}
          </p>
          <h3 className="mt-1 font-serif text-[26px] font-black tracking-tight text-[#18181B] uppercase leading-tight">
            THE GROUP GAZETTE
          </h3>
          <div className="mt-2.5 space-y-[2px]">
            <div className="border-t-2 border-[#18181B]" />
            <div className="border-t border-[#18181B]" />
          </div>
        </header>

        {/* Drama Meter */}
        <section className="mt-4 border-b border-[#D6D3CD] pb-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-[11px] font-bold tracking-[0.14em] text-[#57534E] uppercase">
              DRAMA METER
            </span>
            <span className="font-mono text-[22px] font-extrabold text-[#18181B] tabular-nums">
              {dramaScore100} <span className="text-[13px] font-semibold text-[#57534E]">/ 100</span>
            </span>
          </div>

          <div
            role="meter"
            aria-label="Group Drama Meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={dramaScore100}
            className="mt-2 h-3 w-full overflow-hidden border border-[#18181B] bg-[#EFECE6] p-[2px]"
          >
            <div
              style={{ width: `${dramaScore100}%` }}
              className="h-full bg-[#18181B]"
            />
          </div>
        </section>

        {/* Two-Column Editorial Highlights */}
        <section className="mt-4 grid grid-cols-2 divide-x divide-[#D6D3CD] border-b border-[#D6D3CD] pb-4">
          <div className="pr-3">
            <p className="font-mono text-[10px] font-bold tracking-wider text-[#15803D] uppercase">
              MVP of the Week
            </p>
            <p className="mt-1 text-[16px] font-extrabold tracking-tight text-[#18181B]">
              {mvp.winner || 'Group Star'}
            </p>
            <p className="mt-1 text-[12px] leading-[1.45] text-[#44403C]">{mvp.reason}</p>
          </div>

          <div className="pl-3">
            <p className="font-mono text-[10px] font-bold tracking-wider text-[#991B1B] uppercase">
              Most Likely to Cancel
            </p>
            <p className="mt-1 text-[16px] font-extrabold tracking-tight text-[#18181B]">
              {cancelPick.winner || 'Mystery Member'}
            </p>
            <p className="mt-1 text-[12px] leading-[1.45] text-[#44403C]">
              {cancelPick.reason}
            </p>
          </div>
        </section>

        {extraNote && (
          <p className="mt-2.5 border-b border-[#ECEAE4] pb-2.5 text-[11px] leading-snug text-[#57534E]">
            <span className="font-semibold text-[#18181B]">{extraNote.title}:</span>{' '}
            <span className="font-semibold">{extraNote.winner}</span> — {extraNote.reason}
          </p>
        )}

        {/* Top Unhinged Quote */}
        <section className="mt-4">
          <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-[#57534E] uppercase">
            TOP UNHINGED QUOTE
          </p>
          <blockquote className="mt-2 border-l-2 border-[#18181B] pl-3.5">
            <p className="font-serif text-[17px] leading-[1.45] font-semibold italic text-[#18181B]">
              &ldquo;{stats.drama_verdict}&rdquo;
            </p>
            <footer className="mt-1.5 font-mono text-[11px] text-[#57534E]">
              — Verified Group Chat Verdict
            </footer>
          </blockquote>
        </section>

        {/* Subtle Viral Watermark */}
        <footer className="mt-5 border-t border-[#D6D3CD] pt-2.5 text-center">
          <p className="font-mono text-[10px] font-medium tracking-wide text-[#57534E]">
            chat2action • generated locally from your group chat
          </p>
        </footer>
      </div>
    </div>
  );
}

export function GroupVibeCard({ stats, onShowToast }: GroupVibeCardProps) {
  const [exportState, setExportState] = useState<'idle' | 'downloading' | 'sharing'>('idle');
  const [savedPng, setSavedPng] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const exportSurfaceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCanNativeShare(canShareCardImageFiles());
  }, []);

  if (!stats || !Array.isArray(stats.mvp_awards) || stats.mvp_awards.length === 0) {
    return null;
  }

  const dateLabel = getEditorialDateLabel();
  const whatsappUrl = buildGroupVibeWhatsAppShareUrl(stats);
  const isBusy = exportState !== 'idle';

  const handleDownloadPng = async () => {
    if (isBusy || !exportSurfaceRef.current) return;
    setExportState('downloading');
    try {
      await downloadCardElementAsPng(exportSurfaceRef.current, 'chat2action-roast-card.png', {
        backgroundColor: '#FAF9F6',
        width: 420,
      });
      setSavedPng(true);
      onShowToast?.('Roast Card PNG downloaded!');
      window.setTimeout(() => setSavedPng(false), 2400);
    } catch {
      onShowToast?.('Unable to export Roast Card PNG. Please try again.');
    } finally {
      setExportState('idle');
    }
  };

  const handleSharePng = async () => {
    if (isBusy || !exportSurfaceRef.current) return;
    setExportState('sharing');
    try {
      const outcome = await shareCardElementAsPng(
        exportSurfaceRef.current,
        'chat2action-roast-card.png',
        'Chat2Action Summary',
        { backgroundColor: '#FAF9F6', width: 420 },
      );
      if (outcome === 'shared') {
        onShowToast?.('Roast Card shared!');
      } else if (outcome === 'fallback_downloaded') {
        onShowToast?.('Roast Card PNG downloaded — share directly on WhatsApp!');
      }
    } catch {
      onShowToast?.('Unable to share Roast Card image. Please try again.');
    } finally {
      setExportState('idle');
    }
  };

  return (
    <section
      id="group-vibe-roast"
      aria-label="Group Vibe and MVP Stats"
      className="no-print scroll-mt-20 scroll-mb-28 rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors duration-200 sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
    >
      {/* Section Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3.5 dark:border-[#2E2C29]">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A8A29E]">
            Friends Gossip Recap · Printable Edition
          </p>
          <h2 className="mt-0.5 text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]">
            Group Vibe &amp; Roast Card
          </h2>
        </div>
      </div>

      {/* Live Responsive Newspaper Preview (Always light newsprint inside) */}
      <GazetteRoastSurface stats={stats} dateLabel={dateLabel} />

      {/* Dedicated Fixed-420px Offscreen Capture Surface for Deterministic Mobile/Dark-Mode PNG Export */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 -left-[9999px] opacity-100"
      >
        <div ref={exportSurfaceRef} className="w-[420px]">
          <GazetteRoastSurface stats={stats} dateLabel={dateLabel} fixedExportWidth />
        </div>
      </div>

      {/* Export & Share Actions (Excluded from PNG capture via data-no-export) */}
      <div
        data-no-export="true"
        className="mt-5 flex flex-wrap items-center justify-center gap-2.5 border-t border-[#ECEAE4] pt-4 dark:border-[#2E2C29]"
      >
        <button
          type="button"
          onClick={() => void handleDownloadPng()}
          disabled={isBusy}
          className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[#18181B] bg-[#18181B] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#27272A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18181B] disabled:opacity-60 dark:border-[#F4F3EF] dark:bg-[#F4F3EF] dark:text-[#18181B] dark:hover:bg-[#E4E2DD]"
        >
          {exportState === 'downloading' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
              <span>Rendering PNG...</span>
            </>
          ) : savedPng ? (
            <>
              <Check className="h-4 w-4 shrink-0 text-[#22C55E] dark:text-[#15803D]" aria-hidden="true" />
              <span>Saved Roast Card!</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download Roast Card (PNG)</span>
            </>
          )}
        </button>

        {canNativeShare && (
          <button
            type="button"
            onClick={() => void handleSharePng()}
            disabled={isBusy}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[#15803D]/30 bg-[#ECFDF3] px-4 py-2 text-sm font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:bg-[#DCFCE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:opacity-60 dark:border-[#22C55E]/40 dark:bg-[#14532D]/40 dark:text-[#22C55E]"
          >
            {exportState === 'sharing' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Rendering PNG...</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Share Image</span>
              </>
            )}
          </button>
        )}

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[8px] bg-[#15803D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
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
      </div>
    </section>
  );
}
