import React from 'react';
import { Compass, Play, Sparkles, X } from 'lucide-react';
import { useLog } from '../../context/LogContext';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { MASCOTS, MASCOT_KINDS, resolveMascot } from '../../lib/mascots';
import { TOUR_STEPS } from '../../lib/tourSteps';
import { Mascot } from '../mascot/Mascot';

export const DemoShowcaseModal: React.FC = () => {
  const {
    demoOpen,
    setDemoOpen,
    profile,
    updateProfile,
    startDemoFromBeginning,
    startTour,
    goToTourStep,
  } = useLog();

  const dialogRef = useDialogFocus<HTMLDivElement>(demoOpen, () => setDemoOpen(false));

  if (!demoOpen) return null;

  const activeMascot = resolveMascot(profile.mascotId);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/58 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) setDemoOpen(false);
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-showcase-title"
        className="w-full max-w-lg max-h-[90svh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl bg-cream-card border border-outline-variant shadow-2xl p-5 sm:p-6 flex flex-col gap-5 text-ink-black animate-sheet-enter sm:animate-pop-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0 w-12 h-14 flex items-end justify-center">
              <Mascot kind={activeMascot.kind} mood="cheer" size={44} />
            </div>
            <div className="min-w-0">
              <h2 id="demo-showcase-title" className="font-storybook text-xl sm:text-2xl font-bold text-ink-black leading-tight">
                Onboarding &amp; Mascot Tour Demo
              </h2>
              <p className="font-friendly text-xs sm:text-sm text-on-surface-variant mt-0.5">
                Preview every new change from the very beginning or jump to any step.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDemoOpen(false)}
            aria-label="Close demo preview"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-outline-variant bg-surface-lowest hover:bg-surface-low text-on-surface-variant hover:text-ink-black flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Primary Full End-to-End Demo CTA */}
        <button
          type="button"
          onClick={() => startDemoFromBeginning({ startStep: 0, withSplash: true })}
          className="min-h-[52px] w-full px-5 py-3 rounded-2xl bg-meadow-green text-on-meadow-green font-friendly text-sm sm:text-base font-bold shadow-md hover:opacity-95 inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
        >
          <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
          <span>Start Full Demo from Beginning</span>
        </button>

        {/* Live Mascot Switcher */}
        <section aria-label="Companion mascot preview" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
              1. Companion Mascot ({activeMascot.name})
            </h3>
            <span className="font-friendly text-xs text-on-surface-variant">
              Anchored bottom-left during tour
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {MASCOT_KINDS.map((kind) => {
              const spec = MASCOTS[kind];
              const selected = activeMascot.kind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => updateProfile({ mascotId: kind })}
                  className={`min-h-[84px] rounded-2xl border-2 p-2 flex flex-col items-center justify-end gap-1 cursor-pointer transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green ${
                    selected
                      ? 'border-sun-gold bg-surface-lowest shadow-sm scale-[1.02]'
                      : 'border-outline-variant bg-surface-low opacity-80 hover:opacity-100'
                  }`}
                >
                  <img
                    src={spec.src}
                    alt=""
                    aria-hidden="true"
                    width={44}
                    height={Math.round(44 * spec.ratio)}
                    loading="lazy"
                    decoding="async"
                    className="w-11 h-12 object-contain object-bottom"
                  />
                  <span className="font-friendly text-xs font-bold text-ink-black">{spec.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3-Slide Onboarding Quick Jumps */}
        <section aria-label="3-slide onboarding quick jumps" className="flex flex-col gap-2">
          <h3 className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
            2. 3-Slide Onboarding &amp; Slider
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {[
              { step: 0, label: 'Slide 1', sub: 'Your child' },
              { step: 1, label: 'Slide 2', sub: 'Caregivers' },
              { step: 2, label: 'Slide 3', sub: 'Mascot & Consent' },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => startDemoFromBeginning({ startStep: item.step, withSplash: false })}
                className="min-h-[52px] rounded-xl border border-outline-variant bg-surface-lowest hover:bg-surface-low px-2.5 py-2 flex flex-col items-center justify-center text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
              >
                <span className="font-friendly text-xs font-bold text-ink-black">{item.label}</span>
                <span className="font-friendly text-xs text-on-surface-variant leading-tight">
                  {item.sub}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Guided Walkthrough Quick Jumps */}
        <section aria-label="Guided walkthrough steps" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
              3. Guided Walkthrough ({TOUR_STEPS.length} Steps)
            </h3>
            <button
              type="button"
              onClick={() => {
                setDemoOpen(false);
                startTour();
              }}
              className="min-h-[36px] px-2.5 rounded-lg font-friendly text-xs font-bold text-meadow-green hover:bg-meadow-light/50 inline-flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start Step 1</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {TOUR_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  setDemoOpen(false);
                  goToTourStep(idx);
                }}
                className="min-h-[44px] rounded-xl border border-outline-variant bg-surface-lowest hover:bg-meadow-light/40 px-3 py-2 flex items-center gap-2 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
              >
                <span className="w-6 h-6 rounded-full bg-meadow-light text-meadow-green font-friendly text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span className="font-friendly text-xs font-semibold text-ink-black truncate">
                  {step.title}
                </span>
              </button>
            ))}
          </div>
        </section>

        <div className="flex items-center gap-2 pt-1 border-t border-outline-variant/70 text-xs font-friendly text-on-surface-variant">
          <Sparkles className="w-3.5 h-3.5 text-meadow-green shrink-0" aria-hidden="true" />
          <span>Safe preview: your saved memories and milestones stay untouched.</span>
        </div>
      </div>
    </div>
  );
};
