import React, { useMemo } from 'react';

/**
 * Lightweight CSS woven cloth texture applied to front and back passport covers (zero feTurbulence).
 */
export const LeatherGrainOverlay: React.FC<{ id?: string; opacity?: number }> = ({
  opacity = 0.24,
}) => (
  <div
    aria-hidden="true"
    className="absolute inset-0 w-full h-full pointer-events-none rounded-[inherit]"
    style={{
      opacity,
      backgroundImage:
        'radial-gradient(rgba(255, 253, 248, 0.22) 0.65px, transparent 0.65px), radial-gradient(rgba(10, 24, 16, 0.28) 0.65px, transparent 0.65px)',
      backgroundSize: '8px 8px',
      backgroundPosition: '0 0, 4px 4px',
    }}
  />
);

/**
 * Explicit 28x28 ASCII bitmap Dot-Matrix Fox emblem for the cloth Passport cover.
 * '#' = solid dot, 'o' = soft mid-tone dot, '.' = empty
 */
const FOX_BITMAP_28: string[] = [
  '............................',
  '....##................##....',
  '...####..............####...',
  '...#####............#####...',
  '..######o..........o######..',
  '..#######o........o#######..',
  '..########o.oooo.o########..',
  '..########################..',
  '..########################..',
  '..########################..',
  '...######################...',
  '...#####..########..#####...',
  '...####....######....####...',
  '..o#####..########..#####o..',
  '.oo######################oo.',
  '.o########################o.',
  '..o######################o..',
  '...o####################o...',
  '....oo################oo....',
  '.....ooo############ooo.....',
  '.......ooo########ooo.......',
  '........oooo####oooo........',
  '.........oo######oo.........',
  '..........o######o..........',
  '...........oo##oo...........',
  '............oooo............',
  '............................',
  '............................',
];

export const DotMatrixFoxLogo: React.FC<{
  variant?: 'foil' | 'deboss';
  starry?: boolean;
}> = ({ variant = 'foil', starry = false }) => {
  const dots = useMemo(() => {
    const out: Array<{ cx: number; cy: number; r: number; shade: number }> = [];
    const rows = FOX_BITMAP_28.length;
    for (let r = 0; r < rows; r += 1) {
      const row = FOX_BITMAP_28[r];
      for (let c = 0; c < row.length; c += 1) {
        const ch = row[c];
        if (ch === '.') continue;
        const isMain = ch === '#';
        out.push({
          cx: c * 8 + 8,
          cy: r * 8 + 8,
          r: isMain ? 3.1 : 2.35,
          shade: isMain ? 0.96 : 0.62,
        });
      }
    }
    return out;
  }, []);

  if (variant === 'deboss') {
    return (
      <svg viewBox="0 0 240 240" className="w-[104px] h-[104px]" aria-hidden="true">
        <g fill={starry ? '#120f30' : '#0f3e26'} opacity="0.72">
          {dots.map((d, idx) => (
            <circle key={idx} cx={d.cx} cy={d.cy} r={d.r} opacity={d.shade} />
          ))}
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 240" className="w-[212px] h-[212px]" aria-hidden="true">
      <defs>
        <linearGradient id="bp-fox-gold-foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF5CC" />
          <stop offset="45%" stopColor="#F4CE54" />
          <stop offset="100%" stopColor="#D49D24" />
        </linearGradient>
      </defs>
      <g fill="url(#bp-fox-gold-foil)">
        {dots.map((d, idx) => (
          <circle key={idx} cx={d.cx} cy={d.cy} r={d.r} opacity={d.shade} />
        ))}
      </g>
    </svg>
  );
};

/**
 * Vertical dot-matrix "LOG · BOOK" watermark along the right margin of cream passport pages.
 */
export const VerticalDotLogStamp: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none select-none flex flex-col items-center gap-[5px] bp-font-mono text-[12px] tracking-[0.22em] leading-none text-[#1c1b19]/24 font-medium ${className}`}
    style={{
      writingMode: 'vertical-rl',
      letterSpacing: '0.28em',
    }}
  >
    <span className="border-r border-dotted border-black/15 pr-1">LOG · BOOK</span>
  </div>
);

/**
 * Crisp black halftone dot-matrix keepsake box used on the back cover action card.
 */
export const DotMatrixKeepsakeBox: React.FC = () => {
  const dots = useMemo(() => {
    const out: Array<{ cx: number; cy: number; r: number }> = [];
    const cols = 33;
    const rows = 23;

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        let radius = 1.45;
        const leftBowDist = Math.hypot((x - 13) / 3.1, (y - 4.2) / 2.3);
        const rightBowDist = Math.hypot((x - 19) / 3.1, (y - 4.2) / 2.3);
        const inBow =
          (leftBowDist >= 0.45 && leftBowDist <= 1.15) ||
          (rightBowDist >= 0.45 && rightBowDist <= 1.15) ||
          (Math.abs(x - 16) <= 1.5 && y >= 5 && y <= 6.5);

        const inLid = y >= 7 && y <= 9 && x >= 8 && x <= 24 && Math.abs(x - 16) > 1.2;
        const inBody = y >= 11 && y <= 19 && x >= 9 && x <= 23 && Math.abs(x - 16) > 1.2;

        if (inBow) radius = 3.5;
        else if (inLid) radius = 3.85;
        else if (inBody) radius = 3.75;

        out.push({ cx: x * 10.2 + 8, cy: y * 10.2 + 8, r: radius });
      }
    }
    return out;
  }, []);

  return (
    <svg viewBox="0 0 352 248" className="w-full h-auto" aria-hidden="true">
      <g fill="#121210">
        {dots.map((d, i) => (
          <circle key={i} cx={d.cx} cy={d.cy} r={d.r} opacity={d.r < 2 ? 0.52 : 1} />
        ))}
      </g>
    </svg>
  );
};

/** Minimal vector barcode used on ADMIT ONE tickets */
export const BarcodeGraphic: React.FC<{ bars?: number; className?: string }> = ({
  bars = 38,
  className = '',
}) => {
  const widths = [2, 1, 3, 1, 1, 2, 1, 4, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3];
  let x = 0;
  const rects: Array<{ x: number; w: number }> = [];
  for (let i = 0; i < bars; i += 1) {
    const w = widths[i % widths.length];
    if (i % 2 === 0) rects.push({ x, w });
    x += w + 1.2;
  }
  return (
    <svg viewBox={`0 0 ${x} 24`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <g fill="#1b1a18">
        {rects.map((r, i) => (
          <rect key={i} x={r.x} y={0} width={r.w} height={24} />
        ))}
      </g>
    </svg>
  );
};

/** Tiny bookshelf silhouette for Spread 04 */
export const BookshelfIcon: React.FC = () => (
  <svg viewBox="0 0 280 56" className="w-full max-w-[300px] h-auto" aria-hidden="true">
    <line x1="0" y1="52" x2="280" y2="52" stroke="#181816" strokeWidth="1.8" />
    {[0, 9, 18, 27, 36, 45].map((x, idx) => (
      <g key={x} transform={`translate(${x + 2}, ${8 + (idx % 2 === 1 ? 2 : 0)})`}>
        <rect x="0" y="0" width="6.5" height={42 - (idx % 2 === 1 ? 2 : 0)} fill="#181816" />
        <line x1="1" y1="6" x2="5.5" y2="6" stroke="#f4da58" strokeWidth="1.2" />
        <line x1="1" y1="34" x2="5.5" y2="34" stroke="#f4da58" strokeWidth="1.2" />
      </g>
    ))}
    <g transform="translate(65, 11) rotate(14)">
      <rect x="0" y="0" width="6.5" height="41" fill="#181816" />
      <line x1="1" y1="6" x2="5.5" y2="6" stroke="#f4da58" strokeWidth="1.2" />
      <line x1="1" y1="33" x2="5.5" y2="33" stroke="#f4da58" strokeWidth="1.2" />
    </g>
  </svg>
);

/** Emerald octagonal keepsake audio stamp on Spread 06 */
export const KeepsakeAudioStamp: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 130 130" className={className} aria-hidden="true">
    <g fill="rgba(20, 116, 111, 0.14)" stroke="#14746F" strokeWidth="2.2">
      <polygon points="65,6 107,23 124,65 107,107 65,124 23,107 6,65 23,23" />
      <polygon points="65,14 101,29 116,65 101,101 65,116 29,101 14,65 29,29" strokeWidth="1.2" />
    </g>
    <text x="65" y="34" textAnchor="middle" fill="#0F5652" fontSize="9.5" className="bp-font-mono" fontWeight="600" letterSpacing="1">
      LOG ARCHIVE
    </text>
    <path d="M51 44c4-5 10-5 14 0 4-5 10-5 14 0" fill="none" stroke="#0F5652" strokeWidth="1.6" strokeLinecap="round" />
    <line x1="20" y1="56" x2="110" y2="56" stroke="#0F5652" strokeWidth="1.3" />
    <text x="65" y="72" textAnchor="middle" fill="#0F5652" fontSize="12.5" className="bp-font-display" letterSpacing="0.4">
      VOICE KEEPSAKE
    </text>
    <line x1="20" y1="79" x2="110" y2="79" stroke="#0F5652" strokeWidth="1.3" />
    <text x="65" y="96" textAnchor="middle" fill="#0F5652" fontSize="8.5" className="bp-font-mono" fontWeight="600" letterSpacing="1.1">
      ON DEVICE
    </text>
  </svg>
);

/** Circular morning-sun postmark stamp on Spread 05 */
export const MorningSunPostmark: React.FC<{
  peakLabel?: string;
  className?: string;
}> = ({ peakLabel = 'MORNINGS', className = '' }) => (
  <svg viewBox="0 0 116 116" className={className} aria-hidden="true">
    <circle cx="58" cy="58" r="52" fill="none" stroke="#1B6B42" strokeWidth="1.4" opacity="0.72" />
    <circle cx="58" cy="58" r="46" fill="none" stroke="#1B6B42" strokeWidth="0.8" strokeDasharray="3 2" opacity="0.55" />
    <circle cx="58" cy="58" r="33" fill="none" stroke="#1B6B42" strokeWidth="0.9" opacity="0.55" />
    <path d="M38 56 A20 20 0 0 1 78 56" fill="none" stroke="#F4CE54" strokeWidth="3.5" opacity="0.75" />
    <text x="58" y="22" textAnchor="middle" fill="#1B6B42" fontSize="7.5" className="bp-font-mono" letterSpacing="0.8">
      FAMILY RHYTHM
    </text>
    <text x="58" y="61" textAnchor="middle" fill="#1C1B19" fontSize="9.5" className="bp-font-display" letterSpacing="0.3">
      {peakLabel}
    </text>
    <text x="58" y="98" textAnchor="middle" fill="#1B6B42" fontSize="7" className="bp-font-mono" letterSpacing="0.8">
      LOG POSTMARK
    </text>
  </svg>
);

/** Tilted black rubber "YEAR [YYYY] SEALED" passport stamp on Spread 07 */
export const YearSealedStamp: React.FC<{ year: number; className?: string }> = ({
  year,
  className = '',
}) => (
  <div
    className={`inline-flex flex-col items-center justify-center px-5 py-2.5 border-[2.5px] border-[#1d1c1a] rounded-[6px] text-[#1d1c1a] bg-transparent rotate-[-6deg] ${className}`}
    style={{ boxShadow: 'inset 0 0 0 2px #f6f2ea, inset 0 0 0 3.2px #1d1c1a' }}
  >
    <span className="bp-font-display text-[28px] leading-[0.95] tracking-[0.02em] my-0.5 tabular-nums">
      YEAR {year}
    </span>
    <span className="bp-font-mono text-[8.5px] tracking-[0.26em] font-medium opacity-85">
      SEALED
    </span>
  </div>
);

/** Metallic scalloped gold foil seal ("GROWING [YYYY+1]") on Spread 07 */
export const GrowingNextSeal: React.FC<{ year: number; className?: string }> = ({
  year,
  className = '',
}) => {
  const starPoints = useMemo(() => {
    const pts: string[] = [];
    const teeth = 36;
    for (let i = 0; i < teeth * 2; i += 1) {
      const angle = (Math.PI * i) / teeth;
      const r = i % 2 === 0 ? 58 : 52;
      pts.push(`${(60 + Math.cos(angle) * r).toFixed(1)},${(60 + Math.sin(angle) * r).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  return (
    <div className={`relative w-[108px] h-[108px] ${className}`}>
      <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-[0_4px_8px_rgba(68,48,6,0.28)]" aria-hidden="true">
        <defs>
          <linearGradient id="bp-gold-seal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff0a6" />
            <stop offset="28%" stopColor="#d7ac3e" />
            <stop offset="52%" stopColor="#fff2b0" />
            <stop offset="76%" stopColor="#a87c1e" />
            <stop offset="100%" stopColor="#f2ce66" />
          </linearGradient>
          <radialGradient id="bp-gold-inner" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#fff7cc" />
            <stop offset="45%" stopColor="#e6c059" />
            <stop offset="85%" stopColor="#b98d28" />
            <stop offset="100%" stopColor="#8d6815" />
          </radialGradient>
        </defs>
        <polygon points={starPoints} fill="url(#bp-gold-seal)" stroke="#8b6616" strokeWidth="0.6" />
        <circle cx="60" cy="60" r="44" fill="url(#bp-gold-inner)" stroke="#926b17" strokeWidth="1" />
        <circle cx="60" cy="60" r="39" fill="none" stroke="rgba(255,248,200,0.6)" strokeWidth="0.8" strokeDasharray="2 2" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-[#3d2d07]">
        <span className="bp-font-mono text-[7.5px] font-medium tracking-[0.2em]">GROWING</span>
        <span className="bp-font-display text-[22px] leading-none tracking-[0.01em] mt-0.5 tabular-nums">
          {year}
        </span>
      </div>
    </div>
  );
};
