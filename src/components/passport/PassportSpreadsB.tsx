import React from 'react';
import {
  BarcodeGraphic,
  BookshelfIcon,
  DailyDriverStamp,
  DotMatrixGiftBox,
  DotMatrixSLogo,
  Exit2026Stamp,
  GoldRenewedSeal,
  LeatherGrainOverlay,
  RepeatShipperStamp,
  VerticalDotAiStudio,
} from './PassportArt';
import { SpineStitches, SpreadEyebrow } from './PassportSpreadsA';

const WHALE_STICKER = '/src/assets/images/bp_whale_sticker_1798182432440.jpg';
const WEDNESDAY_POSTCARD = '/src/assets/images/bp_wednesday_postcard_1798182432172.jpg';
const SHIPPED_STAMP = '/src/assets/images/bp_shipped_stamp_1798182432927.jpg';

/* -------------------------------------------------------------------
   SPREAD 04 — WHAT IT TOOK
------------------------------------------------------------------- */
export const Spread04Left: React.FC = () => (
  <div className="relative w-full h-full bg-[#f4da58] rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] border-[#26388d] shadow-[inset_-24px_0_32px_-18px_rgba(88,68,8,0.24)]">
    <div className="relative h-full p-7 flex flex-col">
      <SpreadEyebrow num="04" label="WHAT IT TOOK" />

      <div className="mt-7">
        <div className="bp-font-display text-[176px] leading-[0.86] text-[#1a1917] tracking-[-0.01em] select-none">
          2.1M
        </div>
        <p className="bp-font-serif text-[27px] leading-[1.16] text-[#1a1917] mt-4 max-w-[330px]">
          tokens generated, enough to fill 7 copies of Moby-Dick.
        </p>
      </div>

      {/* Bookshelf graphic */}
      <div className="mt-7">
        <BookshelfIcon />
      </div>

      {/* Secondary thinking tokens callout */}
      <div className="mt-10 flex items-center gap-4">
        <div className="bp-font-display text-[56px] leading-none text-[#1a1917] tabular-nums">
          981K
        </div>
        <div className="bp-font-serif text-[22px] leading-[1.18] text-[#1a1917]">
          <div>tokens of thinking before</div>
          <div>it answered you.</div>
        </div>
      </div>
    </div>
    <SpineStitches dark />
  </div>
);

const SKILL_TIMELINE = [
  { date: 'SEP 21', name: 'FOCUS MODE', startPct: 50, color: '#8ab1ec', badge: '🎯' },
  { date: 'SEP 23', name: 'SEO', startPct: 51, color: '#d7a872', badge: '🔎' },
  { date: 'OCT 12', name: 'PLANNING MODE', startPct: 56, color: '#b7bde8', badge: '📐' },
  { date: 'OCT 18', name: 'FRONTEND DESIGN', startPct: 58, color: '#9ed2a6', badge: '🏛' },
  { date: 'OCT 28', name: 'GEMINI API', startPct: 60, color: '#8ea8f2', badge: '✦' },
];

export const Spread04Right: React.FC = () => (
  <div className="relative w-full h-full bp-paper rounded-r-[14px] border-r-[4px] border-t-[4px] border-b-[4px] border-[#26388d]/90 shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]">
    <div className="relative h-full p-7 pr-11 flex flex-col">
      <div className="mt-4">
        <h2 className="bp-font-serif text-[32px] leading-none text-[#1a1917]">
          New skills you picked up.
        </h2>
        <div className="bp-font-mono text-[9.5px] tracking-[0.14em] text-[#5c5952] mt-2 uppercase">
          AND WHEN YOU FIRST TRIED EACH ONE
        </div>
      </div>

      {/* Month header rule */}
      <div className="flex justify-between mt-7 pb-1.5 border-b border-black/15 bp-font-mono text-[9px] text-[#524f49]">
        {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m, i) => (
          <span key={i}>{m}</span>
        ))}
      </div>

      {/* 5 Skill Postage Stamp Rows */}
      <div className="flex-1 flex flex-col justify-evenly py-2 relative">
        {SKILL_TIMELINE.map((sk) => (
          <div key={sk.name} className="relative h-[74px] flex items-center">
            {/* Yellow duration bar extending rightward */}
            <div
              className="absolute right-0 h-[18px] rounded-full bg-[#f4da58]"
              style={{ left: `${sk.startPct + 12}%` }}
            />
            {/* Stamp card */}
            <div
              className="relative z-10 w-[86px] bg-white p-[4px] border border-dashed border-black/20 shadow-[0_6px_14px_rgba(20,20,18,0.14)]"
              style={{ marginLeft: `${sk.startPct}%` }}
            >
              <div
                className="h-[46px] flex flex-col items-center justify-center relative rounded-[1px]"
                style={{ backgroundColor: sk.color }}
              >
                <span className="absolute top-0.5 left-1 bp-font-mono text-[6px] text-[#1a1917]/80">
                  {sk.date}
                </span>
                <span className="w-8 h-8 rounded-full bg-white/75 flex items-center justify-center text-[15px] shadow-xs mt-1">
                  {sk.badge}
                </span>
              </div>
              <div className="text-center bp-font-mono text-[6.5px] font-medium text-[#1c1b18] pt-1 leading-tight tracking-[0.04em] truncate">
                {sk.name}
              </div>
            </div>
          </div>
        ))}
      </div>

      <VerticalDotAiStudio className="absolute right-[18px] top-[76px]" />
    </div>

    {/* Overlapping die-cut whale sticker ("=7 MOBY-DICKS / 2.1M TOKENS") */}
    <div
      className="absolute right-[-74px] top-[198px] w-[158px] rotate-[-4deg] z-30 pointer-events-none select-none drop-shadow-[0_14px_22px_rgba(12,24,18,0.34)]"
      aria-hidden="true"
    >
      <div className="bg-[#f5f2ea] p-1 rounded-[22px] border-[3px] border-white overflow-hidden">
        <img
          src={WHALE_STICKER}
          alt="=7 Moby-Dicks 2.1M Tokens sticker"
          referrerPolicy="no-referrer"
          className="w-full h-auto block rounded-[18px]"
        />
      </div>
    </div>
  </div>
);

/* -------------------------------------------------------------------
   SPREAD 05 — YOUR RHYTHM
------------------------------------------------------------------- */
export const Spread05Left: React.FC = () => {
  // 24-hour polar bars matching f_18.5.png (peak 3AM-8AM highlighted in yellow)
  const hours = [
    12, 14, 18, 28, 36, 42, 34, 24, 18, 14, 12, 10,
    10, 12, 14, 16, 12, 14, 18, 24, 30, 38, 26, 18,
  ];
  const peakHours = new Set([3, 4, 5, 6, 7]);

  return (
    <div className="relative w-full h-full bg-[#4b56e6] rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] border-[#26388d] shadow-[inset_-24px_0_32px_-18px_rgba(20,22,78,0.35)]">
      {/* Subtle speckled grain */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.14] pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 0.7px, transparent 0.7px)',
          backgroundSize: '21px 21px',
        }}
      />

      <div className="relative h-full p-7 flex flex-col">
        <SpreadEyebrow num="05" label="YOUR RHYTHM" invert />

        <div className="mt-7">
          <div className="bp-font-serif text-[29px] leading-none text-white">
            You build best on
          </div>
          <div className="bp-font-serif text-[82px] leading-[0.88] text-white mt-2 tracking-[-0.02em]">
            Wednesday
          </div>
          <div className="bp-font-serif text-[82px] leading-[0.88] text-[#f5dc54] tracking-[-0.02em]">
            mornings.
          </div>
        </div>

        {/* Center 24-hour polar clock chart */}
        <div className="mt-auto mb-6 flex items-center justify-center">
          <div className="relative w-[290px] h-[290px] flex items-center justify-center">
            <svg viewBox="0 0 260 260" className="w-full h-full" aria-hidden="true">
              {/* Celestial icons at 12, 3, 6, 9 */}
              {/* Moon top */}
              <path
                d="M126 14a8 8 0 1 0 9 11 6.5 6.5 0 0 1-9-11z"
                fill="#ffffff"
              />
              {/* Sunrise right */}
              <g stroke="#ffffff" strokeWidth="1.4" transform="translate(232,123)">
                <path d="M2 10h16M5 10a5 5 0 0 1 10 0M10 1v3M4 3l2 2M16 3l-2 2" fill="none" />
              </g>
              {/* Sun bottom */}
              <g stroke="#ffffff" strokeWidth="1.4" transform="translate(120,235)">
                <circle cx="10" cy="10" r="4" fill="#ffffff" />
                <path d="M10 1v3M10 16v3M1 10h3M16 10h3M3.5 3.5l2 2M14.5 14.5l2 2M16.5 3.5l-2 2M5.5 14.5l-2 2" />
              </g>
              {/* Sunset left */}
              <g stroke="#ffffff" strokeWidth="1.4" transform="translate(8,123)">
                <path d="M2 10h16M5 10a5 5 0 0 1 10 0M10 1v3M4 3l2 2M16 3l-2 2" fill="none" />
              </g>

              {/* 24 radial bars */}
              {hours.map((len, i) => {
                const angleDeg = i * 15 - 90;
                const isPeak = peakHours.has(i);
                return (
                  <g key={i} transform={`rotate(${angleDeg} 130 130)`}>
                    <rect
                      x={130 + 46}
                      y={130 - 5}
                      width={len * 1.45}
                      height={10}
                      rx={1}
                      fill={isPeak ? '#f5dc54' : 'rgba(255,255,255,0.42)'}
                    />
                  </g>
                );
              })}

              {/* Center dashed ring */}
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

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="bp-font-mono text-[8.5px] tracking-[0.14em] text-white/85 uppercase">
                YOUR PEAK
              </span>
              <span className="bp-font-display text-[20px] leading-none text-[#f5dc54] tracking-[0.02em] mt-1">
                3AM-8AM
              </span>
            </div>
          </div>
        </div>
      </div>
      <SpineStitches />
    </div>
  );
};

const WEEK_BARS = [
  { day: 'MON', pct: 68, active: false },
  { day: 'TUE', pct: 66, active: false },
  { day: 'WED', pct: 80, active: true },
  { day: 'THU', pct: 46, active: false },
  { day: 'FRI', pct: 26, active: false },
  { day: 'SAT', pct: 48, active: false },
  { day: 'SUN', pct: 4, active: false },
];

export const Spread05Right: React.FC = () => (
  <div className="relative w-full h-full bp-paper rounded-r-[14px] border-r-[4px] border-t-[4px] border-b-[4px] border-[#26388d]/90 shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]">
    <div className="relative h-full p-8 pr-11 flex flex-col">
      <div className="mt-4">
        <div className="bp-font-serif text-[32px] leading-none text-[#1a1917]">
          Your longest streak
        </div>
        <div className="bp-font-display text-[174px] leading-[0.86] text-[#4554ee] mt-2 select-none">
          6
        </div>
        <div className="bp-font-serif text-[30px] leading-none text-[#1a1917] mt-1">
          days in a row.
        </div>
      </div>

      {/* 6 yellow crossed calendar tiles */}
      <div className="mt-8">
        <div className="bp-font-mono text-[9.5px] tracking-[0.14em] text-[#55524c] uppercase mb-2.5">
          OCT 26 – OCT 31
        </div>
        <div className="flex items-center gap-2">
          {[26, 27, 28, 29, 30, 31].map((d) => (
            <div
              key={d}
              className="relative w-[38px] h-[38px] bg-[#f4da58] border border-black/20 flex items-center justify-center"
            >
              <span className="absolute top-[2px] left-[3px] bp-font-mono text-[7px] text-[#1a1917]/80">
                {d}
              </span>
              <svg viewBox="0 0 28 28" className="w-6 h-6 mt-1" aria-hidden="true">
                <path
                  d="M4 4L24 24M24 4L4 24"
                  stroke="#4554ee"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          ))}
        </div>
      </div>

      {/* Weekly bar chart */}
      <div className="mt-auto mb-2">
        <div className="bp-font-mono text-[9.5px] tracking-[0.14em] text-[#55524c] uppercase mb-4">
          WHAT YOUR TYPICAL WEEK LOOKS LIKE
        </div>
        <div className="flex items-end justify-between gap-2.5 h-[126px] border-b border-black/15 pb-1">
          {WEEK_BARS.map((b) => (
            <div key={b.day} className="flex-1 flex flex-col items-center justify-end h-full">
              <div
                className={`w-full transition-all ${
                  b.active ? 'bg-[#4554ee]' : 'bg-[#bcc0f1]'
                }`}
                style={{ height: `${b.pct}%` }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between gap-2.5 pt-1.5 bp-font-mono text-[9px] text-[#55524c]">
          {WEEK_BARS.map((b) => (
            <span
              key={b.day}
              className={`flex-1 text-center ${
                b.active ? 'text-[#4554ee] font-semibold' : ''
              }`}
            >
              {b.day}
            </span>
          ))}
        </div>
      </div>

      <VerticalDotAiStudio className="absolute right-[18px] top-[76px]" />
    </div>

    {/* Overlapping vintage postcard top-right */}
    <div
      className="absolute right-[-18px] top-[24px] w-[142px] h-[182px] bg-white p-[4px] shadow-[0_12px_26px_rgba(12,24,18,0.28)] rotate-[-5deg] z-20 overflow-hidden select-none"
      aria-hidden="true"
    >
      <div className="relative w-full h-full overflow-hidden">
        <img
          src={WEDNESDAY_POSTCARD}
          alt="Greetings from Wednesday Mornings postcard"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute top-2 left-2 bp-font-serif text-[12px] text-[#283834] font-semibold drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)]">
          Greetings from
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#161a18]/90 via-[#161a18]/45 to-transparent p-2.5 pt-6 text-center">
          <div className="bp-font-display text-[22px] leading-[0.88] text-[#f5dc54] tracking-[0.02em]">
            WEDNESDAY
          </div>
          <div className="bp-font-display text-[13px] leading-none text-white tracking-[0.08em] mt-0.5">
            MORNINGS
          </div>
          <div className="bp-font-mono text-[6px] tracking-[0.14em] text-white/80 mt-1">
            3AM · EARLY BIRD
          </div>
        </div>
      </div>
    </div>

    {/* Monochrome circular "DAILY DRIVER" gauge stamp below postcard */}
    <div className="absolute right-[52px] top-[214px] w-[104px] h-[104px] rotate-[6deg] z-10 pointer-events-none">
      <DailyDriverStamp className="w-full h-full" />
    </div>
  </div>
);

/* -------------------------------------------------------------------
   SPREAD 06 — OUT IN THE WORLD
------------------------------------------------------------------- */
export const Spread06Left: React.FC = () => (
  <div className="relative w-full h-full bg-[#77f0b6] rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] border-[#26388d] shadow-[inset_-24px_0_32px_-18px_rgba(10,64,40,0.22)]">
    <div className="relative h-full p-7 flex flex-col">
      <SpreadEyebrow num="06" label="OUT IN THE WORLD" />

      {/* Dark charcoal airport split-flap departure board */}
      <div className="mt-5 rounded-[14px] bp-charcoal p-6 shadow-[0_14px_30px_rgba(10,36,24,0.28)] relative">
        <div className="flex items-center justify-between border-b border-[#77f0b6]/30 pb-3">
          <span className="bp-font-display text-[25px] leading-none text-[#77f0b6] tracking-[0.02em]">
            APPS YOU SHIPPED
          </span>
          <span className="bp-font-mono text-[10px] tracking-[0.12em] text-white/65">
            IN 2026
          </span>
        </div>

        {/* Mechanical Split-Flap Tile */}
        <div className="flex items-center justify-center py-7">
          <div className="relative w-[178px] h-[206px] rounded-[12px] bg-[#2e2d29] shadow-[inset_0_2px_4px_rgba(255,255,255,0.08),0_12px_24px_rgba(0,0,0,0.45)] flex items-center justify-center overflow-hidden bp-split-flap-anim">
            <span className="bp-font-display text-[170px] leading-none text-[#f4f1ea] select-none translate-y-[2px]">
              2
            </span>
            {/* Center hinge slit */}
            <div className="absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 bg-[#161513] z-10" />
            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-[5px] h-[16px] rounded-full bg-[#5c5a54] z-20" />
            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 w-[5px] h-[16px] rounded-full bg-[#5c5a54] z-20" />
          </div>
        </div>

        {/* Overlapping blue Repeat Shipper ink stamp */}
        <div className="absolute -right-[22px] -bottom-[46px] w-[132px] h-[132px] rotate-[-6deg] pointer-events-none z-20">
          <RepeatShipperStamp className="w-full h-full" />
        </div>
      </div>

      {/* Bottom tagline + curved ink arrow */}
      <div className="mt-auto mb-5 flex items-center gap-4">
        <div className="bp-font-serif text-[32px] leading-[1.08] text-[#17281e]">
          <div>Built to share</div>
          <div>with the world.</div>
        </div>
        <svg viewBox="0 0 180 40" className="w-[155px] h-10 mt-6 -mr-12" aria-hidden="true">
          <path
            d="M4 34 Q 88 2 170 24"
            fill="none"
            stroke="#17281e"
            strokeWidth="1.4"
          />
          <path d="M161 17 L171 24 L160 29" fill="none" stroke="#17281e" strokeWidth="1.4" />
        </svg>
      </div>
    </div>
    <SpineStitches dark />
  </div>
);

export const Spread06Right: React.FC = () => (
  <div className="relative w-full h-full bp-charcoal rounded-r-[14px] border-r-[4px] border-t-[4px] border-b-[4px] border-[#26388d]/90 shadow-[inset_22px_0_30px_-20px_rgba(0,0,0,0.45)]">
    {/* Top-right scalloped rocket postage stamp */}
    <div
      className="absolute right-[66px] top-[44px] w-[108px] bg-[#213063] p-1.5 shadow-[0_8px_18px_rgba(0,0,0,0.38)]"
      style={{
        outline: '3px dotted rgba(240,240,240,0.22)',
        outlineOffset: '-2px',
      }}
    >
      <div className="flex justify-between bp-font-mono text-[8px] text-white/90 px-0.5 mb-1">
        <span>2 APPS</span>
        <span>26</span>
      </div>
      <div className="w-full aspect-square overflow-hidden bg-[#0e1938]">
        <img
          src={SHIPPED_STAMP}
          alt="Shipped 2026 rocket postage stamp"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="flex items-end justify-between mt-1 px-0.5">
        <span className="bp-font-display text-[15px] leading-none text-white tracking-[0.04em]">
          SHIPPED
        </span>
        <span className="bp-font-mono text-[7px] text-white/75">2026</span>
      </div>
    </div>

    {/* Center tilted gold-rimmed ADMIT ONE ticket ("AND 1 MORE") */}
    <div className="absolute left-[118px] top-[198px] w-[178px] h-[282px] rotate-[-5deg] bg-[#ebe6da] rounded-[6px] shadow-[0_18px_36px_rgba(0,0,0,0.52)] flex flex-col justify-between p-4 border-l-[6px] border-r-[6px] border-[#c8a33a]">
      {/* Side punch notches */}
      <span className="absolute -left-[12px] top-[62px] w-[14px] h-[14px] rounded-full bg-[#1e1e1c]" />
      <span className="absolute -right-[12px] top-[62px] w-[14px] h-[14px] rounded-full bg-[#1e1e1c]" />

      <div className="text-center border-b border-black/15 pb-2">
        <div className="bp-font-display text-[29px] leading-none text-[#1c1b18] tracking-[0.08em]">
          ADMIT
        </div>
        <div className="bp-font-mono text-[13px] font-medium text-[#c0392b] tracking-[0.18em] mt-0.5">
          ONE
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <span
          className="bp-font-mono text-[20px] font-semibold tracking-[0.18em] text-[#a32e2e]"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          AND 1 MORE
        </span>
      </div>

      <div className="border-t border-black/15 pt-2 flex flex-col items-center gap-1">
        <span className="bp-font-mono text-[6.5px] tracking-[0.16em] text-[#55524c]">
          1 MORE APP LIVE
        </span>
        <BarcodeGraphic className="w-full h-[22px]" bars={34} />
      </div>
    </div>

    {/* Floating bottom-right holographic silver ADMIT ONE ticket */}
    <div className="absolute right-[-74px] bottom-[-44px] w-[166px] h-[266px] rotate-[7deg] bg-[linear-gradient(155deg,#eef2f6_0%,#d4dee8_45%,#e9eef4_100%)] rounded-[6px] shadow-[0_22px_42px_rgba(4,16,10,0.52)] flex flex-col justify-between p-4 border-l-[6px] border-r-[6px] border-[#96b4d2]/55 z-30">
      <span className="absolute -left-[12px] top-[58px] w-[14px] h-[14px] rounded-full bg-[#2b6844]" />
      <span className="absolute -right-[12px] top-[58px] w-[14px] h-[14px] rounded-full bg-[#2b6844]" />

      <div className="text-center border-b border-black/15 pb-2">
        <div className="bp-font-display text-[26px] leading-none text-[#1c1b18] tracking-[0.08em]">
          ADMIT
        </div>
        <div className="bp-font-mono text-[12px] font-medium text-[#c0392b] tracking-[0.18em] mt-0.5">
          ONE
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-1">
        <span
          className="bp-font-mono text-[11.5px] font-medium tracking-[0.08em] text-[#1c1b18] text-center leading-tight"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          SFSHARMUCU
          <br />
          LTURAL2026
          <br />
          .AI.STUDIO
        </span>
      </div>

      <div className="border-t border-black/15 pt-2 flex flex-col items-center gap-1">
        <span className="bp-font-mono text-[6px] tracking-[0.12em] text-[#454a52]">
          2 SHIPPED · REPEAT SHIPPER
        </span>
        <BarcodeGraphic className="w-full h-[20px]" bars={32} />
      </div>
    </div>
  </div>
);

/* -------------------------------------------------------------------
   SPREAD 07 — EXIT 2026
------------------------------------------------------------------- */
export const Spread07Left: React.FC = () => (
  <div className="relative w-full h-full bp-paper rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] border-[#26388d] shadow-[inset_-24px_0_32px_-18px_rgba(20,18,16,0.18)]">
    <div className="relative h-full p-7 flex flex-col">
      <SpreadEyebrow num="07" label="EXIT 2026" />

      <div className="bp-font-serif text-[34px] leading-[1.08] text-[#1c1b18] mt-5">
        <div>Your year,</div>
        <div>by the numbers.</div>
      </div>

      <div className="mt-7 flex flex-col">
        {[
          { value: '4', label: 'apps built', pill: 'bg-[#ec5d78] text-[#280b12]' },
          { value: '2.1M', label: 'tokens generated', pill: 'bg-[#f4da58] text-[#2b2407]' },
          { value: '2', label: 'apps shipped', pill: 'bg-[#77f0b6] text-[#0c2d1d]' },
        ].map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between py-4 border-t border-black/10"
          >
            <span className="bp-font-sans text-[82px] font-light leading-[0.88] text-[#1c1b18] tabular-nums tracking-[-0.04em]">
              {row.value}
            </span>
            <span
              className={`rounded-full px-4 py-1.5 bp-font-serif text-[16px] font-semibold leading-none ${row.pill}`}
            >
              {row.label}
            </span>
          </div>
        ))}
      </div>

      {/* Integrations postmark card */}
      <div className="mt-auto rounded-[6px] border border-black/10 bg-[#ece9e2]/70 p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="bp-font-mono text-[8.5px] tracking-[0.16em] text-[#55524c] uppercase">
            INTEGRATIONS YOU USED
          </span>
          <span className="inline-flex gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#4554ee]" />
            <span className="w-2 h-2 rounded-full bg-[#f4da58]" />
            <span className="w-2 h-2 rounded-full bg-[#77f0b6]" />
            <span className="w-2 h-2 rounded-full bg-[#ec5d78]" />
          </span>
        </div>
        <div className="relative flex items-center justify-center py-2">
          {/* Wavy cancellation lines */}
          <svg viewBox="0 0 260 40" className="w-[150px] h-10 absolute left-0 opacity-45" aria-hidden="true">
            {[6, 14, 22, 30].map((y) => (
              <path
                key={y}
                d={`M0 ${y} Q 18 ${y - 6}, 36 ${y} T 72 ${y} T 108 ${y} T 144 ${y}`}
                fill="none"
                stroke="#1c1b18"
                strokeWidth="1.2"
              />
            ))}
          </svg>
          <div className="relative z-10 w-[56px] bg-white border border-dashed border-black/25 p-1 text-center shadow-xs">
            <div className="h-[34px] bg-[#8ea8f2] flex items-center justify-center text-[15px] text-[#1c2350]">
              ✦
            </div>
            <div className="bp-font-mono text-[5px] text-[#1c1b18] pt-0.5">GEMINI API</div>
          </div>
        </div>
      </div>
    </div>
    <SpineStitches dark />
  </div>
);

export const Spread07Right: React.FC = () => (
  <div className="relative w-full h-full bp-paper rounded-r-[14px] overflow-hidden border-r-[4px] border-t-[4px] border-b-[4px] border-[#26388d]/90 shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]">
    <div className="relative h-full p-8 pr-11 flex flex-col">
      <div className="mt-7">
        <h2 className="bp-font-display text-[92px] leading-[0.88] text-[#d94462] tracking-[0.01em] uppercase">
          <div>SHIP IT</div>
          <div>IN 2027?</div>
        </h2>
      </div>

      <div className="border-t border-black/10 mt-10 pt-5">
        <div className="bp-font-mono text-[9.5px] tracking-[0.16em] text-[#77736b] uppercase">
          ONE THAT GOT AWAY
        </div>
        <div className="bp-font-sans text-[19px] font-medium text-[#1c1b18] mt-1.5">
          Redline — Founder Pitch Deck Analyzer
        </div>
        <div className="bp-font-serif italic text-[19px] text-[#55524c] mt-0.5">
          22 turns in, not shipped yet.
        </div>
      </div>

      <div className="mt-auto mb-10 flex items-center justify-between pr-4">
        <Exit2026Stamp year={2026} />
        <GoldRenewedSeal year={2027} />
      </div>

      <VerticalDotAiStudio className="absolute right-[18px] top-[76px]" />
    </div>
  </div>
);

/* -------------------------------------------------------------------
   BACK COVER + "What Will You Build Next?" Card (State 8)
------------------------------------------------------------------- */
export const BackCoverSpread: React.FC<{
  onReplay: () => void;
  onStartNew: () => void;
}> = ({ onReplay, onStartNew }) => (
  <div className="relative w-full h-full flex items-center justify-between gap-[44px]">
    {/* Closed Cobalt Leather Back Cover */}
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
      className="relative w-[476px] h-[610px] bp-leather-back rounded-l-[16px] rounded-r-[4px] overflow-hidden cursor-pointer select-none shadow-[0_28px_60px_rgba(6,20,12,0.52),0_8px_18px_rgba(6,20,12,0.36)] border-l border-t border-b border-white/10"
    >
      {/* Blank backs of peeking tabs on left/top/bottom */}
      <LeatherGrainOverlay id="bp-back-leather" opacity={0.32} />

      {/* Spine crease on right */}
      <div
        aria-hidden="true"
        className="absolute right-[26px] top-0 bottom-0 w-[11px] bg-[linear-gradient(90deg,rgba(12,18,52,0.45)_0%,rgba(52,70,150,0.2)_55%,rgba(12,18,52,0.58)_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-[10px] right-[40px] rounded-l-[10px] border border-dashed border-[#c7d3ff]/20 pointer-events-none"
      />

      {/* Centered blind-debossed S emblem */}
      <div className="absolute inset-0 flex items-center justify-center pr-[20px]">
        <DotMatrixSLogo variant="deboss" />
      </div>

      {/* Bottom silver micro text */}
      <div className="absolute bottom-[36px] left-0 right-0 flex justify-center pr-[20px]">
        <span className="bp-font-mono text-[8.5px] tracking-[0.18em] bp-foil-text uppercase">
          AI STUDIO BUILDER PASSPORT
        </span>
      </div>
    </div>

    {/* Right warm cream card: "What Will You Build Next?" */}
    <div className="relative w-[464px] h-[590px] bg-[#f4ece0] shadow-[0_28px_56px_rgba(8,22,14,0.44)] p-8 flex flex-col justify-between select-none">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="bp-font-sans text-[26px] font-medium leading-[1.08] tracking-[-0.02em] text-[#141412]">
          <div>What Will You</div>
          <div>Build Next?</div>
        </div>
        <div className="bp-font-sans text-[26px] font-medium leading-[1.08] tracking-[-0.02em] text-[#141412] text-right">
          <div>AI Studio</div>
          <div>2027</div>
        </div>
      </div>

      {/* Center Black Halftone Gift Box */}
      <div className="my-4 px-1">
        <DotMatrixGiftBox />
      </div>

      {/* Footer CTAs */}
      <div>
        <div className="border-t border-[#141412]/15 pt-4 mb-5">
          <div className="bp-font-sans text-[12px] text-[#6d6962]">
            Continue draft · 22 turns
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="w-full flex items-center justify-between text-left mt-1 bp-font-sans text-[22px] font-medium text-[#141412] hover:opacity-75 transition-opacity cursor-pointer"
          >
            <span className="truncate pr-3">Open &quot;Redline — Founder Pitch...</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onStartNew}
          className="w-full h-[54px] bg-[#141412] hover:bg-[#2a2926] text-white px-6 flex items-center justify-between bp-font-sans text-[17px] font-medium transition-colors cursor-pointer"
        >
          <span>Start a new app</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  </div>
);
