import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Volume2 } from 'lucide-react';
import type { PassportVoiceClip } from '../../lib/passportMetrics';
import { speakWithJaya } from '../../lib/sarvam';
import type { FamilyProfile, MilestoneProgress } from '../../types/log';
import {
  BarcodeGraphic,
  BookshelfIcon,
  DotMatrixKeepsakeBox,
  DotMatrixMascotLogo,
  GrowingNextSeal,
  KeepsakeAudioStamp,
  LeatherGrainOverlay,
  MorningSunPostmark,
  VerticalDotLogStamp,
  YearSealedStamp,
} from './PassportArt';
import {
  SpineStitches,
  SpreadEyebrow,
  type SpreadCommonProps,
} from './PassportSpreadsA';

function formatSecs(s: number): string {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Interactive Pocket Radio Player streaming real IndexedDB voice audioBlob clips.
 * Replaces native <input type="range"> with a custom data-no-swipe pointer scrubber
 * safe inside CSS scale() and guards passive wake mic via onPlaybackChange.
 */
const PocketRadioPlayer: React.FC<{
  clips: PassportVoiceClip[];
  onPlaybackChange: (playing: boolean) => void;
  onAudioError: (message: string) => void;
}> = ({ clips, onPlaybackChange, onAudioError }) => {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  const safeIdx = clips.length > 0 ? idx % clips.length : 0;
  const activeClip = clips[safeIdx] ?? null;

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    onPlaybackChange(false);

    if (!activeClip) {
      setAudioUrl('');
      return;
    }
    const url = URL.createObjectURL(activeClip.audioBlob);
    setAudioUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [activeClip, onPlaybackChange]);

  useEffect(() => {
    return () => {
      onPlaybackChange(false);
    };
  }, [onPlaybackChange]);

  const togglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el || !activeClip) return;

    if (playing) {
      el.pause();
      setPlaying(false);
      onPlaybackChange(false);
      return;
    }

    onPlaybackChange(true);
    try {
      await el.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
      onPlaybackChange(false);
      onAudioError('Audio clip format not supported in this browser.');
    }
  };

  const seekByClientX = (clientX: number) => {
    const el = audioRef.current;
    const bar = barRef.current;
    if (!el || !bar || !Number.isFinite(duration) || duration <= 0) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const nextTime = ratio * duration;
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  if (!activeClip) {
    return (
      <div className="rounded-xl bg-[#272622] border border-white/10 p-3.5 text-[#f6f2ea]/80">
        <div className="bp-font-mono text-[11px] tracking-[0.14em] text-[#77f0b6] uppercase">
          POCKET RADIO · NO CLIPS YET
        </div>
        <p className="bp-font-sans text-[11px] mt-1 leading-snug">
          Record a voice memory with Jaya to listen to your child&apos;s giggles and words right here.
        </p>
      </div>
    );
  }

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    // The stage ignores clicks inside [data-no-swipe], so no stopPropagation here.
    <div
      data-no-swipe="true"
      className="rounded-xl bg-[#272622] border border-[#77f0b6]/30 p-3.5 text-[#f6f2ea] shadow-md"
    >
      {audioUrl && (
        // eslint-disable-next-line jsx-a11y/media-has-caption -- user-recorded voice note; the transcript is shown on the page
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
          onEnded={() => {
            setPlaying(false);
            setCurrentTime(0);
            onPlaybackChange(false);
          }}
          onError={() => {
            setPlaying(false);
            onPlaybackChange(false);
            onAudioError('Audio clip format not supported in this browser.');
          }}
        />
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="bp-font-mono text-[13px] tracking-[0.1em] text-[#77f0b6] uppercase">
            TRACK {safeIdx + 1}/{clips.length} · {activeClip.dateLabel}
          </div>
          <div className="bp-font-sans text-[13px] font-bold truncate mt-0.5">
            {activeClip.title}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIdx((prev) => (prev - 1 + clips.length) % clips.length);
            }}
            disabled={clips.length <= 1}
            aria-label="Previous voice clip"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause voice clip' : 'Play voice clip'}
            className="w-8 h-8 rounded-full bg-[#77f0b6] text-[#17281e] flex items-center justify-center cursor-pointer shadow-xs"
          >
            {playing ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIdx((prev) => (prev + 1) % clips.length);
            }}
            disabled={clips.length <= 1}
            aria-label="Next voice clip"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Custom pointer scrubber safe under CSS scale() */}
      <div className="mt-2.5 flex items-center gap-2">
        <div
          ref={barRef}
          data-no-swipe="true"
          role="slider"
          aria-label="Audio playback progress"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onPointerDown={(e) => {
            e.stopPropagation();
            seekByClientX(e.clientX);
          }}
          className="flex-1 h-2 rounded-full bg-white/15 overflow-hidden cursor-pointer relative"
        >
          <div
            className="h-full bg-[#77f0b6] rounded-full transition-[width] duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="bp-font-mono text-[11px] text-white/75 tabular-nums shrink-0">
          {formatSecs(currentTime)} / {formatSecs(duration)}
        </span>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------
   SPREAD 04 — TEETH & FIRSTS
------------------------------------------------------------------- */
export const Spread04Left: React.FC<
  SpreadCommonProps & { progressMap: Record<string, MilestoneProgress> }
> = ({ stats, theme, progressMap }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]' : 'border-[#1B6B42]';

  // Collect logged tooth IDs up through selectedYear for compact upper/lower arch visual
  const loggedIds = React.useMemo(() => {
    const set = new Set<string>();
    for (const p of Object.values(progressMap)) {
      const y = new Date(p.achievedAt).getFullYear();
      if (!Number.isFinite(y) || y <= stats.selectedYear) {
        for (const tid of p.loggedToothIds ?? []) set.add(tid);
      }
    }
    return set;
  }, [progressMap, stats.selectedYear]);

  const upperTeeth = ['t-18', 't-9', 't-13', 't-5', 't-3', 't-4', 't-6', 't-14', 't-10', 't-19'];
  const lowerTeeth = ['t-17', 't-11', 't-15', 't-7', 't-1', 't-2', 't-8', 't-16', 't-12', 't-20'];

  return (
    <div
      className={`relative w-full h-full bg-[#f4da58] rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_-24px_0_32px_-18px_rgba(88,68,8,0.24)]`}
    >
      <div className="relative h-full p-7 flex flex-col justify-between">
        <SpreadEyebrow num="04" label="TEETH & FIRSTS" />

        <div>
          <div className="bp-font-display text-[112px] leading-[0.88] text-[#1a1917] tabular-nums select-none">
            {stats.voicesAndWordsCount}
          </div>
          <p className="bp-font-serif text-[25px] leading-[1.2] text-[#1a1917] mt-2 max-w-[340px]">
            voices &amp; first words treasured in {stats.selectedYear}.
          </p>
        </div>

        <div className="my-2">
          <BookshelfIcon />
        </div>

        {/* Live ADA Teeth Arch Count (X / 20) */}
        <div className="rounded-xl bg-[#FFFDF8]/90 border border-black/15 p-4 shadow-xs">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="bp-font-mono text-[11px] tracking-[0.14em] text-[#5c5952] uppercase">
                ADA PRIMARY TEETH ARCH
              </div>
              <div className="bp-font-serif text-[16px] font-semibold text-[#1c1b18]">
                Tiny smiles growing in
              </div>
            </div>
            <div className="bp-font-display text-[34px] leading-none text-[#1B6B42] tabular-nums">
              {stats.eruptedTeethCount}
              <span className="text-[18px] text-[#5c5952]">/20</span>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2">
            <div className="flex justify-between gap-1">
              {upperTeeth.map((tid) => {
                const active = loggedIds.has(tid);
                return (
                  <span
                    key={tid}
                    className={`flex-1 h-4 rounded-b-md border ${
                      active
                        ? 'bg-[#1B6B42] border-[#145333]'
                        : 'bg-[#ebe6dc] border-black/15'
                    }`}
                  />
                );
              })}
            </div>
            <div className="flex justify-between gap-1">
              {lowerTeeth.map((tid) => {
                const active = loggedIds.has(tid);
                return (
                  <span
                    key={tid}
                    className={`flex-1 h-4 rounded-t-md border ${
                      active
                        ? 'bg-[#C2410C] border-[#9A3412]'
                        : 'bg-[#ebe6dc] border-black/15'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <SpineStitches dark />
    </div>
  );
};

export const Spread04Right: React.FC<
  SpreadCommonProps & { onOpenMap?: () => void }
> = ({ stats, theme, printMode = false, onOpenMap }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]/90' : 'border-[#1B6B42]/90';
  const pins = stats.yearMilestoneTimeline;

  return (
    <div
      className={`relative w-full h-full bp-paper rounded-r-[14px] overflow-hidden border-r-[4px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]`}
    >
      <div className="relative h-full p-7 pr-11 flex flex-col">
        <div className="mt-3">
          <h2 className="bp-font-serif text-[30px] leading-tight text-[#1a1917]">
            Milestones along the way.
          </h2>
          <div className="bp-font-mono text-[13px] tracking-[0.08em] text-[#5c5952] mt-1.5 uppercase">
            WHEN {stats.childName.toUpperCase()} UNLOCKED EACH LEAP IN {stats.selectedYear}
          </div>
        </div>

        {/* Month header rule */}
        <div className="flex justify-between mt-6 pb-1.5 border-b border-black/15 bp-font-mono text-[11px] text-[#524f49]">
          {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m, i) => (
            <span key={i}>{m}</span>
          ))}
        </div>

        {/* Timeline Rows */}
        {pins.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <div className="rounded-xl border border-dashed border-black/20 bg-white/75 p-5 max-w-[280px]">
              <div className="bp-font-serif text-[18px] text-[#1c1b18]">
                No milestones dated in {stats.selectedYear} yet
              </div>
              <p className="bp-font-sans text-[13px] text-[#5c5952] mt-1.5 leading-relaxed">
                Complete a quest on the Quest Map or mention a first smile, word, or step to pin it here.
              </p>
              {!printMode && onOpenMap && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenMap();
                  }}
                  className="mt-3.5 min-h-[40px] px-4 rounded-full bg-[#1B6B42] hover:bg-[#145333] text-[#FFFDF8] bp-font-sans text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Quest Map
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-evenly py-2 relative">
            {pins.map((pin) => (
              <div key={pin.questId} className="relative h-[74px] flex items-center">
                <div
                  className="absolute right-0 h-[16px] rounded-full bg-[#f4da58]"
                  style={{ left: `${pin.startPct + 12}%` }}
                />
                <div
                  className="relative z-10 w-[108px] bg-white p-[4px] border border-dashed border-black/20 shadow-[0_6px_14px_rgba(20,20,18,0.14)]"
                  style={{ marginLeft: `${pin.startPct}%` }}
                >
                  <div
                    className="h-[42px] flex flex-col items-center justify-center relative rounded-[1px]"
                    style={{ backgroundColor: pin.color }}
                  >
                    <span className="absolute top-0.5 left-1 bp-font-mono text-[11px] text-[#1a1917]/80">
                      {pin.dateLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/80 bp-font-mono text-[11px] font-bold text-[#1c1b18] mt-1">
                      Q{pin.code}
                    </span>
                  </div>
                  <div className="text-center bp-font-sans text-[11px] font-bold text-[#1c1b18] pt-1 leading-tight truncate">
                    {pin.shortTitle}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <VerticalDotLogStamp className="absolute right-[18px] top-[76px]" />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------
   SPREAD 05 — FAMILY RHYTHM
------------------------------------------------------------------- */
export const Spread05Left: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]' : 'border-[#1B6B42]';
  const maxHourCount = Math.max(1, ...stats.hourHistogram);

  return (
    <div
      className={`relative w-full h-full bg-[#2F3E9E] rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_-24px_0_32px_-18px_rgba(20,22,78,0.35)]`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.12] pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 0.7px, transparent 0.7px)',
          backgroundSize: '21px 21px',
        }}
      />

      <div className="relative h-full p-7 flex flex-col">
        <SpreadEyebrow num="05" label="FAMILY RHYTHM" invert />

        <div className="mt-6">
          <div className="bp-font-serif text-[25px] leading-tight text-white">
            Most moments happen on
          </div>
          <div className="bp-font-display text-[50px] leading-[0.95] text-white mt-2">
            {stats.peakDayName}
          </div>
          <div className="bp-font-display text-[44px] leading-[0.95] text-[#F4CE54]">
            {stats.peakDayPart}.
          </div>
        </div>

        {/* Live 24-hour polar clock chart */}
        <div className="mt-auto mb-4 flex items-center justify-center">
          <div className="relative w-[276px] h-[276px] flex items-center justify-center">
            <svg viewBox="0 0 260 260" className="w-full h-full" aria-hidden="true">
              {/* Celestial icons at 12, 3, 6, 9 */}
              <path d="M126 14a8 8 0 1 0 9 11 6.5 6.5 0 0 1-9-11z" fill="#ffffff" />
              <g stroke="#ffffff" strokeWidth="1.4" transform="translate(232,123)">
                <path d="M2 10h16M5 10a5 5 0 0 1 10 0M10 1v3M4 3l2 2M16 3l-2 2" fill="none" />
              </g>
              <g stroke="#ffffff" strokeWidth="1.4" transform="translate(120,235)">
                <circle cx="10" cy="10" r="4" fill="#ffffff" />
                <path d="M10 1v3M10 16v3M1 10h3M16 10h3M3.5 3.5l2 2M14.5 14.5l2 2M16.5 3.5l-2 2M5.5 14.5l-2 2" />
              </g>
              <g stroke="#ffffff" strokeWidth="1.4" transform="translate(8,123)">
                <path d="M2 10h16M5 10a5 5 0 0 1 10 0M10 1v3M4 3l2 2M16 3l-2 2" fill="none" />
              </g>

              {stats.hourHistogram.map((count, i) => {
                const angleDeg = i * 15 - 90;
                const barLen = stats.totalEntries > 0 ? 10 + Math.round((count / maxHourCount) * 44) : 12;
                const isPeak =
                  stats.totalEntries > 0 &&
                  (i === stats.peakHourStart || i === (stats.peakHourStart + 1) % 24);
                return (
                  <g key={i} transform={`rotate(${angleDeg} 130 130)`}>
                    <rect
                      x={130 + 46}
                      y={130 - 5}
                      width={barLen}
                      height={10}
                      rx={1}
                      fill={isPeak ? '#F4CE54' : 'rgba(255,255,255,0.42)'}
                    />
                  </g>
                );
              })}

              <circle
                cx="130"
                cy="130"
                r="42"
                fill="none"
                stroke="rgba(255,255,255,0.48)"
                strokeWidth="1.1"
                strokeDasharray="4 4"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="bp-font-mono text-[11px] tracking-[0.14em] text-white/85 uppercase">
                PEAK WINDOW
              </span>
              <span className="bp-font-display text-[17px] leading-tight text-[#F4CE54] mt-1">
                {stats.peakWindowLabel}
              </span>
            </div>
          </div>
        </div>
      </div>
      <SpineStitches />
    </div>
  );
};

export const Spread05Right: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]/90' : 'border-[#1B6B42]/90';

  return (
    <div
      className={`relative w-full h-full bp-paper rounded-r-[14px] overflow-hidden border-r-[4px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]`}
    >
      <div className="relative h-full p-8 pr-11 flex flex-col">
        <div className="mt-3">
          <div className="bp-font-serif text-[28px] leading-none text-[#1a1917]">
            Your longest streak
          </div>
          <div className="bp-font-display text-[116px] leading-[0.88] text-[#1B6B42] mt-2 tabular-nums select-none">
            {stats.longestStreak.days}
          </div>
          <div className="bp-font-serif text-[26px] leading-none text-[#1a1917] mt-1">
            {stats.longestStreak.days === 1 ? 'day recorded.' : 'days in a row.'}
          </div>
        </div>

        {/* Crossed calendar tiles for longest streak */}
        <div className="mt-6">
          <div className="bp-font-mono text-[11px] tracking-[0.14em] text-[#55524c] uppercase mb-2">
            {stats.longestStreak.rangeLabel}
          </div>
          <div className="flex items-center gap-2 min-h-[38px]">
            {stats.longestStreak.tiles.map((t, idx) => (
              <div
                key={`${t.dayNum}-${idx}`}
                className="relative w-[36px] h-[36px] bg-[#f4da58] border border-black/20 flex items-center justify-center"
              >
                <span className="absolute top-[2px] left-[3px] bp-font-mono text-[11px] text-[#1a1917]/85 tabular-nums">
                  {t.dayNum}
                </span>
                <svg viewBox="0 0 28 28" className="w-5 h-5 mt-1" aria-hidden="true">
                  <path
                    d="M4 4L24 24M24 4L4 24"
                    stroke="#1B6B42"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            ))}
          </div>
        </div>

        {/* Minimal Morning-Sun Postmark top-right */}
        <div className="absolute right-[38px] top-[28px] w-[104px] h-[104px] rotate-[6deg] pointer-events-none">
          <MorningSunPostmark peakLabel={stats.peakWindowLabel} className="w-full h-full" />
        </div>

        {/* Weekly bar chart */}
        <div className="mt-auto mb-2">
          <div className="bp-font-mono text-[11px] tracking-[0.14em] text-[#55524c] uppercase mb-3">
            YOUR TYPICAL WEEK
          </div>
          <div className="flex items-end justify-between gap-2.5 h-[116px] border-b border-black/15 pb-1">
            {stats.weekdayBars.map((b) => (
              <div key={b.day} className="flex-1 flex flex-col items-center justify-end h-full">
                <div
                  className={`w-full rounded-t-[2px] transition-all ${
                    b.active ? 'bg-[#1B6B42]' : 'bg-[#a9ceb9]'
                  }`}
                  style={{ height: `${b.pct}%` }}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between gap-2.5 pt-1.5 bp-font-mono text-[11px] text-[#55524c]">
            {stats.weekdayBars.map((b) => (
              <span
                key={b.day}
                className={`flex-1 text-center ${
                  b.active ? 'text-[#1B6B42] font-bold' : ''
                }`}
              >
                {b.day}
              </span>
            ))}
          </div>
        </div>

        <VerticalDotLogStamp className="absolute right-[18px] top-[76px]" />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------
   SPREAD 06 — VOICE KEEPSAKE (Pocket Radio + Horizontal Quotes)
------------------------------------------------------------------- */
export const Spread06Left: React.FC<
  SpreadCommonProps & {
    profile: FamilyProfile;
    onPlaybackChange: (playing: boolean) => void;
    onAudioError: (message: string) => void;
  }
> = ({ stats, theme, profile, onPlaybackChange, onAudioError }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]' : 'border-[#1B6B42]';
  const [recapPlaying, setRecapPlaying] = useState(false);

  const handleRecapTts = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (recapPlaying) return;
    setRecapPlaying(true);
    try {
      await speakWithJaya(stats.recapSpokenSummary, profile.languageCode);
    } finally {
      setRecapPlaying(false);
    }
  };

  return (
    <div
      className={`relative w-full h-full bg-[#77f0b6] rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_-24px_0_32px_-18px_rgba(10,64,40,0.22)]`}
    >
      <div className="relative h-full p-6 flex flex-col justify-between">
        <SpreadEyebrow num="06" label="VOICE KEEPSAKE" />

        {/* Split-flap board */}
        <div className="rounded-[14px] bp-charcoal p-5 shadow-[0_14px_30px_rgba(10,36,24,0.28)] relative">
          <div className="flex items-center justify-between border-b border-[#77f0b6]/30 pb-2.5">
            <span className="bp-font-display text-[19px] leading-none text-[#77f0b6]">
              VOICE MEMORIES
            </span>
            <span className="bp-font-mono text-[11px] tracking-[0.12em] text-white/65 tabular-nums">
              IN {stats.selectedYear}
            </span>
          </div>

          <div className="flex items-center justify-center py-4">
            <div className="relative w-[132px] h-[142px] rounded-[12px] bg-[#2e2d29] shadow-[inset_0_2px_4px_rgba(255,255,255,0.08),0_12px_24px_rgba(0,0,0,0.45)] flex items-center justify-center overflow-hidden bp-split-flap-anim">
              <span className="bp-font-display text-[96px] leading-none text-[#f6f2ea] tabular-nums select-none">
                {stats.voiceClips.length}
              </span>
              <div className="absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 bg-[#161513] z-10" />
              <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-[5px] h-[14px] rounded-full bg-[#5c5a54] z-20" />
              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 w-[5px] h-[14px] rounded-full bg-[#5c5a54] z-20" />
            </div>
          </div>

          <div className="absolute -right-[14px] -top-[28px] w-[100px] h-[100px] rotate-[-6deg] pointer-events-none z-20">
            <KeepsakeAudioStamp className="w-full h-full" />
          </div>
        </div>

        {/* Live Pocket Radio Player */}
        <PocketRadioPlayer
          clips={stats.voiceClips}
          onPlaybackChange={onPlaybackChange}
          onAudioError={onAudioError}
        />

        {/* Hear Jaya's Recap TTS button */}
        <button
          type="button"
          onClick={handleRecapTts}
          className="w-full min-h-[42px] rounded-xl bg-[#17281e] hover:bg-[#213a2c] text-[#f6f2ea] px-4 flex items-center justify-center gap-2 bp-font-sans text-[12px] font-bold transition-colors cursor-pointer"
        >
          <Volume2 className={`w-4 h-4 text-[#77f0b6] ${recapPlaying ? 'animate-pulse' : ''}`} />
          <span>{recapPlaying ? 'Jaya is reading your recap…' : "Hear Jaya's Recap"}</span>
        </button>
      </div>
      <SpineStitches dark />
    </div>
  );
};

export const Spread06Right: React.FC<SpreadCommonProps> = ({
  stats,
  theme,
  printMode = false,
}) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]/90' : 'border-[#1B6B42]/90';
  const quote1 = stats.parentQuotes[0];
  const quote2 = stats.parentQuotes[1];

  return (
    <div
      className={`relative w-full h-full bp-charcoal rounded-r-[14px] ${
        printMode ? 'overflow-hidden' : ''
      } border-r-[4px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_22px_0_30px_-20px_rgba(0,0,0,0.45)]`}
    >
      {/* Top-right scalloped voice stamp */}
      <div
        className="absolute right-[44px] top-[34px] w-[108px] bg-[#1B6B42] p-2 shadow-[0_8px_18px_rgba(0,0,0,0.38)]"
        style={{
          outline: '3px dotted rgba(240,240,240,0.22)',
          outlineOffset: '-2px',
        }}
      >
        <div className="flex justify-between bp-font-mono text-[11px] text-white/90 mb-1">
          <span>{stats.voiceClips.length} CLIPS</span>
          <span>{String(stats.selectedYear).slice(-2)}</span>
        </div>
        <div className="w-full h-[64px] bg-[#12492d] flex flex-col items-center justify-center text-center px-1">
          <Volume2 className="w-5 h-5 text-[#F4CE54]" />
          <span className="bp-font-mono text-[11px] text-[#F4CE54] mt-1">KEEPSAKE</span>
        </div>
        <div className="flex items-end justify-between mt-1.5">
          <span className="bp-font-display text-[13px] leading-none text-white">
            VOICES
          </span>
          <span className="bp-font-mono text-[11px] text-white/75">{stats.selectedYear}</span>
        </div>
      </div>

      {/* Primary Gold-Rimmed ADMIT ONE Ticket with Horizontal Quote */}
      <div className="absolute left-[40px] top-[148px] w-[228px] h-[250px] rotate-[-4deg] bg-[#ebe6da] rounded-[6px] shadow-[0_18px_36px_rgba(0,0,0,0.52)] flex flex-col justify-between p-4 border-l-[6px] border-r-[6px] border-[#c8a33a] overflow-hidden">
        <span className="absolute -left-[12px] top-[56px] w-[14px] h-[14px] rounded-full bg-[#1e1e1c]" />
        <span className="absolute -right-[12px] top-[56px] w-[14px] h-[14px] rounded-full bg-[#1e1e1c]" />

        <div className="flex items-center justify-between border-b border-black/15 pb-2">
          <span className="bp-font-display text-[18px] leading-none text-[#1c1b18] tracking-[0.04em]">
            ADMIT ONE
          </span>
          <span className="bp-font-mono text-[13px] font-medium text-[#c0392b] uppercase">
            {quote1?.dateLabel ?? stats.selectedYear}
          </span>
        </div>

        <div className="flex-1 flex flex-col justify-center py-2">
          <div className="bp-font-mono text-[13px] tracking-[0.08em] text-[#1B6B42] uppercase truncate">
            {quote1?.label ?? 'FAMILY MEMORY'}
          </div>
          <p className="bp-font-sans text-[13.5px] font-semibold text-[#1c1b18] leading-snug line-clamp-4 mt-1.5">
            {quote1
              ? `“${quote1.quote}”`
              : `“Every small word and bedtime story for ${stats.childName} lives here.”`}
          </p>
        </div>

        <div className="border-t border-black/15 pt-2 flex flex-col items-center gap-1">
          <span className="bp-font-mono text-[11px] tracking-[0.14em] text-[#55524c]">
            PRIVATE FAMILY KEEPSAKE
          </span>
          <BarcodeGraphic className="w-full h-[20px]" bars={34} />
        </div>
      </div>

      {/* Second Ticket Stub (tucked inside bounds in printMode) */}
      <div
        className={`absolute ${
          printMode ? 'right-[20px] bottom-[22px]' : 'right-[-42px] bottom-[-22px]'
        } w-[206px] h-[228px] rotate-[6deg] bg-[linear-gradient(155deg,#eef2f6_0%,#d4dee8_45%,#e9eef4_100%)] rounded-[6px] shadow-[0_22px_42px_rgba(4,16,10,0.48)] flex flex-col justify-between p-4 border-l-[6px] border-r-[6px] border-[#96b4d2]/55 z-30`}
      >
        <span className="absolute -left-[12px] top-[52px] w-[14px] h-[14px] rounded-full bg-[#1e1e1c]" />
        <span className="absolute -right-[12px] top-[52px] w-[14px] h-[14px] rounded-full bg-[#1e1e1c]" />

        <div className="flex items-center justify-between border-b border-black/15 pb-1.5">
          <span className="bp-font-display text-[16px] leading-none text-[#1c1b18]">
            ADMIT ONE
          </span>
          <span className="bp-font-mono text-[13px] font-medium text-[#1B6B42]">
            {quote2?.dateLabel ?? stats.selectedYear}
          </span>
        </div>

        <div className="flex-1 flex flex-col justify-center py-1.5">
          <div className="bp-font-mono text-[13px] tracking-[0.08em] text-[#3b4768] uppercase truncate">
            {quote2?.label ?? 'CHAPTER NOTE'}
          </div>
          <p className="bp-font-sans text-[13px] font-semibold text-[#1c1b18] leading-snug line-clamp-4 mt-1">
            {quote2
              ? `“${quote2.quote}”`
              : `${stats.childName} · ${stats.ageLabel}`}
          </p>
        </div>

        <div className="border-t border-black/15 pt-1.5 flex flex-col items-center gap-1">
          <span className="bp-font-mono text-[11px] tracking-[0.1em] text-[#454a52] uppercase">
            LOG · {stats.selectedYear}
          </span>
          <BarcodeGraphic className="w-full h-[18px]" bars={30} />
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------
   SPREAD 07 — YEAR SEALED
------------------------------------------------------------------- */
export const Spread07Left: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]' : 'border-[#1B6B42]';

  return (
    <div
      className={`relative w-full h-full bp-paper rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_-24px_0_32px_-18px_rgba(20,18,16,0.18)]`}
    >
      <div className="relative h-full p-7 flex flex-col">
        <SpreadEyebrow num="07" label={`YEAR ${stats.selectedYear} SEALED`} />

        <div className="bp-font-serif text-[32px] leading-[1.1] text-[#1c1b18] mt-4">
          <div>Your year,</div>
          <div>by the numbers.</div>
        </div>

        <div className="mt-5 flex flex-col">
          {[
            { value: String(stats.totalEntries), label: 'memories saved', pill: 'bg-[#ec5d78] text-[#280b12]' },
            { value: String(stats.unlockedMilestonesCount), label: 'milestones unlocked', pill: 'bg-[#f4da58] text-[#2b2407]' },
            { value: `${stats.eruptedTeethCount}/20`, label: 'teeth logged', pill: 'bg-[#77f0b6] text-[#0c2d1d]' },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between py-3.5 border-t border-black/10"
            >
              <span className="bp-font-display text-[54px] leading-[0.9] text-[#1c1b18] tabular-nums">
                {row.value}
              </span>
              <span
                className={`rounded-full px-3.5 py-1.5 bp-font-serif text-[14px] font-semibold leading-none ${row.pill}`}
              >
                {row.label}
              </span>
            </div>
          ))}
        </div>

        {/* Languages & On-Device Privacy Postmark */}
        <div className="mt-auto rounded-[6px] border border-black/10 bg-[#ece9e2]/80 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="bp-font-mono text-[11px] tracking-[0.14em] text-[#55524c] uppercase">
              LANGUAGES &amp; PRIVACY
            </span>
            <span className="inline-flex gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#1B6B42]" />
              <span className="w-2 h-2 rounded-full bg-[#f4da58]" />
              <span className="w-2 h-2 rounded-full bg-[#ec5d78]" />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="bp-font-sans text-[13px] font-bold text-[#1c1b18]">
                {stats.languageLabel}
              </div>
              <div className="bp-font-mono text-[11px] text-[#55524c] uppercase mt-0.5">
                100% STORED ON THIS DEVICE
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#1B6B42] text-[#FFFDF8] bp-font-mono text-[11px] font-medium">
              PRIVATE
            </span>
          </div>
        </div>
      </div>
      <SpineStitches dark />
    </div>
  );
};

export const Spread07Right: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]/90' : 'border-[#1B6B42]/90';
  const nextAct = stats.nextMilestone?.actNumber ?? 10;

  return (
    <div
      className={`relative w-full h-full bp-paper rounded-r-[14px] overflow-hidden border-r-[4px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]`}
    >
      <div className="relative h-full p-8 pr-11 flex flex-col">
        <div className="mt-5">
          <h2 className="bp-font-display text-[52px] leading-[0.94] text-[#d94462] uppercase">
            <div>NEXT UP:</div>
            <div>ACT {nextAct}?</div>
          </h2>
        </div>

        <div className="border-t border-black/10 mt-6 pt-4">
          <div className="bp-font-mono text-[11px] tracking-[0.16em] text-[#77736b] uppercase">
            NEXT MILESTONE AHEAD
          </div>
          {stats.nextMilestone ? (
            <>
              <div className="bp-font-sans text-[17px] font-bold text-[#1c1b18] mt-1.5 leading-snug">
                Quest {stats.nextMilestone.code}: {stats.nextMilestone.title}
              </div>
              <div className="bp-font-mono text-[11px] text-[#1B6B42] mt-1">
                AVG WINDOW · {stats.nextMilestone.avgWindowLabel}
              </div>
              <p className="bp-font-serif italic text-[15px] text-[#55524c] mt-2 line-clamp-3 leading-snug">
                {stats.nextMilestone.upcomingTeaser}
              </p>
            </>
          ) : (
            <div className="bp-font-serif italic text-[18px] text-[#1B6B42] mt-2">
              All Acts I–X milestones unlocked for {stats.childName}!
            </div>
          )}
        </div>

        <div className="mt-auto mb-6 flex items-center justify-between pr-2">
          <YearSealedStamp year={stats.selectedYear} />
          <GrowingNextSeal year={stats.selectedYear + 1} />
        </div>

        <VerticalDotLogStamp className="absolute right-[18px] top-[76px]" />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------
   BACK COVER + Action Card (State 8) & Print Back Cover
------------------------------------------------------------------- */
export const BackCoverPrintLeft: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const isStarry = theme === 'starry';
  return (
    <div
      className={`relative w-full h-full bp-leather-back ${
        isStarry ? 'bp-starry' : ''
      } rounded-l-[16px] rounded-r-[4px] overflow-hidden select-none shadow-[0_28px_60px_rgba(0,0,0,0.58),0_8px_18px_rgba(0,0,0,0.42)] border-l border-t border-b border-white/15`}
    >
      <LeatherGrainOverlay opacity={0.58} />
      <div
        aria-hidden="true"
        className="absolute right-[18px] top-0 bottom-0 w-[10px] bg-[linear-gradient(90deg,rgba(0,0,0,0.64)_0%,rgba(255,255,255,0.09)_55%,rgba(0,0,0,0.78)_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-[10px] right-[30px] rounded-l-[10px] border border-dashed border-[#F4CE54]/35 pointer-events-none"
      />
      <div className="absolute inset-0 flex items-center justify-center pr-[18px]">
        <DotMatrixMascotLogo mascot={stats.mascotId} variant="deboss" starry={isStarry} />
      </div>
      <div className="absolute bottom-[36px] left-0 right-0 flex justify-center pr-[18px]">
        <span className="bp-font-mono text-[11px] tracking-[0.18em] bp-foil-text uppercase">
          {stats.childName} · LOG PASSPORT {stats.selectedYear}
        </span>
      </div>
    </div>
  );
};

export const BackCoverSpread: React.FC<
  SpreadCommonProps & {
    onReplay: () => void;
    onContinueJaya: () => void;
    onPrintBooklet: () => void;
    onBackToMap: () => void;
  }
> = ({ stats, theme, onReplay, onContinueJaya, onPrintBooklet, onBackToMap }) => (
  <div className="relative w-full h-full flex items-center justify-between gap-[44px]">
    {/* Closed Cloth Back Cover */}
    <div
      onClick={onReplay}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onReplay();
        }
      }}
      aria-label="Flip back to front cover"
      className="w-[476px] h-[610px] cursor-pointer"
    >
      <BackCoverPrintLeft stats={stats} theme={theme} />
    </div>

    {/* Right warm cream card: Next Chapter Actions */}
    <div className="relative w-[464px] h-[590px] bg-[#f4ece0] shadow-[0_28px_56px_rgba(8,22,14,0.44)] p-8 flex flex-col justify-between select-none rounded-[6px]">
      <div className="flex items-start justify-between">
        <div className="bp-font-serif text-[25px] font-bold leading-[1.1] text-[#141412]">
          <div>Next Chapter</div>
          <div>for {stats.childName}</div>
        </div>
        <div className="bp-font-mono text-[13px] font-medium leading-[1.2] text-[#1B6B42] text-right tabular-nums">
          <div>LOG</div>
          <div>{stats.selectedYear + 1}</div>
        </div>
      </div>

      <div className="my-2 px-2">
        <DotMatrixKeepsakeBox />
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onContinueJaya}
          className="w-full h-[48px] bg-[#1B6B42] hover:bg-[#145333] text-[#FFFDF8] px-5 rounded-lg flex items-center justify-between bp-font-sans text-[14px] font-bold transition-colors cursor-pointer"
        >
          <span>Continue Today&apos;s Story with Jaya</span>
          <span aria-hidden="true">→</span>
        </button>

        <button
          type="button"
          onClick={onPrintBooklet}
          className="w-full h-[46px] bg-[#141412] hover:bg-[#2a2926] text-white px-5 rounded-lg flex items-center justify-between bp-font-sans text-[14px] font-semibold transition-colors cursor-pointer"
        >
          <span>Download Booklet (PDF)</span>
          <span aria-hidden="true">↗</span>
        </button>

        <button
          type="button"
          onClick={onBackToMap}
          className="w-full h-[44px] bg-white/80 hover:bg-white border border-black/15 text-[#141412] px-5 rounded-lg flex items-center justify-between bp-font-sans text-[13px] font-bold transition-colors cursor-pointer"
        >
          <span>Return to Quest Map</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  </div>
);
