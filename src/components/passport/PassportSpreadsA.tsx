import React, { useEffect, useState } from 'react';
import { Play, Sparkles, Star, X } from 'lucide-react';
import type { PassportMediaCard, PassportYearStats } from '../../lib/passportMetrics';
import type { MediaKind } from '../../types/log';
import {
  DotMatrixMascotLogo,
  LeatherGrainOverlay,
  VerticalDotLogStamp,
} from './PassportArt';

export type PassportThemeMode = 'light' | 'dark' | 'starry';

export interface SpreadCommonProps {
  stats: PassportYearStats;
  theme: PassportThemeMode;
  printMode?: boolean;
}

/**
 * Safe Blob -> ObjectURL thumbnail component with proper revocation on unmount/change.
 */
export const PassportMediaThumb: React.FC<{
  blob: Blob;
  kind?: MediaKind;
  alt: string;
  className?: string;
}> = ({ blob, kind = 'image', alt, className = '' }) => {
  const [url, setUrl] = useState('');

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  if (!url) return <div className={`bg-[#e4dfd3] ${className}`} />;

  if (kind === 'video') {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <video src={url} muted playsInline className="w-full h-full object-cover" />
        <span className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
          <span className="w-7 h-7 rounded-full bg-white/90 text-[#1c1b18] flex items-center justify-center shadow-xs">
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          </span>
        </span>
      </div>
    );
  }

  return <img src={url} alt={alt} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
};

/* Eyebrow label pill used top-left of every spread */
export const SpreadEyebrow: React.FC<{
  num: string;
  label: string;
  invert?: boolean;
}> = ({ num, label, invert = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <span
      className={`inline-flex items-center justify-center rounded-full px-2.5 py-[3px] bp-font-mono text-[13px] font-medium tracking-[0.06em] ${
        invert ? 'bg-[#f6f2ea] text-[#1B6B42]' : 'bg-[#191917] text-[#f6f2ea]'
      }`}
    >
      № {num}
    </span>
    <span
      className={`bp-font-mono text-[13px] font-medium tracking-[0.12em] uppercase ${
        invert ? 'text-[#f6f2ea]/90' : 'text-[#1c1b18]/80'
      }`}
    >
      {label}
    </span>
  </div>
);

/* Vertical stitching thread marks along center spine */
export const SpineStitches: React.FC<{ dark?: boolean }> = ({ dark = false }) => (
  <div
    aria-hidden="true"
    className="absolute right-[-1px] top-0 bottom-0 flex flex-col justify-evenly py-14 z-20 pointer-events-none"
  >
    {[0, 1, 2, 3].map((i) => (
      <span
        key={i}
        className={`block w-[3px] h-[22px] rounded-full ${
          dark ? 'bg-black/45' : 'bg-white/85'
        } shadow-xs`}
      />
    ))}
  </div>
);

/* -------------------------------------------------------------------
   COVER FRONT (Sage Meadow Cloth or Night Indigo Cloth + Gold Foil Fox)
------------------------------------------------------------------- */
export const CoverFrontFace: React.FC<
  SpreadCommonProps & { onOpen?: () => void }
> = ({ stats, theme, onOpen }) => {
  const isStarry = theme === 'starry';
  const coverFrameColor = 'border-[#161616]';

  // Only an interactive cover gets the button role, tab stop and keyboard handler.
  const openProps = onOpen
    ? {
        onClick: onOpen,
        role: 'button' as const,
        tabIndex: 0,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        },
        'aria-label': `Open ${stats.childName}'s Baby Passport`,
      }
    : {};

  return (
    <div
      {...openProps}
      className={`relative w-full h-full bp-leather-front ${
        isStarry ? 'bp-starry' : ''
      } rounded-r-[16px] rounded-l-[4px] overflow-hidden ${
        onOpen ? 'cursor-pointer' : ''
      } select-none shadow-[0_28px_60px_rgba(0,0,0,0.58),0_8px_18px_rgba(0,0,0,0.42)] border-r border-t border-b border-white/15 ${coverFrameColor}`}
    >
      <LeatherGrainOverlay opacity={0.58} />

      {/* Recessed vertical spine groove on the left */}
      <div
        aria-hidden="true"
        className="absolute left-[18px] top-0 bottom-0 w-[10px] bg-[linear-gradient(90deg,rgba(0,0,0,0.78)_0%,rgba(255,255,255,0.09)_55%,rgba(0,0,0,0.64)_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute left-0 top-0 bottom-0 w-[10px] bg-[linear-gradient(90deg,rgba(255,255,255,0.1)_0%,transparent_100%)]"
      />

      {/* Subtle perimeter blind-stitch border */}
      <div
        aria-hidden="true"
        className="absolute inset-[10px] left-[30px] rounded-r-[10px] border border-dashed border-[#F4CE54]/35 pointer-events-none"
      />

      {/* Gold Foil Header */}
      <div className="relative z-10 flex items-center justify-center pl-[30px] pr-[10px] pt-[40px]">
        <div className="text-center leading-[0.94] bp-font-display text-[34px] tracking-[0.04em] bp-foil-text">
          <div>BABY</div>
          <div>PASSPORT</div>
        </div>
      </div>

      {/* Center Companion Mascot Emblem */}
      <div className="relative z-10 flex items-center justify-center mt-[46px] pl-[30px] pr-[10px]">
        <div className="relative overflow-hidden rounded-2xl">
          <DotMatrixMascotLogo mascot={stats.mascotId} variant="foil" starry={isStarry} />
          <div
            aria-hidden="true"
            className="bp-foil-sheen absolute inset-y-0 -left-1/2 w-[55%] bg-gradient-to-r from-transparent via-white/60 to-transparent pointer-events-none"
          />
        </div>
      </div>

      {/* Year centered directly below the fox emblem */}
      <div className="relative z-10 flex items-center justify-center mt-[28px] pl-[30px] pr-[10px]">
        <span className="bp-font-display text-[32px] leading-none font-bold tracking-[0.14em] bp-foil-text tabular-nums">
          {stats.selectedYear}
        </span>
      </div>

      {/* Bottom Embossed Holder Name & Age Span */}
      <div className="absolute bottom-[40px] left-[30px] right-[10px] px-4 flex flex-col items-center z-10 text-center">
        <span className="bp-font-sans text-[20px] leading-tight font-extrabold tracking-[0.1em] bp-foil-text uppercase truncate max-w-full">
          {stats.childName} · {stats.ageSpanLabel}
        </span>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------
   SPREAD 01 — YOUR YEAR (Left Page & Right Page)
------------------------------------------------------------------- */
export const Spread01Left: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]' : 'border-[#1B6B42]';
  const nameSizeClass =
    stats.childName.length > 11
      ? 'text-[42px]'
      : stats.childName.length > 7
        ? 'text-[54px]'
        : 'text-[68px]';

  return (
    <div
      className={`relative w-full h-full bp-paper rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[5px] border-b-[5px] ${borderClass} shadow-[inset_-24px_0_32px_-18px_rgba(20,18,16,0.18)]`}
    >
      <div className="relative h-full p-7 flex flex-col justify-between">
        <SpreadEyebrow num="01" label={`YOUR YEAR · ${stats.selectedYear}`} />

        {/* Upper row: Child Photo (image-only) or Initials Crest + Right KPIs */}
        <div className="flex items-start gap-5 mt-4">
          <div className="relative shrink-0">
            <div
              aria-hidden="true"
              className="absolute right-[-8px] bottom-[-8px] top-[18px] left-[18px] bg-[#E85D75] rounded-[4px]"
            />
            <div className="relative w-[196px] h-[214px] bg-[#ede8dc] border border-[#1B6B42]/20 overflow-hidden rounded-[4px]">
              {/* Viewfinder corner brackets */}
              <span className="absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t-[3px] border-l-[3px] border-[#1B6B42] z-10" />
              <span className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t-[3px] border-r-[3px] border-[#1B6B42] z-10" />
              <span className="absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b-[3px] border-l-[3px] border-[#1B6B42] z-10" />
              <span className="absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b-[3px] border-r-[3px] border-[#1B6B42] z-10" />

              {stats.latestPhotoBlob ? (
                <PassportMediaThumb
                  blob={stats.latestPhotoBlob}
                  kind="image"
                  alt={`${stats.childName} portrait`}
                  className="w-full h-full"
                />
              ) : (
                <div className="w-full h-full bg-[#1B6B42] flex flex-col items-center justify-center p-4 text-center">
                  <span className="bp-font-display text-[68px] leading-none text-[#F4CE54]">
                    {stats.childInitials}
                  </span>
                  <span className="bp-font-mono text-[11px] tracking-[0.16em] text-[#FFFDF8]/80 uppercase mt-2">
                    {stats.ageLabel}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 pt-2 pl-2 min-w-0">
            <div className="bp-font-mono text-[13px] tracking-[0.1em] text-[#5c5952] uppercase">
              DAYS CHERISHED
            </div>
            <div className="bp-font-display text-[40px] leading-none text-[#1B6B42] tabular-nums mt-1">
              {stats.distinctDaysCount}
            </div>
            <div className="w-full h-px bg-[#1c1b18]/10 my-4" />
            <div className="bp-font-mono text-[13px] tracking-[0.1em] text-[#5c5952] uppercase">
              TOTAL MEMORIES
            </div>
            <div className="bp-font-display text-[40px] leading-none text-[#1c1b18] tabular-nums mt-1">
              {stats.totalEntries}
            </div>
            <div className="mt-3 bp-font-sans text-[13px] font-bold text-[#C2410C] truncate">
              {stats.ageLabel}
            </div>
          </div>
        </div>

        {/* Calibrated Fraunces display child name */}
        <div className="mt-4 mb-1">
          <div
            className={`bp-font-display ${nameSizeClass} leading-[0.94] text-[#1B6B42] uppercase truncate select-none`}
            style={{ textShadow: '2.5px 2.5px 0 #F4CE54' }}
          >
            {stats.childName}
          </div>
        </div>

        {/* Bottom MRZ passport strip */}
        <div className="rounded-[4px] bg-[#e6e3dc]/85 px-3 py-2.5 bp-font-mono text-[11px] leading-[1.6] tracking-[0.12em] text-[#3a3833] uppercase">
          <div className="truncate">{stats.mrzLine1}</div>
          <div className="truncate">{stats.mrzLine2}</div>
        </div>
      </div>
      <SpineStitches dark />
    </div>
  );
};

export const Spread01Right: React.FC<SpreadCommonProps> = ({
  stats,
  theme,
  printMode = false,
}) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]/90' : 'border-[#1B6B42]/90';

  return (
    <div
      className={`relative w-full h-full bp-paper rounded-r-[14px] border-r-[4px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]`}
    >
      <div className="relative h-full p-8 pr-11 flex flex-col">
        <h2 className="bp-font-display text-[36px] leading-[0.98] text-[#1a1a18] mt-5">
          YOUR YEAR, STAMPED
        </h2>
        <p className="bp-font-serif text-[18px] leading-[1.32] text-[#2c2a26] mt-2.5 max-w-[340px]">
          {stats.totalEntries > 0
            ? `You started in ${stats.startMonthName} and captured ${stats.totalEntries} ${
                stats.totalEntries === 1 ? 'memory' : 'memories'
              } across ${stats.distinctDaysCount} ${
                stats.distinctDaysCount === 1 ? 'day' : 'days'
              }. ${stats.busiestMonthName} was your busiest month.`
            : `Your ${stats.selectedYear} calendar is ready. Speak or capture a moment with Jaya to stamp each month.`}
        </p>

        {/* 4x3 monthly ink stamps grid */}
        <div className="grid grid-cols-4 gap-y-5 gap-x-2.5 mt-7 max-w-[395px]">
          {stats.monthStamps.map((m) => (
            <div key={m.code} className="flex items-center justify-center">
              {m.state === 'empty' && (
                <div className="w-[72px] h-[72px] rounded-full flex flex-col items-center justify-center opacity-25 text-[#6b6862]">
                  <span className="bp-font-display text-[17px] leading-none">{m.code}</span>
                  <span className="bp-font-mono text-[11px] tracking-normal mt-0.5 leading-none">
                    EMPTY
                  </span>
                </div>
              )}
              {m.state === 'ring' && (
                <div className="w-[72px] h-[72px] rounded-full border-[1.6px] border-[#1B6B42]/75 flex flex-col items-center justify-center text-[#1B6B42] bg-[#1B6B42]/[0.05]">
                  <span className="bp-font-display text-[16px] leading-none">{m.code}</span>
                  <span className="bp-font-mono text-[11px] tracking-tight mt-0.5 font-medium tabular-nums leading-none">
                    {m.count} {m.count === 1 ? 'NOTE' : 'NOTES'}
                  </span>
                </div>
              )}
              {m.state === 'peak' && (
                <div className="relative w-[80px] h-[80px] flex items-center justify-center">
                  <div className="absolute inset-[-3px] rounded-full border-[2.5px] border-[#ea4e69] opacity-90" />
                  <div className="absolute inset-[0px] rounded-full border-[1.2px] border-[#ea4e69]/70 rotate-12" />
                  <div className="w-[74px] h-[74px] rounded-full bg-[#1B6B42] text-[#FFFDF8] flex flex-col items-center justify-center shadow-sm">
                    <span className="bp-font-display text-[18px] leading-none tracking-[0.02em]">
                      {m.code}
                    </span>
                    <span className="bp-font-mono text-[11px] tracking-tight mt-0.5 font-medium tabular-nums leading-none">
                      {m.count} {m.count === 1 ? 'NOTE' : 'NOTES'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Dynamic Photo-Earned Travel Stamps */}
        {stats.photoCount > 0 && (
          <div className="mt-4 flex items-center gap-2 flex-wrap max-w-[385px]">
            <div className="px-2.5 py-1 rounded-full bg-[#1B6B42]/10 border border-[#1B6B42]/30 bp-font-mono text-[11px] text-[#1B6B42] font-bold tracking-wider">
              {stats.photoCount} PHOTO {stats.photoCount === 1 ? 'STAMP' : 'STAMPS'}
            </div>
            {Array.from({ length: Math.min(8, stats.photoCount) }).map((_, i) => (
              <div
                key={i}
                className="w-6 h-6 rounded-full bg-[#F4CE54] border border-[#a87c1e] shadow-xs flex items-center justify-center text-[#3d2d07] animate-pop-in"
                title={`Photo Merit Stamp #${i + 1}`}
              >
                <Star className="w-3 h-3 fill-current" aria-hidden="true" />
              </div>
            ))}
            {stats.photoCount > 8 && (
              <span className="bp-font-mono text-[11px] font-bold text-[#1B6B42]">
                +{stats.photoCount - 8} more
              </span>
            )}
          </div>
        )}

        <VerticalDotLogStamp className="absolute right-[18px] top-[76px]" />
      </div>

      {/* Minimal inline paper-ink "Hello, I am [Name]" stamp */}
      <div
        className={`absolute ${
          printMode ? 'right-[18px] bottom-[16px]' : 'right-[-42px] bottom-[-6px]'
        } w-[184px] rounded-[11px] bg-white p-[5px] shadow-[0_14px_26px_rgba(12,24,18,0.28)] rotate-[-8deg] z-30 select-none`}
        aria-hidden="true"
      >
        <div className="rounded-[8px] overflow-hidden border border-[#d6435e]/25">
          <div className="bg-[#d94d67] text-white text-center pt-1.5 pb-1">
            <div className="bp-font-display text-[18px] leading-none tracking-[0.06em]">
              HELLO
            </div>
            <div className="bp-font-serif italic text-[11px] leading-tight mt-0.5">
              I am
            </div>
          </div>
          <div className="bg-[#f9f8f5] py-2.5 px-2 text-center">
            <span className="bp-font-hand text-[22px] font-bold text-[#171715] leading-none block truncate rotate-[-2deg]">
              {stats.childName}
            </span>
          </div>
          <div className="bg-[#d94d67] text-white text-center py-[3px] bp-font-mono text-[11px] tracking-[0.14em] uppercase">
            CHAPTER · {stats.selectedYear}
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------
   SPREAD 02 — MEMORY WALL + Foldout / In-Place "THE MEMORY WALL"
------------------------------------------------------------------- */
export const Spread02Left: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]' : 'border-[#1B6B42]';
  const countStr = String(stats.totalEntries);
  const countSize =
    countStr.length >= 3 ? 'text-[108px]' : countStr.length === 2 ? 'text-[134px]' : 'text-[164px]';

  return (
    <div
      className={`relative w-full h-full bg-[#e85d75] rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_-24px_0_32px_-18px_rgba(68,12,22,0.28)]`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.12] pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 0.7px, transparent 0.7px)',
          backgroundSize: '19px 19px',
        }}
      />
      <div className="relative h-full p-7 flex flex-col justify-between">
        <SpreadEyebrow num="02" label="MEMORY WALL" />

        <div className="my-auto">
          <div className={`bp-font-display ${countSize} leading-[0.84] text-[#1b1a17] tabular-nums select-none`}>
            {stats.totalEntries}
          </div>
          <div className="bp-font-serif text-[34px] leading-tight text-[#1b1a17] mt-2">
            {stats.totalEntries === 1 ? 'memory saved.' : 'memories saved.'}
          </div>

          {/* Photo / Voice / Text breakdown chips */}
          <div className="flex flex-wrap gap-2 mt-4">
            <span className="px-2.5 py-1 rounded-full bg-[#FFFDF8]/88 text-[#1c1b18] bp-font-mono text-[11px] font-medium tabular-nums">
              {stats.photoCount + stats.videoCount} MEDIA
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#FFFDF8]/88 text-[#1c1b18] bp-font-mono text-[11px] font-medium tabular-nums">
              {stats.voiceCount} VOICE
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#FFFDF8]/88 text-[#1c1b18] bp-font-mono text-[11px] font-medium tabular-nums">
              {stats.textCount} NOTES
            </span>
          </div>
        </div>

        {/* Earliest vs Latest Photo comparison when >= 2 image blobs exist */}
        {stats.earliestPhotoBlob && stats.latestPhotoBlob && (
          <div className="rounded-[8px] bg-[#FFFDF8]/90 p-2.5 flex items-center gap-3 shadow-xs">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <PassportMediaThumb
                blob={stats.earliestPhotoBlob}
                kind="image"
                alt="Earliest photo"
                className="w-12 h-12 rounded-[4px] shrink-0"
              />
              <div className="min-w-0">
                <div className="bp-font-mono text-[11px] text-[#5c5952] uppercase">FIRST PHOTO</div>
                <div className="bp-font-sans text-[11px] font-bold text-[#1c1b18] truncate">
                  {stats.earliestPhotoDate}
                </div>
              </div>
            </div>
            <div className="w-px h-9 bg-black/15 shrink-0" />
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <PassportMediaThumb
                blob={stats.latestPhotoBlob}
                kind="image"
                alt="Latest photo"
                className="w-12 h-12 rounded-[4px] shrink-0"
              />
              <div className="min-w-0">
                <div className="bp-font-mono text-[11px] text-[#5c5952] uppercase">LATEST</div>
                <div className="bp-font-sans text-[11px] font-bold text-[#1c1b18] truncate">
                  {stats.latestPhotoDate}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      <SpineStitches />
    </div>
  );
};

const POLAROID_SLOTS = [
  { left: '34px', top: '96px', w: '176px', defaultRotate: '-3deg' },
  { right: '42px', top: '104px', w: '176px', defaultRotate: '2.5deg' },
  { left: '132px', top: '238px', w: '182px', defaultRotate: '-1.2deg' },
  { left: '36px', top: '374px', w: '178px', defaultRotate: '1.8deg' },
  { right: '46px', top: '382px', w: '174px', defaultRotate: '-2.2deg' },
];

export const Spread02WallHeatmapPanel: React.FC<{
  stats: PassportYearStats;
  onClose?: () => void;
  className?: string;
}> = ({ stats, onClose, className = '' }) => (
  <div className={`bp-paper px-5 py-6 flex flex-col justify-between ${className}`}>
    <div className="flex items-center justify-between gap-2">
      <div className="bp-font-mono text-[11px] font-medium tracking-[0.12em] text-[#2d2b28]">
        {stats.selectedYear} · MEMORY WALL
      </div>
      {onClose && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="px-2.5 py-1 rounded-full bg-[#1c1b18] text-white bp-font-mono text-[11px] tracking-[0.06em] inline-flex items-center gap-1 cursor-pointer"
        >
          <span>Close</span>
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      )}
    </div>

    <div className="flex-1 flex flex-col justify-evenly my-3">
      {stats.heatmapRows.map((row) => (
        <div key={row.month} className="flex items-center gap-2.5">
          <span className="w-[26px] bp-font-mono text-[11px] text-[#55524c] shrink-0">
            {row.month}
          </span>
          <div className="relative flex-1 h-[24px] border-b border-black/[0.05]">
            {row.bars.map((b, idx) => (
              <span
                key={`${row.month}-${b.day}-${idx}`}
                className="absolute top-0 bottom-0 w-[6px] bg-[#1B6B42]"
                style={{ left: `${b.pos}%`, opacity: b.alpha }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>

    <div className="flex items-center justify-between pt-2 border-t border-black/[0.08] bp-font-mono text-[11px] tracking-[0.1em] text-[#55524c]">
      <div className="flex items-center gap-1.5">
        <span>LESS</span>
        <span className="inline-flex gap-[2px]">
          <span className="w-[6px] h-[8px] bg-[#1B6B42]/20" />
          <span className="w-[6px] h-[8px] bg-[#1B6B42]/45" />
          <span className="w-[6px] h-[8px] bg-[#1B6B42]/75" />
          <span className="w-[6px] h-[8px] bg-[#1B6B42]" />
        </span>
        <span>MORE</span>
      </div>
      <span className="tabular-nums">{stats.distinctDaysCount} DAYS SAVED</span>
    </div>
  </div>
);

export const Spread02WallPrintPage: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]/90' : 'border-[#1B6B42]/90';
  return (
    <div
      className={`relative w-full h-full bp-paper rounded-[14px] border-[4px] ${borderClass} overflow-hidden`}
    >
      <Spread02WallHeatmapPanel stats={stats} className="w-full h-full" />
    </div>
  );
};

export const Spread02Right: React.FC<
  SpreadCommonProps & {
    wallOpen: boolean;
    inPlaceWall?: boolean;
    onToggleWall: () => void;
    onSelectCard: (card: PassportMediaCard) => void;
    onStartCapture?: () => void;
  }
> = ({ stats, theme, printMode = false, wallOpen, inPlaceWall = false, onToggleWall, onSelectCard, onStartCapture }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]/90' : 'border-[#1B6B42]/90';
  const cards = stats.mediaCards;

  return (
    <div
      className={`relative w-full h-full bg-[#e85d75] rounded-r-[14px] border-r-[4px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_22px_0_30px_-20px_rgba(68,12,22,0.22)]`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.1] pointer-events-none rounded-r-[10px]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 0.7px, transparent 0.7px)',
          backgroundSize: '21px 21px',
        }}
      />

      {/* Up to 5 live Polaroid memory cards */}
      <div className="relative w-full h-full p-6 z-10">
        {cards.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-8">
            <div className="bg-[#f6f2ea] p-6 rounded-xl shadow-md max-w-[268px] rotate-[-2deg]">
              <Sparkles className="w-7 h-7 text-[#1B6B42] mx-auto mb-2" />
              <div className="bp-font-serif text-[20px] text-[#1c1b18] leading-snug">
                Your Polaroid wall is waiting.
              </div>
              <p className="bp-font-sans text-[13px] text-[#5c5952] mt-2 leading-relaxed">
                Capture photos, videos, or voice notes with Jaya in {stats.selectedYear} and they will pin right here.
              </p>
              {!printMode && onStartCapture && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartCapture();
                  }}
                  className="mt-4 min-h-[40px] px-4 rounded-full bg-[#1B6B42] hover:bg-[#145333] text-[#FFFDF8] bp-font-sans text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Capture first memory
                </button>
              )}
            </div>
          </div>
        ) : (
          cards.map((card, idx) => {
            const slot = POLAROID_SLOTS[idx];
            if (!slot) return null;
            return (
              <button
                key={card.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCard(card);
                }}
                style={{
                  left: slot.left,
                  right: slot.right,
                  top: slot.top,
                  width: slot.w,
                  transform: `rotate(${card.rotate || slot.defaultRotate})`,
                }}
                className="group absolute bg-[#ebe6de] p-[6px] pb-[7px] rounded-[3px] shadow-[0_8px_18px_rgba(52,12,18,0.28)] cursor-pointer transition-transform hover:scale-[1.04] hover:z-20 text-left"
              >
                <div className="flex items-center justify-between gap-1 px-0.5 pb-1">
                  <div className="flex items-center gap-[3px]">
                    <span className="w-[4px] h-[4px] rounded-full bg-[#e85d75]" />
                    <span className="w-[4px] h-[4px] rounded-full bg-[#f4c94e]" />
                    <span className="w-[4px] h-[4px] rounded-full bg-[#1B6B42]" />
                  </div>
                  <span className="bp-font-mono text-[13px] text-[#5c5952] uppercase">
                    {card.dateLabel}
                  </span>
                </div>

                {card.mediaBlob ? (
                  <PassportMediaThumb
                    blob={card.mediaBlob}
                    kind={card.mediaKind}
                    alt={card.title}
                    className="w-full h-[84px] rounded-[1px]"
                  />
                ) : (
                  <div
                    className="w-full h-[84px] flex flex-col items-center justify-center p-2.5 text-center rounded-[1px]"
                    style={{ backgroundColor: card.bg, color: card.textColor }}
                  >
                    <span className="bp-font-mono text-[11px] opacity-80 uppercase tracking-[0.1em]">
                      {card.shortCode}
                    </span>
                    <span className="bp-font-sans text-[13px] font-bold leading-snug line-clamp-2 mt-1">
                      {card.caption}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1.5 px-0.5 text-[#1c1b18]">
                  <span className="bp-font-serif text-[13px] font-semibold leading-tight line-clamp-2 pr-1">
                    {card.title}
                  </span>
                  <span className="text-[13px] opacity-65 shrink-0">↗</span>
                </div>
              </button>
            );
          })
        )}

        {cards.length > 0 && !printMode && (
          <div className="absolute left-[34px] bottom-[26px] bp-font-hand text-[16px] font-bold text-[#1a1917] rotate-[-3deg] select-none">
            TAP A MEMORY ↗
          </div>
        )}

        <VerticalDotLogStamp className="absolute right-[16px] top-[76px]" />
      </div>

      {/* Print mode: omit gatefold flap completely so all Polaroids show unobstructed (heatmap prints on Page 2C) */}
      {!printMode && inPlaceWall && (
        <>
          {!wallOpen ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWall();
              }}
              aria-label="Open The Memory Wall heatmap"
              className="absolute right-[16px] bottom-[22px] z-30 bp-charcoal text-[#FFFDF8] px-4 py-2.5 rounded-xl shadow-[0_10px_22px_rgba(12,12,12,0.38)] border border-white/15 flex items-center gap-2 cursor-pointer"
            >
              <span className="bp-font-display text-[15px] text-[#f4ce54] leading-none">
                MEMORY WALL
              </span>
              <span className="bp-font-mono text-[11px] tracking-[0.12em]">OPEN →</span>
            </button>
          ) : (
            <div className="absolute inset-3 z-40 rounded-[12px] overflow-hidden shadow-[0_18px_36px_rgba(12,12,12,0.45)] border border-[#1c1b18]/15">
              <Spread02WallHeatmapPanel
                stats={stats}
                onClose={onToggleWall}
                className="w-full h-full"
              />
            </div>
          )}
        </>
      )}

      {/* Desktop 3D Gatefold Flap ("THE MEMORY WALL" -> Daily Barcode Heatmap) */}
      {!printMode && !inPlaceWall && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            onToggleWall();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              onToggleWall();
            }
          }}
          aria-label={wallOpen ? 'Close The Memory Wall foldout' : 'Open The Memory Wall foldout'}
          style={{ transform: wallOpen ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
          className="bp-wall-flap absolute right-[-4px] top-[-4px] bottom-[-4px] w-[296px] z-30 cursor-pointer"
        >
          {/* Front Face (Closed): Charcoal "THE MEMORY WALL" */}
          <div className="bp-leaf-face absolute inset-0 bp-charcoal rounded-l-[14px] rounded-r-[4px] p-6 flex flex-col justify-between shadow-[-14px_0_30px_rgba(12,12,12,0.42)]">
            <div className="mt-10">
              <div className="bp-font-display text-[50px] leading-[0.94] text-[#f4ce54] tracking-[-0.02em]">
                <div>THE</div>
                <div>MEMORY</div>
                <div>WALL</div>
              </div>
              <p className="bp-font-serif text-[19px] leading-[1.25] text-[#f6f2ea] mt-5">
                Every bar is a cherished day of {stats.selectedYear}.
              </p>
            </div>
            <div className="bp-font-mono text-[11px] tracking-[0.14em] text-[#f4ce54] font-medium flex items-center gap-2 pb-3">
              <span>OPEN WALL</span>
              <span>→</span>
            </div>
          </div>

          {/* Back Face (Unfolded to the right): Cream Daily Barcode Heatmap */}
          <Spread02WallHeatmapPanel
            stats={stats}
            className="bp-leaf-face bp-leaf-back absolute inset-0 rounded-r-[14px] rounded-l-[2px] shadow-[14px_12px_28px_rgba(8,22,14,0.34)] border-l border-[#1c1b18]/10"
          />
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------
   SPREAD 03 — GROWTH & QUESTS
------------------------------------------------------------------- */
export const Spread03Left: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]' : 'border-[#1B6B42]';

  return (
    <div
      className={`relative w-full h-full bp-paper rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_-24px_0_32px_-18px_rgba(20,18,16,0.18)]`}
    >
      <div className="relative h-full p-7 flex flex-col">
        <SpreadEyebrow num="03" label="GROWTH & QUESTS" />

        <div className="mt-4 flex items-baseline gap-4">
          <div>
            <div className="bp-font-display text-[74px] leading-[0.9] text-[#1B6B42] tabular-nums">
              {stats.unlockedMilestonesCount}
            </div>
            <div className="bp-font-serif text-[22px] leading-tight text-[#1c1b18] mt-1">
              quests unlocked.
            </div>
          </div>
          <div className="pl-4 border-l border-black/15">
            <div className="bp-font-display text-[48px] leading-[0.9] text-[#C2410C] tabular-nums">
              {stats.sideQuestsCompletedCount}
            </div>
            <div className="bp-font-serif text-[16px] leading-tight text-[#5c5952] mt-1">
              side discoveries
            </div>
          </div>
        </div>

        {/* Featured Milestone / Longest Story Excerpt */}
        <div className="mt-6 rounded-xl bg-[#FFFDF8] border border-[#1B6B42]/20 p-4 shadow-xs">
          <div className="flex items-center justify-between bp-font-mono text-[11px] tracking-[0.12em] text-[#1B6B42] uppercase">
            <span>FEATURED CHAPTER NOTE</span>
            <span>{stats.featuredStoryDate}</span>
          </div>
          <p className="bp-font-sans text-[13.5px] leading-relaxed text-[#1c1b18] mt-2 line-clamp-4">
            &ldquo;{stats.featuredStory}&rdquo;
          </p>
        </div>

        {/* Left half of continuous bottom growth roadmap bar */}
        <div className="mt-auto mb-[32px] relative -mr-7">
          <div className="relative h-[56px] rounded-l-full border border-dashed border-[#1c1b18]/45 flex items-center overflow-hidden">
            <div
              className="absolute left-0 top-0 bottom-0 bg-[#7be8b3] transition-all duration-500"
              style={{ width: `${Math.min(100, stats.completionPct * 2)}%` }}
            />
            <span className="relative z-10 pl-6 pr-3 bp-font-serif text-[17px] text-[#17281e]">
              Acts I–X developmental roadmap...
            </span>
          </div>
          <div className="flex justify-between pr-12 pl-3 pt-2 bp-font-mono text-[11px] text-[#55524c] tabular-nums">
            <span className="flex flex-col items-start">
              <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />
              BIRTH
            </span>
            <span className="flex flex-col items-center">
              <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />3Y
            </span>
            <span className="flex flex-col items-center">
              <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />7Y
            </span>
          </div>
        </div>
      </div>
      <SpineStitches dark />
    </div>
  );
};

export const Spread03Right: React.FC<SpreadCommonProps> = ({ stats, theme }) => {
  const borderClass = theme === 'starry' ? 'border-[#1E1B4B]/90' : 'border-[#1B6B42]/90';
  // The bar spans both pages: the left half covers 0-50%, this half 50-100%.
  const fillPct = Math.max(0, Math.min(100, stats.completionPct * 2 - 100));

  return (
    <div
      className={`relative w-full h-full bp-paper rounded-r-[14px] overflow-hidden border-r-[4px] border-t-[4px] border-b-[4px] ${borderClass} shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]`}
    >
      <div className="relative h-full p-7 pr-11 flex flex-col">
        {/* Tilted Growth Marathon Race Bib */}
        <div className="mx-auto mt-8 w-[340px] bg-white rounded-[8px] shadow-[0_14px_30px_rgba(20,24,20,0.16)] border border-black/[0.06] overflow-hidden rotate-[-2deg]">
          <div className="bg-[#74e4af] text-center py-2.5 bp-font-display text-[15px] tracking-[0.04em] text-[#17281e]">
            GROWTH MARATHON · {stats.selectedYear}
          </div>
          <div className="px-6 pt-5 pb-4 text-center">
            <div className="bp-font-display text-[80px] leading-[0.88] text-[#181816] tabular-nums">
              {stats.actsExploredCount}
            </div>
            <div className="bp-font-mono text-[11px] tracking-[0.18em] text-[#55524c] mt-2 uppercase">
              ACTS EXPLORED (OF 10)
            </div>
          </div>
          <div className="border-t border-black/[0.08] px-6 py-4 text-left bg-[#faf9f6]">
            <div className="bp-font-mono text-[11px] tracking-[0.14em] text-[#838079] uppercase">
              CHAPTER HIGHLIGHT
            </div>
            <div className="bp-font-sans text-[14px] font-bold text-[#1b1a18] mt-1 line-clamp-2">
              {stats.featuredStory}
            </div>
            <div className="bp-font-mono text-[11px] font-medium text-[#1B6B42] mt-1.5 tabular-nums">
              {stats.unlockedMilestonesCount} OF {stats.totalMilestonesCount} QUESTS COMPLETE
            </div>
          </div>
        </div>

        {/* Right half of continuous bottom growth track */}
        <div className="mt-auto mb-[32px] relative -ml-7">
          <div className="flex items-end justify-between pr-3 pb-2 pl-[112px]">
            <div className="flex flex-col items-center">
              <span className="rounded-full bg-[#191917] text-white bp-font-mono text-[11px] px-2.5 py-0.5 tabular-nums">
                {stats.completionPct}%
              </span>
              <span className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[5px] border-l-transparent border-r-transparent border-t-[#191917] mt-[1px]" />
            </div>
            <svg viewBox="0 0 28 32" className="w-6 h-7 mb-[-4px]" aria-hidden="true">
              <line x1="25" y1="2" x2="25" y2="30" stroke="#181816" strokeWidth="1.6" />
              <rect x="3" y="3" width="22" height="14" fill="#fff" stroke="#181816" strokeWidth="1" />
              <rect x="3" y="3" width="5.5" height="4.6" fill="#181816" />
              <rect x="14" y="3" width="5.5" height="4.6" fill="#181816" />
              <rect x="8.5" y="7.6" width="5.5" height="4.6" fill="#181816" />
              <rect x="19.5" y="7.6" width="5.5" height="4.6" fill="#181816" />
              <rect x="3" y="12.2" width="5.5" height="4.6" fill="#181816" />
              <rect x="14" y="12.2" width="5.5" height="4.6" fill="#181816" />
            </svg>
          </div>

          <div className="relative h-[56px] rounded-r-full border border-dashed border-[#1c1b18]/45 flex items-center overflow-hidden">
            <div
              className="absolute left-0 top-0 bottom-0 bg-[#7be8b3] rounded-r-full transition-all duration-500"
              style={{ width: `${fillPct}%` }}
            />
            <span className="relative z-10 pl-8 bp-font-serif text-[17px] text-[#17281e]">
              {stats.unlockedMilestonesCount} of {stats.totalMilestonesCount} milestones ({stats.completionPct}%)
            </span>
          </div>

          <div className="flex justify-between pl-14 pr-2 pt-2 bp-font-mono text-[11px] text-[#55524c] tabular-nums">
            <span className="flex flex-col items-center">
              <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />11Y
            </span>
            <span className="flex flex-col items-center">
              <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />15Y
            </span>
            <span className="flex flex-col items-end">
              <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />
              18Y
            </span>
          </div>
        </div>

        <VerticalDotLogStamp className="absolute right-[18px] top-[76px]" />
      </div>
    </div>
  );
};
