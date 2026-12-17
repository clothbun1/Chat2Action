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
import { AccessibleDialog } from './AccessibleDialog';

interface HistoryDrawerProps {
  isOpen: boolean;
  entries: RecentHistoryEntry[];
  onClose: () => void;
  onSelectEntry: (entry: RecentHistoryEntry) => void;
  onClearAll: () => void;
  onDeleteAllLocalData?: () => void | Promise<void>;
}

function getModeTagClasses(mode: RecentHistoryMode): string {
  switch (mode) {
    case 'Vyapar / Order':
    case 'Khata & Splits':
      return 'border-[#15803D]/25 bg-[#FAF9F6] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#22C55E]';
    default:
      return 'border-[#E4E2DD] bg-[#FAF9F6] text-[#57534E] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#A8A29E]';
  }
}

export function HistoryDrawer({
  isOpen,
  entries,
  onClose,
  onSelectEntry,
  onClearAll,
  onDeleteAllLocalData,
}: HistoryDrawerProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmWipeDevice, setConfirmWipeDevice] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
      setConfirmWipeDevice(false);
    }
  }, [isOpen]);

  return (
    <AccessibleDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Recent History"
      overlayClassName="no-print fixed inset-0 z-[60] flex justify-end bg-black/45 backdrop-blur-[2px]"
      panelClassName="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E4E2DD] bg-white shadow-[0_4px_24px_rgba(24,24,27,0.12)] transition-colors duration-200 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#E4E2DD] px-5 py-4 dark:border-[#2E2C29]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#22C55E]">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#18181B] dark:text-[#F4F3EF]">
                Recent History
              </h2>
              <span className="rounded-md border border-[#E4E2DD] bg-[#FAF9F6] px-2 py-0.5 font-mono text-[13px] font-semibold text-[#57534E] tabular-nums dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#A8A29E]">
                {entries.length}/5
              </span>
            </div>
            <p className="text-[13px] text-[#57534E] dark:text-[#A8A29E]">
              Reload past results instantly with zero API usage
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close recent history"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E4E2DD] bg-white text-[#57534E] transition-colors hover:bg-[#FAF9F6] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#F4F3EF]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="border-b border-[#E4E2DD] bg-[#FAF9F6] px-5 py-3 dark:border-[#2E2C29] dark:bg-[#141413]">
        <p className="flex items-start gap-2 text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
          <span>Stored locally in your browser only — never uploaded to any server.</span>
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {entries.length === 0 ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-[10px] border border-dashed border-[#E4E2DD] bg-[#FAF9F6] p-6 text-center dark:border-[#2E2C29] dark:bg-[#141413]">
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E2DD] bg-white text-[#57534E] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="max-w-xs text-[15px] leading-relaxed font-medium text-[#57534E] dark:text-[#A8A29E]">
              No recent extractions yet. Your last 5 chats will appear here automatically.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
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
                    className="group w-full cursor-pointer rounded-[10px] border border-[#E4E2DD] bg-[#FAF9F6] p-3.5 text-left transition-colors hover:border-[#15803D]/60 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#141413] dark:hover:border-[#22C55E]/50 dark:hover:bg-[#272522]"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[13px] font-semibold ${getModeTagClasses(
                          entry.mode,
                        )}`}
                      >
                        <SourceIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{entry.mode}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#15803D] opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#22C55E]">
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reload</span>
                      </span>
                    </div>

                    <p className="truncate text-[15px] font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                      {entry.previewTitle}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span className="font-mono text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                        {entry.createdAt}
                      </span>
                      <span className="rounded-md border border-[#E4E2DD] bg-white px-2 py-0.5 font-mono font-semibold text-[#18181B] tabular-nums dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]">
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

      <div className="space-y-2 border-t border-[#E4E2DD] bg-[#FAF9F6] px-5 py-3.5 dark:border-[#2E2C29] dark:bg-[#141413]">
        {entries.length > 0 && (
          confirmClear ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-red-700 dark:text-red-300">
                Remove all {entries.length} saved items?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[36px] cursor-pointer rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#991B1B]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Confirm Clear?</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setConfirmWipeDevice(false);
                setConfirmClear(true);
              }}
              className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E4E2DD] bg-white px-4 py-2 text-xs font-semibold text-red-600 transition-colors hover:border-red-200 hover:bg-red-50 dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear All History</span>
            </button>
          )
        )}

        {onDeleteAllLocalData && (
          confirmWipeDevice ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-red-700 dark:text-red-300">
                Wipe history, theme &amp; cached share files?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmWipeDevice(false)}
                  className="min-h-[36px] cursor-pointer rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void onDeleteAllLocalData();
                    setConfirmWipeDevice(false);
                    onClose();
                  }}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#991B1B]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Wipe Device Data</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setConfirmClear(false);
                setConfirmWipeDevice(true);
              }}
              className="inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 text-[11px] font-medium text-[#57534E] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-[#A8A29E] dark:hover:border-red-900/60 dark:hover:bg-red-950/30 dark:hover:text-red-300"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Delete All Local Browser Data</span>
            </button>
          )
        )}
      </div>
    </AccessibleDialog>
  );
}
