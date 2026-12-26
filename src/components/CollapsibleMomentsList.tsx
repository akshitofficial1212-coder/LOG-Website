import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  FileText,
  Mic,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { JournalEntry, MediaKind } from '../types/log';
import { useLog } from '../context/LogContext';
import { dubClipWithSarvamDetailed, getDubErrorCopy } from '../lib/sarvam';

function emitAudioPlayback(playing: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('log-audio-playback', { detail: playing }));
}

function formatMomentDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const MomentAudioPlayer: React.FC<{ blob: Blob }> = ({ blob }) => {
  const { profile, pushToast, sarvamConfigured, sarvamStatusChecked } = useLog();
  const [url, setUrl] = useState('');
  const [dubbedBlob, setDubbedBlob] = useState<Blob | null>(null);
  const [dubbing, setDubbing] = useState(false);
  const [useDubbed, setUseDubbed] = useState(false);
  const [dubError, setDubError] = useState('');

  const activeBlob = useDubbed && dubbedBlob ? dubbedBlob : blob;

  useEffect(() => {
    const objectUrl = URL.createObjectURL(activeBlob);
    setUrl(objectUrl);
    return () => {
      emitAudioPlayback(false);
      URL.revokeObjectURL(objectUrl);
    };
  }, [activeBlob]);

  const handleDub = async () => {
    if (dubbing) return;
    if (dubbedBlob) {
      setDubError('');
      setUseDubbed((prev) => !prev);
      return;
    }
    if (sarvamStatusChecked && !sarvamConfigured) {
      const msg = 'Sarvam AI is not configured on this server, so dubbing is unavailable.';
      setDubError(msg);
      pushToast({ title: 'Could not dub this clip', subtitle: msg, tone: 'coral' });
      return;
    }
    setDubError('');
    setDubbing(true);
    try {
      const targetLang =
        profile.secondParentLanguageCode ||
        (profile.languageCode && profile.languageCode !== 'en-IN' ? 'en-IN' : 'hi-IN');
      const result = await dubClipWithSarvamDetailed(blob, targetLang);
      if (result.ok) {
        setDubbedBlob(result.blob);
        setUseDubbed(true);
      } else if (result.reason !== 'aborted') {
        const msg = getDubErrorCopy(result.error, result.reason);
        setDubError(msg);
        pushToast({ title: 'Could not dub this clip', subtitle: msg, tone: 'coral' });
      }
    } finally {
      setDubbing(false);
    }
  };

  if (!url) return null;

  return (
    <div className="rounded-xl bg-meadow-light/65 dark:bg-white/10 border border-meadow-green/25 px-3 py-2 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 font-playful text-[11px] font-bold text-meadow-green dark:text-[#77f0b6]">
        <div className="flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>{useDubbed && dubbedBlob ? 'Dubbed recording' : 'Voice recording'}</span>
        </div>
        <button
          type="button"
          onClick={() => void handleDub()}
          disabled={dubbing}
          className="px-2 py-0.5 rounded-full bg-meadow-green/15 hover:bg-meadow-green/25 text-meadow-green dark:text-[#77f0b6] text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
        >
          {dubbing ? 'Dubbing…' : dubbedBlob ? (useDubbed ? 'Original' : 'Dubbed') : 'Dub this clip'}
        </button>
      </div>
      {dubError && (
        <p role="alert" className="font-friendly text-[11px] font-semibold text-coral-joy leading-snug">
          {dubError}
        </p>
      )}
      <audio
        src={url}
        controls
        className="w-full h-8"
        onPlay={() => emitAudioPlayback(true)}
        onPause={() => emitAudioPlayback(false)}
        onEnded={() => emitAudioPlayback(false)}
      />
    </div>
  );
};

const MomentMediaThumb: React.FC<{ blob: Blob; kind: MediaKind }> = ({ blob, kind }) => {
  const [url, setUrl] = useState('');

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  if (!url) {
    return <div className="h-24 rounded-xl bg-surface-container animate-pulse" />;
  }

  if (kind === 'video') {
    return (
      <video
        src={url}
        controls
        playsInline
        className="w-full h-28 object-cover rounded-xl border border-outline-variant/80 bg-black/80"
      />
    );
  }

  return (
    <img
      src={url}
      alt="Saved moment attachment"
      className="w-full h-28 object-cover rounded-xl border border-outline-variant/80"
    />
  );
};

interface CollapsibleMomentsListProps {
  entries: JournalEntry[];
  onRemoveEntry: (id: string) => Promise<void>;
  onRecordMoment?: () => void;
  emptyText?: string;
}

export const CollapsibleMomentsList: React.FC<CollapsibleMomentsListProps> = ({
  entries,
  onRemoveEntry,
  onRecordMoment,
  emptyText = 'No recordings logged here yet. Record a voice memory, note, or photo anytime.',
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const toggleItem = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    if (confirmDeleteId === id) setConfirmDeleteId(null);
  };

  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-outline-variant bg-surface-lowest/75 p-3.5 flex flex-col gap-2.5 text-center">
        <p className="font-friendly text-xs text-on-surface-variant leading-relaxed">
          {emptyText}
        </p>
        {onRecordMoment && (
          <button
            type="button"
            onClick={onRecordMoment}
            className="min-h-[40px] px-4 rounded-xl bg-coral-joy text-[#FFFDF8] font-playful text-xs font-bold inline-flex items-center justify-center gap-1.5 self-center hover:opacity-95 cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Record a moment</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {entries.map((entry) => {
        const isOpen = Boolean(expandedIds[entry.id]);
        const isVoice = entry.format === 'voice' || Boolean(entry.audioBlob);
        const mediaCount = entry.mediaBlobs.length;
        const dateLabel = formatMomentDate(entry.createdAt);
        const previewText =
          entry.transcript.trim() ||
          (isVoice ? 'Saved voice keepsake' : mediaCount > 0 ? 'Saved media moment' : 'Family note');

        return (
          <div
            key={entry.id}
            className="rounded-xl bg-surface-lowest/95 dark:bg-[#1E293B]/90 border border-outline-variant/85 dark:border-white/15 overflow-hidden transition-colors"
          >
            <button
              type="button"
              onClick={() => toggleItem(entry.id)}
              aria-expanded={isOpen}
              className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-surface-low/70 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <span
                className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
                  isVoice
                    ? 'bg-coral-joy/15 text-coral-joy'
                    : mediaCount > 0
                      ? 'bg-sun-gold-light text-on-sun-gold'
                      : 'bg-meadow-light text-meadow-green'
                }`}
              >
                {isVoice ? (
                  <Mic className="w-4 h-4" />
                ) : mediaCount > 0 ? (
                  <Camera className="w-4 h-4" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-playful text-[11px] font-bold text-ink-black">
                    {isVoice ? 'Voice' : 'Note'}
                  </span>
                  {dateLabel && (
                    <span className="font-friendly text-[11px] font-semibold text-on-surface-variant">
                      · {dateLabel}
                    </span>
                  )}
                  {mediaCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-sun-gold-light/80 text-on-sun-gold font-friendly text-[10px] font-bold tabular-nums">
                      {mediaCount} {mediaCount === 1 ? 'attachment' : 'attachments'}
                    </span>
                  )}
                  {entry.verificationStatus === 'overridden' && (
                    <span className="px-1.5 py-0.5 rounded-md bg-coral-joy/15 text-coral-joy font-friendly text-[10px] font-bold">
                      Early Bloomer
                    </span>
                  )}
                  {entry.verificationStatus === 'unverified_note' && (
                    <span className="px-1.5 py-0.5 rounded-md bg-surface-container text-on-surface-variant font-friendly text-[10px] font-bold">
                      Family Note
                    </span>
                  )}
                  {entry.isSample && (
                    <span className="px-1.5 py-0.5 rounded-md bg-sun-gold-light/90 border border-sun-gold/50 text-on-sun-gold font-friendly text-[10px] font-bold">
                      Demo
                    </span>
                  )}
                </div>
                <p className="font-friendly text-xs text-on-surface-variant truncate mt-0.5">
                  {previewText}
                </p>
              </div>

              <span className="text-on-surface-variant shrink-0">
                {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {isOpen && (
              <div className="px-3 pb-3 pt-1 border-t border-outline-variant/60 flex flex-col gap-2.5">
                {entry.transcript.trim() && (
                  <p className="font-friendly text-xs sm:text-sm text-ink-black leading-relaxed whitespace-pre-wrap">
                    {entry.transcript}
                  </p>
                )}

                {entry.audioBlob && <MomentAudioPlayer blob={entry.audioBlob} />}

                {entry.mediaBlobs.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {entry.mediaBlobs.map((blob, idx) => (
                      <MomentMediaThumb
                        key={`${entry.id}-m-${idx}`}
                        blob={blob}
                        kind={entry.mediaTypes[idx] ?? 'image'}
                      />
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-friendly text-[10.5px] font-medium text-on-surface-variant/75">
                    {isVoice
                      ? entry.milestoneId
                        ? 'Dictate → Prism → 105B → Bulbul'
                        : 'Dictate → 105B → Bulbul'
                      : entry.milestoneId
                        ? '105B → Prism'
                        : '105B'}
                  </span>
                  <div className="flex items-center gap-2">
                  {confirmDeleteId === entry.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-surface-low text-ink-black font-friendly text-[11px] font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          void onRemoveEntry(entry.id);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg bg-coral-joy text-[#FFFDF8] font-playful text-[11px] font-bold cursor-pointer"
                      >
                        Confirm delete
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      className="min-h-[34px] px-2.5 rounded-lg text-on-surface-variant hover:text-coral-joy hover:bg-coral-joy/10 font-friendly text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {onRecordMoment && (
        <button
          type="button"
          onClick={onRecordMoment}
          className="mt-0.5 min-h-[40px] w-full px-3 rounded-xl bg-coral-joy/12 hover:bg-coral-joy/20 border border-coral-joy/30 text-coral-joy font-playful text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Record another moment</span>
        </button>
      )}
    </div>
  );
};
