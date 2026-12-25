import React, { useMemo } from 'react';

/**
 * Embossed pebble-grain leather overlay applied to front and back passport covers.
 */
export const LeatherGrainOverlay: React.FC<{ id: string; opacity?: number }> = ({
  id,
  opacity = 0.24,
}) => (
  <svg
    aria-hidden="true"
    className="absolute inset-0 w-full h-full pointer-events-none rounded-[inherit]"
    style={{ opacity, mixBlendMode: 'overlay' }}
  >
    <filter id={id}>
      <feTurbulence
        type="turbulence"
        baseFrequency="0.42"
        numOctaves="2"
        seed="7"
        stitchTiles="stitch"
      />
      <feDiffuseLighting lightingColor="#d8e2ff" surfaceScale="1.6">
        <feDistantLight azimuth="45" elevation="58" />
      </feDiffuseLighting>
    </filter>
    <rect width="100%" height="100%" filter={`url(#${id})`} />
  </svg>
);

/**
 * Iconic halftone dot-matrix "S" ribbon emblem on the front cobalt leather cover
 * (and smaller debossed version on the back cover).
 */
export const DotMatrixSLogo: React.FC<{ variant?: 'foil' | 'deboss' }> = ({
  variant = 'foil',
}) => {
  const dots = useMemo(() => {
    const out: Array<{ cx: number; cy: number; r: number; shade: number }> = [];
    const cols = 30;
    const rows = 30;

    // Two rounded triangular/pill lobes forming the exact slanted AI Studio S mark
    const inTopLobe = (nx: number, ny: number) => {
      // Top half tilted capsule sweeping from upper-right to middle-left
      if (ny < 0.05 || ny > 0.49) return false;
      const t = (ny - 0.05) / 0.44;
      const leftEdge = t < 0.35 ? 0.20 - t * 0.25 : 0.11 + (t - 0.35) * 0.10;
      const rightEdge = 0.88 - Math.pow(t, 1.15) * 0.54;
      // Round corners slightly
      const dx = Math.min(nx - leftEdge, rightEdge - nx);
      const dy = Math.min(ny - 0.05, 0.49 - ny);
      return dx >= 0 && (dx > 0.06 || dy > 0.06 || Math.hypot(0.06 - dx, 0.06 - dy) <= 0.06);
    };

    const inBottomLobe = (nx: number, ny: number) => {
      if (ny < 0.51 || ny > 0.95) return false;
      const t = (ny - 0.51) / 0.44;
      const leftEdge = 0.66 - Math.pow(t, 1.05) * 0.54;
      const rightEdge = t > 0.65 ? 0.89 - (t - 0.65) * 0.25 : 0.80 + t * 0.14;
      const dx = Math.min(nx - leftEdge, rightEdge - nx);
      const dy = Math.min(ny - 0.51, 0.95 - ny);
      return dx >= 0 && (dx > 0.06 || dy > 0.06 || Math.hypot(0.06 - dx, 0.06 - dy) <= 0.06);
    };

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const nx = (c + 0.5) / cols;
        const ny = (r + 0.5) / rows;
        if (inTopLobe(nx, ny) || inBottomLobe(nx, ny)) {
          const shade = 0.62 + (1 - ny) * 0.22 + nx * 0.16;
          out.push({
            cx: c * 8 + 4,
            cy: r * 8 + 4,
            r: 2.95,
            shade: Math.min(1, shade),
          });
        }
      }
    }
    return out;
  }, []);

  if (variant === 'deboss') {
    return (
      <svg viewBox="0 0 100 100" className="w-[74px] h-[74px]" aria-hidden="true">
        <g fill="#22306b" opacity="0.72">
          <path d="M26 16h48c7 0 11 9 5 14L40 50c-6 4-16 0-16-8V24c0-5 2-8 2-8z" />
          <path d="M74 84H26c-7 0-11-9-5-14l39-20c6-4 16 0 16 8v18c0 5-2 8-2 8z" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 240" className="w-[228px] h-[228px]" aria-hidden="true">
      <defs>
        <linearGradient id="bp-s-foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d9e3ff" />
          <stop offset="45%" stopColor="#aab7df" />
          <stop offset="100%" stopColor="#eef2ff" />
        </linearGradient>
      </defs>
      <g fill="url(#bp-s-foil)">
        {dots.map((d, idx) => (
          <circle key={idx} cx={d.cx} cy={d.cy} r={d.r} opacity={d.shade} />
        ))}
      </g>
    </svg>
  );
};

/**
 * Vertical dot-matrix "AI STUDIO" watermark along the right margin of cream passport pages.
 */
export const VerticalDotAiStudio: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none select-none flex flex-col items-center gap-[5px] bp-font-mono text-[13px] tracking-[0.18em] leading-none text-[#1c1b19]/22 font-medium ${className}`}
    style={{
      textShadow: '0.5px 0 0 rgba(0,0,0,0.08)',
      writingMode: 'vertical-rl',
      letterSpacing: '0.32em',
    }}
  >
    <span className="border-r border-dotted border-black/15 pr-1">AISTUDIO</span>
  </div>
);

/**
 * Crisp black halftone dot-matrix gift box used on the back cover "What Will You Build Next?" card.
 */
export const DotMatrixGiftBox: React.FC = () => {
  const dots = useMemo(() => {
    const out: Array<{ cx: number; cy: number; r: number }> = [];
    const cols = 33;
    const rows = 23;

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        let radius = 1.45; // faint background grid dot

        // Gift bow (two angled hollow loops + center knot)
        const leftBowDist = Math.hypot((x - 13) / 3.1, (y - 4.2) / 2.3);
        const rightBowDist = Math.hypot((x - 19) / 3.1, (y - 4.2) / 2.3);
        const inBow =
          (leftBowDist >= 0.45 && leftBowDist <= 1.15) ||
          (rightBowDist >= 0.45 && rightBowDist <= 1.15) ||
          (Math.abs(x - 16) <= 1.5 && y >= 5 && y <= 6.5);

        // Lid (wider horizontal bar with vertical ribbon gap in center)
        const inLid =
          y >= 7 &&
          y <= 9 &&
          x >= 8 &&
          x <= 24 &&
          Math.abs(x - 16) > 1.2;

        // Main box body (split left & right halves by vertical ribbon gap)
        const inBody =
          y >= 11 &&
          y <= 19 &&
          x >= 9 &&
          x <= 23 &&
          Math.abs(x - 16) > 1.2;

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
          <circle key={i} cx={d.cx} cy={d.cy} r={d.r} opacity={d.r < 2 ? 0.55 : 1} />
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

/** 6 upright hardcover books + 1 leaning book icon on Spread 04 */
export const BookshelfIcon: React.FC = () => (
  <svg viewBox="0 0 280 56" className="w-full max-w-[300px] h-auto" aria-hidden="true">
    {/* Shelf baseline */}
    <line x1="0" y1="52" x2="280" y2="52" stroke="#181816" strokeWidth="1.8" />
    {/* 6 upright books */}
    {[0, 9, 18, 27, 36, 45].map((x, idx) => (
      <g key={x} transform={`translate(${x + 2}, ${8 + (idx % 2 === 1 ? 2 : 0)})`}>
        <rect x="0" y="0" width="6.5" height={42 - (idx % 2 === 1 ? 2 : 0)} fill="#181816" />
        <line x1="1" y1="6" x2="5.5" y2="6" stroke="#f4da58" strokeWidth="1.2" />
        <line x1="1" y1="34" x2="5.5" y2="34" stroke="#f4da58" strokeWidth="1.2" />
      </g>
    ))}
    {/* 7th leaning book */}
    <g transform="translate(65, 11) rotate(14)">
      <rect x="0" y="0" width="6.5" height="41" fill="#181816" />
      <line x1="1" y1="6" x2="5.5" y2="6" stroke="#f4da58" strokeWidth="1.2" />
      <line x1="1" y1="33" x2="5.5" y2="33" stroke="#f4da58" strokeWidth="1.2" />
    </g>
  </svg>
);

/** Blue hexagonal ink cancellation stamp on Spread 06 */
export const RepeatShipperStamp: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 130 130" className={className} aria-hidden="true">
    <g fill="rgba(68, 84, 212, 0.14)" stroke="#3e49c4" strokeWidth="2.2">
      <polygon points="65,6 107,23 124,65 107,107 65,124 23,107 6,65 23,23" />
      <polygon points="65,14 101,29 116,65 101,101 65,116 29,101 14,65 29,29" strokeWidth="1.2" />
    </g>
    <text x="65" y="34" textAnchor="middle" fill="#323da8" fontSize="9.5" className="bp-font-mono" fontWeight="600" letterSpacing="1">
      AI STUDIO
    </text>
    <g stroke="#323da8" strokeWidth="1.1" fill="none" transform="translate(46, 40)">
      <path d="M0 7L14 1L9 13L6 8L0 7Z" />
      <path d="M22 9L36 3L31 15L28 10L22 9Z" />
    </g>
    <line x1="20" y1="56" x2="110" y2="56" stroke="#323da8" strokeWidth="1.3" />
    <text x="65" y="72" textAnchor="middle" fill="#2c37a3" fontSize="14" className="bp-font-display" letterSpacing="0.5">
      REPEAT SHIPPER
    </text>
    <line x1="20" y1="79" x2="110" y2="79" stroke="#323da8" strokeWidth="1.3" />
    <text x="65" y="96" textAnchor="middle" fill="#323da8" fontSize="9" className="bp-font-mono" fontWeight="600" letterSpacing="1.2">
      DISPATCHED
    </text>
  </svg>
);

/** Circular monochrome "DAILY DRIVER" gauge stamp on Spread 05 */
export const DailyDriverStamp: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 110 110" className={className} aria-hidden="true">
    <circle cx="55" cy="55" r="50" fill="none" stroke="#45433f" strokeWidth="1.4" opacity="0.68" />
    <circle cx="55" cy="55" r="44" fill="none" stroke="#45433f" strokeWidth="0.8" opacity="0.5" />
    <circle cx="55" cy="55" r="32" fill="none" stroke="#45433f" strokeWidth="0.9" opacity="0.55" />
    <path d="M35 55 A20 20 0 0 1 75 55" fill="none" stroke="#d9b733" strokeWidth="3.5" opacity="0.6" />
    <line x1="55" y1="55" x2="67" y2="41" stroke="#45433f" strokeWidth="1.6" />
    <text x="55" y="21" textAnchor="middle" fill="#45433f" fontSize="8" className="bp-font-mono" letterSpacing="0.6">
      AI STUDIO
    </text>
    <text x="55" y="59" textAnchor="middle" fill="#2d2b28" fontSize="9.5" className="bp-font-display" letterSpacing="0.6">
      DAILY DRIVER
    </text>
    <text x="55" y="94" textAnchor="middle" fill="#45433f" fontSize="7" className="bp-font-mono" letterSpacing="0.8">
      EVERYDAY BUILD
    </text>
  </svg>
);

/** Tilted black rubber "EXIT 2026 CLEARED" passport stamp on Spread 07 */
export const Exit2026Stamp: React.FC<{ year?: number; className?: string }> = ({
  year = 2026,
  className = '',
}) => (
  <div
    className={`inline-flex flex-col items-center justify-center px-5 py-2.5 border-[2.5px] border-[#1d1c1a] rounded-[6px] text-[#1d1c1a] bg-transparent rotate-[-6deg] shadow-[inset_0_0_0_1px_rgba(29,28,26,0.45)] ${className}`}
    style={{ boxShadow: 'inset 0 0 0 2px #f3f0ea, inset 0 0 0 3.2px #1d1c1a' }}
  >
    <span className="bp-font-display text-[32px] leading-[0.95] tracking-[0.03em] my-0.5">
      EXIT {year}
    </span>
    <span className="bp-font-mono text-[8.5px] tracking-[0.26em] font-medium opacity-85">
      CLEARED
    </span>
  </div>
);

/** Metallic scalloped gold foil seal ("RENEWED 2027") on Spread 07 */
export const GoldRenewedSeal: React.FC<{ year?: number; className?: string }> = ({
  year = 2027,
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
        <span className="bp-font-mono text-[7.5px] font-medium tracking-[0.22em]">RENEWED</span>
        <span className="bp-font-display text-[23px] leading-none tracking-[0.02em] mt-0.5">{year}</span>
      </div>
    </div>
  );
};
