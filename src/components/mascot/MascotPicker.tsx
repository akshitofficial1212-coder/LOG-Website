import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MASCOTS, MASCOT_KINDS, type MascotKind } from '../../lib/mascots';

interface MascotPickerProps {
  value: MascotKind;
  onChange: (kind: MascotKind) => void;
}

export const MascotPicker: React.FC<MascotPickerProps> = ({ value, onChange }) => {
  const index = Math.max(0, MASCOT_KINDS.indexOf(value));
  const spec = MASCOTS[MASCOT_KINDS[index]];

  const step = (delta: number) => {
    const nextIndex = (index + delta + MASCOT_KINDS.length) % MASCOT_KINDS.length;
    onChange(MASCOT_KINDS[nextIndex]);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    }
  };

  return (
    <div
      role="group"
      aria-label="Choose your child's companion"
      className="flex flex-col items-center gap-3 py-1"
    >
      <div className="w-full flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => step(-1)}
          onKeyDown={handleKeyDown}
          aria-label="Previous companion"
          className="chip-neu-raised min-w-[46px] min-h-[46px] shrink-0 rounded-full text-ink-black flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Raised-ring squircle bezel cradling the recessed portrait stage */}
        <div className="chip-neu-ring flex-1 max-w-[14.5rem] rounded-[28px] p-1.5 flex flex-col">
          <div className="chip-neu-recessed rounded-[22px] overflow-hidden flex flex-col">
            <div className="relative h-[112px] pt-2 px-3 flex items-end justify-center overflow-hidden">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 w-20 h-3 rounded-full bg-black/20 blur-md"
              />
              <img
                key={spec.kind}
                src={spec.src}
                alt={spec.name}
                width={94}
                height={Math.round(94 * spec.ratio)}
                draggable={false}
                loading="lazy"
                decoding="async"
                className="mascot-picker-pop relative block w-[94px] h-[108px] object-contain object-bottom -mb-[10px]"
              />
            </div>
            <div className="relative z-10 w-full border-t border-outline-variant/50 bg-cream-card/85 px-3 py-2 text-center">
              <p className="font-friendly text-sm font-bold text-ink-black leading-tight">
                {spec.name}
              </p>
              <p className="font-friendly text-xs text-on-surface-variant leading-snug mt-0.5">
                {spec.line}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => step(1)}
          onKeyDown={handleKeyDown}
          aria-label="Next companion"
          className="chip-neu-raised min-w-[46px] min-h-[46px] shrink-0 rounded-full text-ink-black flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Recessed pill track holding indicator dots */}
      <div
        className="chip-neu-recessed px-2.5 py-1.5 rounded-full flex items-center gap-2"
        role="tablist"
        aria-label="Companions"
      >
        {MASCOT_KINDS.map((kind, i) => {
          const active = i === index;
          return (
            <button
              key={kind}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Select ${MASCOTS[kind].name}`}
              onClick={() => onChange(kind)}
              onKeyDown={handleKeyDown}
              className={`h-2 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green ${
                active
                  ? 'w-5 bg-meadow-green shadow-xs'
                  : 'w-2 bg-on-surface-variant/30 hover:bg-on-surface-variant/55'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};
