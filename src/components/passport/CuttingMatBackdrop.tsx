import React from 'react';

/**
 * Full-viewport green self-healing cutting mat with 20cm grid, crosshairs,
 * bottom millimeter ruler ticks, and lightweight CSS cloth lighting (no feTurbulence).
 */
export const CuttingMatBackdrop: React.FC = () => {
  const columns = Array.from({ length: 20 }, (_, i) => i + 1);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden bp-cutting-mat select-none pointer-events-none print:hidden"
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

      {/* Lightweight CSS matte dot weave */}
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.55) 0.65px, transparent 0.65px)',
          backgroundSize: '12px 12px',
        }}
      />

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
        <div className="w-full h-px bg-white/35" />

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

        <div className="relative w-full h-4 -mt-0.5 bp-font-mono text-[11px] sm:text-[11px] font-medium text-white/62 tabular-nums">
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
 * Lightweight GPU-friendly dappled canopy sunlight shadows over the mat
 * (pure CSS radial gradients — zero Gaussian blur SVG filters).
 */
export const LeafShadowOverlay: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none select-none overflow-hidden mix-blend-multiply print:hidden"
    >
      <div
        className="bp-leaf-layer-a absolute -inset-12 w-[calc(100%+6rem)] h-[calc(100%+6rem)] opacity-[0.28]"
        style={{
          backgroundImage: [
            'radial-gradient(ellipse 20% 10% at 8% 14%, rgba(12, 38, 23, 0.72) 0%, transparent 72%)',
            'radial-gradient(ellipse 16% 8% at 14% 30%, rgba(12, 38, 23, 0.6) 0%, transparent 70%)',
            'radial-gradient(ellipse 18% 9% at 44% 52%, rgba(12, 38, 23, 0.45) 0%, transparent 74%)',
            'radial-gradient(ellipse 22% 11% at 12% 86%, rgba(12, 38, 23, 0.68) 0%, transparent 72%)',
          ].join(','),
        }}
      />
      <div
        className="bp-leaf-layer-b absolute -inset-12 w-[calc(100%+6rem)] h-[calc(100%+6rem)] opacity-[0.24]"
        style={{
          backgroundImage: [
            'radial-gradient(ellipse 20% 10% at 84% 12%, rgba(10, 32, 19, 0.68) 0%, transparent 72%)',
            'radial-gradient(ellipse 18% 9% at 92% 36%, rgba(10, 32, 19, 0.56) 0%, transparent 70%)',
            'radial-gradient(ellipse 22% 11% at 88% 82%, rgba(10, 32, 19, 0.64) 0%, transparent 72%)',
          ].join(','),
        }}
      />
    </div>
  );
};
