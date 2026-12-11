import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install Chat2Action app"
        className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50/90 px-3 py-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap shadow-2xs transition-colors duration-200 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-emerald-800/70 dark:bg-emerald-950/70 dark:text-[#10B981] dark:hover:bg-emerald-950 rose:border-rose-300 rose:bg-rose-100/80 rose:text-[#E11D48] rose:hover:bg-rose-100 rose:focus-visible:outline-[#E11D48]"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install Chat2Action on iOS"
          className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] whitespace-nowrap shadow-2xs transition-colors duration-200 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-slate-800 rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:bg-rose-50 rose:focus-visible:outline-[#E11D48]"
        >
          <Smartphone
            className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Install App</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install Chat2Action on iOS"
            className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3] rose:bg-white"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981] rose:bg-rose-100 rose:text-[#E11D48]">
                    <Share className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                    Install Chat2Action
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#475569] hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-slate-800 rose:text-[#645359] rose:hover:bg-rose-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                Tap <strong>Share</strong> &rarr; <strong>&lsquo;Add to Home Screen&rsquo;</strong> to install Chat2Action.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[38px] w-full cursor-pointer rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#047857] dark:bg-[#10B981] dark:text-slate-950 rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
