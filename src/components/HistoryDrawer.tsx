import { useEffect, useState } from 'react';
import {
  Clock,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Mic,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { RecentHistoryEntry, RecentHistoryMode } from '../types';
import { formatHistoryQuickSummary } from '../utils/historyStorage';

interface HistoryDrawerProps {
  isOpen: boolean;
  entries: RecentHistoryEntry[];
  onClose: () => void;
  onSelectEntry: (entry: RecentHistoryEntry) => void;
  onClearAll: () => void;
}

function getModeBadgeClasses(mode: RecentHistoryMode): string {
  switch (mode) {
    case 'Trip Group':
      return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/60 dark:text-sky-300 rose:border-rose-200 rose:bg-rose-50 rose:text-[#E11D48]';
    case 'Friends Gossip':
      return 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 dark:border-fuchsia-900/60 dark:bg-fuchsia-950/60 dark:text-fuchsia-300 rose:border-rose-200 rose:bg-rose-100/70 rose:text-[#E11D48]';
    case 'Family Group':
      return 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/60 dark:text-teal-300 rose:border-rose-200 rose:bg-rose-50 rose:text-[#E11D48]';
    case 'Vyapar / Order':
      return 'border-emerald-200 bg-emerald-50 text-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-[#10B981] rose:border-rose-200 rose:bg-rose-100/80 rose:text-[#E11D48]';
    case 'Office Group':
    case 'Office':
      return 'border-indigo-200 bg-indigo-50 text-[#4F46E5] dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300 rose:border-rose-200 rose:bg-rose-50 rose:text-[#E11D48]';
    case 'Khata & Splits':
      return 'border-amber-200 bg-amber-50 text-[#D97706] dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300 rose:border-amber-200 rose:bg-amber-50 rose:text-amber-700';
    case 'General':
    default:
      return 'border-[#E2E8F0] bg-slate-100/80 text-[#475569] dark:border-[#1E293B] dark:bg-slate-800/80 dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-rose-50/70 rose:text-[#645359]';
  }
}

export function HistoryDrawer({
  isOpen,
  entries,
  onClose,
  onSelectEntry,
  onClearAll,
}: HistoryDrawerProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true" aria-label="Recent History">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] transition-opacity"
      />

      {/* Slide-Over Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white shadow-2xl transition-colors duration-200 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white">
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 dark:border-[#1E293B] rose:border-[#FECDD3]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981] rose:bg-rose-100 rose:text-[#E11D48]">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                  Recent History
                </h2>
                <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#475569] tabular-nums dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-[#FFF1F2] rose:text-[#E11D48]">
                  {entries.length}/5
                </span>
              </div>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                Reload past results instantly with zero API usage
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close recent history"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359] rose:hover:bg-rose-50 rose:hover:text-[#1E1B1E] rose:focus-visible:outline-[#E11D48]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Privacy Banner */}
        <div className="border-b border-[#E2E8F0]/80 bg-[#F8FAFC] px-5 py-3 dark:border-[#1E293B] dark:bg-[#090D16]/70 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/70">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
            <Lock
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
              aria-hidden="true"
            />
            <span>Stored locally in your browser only — never uploaded to any server.</span>
          </p>
        </div>

        {/* Saved Items List / Empty State */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {entries.length === 0 ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC]/70 p-6 text-center dark:border-[#1E293B] dark:bg-[#090D16]/40 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/50">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#475569] shadow-2xs dark:bg-[#111827] dark:text-[#94A3B8] rose:bg-white rose:text-[#E11D48]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="max-w-xs text-xs leading-relaxed font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                No recent extractions yet. Your last 5 chats will appear here automatically.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {entries.map((entry) => {
                const SourceIcon =
                  entry.sourceType === 'voice'
                    ? Mic
                    : entry.sourceType === 'image'
                      ? ImageIcon
                      : MessageSquare;
                const quickSummary = formatHistoryQuickSummary(entry);

                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onSelectEntry(entry)}
                      className="group w-full cursor-pointer rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-3.5 text-left transition-all duration-150 hover:border-[#059669]/50 hover:bg-white hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#090D16]/70 dark:hover:border-[#10B981]/50 dark:hover:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/50 rose:hover:border-[#E11D48]/50 rose:hover:bg-white rose:focus-visible:outline-[#E11D48]"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getModeBadgeClasses(
                              entry.mode,
                            )}`}
                          >
                            <SourceIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{entry.mode}</span>
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#059669] opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#10B981] rose:text-[#E11D48]">
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Reload</span>
                        </span>
                      </div>

                      <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                        {entry.previewTitle}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                          {entry.createdAt}
                        </span>
                        <span className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono font-semibold text-[#0F172A] tabular-nums dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E]">
                          {quickSummary}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Drawer Footer: Clear All History with 1-Step Confirmation */}
        {entries.length > 0 && (
          <div className="border-t border-[#E2E8F0] bg-[#F8FAFC]/80 px-5 py-3.5 dark:border-[#1E293B] dark:bg-[#090D16]/70 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/70">
            {confirmClear ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  Remove all {entries.length} saved items?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[36px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Confirm Clear?</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-[#1E293B] dark:bg-[#111827] dark:text-rose-400 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/30 rose:border-[#FECDD3] rose:bg-white rose:text-[#E11D48] rose:hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear All History</span>
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
