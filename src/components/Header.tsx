import { useEffect, useRef, useState } from 'react';
import { Check, History, Lock, Moon, Plus, Sun } from 'lucide-react';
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

const THEME_OPTIONS: Array<{
  id: AppTheme;
  label: string;
  swatchClass: string;
  Icon: typeof Sun;
}> = [
  {
    id: 'light',
    label: 'Warm Paper',
    swatchClass: 'bg-[#FAF9F6] border-[#E5E2DC]',
    Icon: Sun,
  },
  {
    id: 'dark',
    label: 'Charcoal Dark',
    swatchClass: 'bg-[#121214] border-[#3F3F46]',
    Icon: Moon,
  },
];

export function Header({
  theme,
  onSelectTheme,
  hasResult,
  onReset,
  onLogoClick,
  historyCount,
  onOpenHistory,
}: HeaderProps) {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!themeMenuOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setThemeMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [themeMenuOpen]);

  const activeThemeMeta = THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[0];
  const ActiveThemeIcon = activeThemeMeta.Icon;

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E2DC] bg-[#FAF9F6]/95 backdrop-blur-sm transition-colors duration-200 dark:border-[#27272A] dark:bg-[#121214]/95">
      <div className="mx-auto flex h-14 max-w-[780px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        {/* Left Side: Crisp SVG Mark + Brand Wordmark */}
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg py-1 pr-1 text-left transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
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

          <span className="font-display text-base leading-tight font-bold tracking-tight text-[#18181B] whitespace-nowrap dark:text-[#F4F4F5]">
            Chat<span className="text-[#15803D] dark:text-[#4ADE80]">2</span>Action
          </span>
        </button>

        {/* Right Side: Compact Utility Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span
            title="Chats and voice notes are processed ephemerally and never stored on a public server"
            className="hidden items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-[#57534E] whitespace-nowrap md:inline-flex dark:text-[#A1A1AA]"
          >
            <Lock className="h-3 w-3 shrink-0 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            <span>Zero-Storage</span>
          </span>

          {hasResult && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#15803D]/30 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#15803D] whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:gap-1.5 sm:px-3 dark:border-[#27272A] dark:bg-[#18181B] dark:text-[#4ADE80] dark:hover:bg-[#27272A]"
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
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B] whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#27272A] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:bg-[#27272A]"
          >
            <History
              className="h-3.5 w-3.5 shrink-0 text-[#57534E] dark:text-[#A1A1AA]"
              aria-hidden="true"
            />
            <span className="tabular-nums">History ({historyCount})</span>
          </button>

          {/* Theme Switcher */}
          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setThemeMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={themeMenuOpen}
              aria-label={`Change theme (current: ${activeThemeMeta.label})`}
              className="inline-flex min-h-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B] whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#27272A] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:bg-[#27272A]"
            >
              <ActiveThemeIcon
                className="h-3.5 w-3.5 shrink-0 text-[#57534E] dark:text-[#A1A1AA]"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{activeThemeMeta.label}</span>
            </button>

            {themeMenuOpen && (
              <div
                role="menu"
                aria-label="Theme options"
                className="absolute right-0 mt-1.5 w-44 origin-top-right rounded-[10px] border border-[#E5E2DC] bg-white p-1 shadow-[0_2px_8px_rgba(24,24,27,0.08)] dark:border-[#27272A] dark:bg-[#18181B]"
              >
                {THEME_OPTIONS.map((option) => {
                  const OptionIcon = option.Icon;
                  const selected = theme === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        onSelectTheme(option.id);
                        setThemeMenuOpen(false);
                      }}
                      className={`flex min-h-[36px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        selected
                          ? 'bg-[#FAF9F6] font-semibold text-[#15803D] dark:bg-[#27272A] dark:text-[#4ADE80]'
                          : 'text-[#18181B] hover:bg-[#FAF9F6] dark:text-[#F4F4F5] dark:hover:bg-[#27272A]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`h-3 w-3 shrink-0 rounded-full border ${option.swatchClass}`}
                        />
                        <OptionIcon className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                        <span>{option.label}</span>
                      </span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
