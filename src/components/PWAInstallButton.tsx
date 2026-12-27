import React from 'react';
import { Download, Share, X } from 'lucide-react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { canInstall, showIOSInstructions, setShowIOSInstructions, triggerInstall } = usePWAInstall();
  const dialogRef = useDialogFocus<HTMLDivElement>(showIOSInstructions, () =>
    setShowIOSInstructions(false),
  );

  if (!canInstall) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => void triggerInstall()}
        className="min-h-[44px] px-3.5 py-1.5 rounded-full border border-meadow-green/45 bg-meadow-light/60 hover:bg-meadow-light font-friendly text-xs font-bold text-meadow-green inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install app</span>
      </button>

      {showIOSInstructions && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-ios-title"
          ref={dialogRef}
        >
          <div className="w-full max-w-sm rounded-3xl border border-outline-variant bg-cream-card p-5 shadow-2xl text-ink-black animate-sheet-enter sm:animate-pop-in">
            <div className="flex items-start justify-between gap-3">
              <h2 id="pwa-ios-title" className="font-storybook text-xl font-bold text-ink-black">
                Add LOG to your Home Screen
              </h2>
              <button
                type="button"
                onClick={() => setShowIOSInstructions(false)}
                aria-label="Close install instructions"
                className="min-w-[44px] min-h-[44px] rounded-xl text-on-surface-variant hover:bg-surface-container flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="mt-3 flex flex-col gap-2 font-friendly text-sm text-ink-black/90 list-decimal pl-5">
              <li>
                Tap the <Share className="inline w-4 h-4 mx-0.5 text-meadow-green" aria-hidden="true" />{' '}
                <strong>Share</strong> button in Safari’s bar.
              </li>
              <li>
                Scroll down and choose <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> so LOG opens fullscreen like a native app.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSInstructions(false)}
              className="mt-4 min-h-[44px] w-full rounded-2xl bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
