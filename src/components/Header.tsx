import { useEffect, useRef, useState } from 'react';
import { Check, History, Lock, Moon, Palette, Plus, Sun } from 'lucide-react';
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
    label: 'Crisp Light',
    swatchClass: 'bg-[#F8FAFC] border-slate-300',
    Icon: Sun,
  },
  {
    id: 'dark',
    label: 'Midnight Dark',
    swatchClass: 'bg-[#090D16] border-slate-600',
    Icon: Moon,
  },
  {
    id: 'rose',
    label: 'Soft Rose',
    swatchClass: 'bg-[#FB7185] border-rose-400',
    Icon: Palette,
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

  const activeThemeMeta = THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[2];
  const ActiveThemeIcon = activeThemeMeta.Icon;

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/85 backdrop-blur-md transition-colors duration-200 dark:border-[#1E293B] dark:bg-slate-900/85 rose:border-[#FECDD3] rose:bg-white/90">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
        {/* Left Side: Clickable Custom SVG Emblem + Brand Wordmark */}
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex shrink-0 cursor-pointer items-center gap-2 rounded-xl py-1 pr-1 text-left transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] sm:gap-3 sm:pr-2 rose:focus-visible:outline-[#E11D48]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-sm shadow-emerald-500/20 transition-transform duration-150 group-hover:scale-[1.03] sm:h-10 sm:w-10">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-white"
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

          <span className="flex flex-col">
            <span className="font-display text-base leading-tight font-bold tracking-tight text-[#0F172A] whitespace-nowrap sm:text-lg dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              Chat
              <span className="text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">2</span>
              Action
            </span>
            <span className="hidden text-[11px] leading-tight font-medium text-[#475569] sm:block dark:text-[#94A3B8] rose:text-[#645359]">
              WhatsApp &amp; Voice Note Engine
            </span>
          </span>
        </button>

        {/* Right Side: Compact Utility Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {/* Privacy / Client-Side Trust Pill (Desktop) */}
          <span
            title="Chats and voice notes are processed ephemerally and never stored on a public server"
            className="hidden items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-slate-50/90 px-3 py-1.5 text-[11px] font-medium text-[#475569] whitespace-nowrap transition-colors duration-200 md:inline-flex dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white/90 rose:text-[#645359]"
          >
            <Lock
              className="h-3 w-3 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
              aria-hidden="true"
            />
            <span>Zero-Storage · Private</span>
          </span>

          {/* New Chat / Reset Action Button (visible when results exist) */}
          {hasResult && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap shadow-2xs transition-colors duration-200 hover:bg-emerald-100/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] sm:gap-1.5 sm:px-3 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-[#10B981] dark:hover:bg-emerald-950 rose:border-rose-300 rose:bg-rose-100/70 rose:text-[#E11D48] rose:hover:bg-rose-100"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New Chat</span>
            </button>
          )}

          {/* In-App PWA Install Pill (visible when installable or on iOS Safari) */}
          <PWAInstallButton />

          {/* Recent History Button */}
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={`Open recent history (${historyCount} saved)`}
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] whitespace-nowrap shadow-2xs transition-colors duration-200 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50 rose:focus-visible:outline-[#E11D48]"
          >
            <History
              className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
              aria-hidden="true"
            />
            <span>History ({historyCount})</span>
          </button>

          {/* 3-Way Theme Selector Button + Popover */}
          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setThemeMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={themeMenuOpen}
              aria-label={`Change theme (current: ${activeThemeMeta.label})`}
              className="inline-flex min-h-[38px] min-w-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] whitespace-nowrap shadow-2xs transition-colors duration-200 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50 rose:focus-visible:outline-[#E11D48]"
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-full border ${activeThemeMeta.swatchClass}`}
              />
              <ActiveThemeIcon
                className="h-3.5 w-3.5 shrink-0 text-[#475569] dark:text-[#10B981] rose:text-[#E11D48]"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{activeThemeMeta.label}</span>
            </button>

            {themeMenuOpen && (
              <div
                role="menu"
                aria-label="Theme options"
                className="absolute right-0 mt-2 w-48 origin-top-right rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg transition-colors duration-200 dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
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
                      className={`flex min-h-[36px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                        selected
                          ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981] rose:bg-rose-100/80 rose:text-[#E11D48]'
                          : 'text-[#0F172A] hover:bg-slate-100 dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:text-[#1E1B1E] rose:hover:bg-rose-50'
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
