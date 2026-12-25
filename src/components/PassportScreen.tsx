import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Mic,
  Pause,
  Play,
  Radio,
  Trash2,
  X,
} from 'lucide-react';
import { useLog } from '../context/LogContext';
import { getMilestoneById } from '../data/milestones';
import type { JournalEntry, MediaKind } from '../types/log';

function formatDateStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatTimeStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Compact pocket-sized radio player for voice memories */
const PocketRadioPlayer: React.FC<{
  blob: Blob;
  entryId: string;
  activeId: string | null;
  onActivate: (id: string | null) => void;
}> = ({ blob, entryId, activeId, onActivate }) => {
  const [url, setUrl] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  useEffect(() => {
    if (activeId !== entryId && playing && audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
    }
  }, [activeId, entryId, playing]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
      onActivate(null);
    } else {
      onActivate(entryId);
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="mt-3 max-w-xs rounded-2xl bg-[#24324E] text-[#FAF7F0] p-3 border-2 border-[#1A2438] shadow-sm flex items-center gap-3">
      {url && (
        <audio
          ref={audioRef}
          src={url}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onDurationChange={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            setCurrentTime(t);
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onEnded={() => {
            setPlaying(false);
            setCurrentTime(0);
            onActivate(null);
          }}
        />
      )}

      {/* Tactile Play Dial */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice memory' : 'Play voice memory'}
        className="w-11 h-11 rounded-full bg-sun-gold text-on-sun-gold flex items-center justify-center shrink-0 shadow-xs hover:opacity-95 transition-transform duration-150 cursor-pointer"
      >
        {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      {/* Miniature Radio Speaker & Dial Display */}
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 text-xs font-playful text-[#F4CE54]">
          <span className="inline-flex items-center gap-1">
            <Radio className="w-3.5 h-3.5" />
            <span>Voice Memory</span>
          </span>
          <span className="tabular-nums text-[#FAF7F0]/80">
            {formatDuration(currentTime)} / {formatDuration(duration)}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={currentTime}
          aria-label="Seek voice memory"
          onChange={(e) => {
            const v = Number(e.target.value);
            if (audioRef.current) audioRef.current.currentTime = v;
            setCurrentTime(v);
          }}
          className="w-full h-1.5 accent-sun-gold cursor-pointer"
        />

        {/* Mini Grille Slits */}
        <div className="flex items-center gap-1" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <span
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                playing && (i / 8) * 100 <= progress ? 'bg-[#F4CE54]' : 'bg-[#FFFDF8]/20'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

/** Postage-stamp-sized photo/video thumbnail */
const StampThumbnail: React.FC<{
  blob: Blob;
  kind: MediaKind;
  tiltClass: string;
  onClick: () => void;
}> = ({ blob, kind, tiltClass, onClick }) => {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={kind === 'video' ? 'View saved video stamp' : 'View saved photo stamp'}
      className={`group shrink-0 snap-start bg-cream-card p-1.5 border-2 border-dashed border-outline-variant shadow-xs transition-transform duration-150 hover-scale cursor-pointer ${tiltClass}`}
    >
      <div className="w-16 h-16 sm:w-20 sm:h-20 overflow-hidden bg-surface-container">
        {url && (kind === 'video' ? (
          <video src={url} className="w-full h-full object-cover" muted playsInline />
        ) : (
          <img
            src={url}
            alt="Passport photo stamp"
            className="w-full h-full object-cover"
          />
        ))}
      </div>
    </button>
  );
};

const TILT_CLASSES = ['-rotate-2', 'rotate-1', '-rotate-1'];

export const PassportScreen: React.FC = () => {
  const {
    profile,
    entries,
    progressMap,
    availableYears,
    removeEntry,
    setScreen,
  } = useLog();

  const [selectedYear, setSelectedYear] = useState<number>(
    availableYears[0] ?? new Date().getFullYear(),
  );
  const [activeRadioId, setActiveRadioId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ blob: Blob; kind: MediaKind; caption: string } | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState('');

  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(selectedYear)) {
      setSelectedYear(availableYears[0]);
    }
  }, [availableYears, selectedYear]);

  useEffect(() => {
    if (!lightbox) {
      setLightboxUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(lightbox.blob);
    setLightboxUrl(objectUrl);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      URL.revokeObjectURL(objectUrl);
    };
  }, [lightbox]);

  const yearEntries = useMemo(
    () =>
      entries
        .filter((e) => e.year === selectedYear)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [entries, selectedYear],
  );

  const textCount = yearEntries.filter((e) => e.format === 'text').length;
  const voiceCount = yearEntries.filter((e) => e.format === 'voice').length;
  const stampCount = yearEntries.reduce((sum, e) => sum + e.mediaBlobs.length, 0);
  const unlockedThisYear = Object.values(progressMap).filter(
    (p) => new Date(p.achievedAt).getFullYear() === selectedYear,
  ).length;

  const childLabel = profile.childName.trim() || 'Little One';

  const renderEntryCard = (entry: JournalEntry) => {
    const milestone = getMilestoneById(entry.milestoneId);
    return (
      <article
        key={entry.id}
        className="rounded-2xl bg-cream-card/84 backdrop-blur-md border border-outline-variant/80 p-4 sm:p-5 flex flex-col gap-2 shadow-sm"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-x-2.5 gap-y-1 flex-wrap text-xs font-semibold text-on-surface-variant">
            <span className="font-playful text-meadow-green">
              {entry.format === 'voice' ? 'Voice memory' : 'Text note'}
            </span>
            <span className="tabular-nums">
              {formatDateStamp(entry.createdAt)}, {formatTimeStamp(entry.createdAt)}
            </span>
            {milestone && (
              <span className="text-coral-joy">Quest {milestone.code}</span>
            )}
            {entry.verificationStatus === 'unverified_note' && (
              <span className="text-on-sun-gold">Special note</span>
            )}
            {entry.verificationStatus === 'overridden' && (
              <span className="text-on-sun-gold">Verified override</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => void removeEntry(entry.id)}
            aria-label="Delete memory"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl text-on-surface-variant hover:text-coral-joy hover:bg-coral-light/60 flex items-center justify-center cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <p className="font-friendly text-sm sm:text-base text-ink-black leading-relaxed">
          {entry.transcript}
        </p>

        {/* Pocket-sized Radio Player for voice entries */}
        {entry.format === 'voice' && entry.audioBlob && (
          <PocketRadioPlayer
            blob={entry.audioBlob}
            entryId={entry.id}
            activeId={activeRadioId}
            onActivate={setActiveRadioId}
          />
        )}

        {/* Stamp-sized Photo/Video Strip */}
        {entry.mediaBlobs.length > 0 && (
          <div className="flex items-center gap-3 overflow-x-auto touch-pan-y snap-x snap-mandatory pt-2 pb-1">
            {entry.mediaBlobs.map((blob, idx) => (
              <StampThumbnail
                key={`${entry.id}-s-${idx}`}
                blob={blob}
                kind={entry.mediaTypes[idx] ?? 'image'}
                tiltClass={TILT_CLASSES[idx % TILT_CLASSES.length]}
                onClick={() => setLightbox({ blob, kind: entry.mediaTypes[idx] ?? 'image', caption: entry.transcript })}
              />
            ))}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-[100dvh]">
      {/* Open space showcasing the full-screen animated cartoon garden */}
      <header className="px-4 sm:px-8 pt-[max(1.5rem,env(safe-area-inset-top))] pb-2">
        <div className="max-w-5xl mx-auto flex flex-col gap-4">
          <div className="h-24 sm:h-36" aria-hidden="true" />

          {/* Yearly Wrapped Tabs (instant peer switching) */}
          <div className="flex items-center gap-2 overflow-x-auto touch-pan-y pb-0.5" role="tablist" aria-label="Passport years">
            {availableYears.map((yr) => {
              const active = yr === selectedYear;
              return (
                <button
                  key={yr}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedYear(yr)}
                  className={`chip-tactile min-h-[44px] px-4 rounded-2xl font-playful text-xs font-semibold tabular-nums transition-none cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#23396D] text-[#F4CE54]'
                      : 'bg-surface-low text-on-surface-variant hover:text-ink-black'
                  }`}
                >
                  {yr} Wrapped
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-12">
        <div className="max-w-5xl mx-auto flex flex-col gap-6">
          {/* Tactile Passport Cover / Wrapped Summary Banner */}
          <section className="rounded-3xl bg-[#23396D] text-[#FAF7F0] p-6 sm:p-7 shadow-md border border-[#1A2B54] flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="flex flex-col gap-1.5">
              <p className="font-playful text-xs sm:text-sm font-bold text-[#F4CE54]">
                LOG Passport, {selectedYear} Edition
              </p>
              <h2 className="font-storybook text-3xl sm:text-4xl font-bold text-[#F4CE54]">
                {yearEntries.length}{' '}
                <span className="text-[#FAF7F0] text-2xl sm:text-3xl font-semibold">
                  {yearEntries.length === 1 ? 'recorded moment' : 'recorded moments'}
                </span>
              </h2>
              <p className="font-friendly text-sm text-[#FAF7F0]/80 mt-1 tabular-nums">
                {textCount} text notes, {voiceCount} voice memories, {stampCount} photo stamps, {unlockedThisYear} quests completed
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setScreen('capture')}
                className="min-h-[44px] px-4 rounded-xl bg-coral-joy text-[#FFFDF8] font-playful text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
              >
                <Mic className="w-4 h-4" />
                <span>Record moment</span>
              </button>
              <div className="border border-[#F4CE54]/45 rounded-2xl px-4 py-2.5 text-center shrink-0">
                <p className="font-playful text-xs font-bold text-[#F4CE54]">
                  Saved Locally
                </p>
                <p className="font-storybook text-lg font-bold text-[#FAF7F0] tabular-nums">
                  {selectedYear}
                </p>
              </div>
            </div>
          </section>

          {/* Chronological Wrapped Entries */}
          {yearEntries.length === 0 ? (
            <section className="rounded-3xl overflow-hidden bg-cream-card/84 backdrop-blur-md border border-dashed border-outline-variant text-center flex flex-col items-center shadow-md">
              <div className="w-full h-44 sm:h-52 relative overflow-hidden">
                <img
                  src="/src/assets/images/milestone_wooden_tower_1798099825391.jpg"
                  alt="Wooden milestone blocks in a sunny room"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-cream-card via-transparent to-transparent" />
              </div>
              <div className="px-6 pb-9 -mt-3 relative z-10 flex flex-col items-center gap-2.5">
                <p className="font-playful text-lg font-bold text-ink-black">
                  No moments saved in {selectedYear} yet
                </p>
                <p className="font-friendly text-sm text-on-surface-variant max-w-md">
                  Every text note, pocket voice recording, and photo stamp you capture with Jaya lands cleanly inside this yearly wrapped passport.
                </p>
                <button
                  type="button"
                  onClick={() => setScreen('capture')}
                  className="mt-2 min-h-[44px] px-5 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  <span>Start capturing with Jaya</span>
                </button>
              </div>
            </section>
          ) : (
            <section className="flex flex-col gap-3.5" aria-label={`Saved moments from ${selectedYear}`}>
              {yearEntries.map(renderEntryCard)}
            </section>
          )}
        </div>
      </main>

      {/* Fullscreen Stamp Lightbox */}
      {lightbox && lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-black/85 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Stamp photo viewer"
          onClick={() => setLightbox(null)}
        >
          <div
            className="animate-pop-in relative max-w-3xl max-h-[90dvh] overscroll-contain rounded-2xl overflow-hidden bg-ink-black"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Close viewer"
              className="absolute top-3 right-3 z-10 min-w-[44px] min-h-[44px] rounded-full bg-black/60 text-[#FFFDF8] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {lightbox.kind === 'video' ? (
              <video src={lightboxUrl} controls autoPlay className="max-h-[78dvh] w-auto object-contain" />
            ) : (
              <img src={lightboxUrl} alt={lightbox.caption} className="max-h-[78dvh] w-auto object-contain" />
            )}
            <p className="px-4 py-3 text-sm font-friendly text-cream-paper">{lightbox.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
};
