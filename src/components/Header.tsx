import { History, Lock, Moon, Plus, Sun } from 'lucide-react';
import type { AppTheme } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
  hasResult: boolean;
  onReset: () => void;
  onLogoClick: () => void;
  historyCount: number;
  onOpenHistory: () => void;
}

export function Header({
  theme,
  onSelectTheme,
  hasResult,
  onReset,
  onLogoClick,
  historyCount,
  onOpenHistory,
}: HeaderProps) {
  const isDark = theme === 'dark';

  return (
    <header className="no-print sticky top-0 z-30 h-14 border-b border-[#E4E2DD] bg-[#FAF9F6]/90 backdrop-blur-md transition-colors duration-200 dark:border-[#2E2C29] dark:bg-[#141413]/90">
      <div className="mx-auto flex h-full max-w-[780px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        {/* Left Side: Crisp SVG Mark + Brand Wordmark */}
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex min-w-0 shrink-0 cursor-pointer items-center gap-2 rounded-lg py-1 pr-1 text-left transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:gap-2.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#15803D] text-white">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-4.5 w-4.5 text-white"
              aria-hidden="true"
            >
              <path
                d="M19.5 11.2V13.4C19.5 16.5 16.9 19 13.7 19H7.6L3.8 20.6L4.9 16.9C4.1 15.9 3.7 14.7 3.7 13.4V10.4C3.7 7.3 6.3 4.8 9.5 4.8H12.4"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8.3 10.7V13.3M11.4 9.1V14.9M14.5 10.5V13.5"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M14.7 5.2L16.9 7.4L21.1 3.2"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>

          <span className="font-display text-base leading-tight font-bold tracking-tight text-[#18181B] whitespace-nowrap dark:text-[#F4F3EF]">
            Chat<span className="text-[#15803D] dark:text-[#22C55E]">2</span>Action
          </span>
        </button>

        {/* Right Side: Compact Privacy Badge + Utility Controls + Sun/Moon Toggle */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <span
            title="Chats and voice notes are processed ephemerally in memory and never stored on any server"
            className="hidden items-center gap-1.5 rounded-md border border-[#E4E2DD] bg-[#F4F3EF] px-2.5 py-1 text-xs font-medium text-[#57534E] whitespace-nowrap md:inline-flex dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#A8A29E]"
          >
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
            <span>100% Ephemeral</span>
          </span>

          {hasResult && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#15803D]/30 bg-white px-2 py-1 text-xs font-semibold text-[#15803D] whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:gap-1.5 sm:px-3 sm:text-[13px] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#22C55E] dark:hover:bg-[#272522]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New Chat</span>
            </button>
          )}

          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={`Open recent history (${historyCount} saved)`}
            className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#E4E2DD] bg-white px-2 py-1 text-xs font-medium text-[#18181B] whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:gap-1.5 sm:px-2.5 sm:text-[13px] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
          >
            <History
              className="h-3.5 w-3.5 shrink-0 text-[#57534E] dark:text-[#A8A29E]"
              aria-hidden="true"
            />
            <span className="tabular-nums">History ({historyCount})</span>
          </button>

          {/* Direct Sun/Moon Theme Toggle */}
          <button
            type="button"
            onClick={() => onSelectTheme(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Switch to light mode (Warm Paper)' : 'Switch to dark mode (Warm Charcoal)'}
            title={isDark ? 'Switch to Warm Paper (Light)' : 'Switch to Warm Charcoal (Dark)'}
            aria-pressed={isDark}
            className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E4E2DD] bg-white text-[#57534E] shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-[#F4F3EF] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#F4F3EF]"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

