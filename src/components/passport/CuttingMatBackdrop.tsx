import React from 'react';

/**
 * Full-viewport green self-healing cutting mat with 20cm grid, crosshairs,
 * bottom millimeter ruler ticks, and subtle PVC surface grain.
 */
export const CuttingMatBackdrop: React.FC = () => {
  const columns = Array.from({ length: 20 }, (_, i) => i + 1);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden bp-cutting-mat select-none pointer-events-none"
    >
      {/* Fine minor sub-grid + major centimeter grid */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255,255,255,0.20) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.20) 1px, transparent 1px),
            linear-gradient(to right, rgba(255,255,255,0.065) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.065) 1px, transparent 1px)
          `,
          backgroundSize: '5vw 5vw, 5vw 5vw, 1vw 1vw, 1vw 1vw',
          backgroundPosition: '0 18px, 0 18px, 0 18px, 0 18px',
        }}
      />

      {/* Crisp crosshair plus-marks at major grid intersections */}
      <svg className="absolute inset-0 w-full h-full opacity-35" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="bp-crosshair-grid" width="5%" height="5%" patternUnits="objectBoundingBox">
            <path d="M 0 2 L 0 0 M 0 0 L 2 0" stroke="rgba(255,255,255,0.65)" strokeWidth="0.8" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bp-crosshair-grid)" />
      </svg>

      {/* Subtle self-healing matte PVC noise */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.075] mix-blend-overlay">
        <filter id="bp-mat-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.92" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#bp-mat-grain)" />
      </svg>

      {/* Warm sunlit highlight falling diagonally from top-right */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 48% at 72% 32%, rgba(235, 255, 224, 0.22) 0%, rgba(235, 255, 224, 0.04) 55%, transparent 100%)',
        }}
      />

      {/* Bottom cm ruler line aligned with the 20 columns */}
      <div className="absolute left-0 right-0 bottom-[18px] px-0">
        {/* Baseline */}
        <div className="w-full h-px bg-white/35" />

        {/* Ruler ticks (100 subdivisions across 20 cm) */}
        <div className="relative w-full h-3">
          {Array.from({ length: 201 }, (_, i) => {
            const isMajor = i % 10 === 0;
            const isMid = i % 5 === 0 && !isMajor;
            return (
              <span
                key={i}
                className="absolute top-0 bg-white/40"
                style={{
                  left: `${(i / 200) * 100}%`,
                  width: '1px',
                  height: isMajor ? '10px' : isMid ? '6px' : '3.5px',
                }}
              />
            );
          })}
        </div>

        {/* Numbers 1..20 */}
        <div className="relative w-full h-4 -mt-0.5 bp-font-mono text-[10px] sm:text-[11px] font-medium text-white/62 tabular-nums">
          {columns.map((num) => (
            <span
              key={num}
              className="absolute -translate-x-1/2 top-1"
              style={{ left: `${((num - 0.15) / 21) * 100}%` }}
            >
              {num}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * Animated dappled botanical leaf shadows cast softly over BOTH the cutting mat
 * and the passport booklet, gently swaying in afternoon sunlight.
 */
export const LeafShadowOverlay: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none select-none overflow-hidden mix-blend-multiply"
    >
      {/* Layer A: Upper-left & center-left swaying canopy */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="bp-leaf-layer-a absolute -inset-12 w-[calc(100%+6rem)] h-[calc(100%+6rem)] opacity-[0.30]"
        style={{ filter: 'blur(18px)' }}
      >
        <g fill="#0c2617">
          {/* Upper left botanical cluster */}
          <ellipse cx="70" cy="110" rx="180" ry="72" transform="rotate(-24 70 110)" />
          <ellipse cx="150" cy="240" rx="150" ry="58" transform="rotate(14 150 240)" />
          <ellipse cx="40" cy="360" rx="135" ry="62" transform="rotate(-18 40 360)" />
          {/* Soft diagonal branch across passport spine */}
          <ellipse cx="640" cy="360" rx="135" ry="52" transform="rotate(-32 640 360)" />
          <ellipse cx="525" cy="495" rx="165" ry="66" transform="rotate(-16 525 495)" />
          <ellipse cx="725" cy="540" rx="115" ry="48" transform="rotate(24 725 540)" />
          <ellipse cx="410" cy="610" rx="120" ry="44" transform="rotate(-28 410 610)" />
          {/* Bottom left corner leaf */}
          <ellipse cx="90" cy="790" rx="220" ry="86" transform="rotate(-14 90 790)" />
          <ellipse cx="260" cy="840" rx="140" ry="55" transform="rotate(18 260 840)" />
        </g>
      </svg>

      {/* Layer B: Right-side & top-right swaying dappled foliage */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="bp-leaf-layer-b absolute -inset-12 w-[calc(100%+6rem)] h-[calc(100%+6rem)] opacity-[0.26]"
        style={{ filter: 'blur(22px)' }}
      >
        <g fill="#0a2013">
          <ellipse cx="1180" cy="95" rx="190" ry="70" transform="rotate(22 1180 95)" />
          <ellipse cx="1360" cy="240" rx="170" ry="68" transform="rotate(-20 1360 240)" />
          <ellipse cx="1220" cy="410" rx="160" ry="60" transform="rotate(18 1220 410)" />
          <ellipse cx="1390" cy="600" rx="200" ry="78" transform="rotate(-15 1390 600)" />
          <ellipse cx="1190" cy="780" rx="210" ry="72" transform="rotate(12 1190 780)" />
          <ellipse cx="890" cy="120" rx="125" ry="46" transform="rotate(28 890 120)" />
          <ellipse cx="860" cy="760" rx="135" ry="46" transform="rotate(-22 860 760)" />
        </g>
      </svg>
    </div>
  );
};
