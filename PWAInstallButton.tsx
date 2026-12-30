import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-violet-600 font-medium text-white transition-colors hover:bg-violet-500 ${
          compact ? 'min-h-[38px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm'
        }`}
      >
        <Download className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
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
          className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-violet-300/35 bg-violet-600/15 font-medium text-violet-800 dark:text-violet-100 transition-colors hover:bg-violet-600/25 ${
            compact ? 'min-h-[38px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm'
          }`}
        >
          <Share className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm rounded-2xl border border-violet-300/20 bg-white p-5 text-[#11162C] shadow-2xl dark:bg-[#101733] dark:text-white">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-semibold">Install NIHAN AI on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 ml-5 list-decimal space-y-2 text-sm text-[#4E567A] dark:text-[#c9d2ec]">
                <li>Tap the <strong>Share</strong> button in Safari.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch NIHAN AI like an app.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-violet-600 text-sm font-medium text-white hover:bg-violet-500"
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
