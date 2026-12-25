import React, { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface PrivacyTermsModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyTermsModal: React.FC<PrivacyTermsModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy policy and terms"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-[28px] sm:rounded-2xl bg-cream-card border border-outline-variant shadow-xl overflow-hidden flex flex-col max-h-[88dvh] animate-sheet-enter sm:animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-meadow-green shrink-0" />
            <h2 className="font-playful text-lg font-bold text-ink-black">
              Privacy &amp; Terms
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy details"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-low text-ink-black flex items-center justify-center hover:bg-surface-container cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain flex flex-col gap-5 font-friendly text-sm text-on-surface-variant leading-relaxed">
          <section className="flex flex-col gap-1.5">
            <h3 className="font-playful text-base font-bold text-ink-black">
              Your child’s memories stay on this device
            </h3>
            <p>
              All journal entries, milestone progress, photos, and saved voice clips live strictly
              on this device inside your browser’s IndexedDB database, and your family profile stays
              in local storage. There is no cloud database, ad network, or tracking account.
            </p>
          </section>

          <section className="flex flex-col gap-1.5">
            <h3 className="font-playful text-base font-bold text-ink-black">
              Microphone &amp; Jaya voice processing
            </h3>
            <p>
              Jaya only listens after you unlock the microphone inside LOG. When you speak a text
              command, audio is used solely for transcription and discarded, never saved as an audio
              attachment. Audio is stored locally only when you explicitly ask for a voice memory.
              Photos and videos stay strictly on your device and are never sent to language models.
            </p>
            <p>
              You can revoke microphone permission in your browser settings at any time, and you
              can always type entries directly.
            </p>
          </section>

          <section className="flex flex-col gap-1.5">
            <h3 className="font-playful text-base font-bold text-ink-black">
              Milestone guidance &amp; terms
            </h3>
            <p>
              Milestone windows and verification prompts are based on general developmental
              averages (CDC/AAP/ADA) to help catch typos or misheard voice notes. They never
              replace pediatric advice and never block genuine family moments. Clearing browser site
              data removes saved entries permanently.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
