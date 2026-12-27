import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { CURRENT_CONSENT_POLICY_VERSION } from '../types/log';

interface PrivacyTermsModalProps {
  open: boolean;
  onClose: () => void;
  consentAt?: string;
  consentPolicyVersion?: string;
}

export const PrivacyTermsModal: React.FC<PrivacyTermsModalProps> = ({
  open,
  onClose,
  consentAt,
  consentPolicyVersion,
}) => {
  const dialogRef = useDialogFocus<HTMLDivElement>(open, onClose);

  if (!open) return null;

  const formattedConsentDate = (() => {
    if (!consentAt) return null;
    const d = new Date(consentAt);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 w-full h-full cursor-default bg-transparent border-0"
      />
      <div
        ref={dialogRef}
        className="relative w-full max-w-lg rounded-t-[28px] sm:rounded-2xl bg-cream-card border border-outline-variant shadow-xl overflow-hidden flex flex-col max-h-[88dvh] animate-sheet-enter sm:animate-pop-in focus:outline-none"
      >
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-meadow-green shrink-0" />
            <h2 id="privacy-modal-title" className="font-friendly text-lg font-bold text-ink-black">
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
            <h3 className="font-friendly text-base font-bold text-ink-black">
              What stays stored on this device
            </h3>
            <p>
              All saved journal entries, milestone progress, photos, videos, and saved voice memory
              clips are stored locally inside this browser’s IndexedDB database. There is no LOG
              cloud database, no ad network, no cookies, and no behavioural tracking or analytics.
            </p>
            <p>
              Your family profile (child name, date of birth, caregiver names), Jaya activity log,
              and voice-session history are stored unencrypted in this browser’s local storage, so
              anyone with access to this unlocked device can read them. You can export a JSON copy
              or clear all local data at any time from your Profile or History controls.
            </p>
          </section>

          <section className="flex flex-col gap-1.5">
            <h3 className="font-friendly text-base font-bold text-ink-black">
              What leaves your device during Jaya voice processing
            </h3>
            <p>
              Storage is local, but voice understanding is handled by{' '}
              <strong className="text-ink-black font-bold">Sarvam AI</strong> through LOG’s
              server-side proxy (so API keys never reach your browser). When you speak to Jaya, the
              following data is sent to Sarvam AI solely to respond:
            </p>
            <ul className="list-disc pl-5 flex flex-col gap-1">
              <li>Audio from your command (for speech-to-text transcription).</li>
              <li>
                The transcribed text, your active unsaved draft, parent name, child’s first name and
                age, saved entry count, and brief turn state.
              </li>
              <li>Photo filenames or folder names when you ask Jaya to look up a photo by name.</li>
              <li>Text that needs translation when you switch between supported Indian languages.</li>
              <li>Jaya’s short reply text (to generate spoken audio).</li>
            </ul>
            <p>
              Saved memories are not sent automatically on every turn; Jaya looks them up only when
              you ask about past moments. Actual photos and videos are never sent to language
              models. Command audio is not saved in your journal unless you explicitly record a
              voice memory.
            </p>
          </section>

          <section className="flex flex-col gap-1.5">
            <h3 className="font-friendly text-base font-bold text-ink-black">
              Parental consent &amp; notice record
            </h3>
            <p>
              A parent or lawful guardian must confirm consent during Family Setup before saving
              child details in LOG (notice version{' '}
              <span className="font-mono text-xs text-ink-black">
                {consentPolicyVersion || CURRENT_CONSENT_POLICY_VERSION}
              </span>
              ). You can revoke microphone permission in browser settings anytime, and clearing
              browser site data permanently removes saved entries.
            </p>
            {formattedConsentDate && (
              <p className="rounded-xl bg-meadow-green/10 border border-meadow-green/25 px-3.5 py-2 text-xs font-semibold text-ink-black">
                Consent recorded on this device: {formattedConsentDate} (v
                {consentPolicyVersion || CURRENT_CONSENT_POLICY_VERSION})
              </p>
            )}
          </section>

          <section className="flex flex-col gap-1.5">
            <h3 className="font-friendly text-base font-bold text-ink-black">
              Milestone guidance &amp; terms
            </h3>
            <p>
              Milestone windows and verification prompts use general developmental averages
              (CDC/AAP/ADA) to help catch typos or misheard voice notes. They never replace
              pediatric advice and never block genuine family moments.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
