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
        className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#15803D]/35 bg-white px-2.5 py-1 text-xs font-semibold text-[#15803D] whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#22C55E]"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Install App</span>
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
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E2DD] bg-white px-2.5 py-1 text-xs font-medium text-[#18181B] whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
        >
          <Smartphone
            className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]"
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Install App</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install Chat2Action on iOS"
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[10px] border border-[#E4E2DD] bg-white p-5 shadow-[0_4px_16px_rgba(24,24,27,0.12)] dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] text-[#15803D] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#22C55E]">
                    <Share className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-bold text-[#18181B] dark:text-[#F4F3EF]">
                    Install Chat2Action
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#57534E] hover:bg-[#FAF9F6] dark:text-[#A8A29E] dark:hover:bg-[#272522]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                Tap <strong>Share</strong> &rarr; <strong>&lsquo;Add to Home Screen&rsquo;</strong> to install Chat2Action.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[38px] w-full cursor-pointer rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534]"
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
