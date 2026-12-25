import React from 'react';
import {
  BarcodeGraphic,
  DotMatrixSLogo,
  LeatherGrainOverlay,
  VerticalDotAiStudio,
} from './PassportArt';

export interface PassportAppCard {
  id: string;
  label: string;
  shortCode: string;
  bg: string;
  textColor?: string;
  image?: string;
  darkPreview?: boolean;
  rotate: string;
  description: string;
  turns: number;
}

export const PASSPORT_APPS: PassportAppCard[] = [
  {
    id: 'dbi',
    label: 'Digital Behaviour Instit...',
    shortCode: 'DBI',
    bg: '#1c1710',
    textColor: '#d9c58d',
    darkPreview: true,
    rotate: '-3deg',
    description: 'Behavioral systems portal crafted with warm editorial contrast.',
    turns: 18,
  },
  {
    id: 'redline',
    label: 'Redline — Founder Pitch Deck',
    shortCode: 'RF',
    bg: '#96d5ba',
    textColor: '#1a1b19',
    rotate: '2.5deg',
    description: 'Founder pitch deck analyzer currently 22 turns into development.',
    turns: 22,
  },
  {
    id: 'ink',
    label: 'Ink & Folio — Digital Sketchbooks...',
    shortCode: 'IF',
    bg: '#bab6e8',
    textColor: '#181816',
    rotate: '-1deg',
    description: 'Tactile digital sketchbook workspace with layered paper grains.',
    turns: 15,
  },
  {
    id: 'stage',
    label: 'sfsharmucultural20...',
    shortCode: 'STAGE',
    bg: '#b91224',
    textColor: '#ffffff',
    image: '/src/assets/images/bp_stage_card_1798182433967.jpg',
    rotate: '1.5deg',
    description: 'Dramatic live-performance cultural festival showcase shipped in 2026.',
    turns: 167,
  },
  {
    id: 'cultural',
    label: 'sfsharmucultural202',
    shortCode: 'S',
    bg: '#ec92a5',
    textColor: '#171715',
    rotate: '-2deg',
    description: 'Companion event hub and ticket portal dispatched to audiences.',
    turns: 42,
  },
];

const STAGE_IMAGE = '/src/assets/images/bp_stage_card_1798182433967.jpg';

const MONTH_STAMPS = [
  { code: 'JAN', sub: 'NOT STARTED', state: 'empty' as const },
  { code: 'FEB', sub: 'NOT STARTED', state: 'empty' as const },
  { code: 'MAR', sub: 'NOT STARTED', state: 'empty' as const },
  { code: 'APR', sub: 'NOT STARTED', state: 'empty' as const },
  { code: 'MAY', sub: 'NOT STARTED', state: 'empty' as const },
  { code: 'JUN', sub: 'NOT STARTED', state: 'empty' as const },
  { code: 'JUL', sub: 'NOT STARTED', state: 'empty' as const },
  { code: 'AUG', sub: 'NOT STARTED', state: 'empty' as const },
  { code: 'SEP', sub: '3 DAYS', state: 'ring' as const },
  { code: 'OCT', sub: '10 DAYS', state: 'peak' as const },
  { code: 'NOV', sub: '7 DAYS', state: 'ring' as const },
  { code: 'DEC', sub: 'OFF', state: 'off' as const },
];

/* Eyebrow label pill used top-left of every spread */
export const SpreadEyebrow: React.FC<{
  num: string;
  label: string;
  invert?: boolean;
}> = ({ num, label, invert = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <span
      className={`inline-flex items-center justify-center rounded-full px-2.5 py-[3px] bp-font-mono text-[10px] font-medium tracking-[0.06em] ${
        invert ? 'bg-[#f4f1ea] text-[#28329e]' : 'bg-[#191917] text-[#f4f1ea]'
      }`}
    >
      № {num}
    </span>
    <span
      className={`bp-font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase ${
        invert ? 'text-[#f4f1ea]/90' : 'text-[#1c1b18]/80'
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
   COVER FRONT (Closed Cobalt Leather Passport)
------------------------------------------------------------------- */
export const CoverFrontFace: React.FC<{
  onOpen: () => void;
}> = ({ onOpen }) => (
  <div
    onClick={onOpen}
    role="button"
    tabIndex={0}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onOpen();
      }
    }}
    aria-label="Open Builder Passport"
    className="relative w-full h-full bp-leather-front rounded-r-[16px] rounded-l-[4px] overflow-hidden cursor-pointer select-none shadow-[0_28px_60px_rgba(6,20,12,0.52),0_8px_18px_rgba(6,20,12,0.36)] border-r border-t border-b border-white/10"
  >
    <LeatherGrainOverlay id="bp-front-leather" opacity={0.28} />

    {/* Recessed vertical spine groove on the left */}
    <div
      aria-hidden="true"
      className="absolute left-[26px] top-0 bottom-0 w-[11px] bg-[linear-gradient(90deg,rgba(12,18,52,0.58)_0%,rgba(52,70,150,0.22)_55%,rgba(12,18,52,0.45)_100%)]"
    />
    <div
      aria-hidden="true"
      className="absolute left-0 top-0 bottom-0 w-[12px] bg-[linear-gradient(90deg,rgba(255,255,255,0.12)_0%,transparent_100%)]"
    />

    {/* Subtle perimeter leather blind-stitch border */}
    <div
      aria-hidden="true"
      className="absolute inset-[10px] left-[40px] rounded-r-[10px] border border-dashed border-[#c7d3ff]/20 pointer-events-none"
    />

    {/* Foil Header */}
    <div className="relative z-10 flex items-start justify-between px-9 pl-[52px] pt-[28px]">
      <span className="bp-font-sans text-[10.5px] font-semibold tracking-[0.06em] bp-foil-text pt-1">
        AI STUDIO
      </span>
      <div className="text-center leading-[0.88] bp-font-display text-[38px] tracking-[0.03em] bp-foil-text">
        <div>BUILDER</div>
        <div>PASSPORT</div>
      </div>
      <span className="bp-font-mono text-[10.5px] font-medium tracking-[0.06em] bp-foil-text pt-1">
        2026
      </span>
    </div>

    {/* Center Dot-Matrix S Foil Emblem */}
    <div className="relative z-10 flex items-center justify-center mt-[68px]">
      <div className="relative overflow-hidden rounded-2xl">
        <DotMatrixSLogo variant="foil" />
        {/* Animated light sheen across foil logo on load */}
        <div
          aria-hidden="true"
          className="bp-foil-sheen absolute inset-y-0 -left-1/2 w-[55%] bg-gradient-to-r from-transparent via-white/70 to-transparent pointer-events-none"
        />
      </div>
    </div>

    {/* Bottom Embossed Holder Name */}
    <div className="absolute bottom-[36px] left-0 right-0 flex justify-center z-10 pl-[18px]">
      <span className="bp-font-sans text-[13px] font-bold tracking-[0.14em] bp-foil-text uppercase">
        AKSHIT
      </span>
    </div>
  </div>
);

/* -------------------------------------------------------------------
   SPREAD 01 — YOUR YEAR (Left Page & Right Page)
------------------------------------------------------------------- */
export const Spread01Left: React.FC = () => {
  // Deterministic halftone dot-portrait matrix with AK monogram
  const avatarDots = React.useMemo(() => {
    const out: Array<{ cx: number; cy: number; r: number }> = [];
    const cols = 38;
    const rows = 42;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const nx = (c + 0.5) / cols;
        const ny = (r + 0.5) / rows;
        const dHead = Math.hypot(nx - 0.5, (ny - 0.34) * 1.05);
        const dBody = Math.hypot((nx - 0.5) * 0.92, (ny - 0.98) * 1.15);
        if (dHead < 0.23 || dBody < 0.42) {
          out.push({ cx: c * 5.2 + 2.6, cy: r * 5.2 + 2.6, r: 2.35 });
        } else if ((r * 7 + c * 13) % 19 === 0) {
          out.push({ cx: c * 5.2 + 2.6, cy: r * 5.2 + 2.6, r: 0.72 });
        }
      }
    }
    return out;
  }, []);

  return (
    <div className="relative w-full h-full bp-paper rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[5px] border-b-[5px] border-[#26388d] shadow-[inset_-24px_0_32px_-18px_rgba(20,18,16,0.18)]">
      <div className="relative h-full p-7 flex flex-col justify-between">
        <SpreadEyebrow num="01" label="YOUR YEAR" />

        {/* Upper row: Halftone AK Avatar + Right KPIs */}
        <div className="flex items-start gap-5 mt-5">
          {/* Avatar frame with coral L-shaped offset shadow */}
          <div className="relative shrink-0">
            <div
              aria-hidden="true"
              className="absolute right-[-8px] bottom-[-8px] top-[18px] left-[18px] bg-[#ed5f7b]"
            />
            <div className="relative w-[198px] h-[218px] bg-[#f4f2ec] border border-[#1d2268]/10 overflow-hidden">
              {/* Viewfinder corner brackets */}
              <span className="absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t-[3px] border-l-[3px] border-[#3d4cf0]" />
              <span className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t-[3px] border-r-[3px] border-[#3d4cf0]" />
              <span className="absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b-[3px] border-l-[3px] border-[#3d4cf0]" />
              <span className="absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b-[3px] border-r-[3px] border-[#3d4cf0]" />

              <svg viewBox="0 0 198 218" className="w-full h-full">
                <g fill="#4251f0">
                  {avatarDots.map((d, i) => (
                    <circle key={i} cx={d.cx} cy={d.cy} r={d.r} />
                  ))}
                </g>
                {/* Solid head fill behind AK monogram */}
                <circle cx="99" cy="74" r="39" fill="#4251f0" opacity="0.92" />
                <text
                  x="99"
                  y="90"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="48"
                  className="bp-font-display"
                >
                  AK
                </text>
                {/* Subtle shoulder sparkle */}
                <path
                  d="M132 162l2.2 5.2 5.2 2.2-5.2 2.2-2.2 5.2-2.2-5.2-5.2-2.2 5.2-2.2z"
                  fill="#ffffff"
                />
              </svg>
            </div>
          </div>

          {/* Right side metrics */}
          <div className="flex-1 pt-2 pl-2">
            <div className="bp-font-mono text-[9.5px] tracking-[0.14em] text-[#5c5952] uppercase">
              DAYS IN BUILD
            </div>
            <div className="bp-font-sans text-[34px] font-medium leading-none text-[#4251f0] tabular-nums mt-1">
              20
            </div>
            <div className="w-full h-px bg-[#1c1b18]/10 my-5" />
            <div className="bp-font-mono text-[9.5px] tracking-[0.14em] text-[#5c5952] uppercase">
              APPS BUILT
            </div>
            <div className="bp-font-sans text-[34px] font-medium leading-none text-[#1c1b18] tabular-nums mt-1">
              4
            </div>
          </div>
        </div>

        {/* Giant condensed cobalt display name with coral offset */}
        <div className="mt-5 mb-2">
          <div
            className="bp-font-display text-[116px] leading-[0.86] tracking-[0.015em] text-[#4554ee] uppercase select-none"
            style={{ textShadow: '3px 3px 0 #ed5f7b' }}
          >
            AKSHIT
          </div>
        </div>

        {/* Bottom MRZ passport strip */}
        <div className="rounded-[4px] bg-[#e6e3dc]/85 px-3 py-2.5 bp-font-mono text-[10px] leading-[1.65] tracking-[0.14em] text-[#3a3833] uppercase">
          <div className="truncate">P&lt;AIS&lt;&lt;AKSHIT&lt;&lt;BUILD&lt;YEAR&lt;2026&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div>
          <div className="truncate">AIS2026&lt;&lt;20D&lt;&lt;3M12&lt;&lt;PEAK&lt;OCT&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;26</div>
        </div>
      </div>
      <SpineStitches dark />
    </div>
  );
};

export const Spread01Right: React.FC = () => (
  <div className="relative w-full h-full bp-paper rounded-r-[14px] border-r-[4px] border-t-[4px] border-b-[4px] border-[#26388d]/90 shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]">
    <div className="relative h-full p-8 pr-11 flex flex-col">
      <h2 className="bp-font-display text-[48px] leading-[0.95] text-[#1a1a18] mt-7">
        YOUR YEAR, STAMPED
      </h2>
      <p className="bp-font-serif text-[20px] leading-[1.28] text-[#2c2a26] mt-3 max-w-[330px]">
        You started in September and built on 20 days. October was your busiest month.
      </p>

      {/* 4x3 monthly ink stamps grid */}
      <div className="grid grid-cols-4 gap-y-7 gap-x-4 mt-11 max-w-[385px]">
        {MONTH_STAMPS.map((m) => (
          <div key={m.code} className="flex items-center justify-center">
            {m.state === 'empty' && (
              <div className="w-[62px] h-[62px] rounded-full flex flex-col items-center justify-center opacity-22 text-[#6b6862]">
                <span className="bp-font-display text-[20px] leading-none">{m.code}</span>
                <span className="bp-font-mono text-[6px] tracking-[0.08em] mt-0.5">
                  {m.sub}
                </span>
              </div>
            )}
            {m.state === 'off' && (
              <div className="w-[62px] h-[62px] rounded-full flex flex-col items-center justify-center opacity-45 text-[#4e4c47]">
                <span className="bp-font-display text-[20px] leading-none">{m.code}</span>
                <span className="bp-font-mono text-[7px] tracking-[0.08em] mt-0.5">
                  {m.sub}
                </span>
              </div>
            )}
            {m.state === 'ring' && (
              <div className="w-[66px] h-[66px] rounded-full border-[1.6px] border-[#4f5ce8]/75 flex flex-col items-center justify-center text-[#3f4de0] bg-[#4f5ce8]/[0.04]">
                <span className="bp-font-display text-[17px] leading-none">{m.code}</span>
                <span className="bp-font-mono text-[6.5px] tracking-[0.06em] mt-1 font-medium">
                  {m.sub}
                </span>
              </div>
            )}
            {m.state === 'peak' && (
              <div className="relative w-[78px] h-[78px] flex items-center justify-center">
                {/* Outer coral double stamp ring */}
                <div className="absolute inset-[-4px] rounded-full border-[2.5px] border-[#ea4e69] opacity-90" />
                <div className="absolute inset-[-1px] rounded-full border-[1.2px] border-[#ea4e69]/70 rotate-12" />
                <div className="w-[70px] h-[70px] rounded-full bg-[#4554f0] text-white flex flex-col items-center justify-center shadow-sm">
                  <span className="bp-font-display text-[23px] leading-none tracking-[0.03em]">
                    {m.code}
                  </span>
                  <span className="bp-font-mono text-[7px] tracking-[0.06em] mt-0.5 font-medium">
                    {m.sub}
                  </span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Vertical dot-matrix AI STUDIO along right edge */}
      <VerticalDotAiStudio className="absolute right-[18px] top-[76px]" />
    </div>

    {/* Overlapping red "HELLO my name is AKSHIT" sticker off bottom-right */}
    <div
      className="absolute right-[-56px] bottom-[-6px] w-[196px] rounded-[11px] bg-white p-[5px] shadow-[0_14px_26px_rgba(12,24,18,0.34)] rotate-[-10deg] z-30 select-none"
      aria-hidden="true"
    >
      <div className="rounded-[8px] overflow-hidden border border-[#d6435e]/20">
        <div className="bg-[#e14b66] text-white text-center pt-1.5 pb-1">
          <div className="bp-font-display text-[22px] leading-none tracking-[0.06em]">
            HELLO
          </div>
          <div className="bp-font-serif italic text-[11px] leading-tight -mt-0.5">
            my name is
          </div>
        </div>
        <div className="bg-[#f9f8f5] py-3.5 text-center">
          <span className="bp-font-hand text-[34px] font-bold tracking-[0.06em] text-[#171715] leading-none inline-block rotate-[-2deg]">
            AKSHIT
          </span>
        </div>
        <div className="bg-[#e14b66] text-white text-center py-[3px] bp-font-mono text-[7px] tracking-[0.14em] uppercase">
          BUILDER · CLASS OF 2026
        </div>
      </div>
    </div>
  </div>
);

/* -------------------------------------------------------------------
   SPREAD 02 — WHAT YOU BUILT + Foldout "THE WALL"
------------------------------------------------------------------- */
export const Spread02Left: React.FC = () => (
  <div className="relative w-full h-full bg-[#f06478] rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] border-[#26388d] shadow-[inset_-24px_0_32px_-18px_rgba(68,12,22,0.28)]">
    {/* Subtle paper speckles */}
    <div
      aria-hidden="true"
      className="absolute inset-0 opacity-[0.12] pointer-events-none"
      style={{
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 0.7px, transparent 0.7px)',
        backgroundSize: '19px 19px',
      }}
    />
    <div className="relative h-full p-7 flex flex-col">
      <SpreadEyebrow num="02" label="WHAT YOU BUILT" />

      <div className="flex-1 flex flex-col justify-center -mt-4">
        <div className="bp-font-display text-[350px] leading-[0.78] text-[#1b1a17] select-none -ml-2">
          4
        </div>
        <div className="bp-font-serif text-[46px] leading-none text-[#1b1a17] mt-5">
          apps built.
        </div>
      </div>
    </div>
    <SpineStitches />
  </div>
);

export const Spread02Right: React.FC<{
  wallOpen: boolean;
  onToggleWall: () => void;
  onSelectApp: (app: PassportAppCard) => void;
}> = ({ wallOpen, onToggleWall, onSelectApp }) => {
  // Exact 2026 barcode heatmap intensities matching f_8.5.png
  const heatmapRows = [
    { month: 'JAN', bars: [] as Array<{ pos: number; alpha: number }> },
    { month: 'FEB', bars: [] },
    { month: 'MAR', bars: [] },
    { month: 'APR', bars: [] },
    { month: 'MAY', bars: [] },
    { month: 'JUN', bars: [] },
    { month: 'JUL', bars: [] },
    { month: 'AUG', bars: [] },
    { month: 'SEP', bars: [{ pos: 62, alpha: 0.72 }, { pos: 66, alpha: 0.92 }] },
    {
      month: 'OCT',
      bars: [
        { pos: 41, alpha: 0.8 },
        { pos: 44, alpha: 0.5 },
        { pos: 51, alpha: 0.36 },
        { pos: 74, alpha: 0.95 },
        { pos: 77, alpha: 0.98 },
        { pos: 80, alpha: 0.88 },
        { pos: 83, alpha: 0.95 },
        { pos: 86, alpha: 0.92 },
      ],
    },
    {
      month: 'NOV',
      bars: [
        { pos: 14, alpha: 0.44 },
        { pos: 17, alpha: 0.32 },
        { pos: 21, alpha: 0.65 },
        { pos: 24, alpha: 0.4 },
        { pos: 60, alpha: 0.25 },
        { pos: 74, alpha: 0.88 },
      ],
    },
    { month: 'DEC', bars: [] },
  ];

  return (
    <div className="relative w-full h-full bg-[#f06478] rounded-r-[14px] border-r-[4px] border-t-[4px] border-b-[4px] border-[#26388d]/90 shadow-[inset_22px_0_30px_-20px_rgba(68,12,22,0.22)]">
      {/* Subtle pink paper dots */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.1] pointer-events-none rounded-r-[10px]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 0.7px, transparent 0.7px)',
          backgroundSize: '21px 21px',
        }}
      />

      {/* 5 tilted Polaroid browser preview cards */}
      <div className="relative w-full h-full p-6 z-10">
        {/* Card 1: Top-left dark UI */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectApp(PASSPORT_APPS[0]);
          }}
          style={{ transform: `rotate(${PASSPORT_APPS[0].rotate})` }}
          className="group absolute left-[34px] top-[102px] w-[178px] bg-[#ebe6de] p-[6px] pb-[7px] rounded-[2px] shadow-[0_8px_18px_rgba(52,12,18,0.28)] cursor-pointer transition-transform hover:scale-[1.04] hover:z-20 text-left"
        >
          <div className="flex items-center gap-[3px] px-0.5 pb-1">
            <span className="w-[4px] h-[4px] rounded-full bg-[#f06478]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#f4c94e]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#4bd18c]" />
          </div>
          <div className="w-full h-[86px] bg-[#1e1810] flex flex-col items-center justify-center p-2">
            <span className="w-3 h-1.5 bg-[#e6c56c]/80 mb-1" />
            <span className="bp-font-serif text-[7px] text-[#e6c56c]/80 tracking-wide">
              Choose your preferred life to begin
            </span>
            <span className="mt-2 px-3 py-0.5 bg-[#e6c56c] text-[#1c1710] bp-font-mono text-[5.5px] font-medium">
              BEGIN JOURNEY
            </span>
          </div>
          <div className="flex items-center justify-between pt-1.5 px-0.5 text-[#1c1b18]">
            <span className="bp-font-serif text-[10px] truncate pr-1">
              {PASSPORT_APPS[0].label}
            </span>
            <span className="text-[10px] opacity-60">↗</span>
          </div>
        </button>

        {/* Card 2: Top-right mint RF */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectApp(PASSPORT_APPS[1]);
          }}
          style={{ transform: `rotate(${PASSPORT_APPS[1].rotate})` }}
          className="group absolute right-[44px] top-[110px] w-[176px] bg-[#ebe6de] p-[6px] pb-[7px] rounded-[2px] shadow-[0_8px_18px_rgba(52,12,18,0.28)] cursor-pointer transition-transform hover:scale-[1.04] hover:z-20 text-left"
        >
          <div className="flex items-center gap-[3px] px-0.5 pb-1">
            <span className="w-[4px] h-[4px] rounded-full bg-[#f06478]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#f4c94e]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#4bd18c]" />
          </div>
          <div className="w-full h-[86px] bg-[#9ad4b9] flex items-center justify-center">
            <span className="bp-font-display text-[36px] text-[#191a18]">RF</span>
          </div>
          <div className="flex items-center justify-between pt-1.5 px-0.5 text-[#1c1b18]">
            <span className="bp-font-serif text-[10px] truncate pr-1">
              {PASSPORT_APPS[1].label}
            </span>
            <span className="text-[10px] opacity-60">↗</span>
          </div>
        </button>

        {/* Card 3: Center lavender IF */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectApp(PASSPORT_APPS[2]);
          }}
          style={{ transform: `rotate(${PASSPORT_APPS[2].rotate})` }}
          className="group absolute left-[134px] top-[244px] w-[184px] bg-[#ebe6de] p-[6px] pb-[7px] rounded-[2px] shadow-[0_10px_22px_rgba(52,12,18,0.3)] cursor-pointer transition-transform hover:scale-[1.04] hover:z-20 text-left"
        >
          <div className="flex items-center gap-[3px] px-0.5 pb-1">
            <span className="w-[4px] h-[4px] rounded-full bg-[#f06478]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#f4c94e]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#4bd18c]" />
          </div>
          <div className="w-full h-[86px] bg-[#bcb9ea] flex items-center justify-center">
            <span className="bp-font-display text-[36px] text-[#191a18]">IF</span>
          </div>
          <div className="flex items-center justify-between pt-1.5 px-0.5 text-[#1c1b18]">
            <span className="bp-font-serif text-[10px] truncate pr-1">
              {PASSPORT_APPS[2].label}
            </span>
            <span className="text-[10px] opacity-60">↗</span>
          </div>
        </button>

        {/* Card 4: Bottom-left crimson STAGE */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectApp(PASSPORT_APPS[3]);
          }}
          style={{ transform: `rotate(${PASSPORT_APPS[3].rotate})` }}
          className="group absolute left-[38px] top-[382px] w-[180px] bg-[#ebe6de] p-[6px] pb-[7px] rounded-[2px] shadow-[0_8px_18px_rgba(52,12,18,0.28)] cursor-pointer transition-transform hover:scale-[1.04] hover:z-20 text-left"
        >
          <div className="flex items-center gap-[3px] px-0.5 pb-1">
            <span className="w-[4px] h-[4px] rounded-full bg-[#f06478]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#f4c94e]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#4bd18c]" />
          </div>
          <div className="relative w-full h-[84px] overflow-hidden bg-[#a4101d]">
            <img
              src={STAGE_IMAGE}
              alt="Stage performance app preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <span className="absolute left-2 bottom-0.5 bp-font-display text-[17px] text-white tracking-wide drop-shadow">
              STAGE
            </span>
          </div>
          <div className="flex items-center justify-between pt-1.5 px-0.5 text-[#1c1b18]">
            <span className="bp-font-serif text-[10px] truncate pr-1">
              {PASSPORT_APPS[3].label}
            </span>
            <span className="text-[10px] opacity-60">↗</span>
          </div>
        </button>

        {/* Card 5: Bottom-right pink S */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectApp(PASSPORT_APPS[4]);
          }}
          style={{ transform: `rotate(${PASSPORT_APPS[4].rotate})` }}
          className="group absolute right-[48px] top-[390px] w-[174px] bg-[#ebe6de] p-[6px] pb-[7px] rounded-[2px] shadow-[0_8px_18px_rgba(52,12,18,0.28)] cursor-pointer transition-transform hover:scale-[1.04] hover:z-20 text-left"
        >
          <div className="flex items-center gap-[3px] px-0.5 pb-1">
            <span className="w-[4px] h-[4px] rounded-full bg-[#f06478]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#f4c94e]" />
            <span className="w-[4px] h-[4px] rounded-full bg-[#4bd18c]" />
          </div>
          <div className="w-full h-[84px] bg-[#eb95a8] flex items-center justify-center">
            <span className="bp-font-display text-[36px] text-[#191a18]">S</span>
          </div>
          <div className="flex items-center justify-between pt-1.5 px-0.5 text-[#1c1b18]">
            <span className="bp-font-serif text-[10px] truncate pr-1">
              {PASSPORT_APPS[4].label}
            </span>
            <span className="text-[10px] opacity-60">↗</span>
          </div>
        </button>

        {/* Handwritten callout */}
        <div className="absolute right-[52px] bottom-[30px] bp-font-hand text-[18px] font-bold tracking-[0.04em] text-[#1a1917] rotate-[-4deg] select-none">
          CLICK ONE TO OPEN IT ↗
        </div>

        <VerticalDotAiStudio className="absolute right-[16px] top-[76px]" />
      </div>

      {/* ================================================================
          FOLD-OUT GATEFOLD FLAP ("THE WALL" → 2026 Barcode Heatmap)
      ================================================================ */}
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
        aria-label={wallOpen ? 'Close The Wall foldout' : 'Open The Wall foldout'}
        style={{ transform: wallOpen ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        className="bp-wall-flap absolute right-[-4px] top-[-4px] bottom-[-4px] w-[308px] z-30 cursor-pointer"
      >
        {/* Front Face (Closed): Charcoal speckled "THE WALL" */}
        <div className="bp-leaf-face absolute inset-0 bp-charcoal rounded-l-[14px] rounded-r-[4px] p-7 flex flex-col justify-between shadow-[-14px_0_30px_rgba(12,12,12,0.42)]">
          <div className="mt-10">
            <div className="bp-font-display text-[112px] leading-[0.86] text-[#f06478] tracking-[0.01em]">
              <div>THE</div>
              <div>WALL</div>
            </div>
            <p className="bp-font-serif text-[21px] leading-[1.2] text-[#f4f1ea] mt-5">
              Every square is a day of your year.
            </p>
          </div>
          <div className="bp-font-mono text-[11px] tracking-[0.14em] text-[#f06478] font-medium flex items-center gap-2 pb-3">
            <span>OPEN ME</span>
            <span>→</span>
          </div>
        </div>

        {/* Back Face (Unfolded to the right): Cream Barcode Heatmap */}
        <div className="bp-leaf-face bp-leaf-back absolute inset-0 bp-paper rounded-r-[14px] rounded-l-[2px] px-5 py-6 flex flex-col justify-between shadow-[14px_12px_28px_rgba(8,22,14,0.34)] border-l border-[#1c1b18]/10">
          <div className="bp-font-mono text-[11px] font-medium tracking-[0.12em] text-[#2d2b28]">
            2026
          </div>

          <div className="flex-1 flex flex-col justify-evenly my-3">
            {heatmapRows.map((row) => (
              <div key={row.month} className="flex items-center gap-2.5">
                <span className="w-[26px] bp-font-mono text-[9px] text-[#55524c] shrink-0">
                  {row.month}
                </span>
                <div className="relative flex-1 h-[24px] border-b border-black/[0.04]">
                  {row.bars.map((b, idx) => (
                    <span
                      key={idx}
                      className="absolute top-0 bottom-0 w-[6px] bg-[#171715]"
                      style={{ left: `${b.pos}%`, opacity: b.alpha }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-black/[0.08] bp-font-mono text-[8.5px] tracking-[0.1em] text-[#55524c]">
            <div className="flex items-center gap-1.5">
              <span>LESS</span>
              <span className="inline-flex gap-[2px]">
                <span className="w-[6px] h-[8px] bg-[#171715]/20" />
                <span className="w-[6px] h-[8px] bg-[#171715]/45" />
                <span className="w-[6px] h-[8px] bg-[#171715]/75" />
                <span className="w-[6px] h-[8px] bg-[#171715]" />
              </span>
              <span>MORE</span>
            </div>
            <span>20 DAYS BUILT</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------
   SPREAD 03 — HOW YOU BUILT IT
------------------------------------------------------------------- */
export const Spread03Left: React.FC = () => (
  <div className="relative w-full h-full bp-paper rounded-l-[14px] overflow-hidden border-l-[6px] border-t-[4px] border-b-[4px] border-[#26388d] shadow-[inset_-24px_0_32px_-18px_rgba(20,18,16,0.18)]">
    <div className="relative h-full p-7 flex flex-col">
      <SpreadEyebrow num="03" label="HOW YOU BUILT IT" />

      <div className="mt-5">
        <div className="bp-font-sans text-[122px] font-light leading-[0.9] tracking-[-0.04em] text-[#4554ee] tabular-nums">
          350
        </div>
        <div className="bp-font-serif text-[32px] leading-none text-[#1c1b18] mt-3">
          prompts sent.
        </div>
      </div>

      <div className="mt-14 flex items-center gap-4">
        <div className="bp-font-display text-[76px] leading-none text-[#4554ee] tabular-nums">
          21
        </div>
        <div className="bp-font-serif text-[25px] leading-[1.12] text-[#1c1b18]">
          <div>steps per prompt,</div>
          <div>on average.</div>
        </div>
      </div>

      {/* Left half of continuous bottom marathon track */}
      <div className="mt-auto mb-[34px] relative -mr-7">
        <div className="h-[58px] rounded-l-full bg-[#7be8b3] flex items-center pl-6 pr-3">
          <span className="bp-font-serif text-[18px] text-[#17281e]">
            If each agent step is a footstep...
          </span>
        </div>
        {/* Mile ticks 0, 1, 2 */}
        <div className="flex justify-between pr-12 pl-3 pt-2 bp-font-mono text-[9px] text-[#55524c] tabular-nums">
          <span className="flex flex-col items-start">
            <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />
            0 MI
          </span>
          <span className="flex flex-col items-center">
            <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />1
          </span>
          <span className="flex flex-col items-center">
            <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />2
          </span>
        </div>
      </div>
    </div>
    <SpineStitches dark />
  </div>
);

export const Spread03Right: React.FC = () => (
  <div className="relative w-full h-full bp-paper rounded-r-[14px] overflow-hidden border-r-[4px] border-t-[4px] border-b-[4px] border-[#26388d]/90 shadow-[inset_22px_0_30px_-20px_rgba(20,18,16,0.18)]">
    <div className="relative h-full p-7 pr-11 flex flex-col">
      {/* Tilted AIS Build Marathon 2026 Race Bib */}
      <div className="mx-auto mt-10 w-[346px] bg-white rounded-[8px] shadow-[0_14px_30px_rgba(20,24,20,0.16)] border border-black/[0.06] overflow-hidden rotate-[-2deg]">
        <div className="bg-[#74e4af] text-center py-2.5 bp-font-display text-[17px] tracking-[0.06em] text-[#17281e]">
          AIS BUILD MARATHON · 2026
        </div>
        <div className="px-6 pt-5 pb-4 text-center">
          <div className="bp-font-display text-[104px] leading-[0.88] text-[#181816] tabular-nums">
            7,523
          </div>
          <div className="bp-font-mono text-[10px] tracking-[0.22em] text-[#55524c] mt-2 uppercase">
            AGENT STEPS TOTAL
          </div>
        </div>
        <div className="border-t border-black/[0.08] px-6 py-4 text-left bg-[#faf9f6]">
          <div className="bp-font-mono text-[8.5px] tracking-[0.14em] text-[#838079] uppercase">
            LONGEST CONVERSATION
          </div>
          <div className="bp-font-sans text-[16px] font-medium text-[#1b1a18] mt-0.5">
            sfsharmucultural202
          </div>
          <div className="bp-font-mono text-[9.5px] font-medium text-[#4554ee] mt-0.5">
            167 TURNS
          </div>
        </div>
      </div>

      {/* Right half of continuous bottom marathon track */}
      <div className="mt-auto mb-[34px] relative -ml-7">
        {/* 3.5 MI pill + Checkered Finish flag above track */}
        <div className="flex items-end justify-between pr-3 pb-2 pl-[122px]">
          <div className="flex flex-col items-center">
            <span className="rounded-full bg-[#191917] text-white bp-font-mono text-[9.5px] px-2.5 py-0.5 tabular-nums">
              3.5 MI
            </span>
            <span className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[5px] border-l-transparent border-r-transparent border-t-[#191917] mt-[1px]" />
          </div>
          {/* Mini checkered flag */}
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

        {/* Continuous track: dotted full loop + 70% filled mint bar */}
        <div className="relative h-[58px] rounded-r-full border border-dashed border-[#1c1b18]/45 flex items-center overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-[34%] bg-[#7be8b3] rounded-r-full" />
          <span className="relative z-10 pl-10 bp-font-serif text-[18px] text-[#17281e]">
            That&apos;s 3.5 mi, 70% of the way to a 5 mi run.
          </span>
        </div>

        {/* Mile ticks 3, 4, 5 MI FINISH */}
        <div className="flex justify-between pl-14 pr-2 pt-2 bp-font-mono text-[9px] text-[#55524c] tabular-nums">
          <span className="flex flex-col items-center">
            <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />3
          </span>
          <span className="flex flex-col items-center">
            <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />4
          </span>
          <span className="flex flex-col items-end">
            <span className="w-px h-2 bg-[#1c1b18]/35 mb-1" />
            5 MI FINISH
          </span>
        </div>
      </div>

      <VerticalDotAiStudio className="absolute right-[18px] top-[76px]" />
    </div>
  </div>
);
