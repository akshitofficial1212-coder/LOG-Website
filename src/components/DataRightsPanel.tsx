import React, { useEffect, useState } from 'react';
import { Download, HardDrive, Trash2, X } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { getWeeklyFunnelSnapshot } from '../lib/localFunnel';

interface DataRightsPanelProps {
  open: boolean;
  onClose: () => void;
}

export const DataRightsPanel: React.FC<DataRightsPanelProps> = ({ open, onClose }) => {
  const { exportSummaryJson, resetAllLocalData, entries } = useLog();
  const dialogRef = useDialogFocus<HTMLDivElement>(open, onClose);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exportNote, setExportNote] = useState('');

  useEffect(() => {
    if (!open) {
      setConfirmDelete(false);
      setDeleting(false);
      setExportNote('');
    }
  }, [open]);

  if (!open) return null;

  const weekly = getWeeklyFunnelSnapshot();

  const handleDownloadJson = () => {
    const json = exportSummaryJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `log-journal-export-${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportNote('Downloaded JSON copy to your device.');
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await resetAllLocalData();
      setConfirmDelete(false);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-rights-title"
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
            <HardDrive className="w-5 h-5 text-meadow-green shrink-0" aria-hidden="true" />
            <h2 id="data-rights-title" className="font-friendly text-lg font-bold text-ink-black">
              Your Data
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close your data panel"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-low text-ink-black flex items-center justify-center hover:bg-surface-container cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain flex flex-col gap-5 font-friendly text-sm text-on-surface-variant leading-relaxed">
          <section className="flex flex-col gap-2">
            <h3 className="font-friendly text-base font-bold text-ink-black">
              What stays on your phone vs. what leaves
            </h3>
            <ul className="list-disc pl-5 flex flex-col gap-1.5">
              <li>
                <strong className="text-ink-black">Stays on this device:</strong> saved memories (
                <span className="tabular-nums">{entries.length}</span>), milestone progress,
                photos, voice clips, and Family Circle pages live in browser IndexedDB and local
                storage.
              </li>
              <li>
                <strong className="text-ink-black">Sent to Sarvam AI when you ask Jaya:</strong>{' '}
                command audio, your text, the open draft, and a small context block — parent name,
                child’s first name and age, and saved entry count — plus Jaya’s reply audio. Past
                memories are not sent automatically on every turn; the server only forwards a
                summary when a turn asks about the past. Routed through the server proxy; no API key
                in the browser.
              </li>
              <li>
                <strong className="text-ink-black">Letter &amp; Cowork:</strong> only receives
                the week’s moments when you tap to generate or export a letter — never on a
                background schedule.
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2 pt-3 border-t border-outline-variant">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-friendly text-base font-bold text-ink-black">
                This week on this device
              </h3>
              <span className="font-friendly text-xs font-semibold text-on-surface-variant tabular-nums">
                {weekly.weekKey}
              </span>
            </div>
            <p className="text-xs text-on-surface-variant">
              Local counters only — never uploaded or sent to any analytics service.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { label: 'App opens', value: weekly.appOpens },
                { label: 'Memories saved', value: weekly.memoriesSaved },
                { label: 'With photo', value: weekly.photosAttached },
                { label: 'Family voices', value: weekly.familyVoicesAdded },
                { label: 'Letters written', value: weekly.lettersWritten },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-outline-variant/80 bg-surface-low px-3 py-2 flex flex-col"
                >
                  <span className="font-friendly text-lg font-bold text-ink-black tabular-nums leading-tight">
                    {item.value}
                  </span>
                  <span className="font-friendly text-xs text-on-surface-variant">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-2.5 pt-3 border-t border-outline-variant">
            <h3 className="font-friendly text-base font-bold text-ink-black">Export a copy</h3>
            <p className="text-xs text-on-surface-variant">
              Download your child’s profile, milestone progress, and journal entries as a portable
              JSON file. Text and dates only — photos and voice clips stay in this browser.
            </p>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="min-h-[44px] px-4 rounded-xl bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download JSON</span>
            </button>
            {exportNote && (
              <p className="text-xs font-semibold text-meadow-green" role="status">
                {exportNote}
              </p>
            )}
          </section>

          <section className="flex flex-col gap-2.5 pt-3 border-t border-outline-variant">
            <h3 className="font-friendly text-base font-bold text-ink-black">Delete everything</h3>
            <p className="text-xs text-on-surface-variant">
              Permanently remove all saved memories, milestones, Family Circle pages, and gallery
              vault items stored on this device.
            </p>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] px-4 rounded-xl bg-coral-light text-coral-joy border border-coral-joy/35 font-friendly text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-joy focus-visible:ring-offset-2"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Delete everything on this device</span>
              </button>
            ) : (
              <div className="rounded-2xl border border-coral-joy/45 bg-coral-light/60 p-4 flex flex-col gap-3">
                <p className="text-xs font-bold text-ink-black">
                  This removes all local entries, milestones, and saved gallery copies permanently.
                  Continue?
                </p>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleConfirmDelete()}
                    className="min-h-[44px] px-4 rounded-xl bg-coral-joy text-on-coral-joy font-friendly text-xs sm:text-sm font-bold hover:opacity-95 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-joy focus-visible:ring-offset-2"
                  >
                    {deleting ? 'Deleting…' : 'Yes, delete everything'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] px-4 rounded-xl bg-surface-low border border-outline-variant text-ink-black font-friendly text-xs sm:text-sm font-bold hover:bg-surface-container cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
