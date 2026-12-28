import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { getSlideProgress, isSlideComplete } from '../../lib/tourSteps';

interface SlideToContinueProps {
  label: string;
  onComplete: () => void;
  /** optional tone: 'ink' on light surfaces, 'cream' on dark ones */
  tone?: 'ink' | 'cream';
  disabled?: boolean;
  /** bump to spring the slider back to 0 (e.g. when form validation fails) */
  resetKey?: number;
}

const THUMB = 56;
const THRESHOLD = 0.85;

export const SlideToContinue: React.FC<SlideToContinueProps> = ({
  label,
  onComplete,
  tone = 'ink',
  disabled = false,
  resetKey = 0,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const doneRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [fails, setFails] = useState(0);
  const [maxWidth, setMaxWidth] = useState(0);

  const measureMaxX = useCallback(
    () => Math.max(0, (trackRef.current?.clientWidth ?? 0) - THUMB),
    [],
  );

  useEffect(() => {
    const sync = () => setMaxWidth(measureMaxX());
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [measureMaxX]);

  useEffect(() => {
    doneRef.current = false;
    setX(0);
    setDragging(false);
  }, [resetKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const finish = useCallback(() => {
    if (doneRef.current || disabled) return;
    doneRef.current = true;
    const max = measureMaxX();
    setMaxWidth(max);
    setX(max);
    navigator.vibrate?.(8);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onComplete();
    }, 160);
  }, [disabled, measureMaxX, onComplete]);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || doneRef.current) return;
    const max = measureMaxX();
    setMaxWidth(max);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging || doneRef.current) return;
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const max = Math.max(0, rect.width - THUMB);
    setX(Math.min(max, Math.max(0, e.clientX - rect.left - THUMB / 2)));
  };

  const onPointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    const max = measureMaxX();
    if (isSlideComplete(x, max, THRESHOLD)) {
      finish();
    } else {
      setX(0);
      setFails((f) => f + 1);
    }
  };

  const progress = getSlideProgress(x, maxWidth || 1);

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={trackRef}
        className={`relative h-14 w-full rounded-full overflow-hidden select-none touch-none ${
          tone === 'cream'
            ? 'border bg-[#1D1C1A]/80 md:bg-[#1D1C1A]/70 border-[#FFFDF8]/30 md:backdrop-blur-md'
            : 'chip-neu-pressed'
        }`}
      >
        <span
          className={`pointer-events-none absolute inset-0 flex items-center justify-center pl-12 pr-4 font-friendly text-sm font-bold transition-opacity duration-200 ${
            tone === 'cream' ? 'text-[#FFFDF8]' : 'text-on-surface-variant'
          }`}
          style={{ opacity: Math.max(0, 1 - progress / 45) }}
        >
          {label}
        </span>
        <button
          type="button"
          role="slider"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          disabled={disabled}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
              e.preventDefault();
              finish();
            }
          }}
          className={`absolute top-0 left-0 h-14 w-14 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 disabled:opacity-60 ${
            tone === 'cream'
              ? 'bg-meadow-green text-on-meadow-green shadow-md'
              : 'chip-neu-raised text-meadow-green'
          } ${
            dragging ? '' : 'transition-transform duration-200'
          }`}
          style={{ transform: `translateX(${x}px)` }}
        >
          <ChevronRight className="w-6 h-6" aria-hidden="true" />
        </button>
      </div>
      {fails >= 2 && (
        <button
          type="button"
          onClick={finish}
          disabled={disabled}
          className={`self-center min-h-[44px] px-4 font-friendly text-sm font-bold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green rounded-sm cursor-pointer ${
            tone === 'cream' ? 'text-[#FFFDF8]' : 'text-meadow-green'
          }`}
        >
          Tap to continue
        </button>
      )}
    </div>
  );
};
