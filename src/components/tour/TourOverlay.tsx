import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Mic, Volume2 } from 'lucide-react';
import { useLog } from '../../context/LogContext';
import { resolveMascot } from '../../lib/mascots';
import { formatTourSay, TOUR_STEPS } from '../../lib/tourSteps';
import { Mascot, type MascotMood } from '../mascot/Mascot';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;

function findVisibleTourTarget(target: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return el;
    }
  }
  return null;
}

function findOpenAppDialog(): HTMLElement | null {
  const root = document.getElementById('app-root');
  if (!root) return null;
  return root.querySelector<HTMLElement>('[role="dialog"]');
}

function closeOpenAppDialog(): void {
  const dialog = findOpenAppDialog();
  if (!dialog) return;
  const closeBtn =
    dialog.querySelector<HTMLButtonElement>('button[aria-label*="Close" i]') ??
    dialog.querySelector<HTMLButtonElement>('button[aria-label*="close" i]');
  if (closeBtn) {
    closeBtn.click();
    return;
  }
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

export const TourOverlay: React.FC = () => {
  const { tour, advanceTour, goToTourStep, skipTour, completeTour, setScreen, profile, jayaEngine } = useLog();
  const step = TOUR_STEPS[tour.step];
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));
  const [appDialogOpen, setAppDialogOpen] = useState(false);
  const [milestoneOpened, setMilestoneOpened] = useState(false);
  const [voiceEnabledInStep, setVoiceEnabledInStep] = useState(false);
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const [bottomBarHeight, setBottomBarHeight] = useState(0);
  const scrolledStepRef = useRef<number | null>(null);
  const prevDialogOpenRef = useRef(false);

  const isInteractiveStep =
    step?.advance === 'target-tap' || step?.advance === 'wake-word' || step?.advance === 'folder';

  // Reset per-step interactive flags when step changes
  useEffect(() => {
    setMilestoneOpened(false);
    setVoiceEnabledInStep(false);
    setVoiceUnavailable(false);
    prevDialogOpenRef.current = false;
  }, [tour.step]);

  // Keep #app-root inert during non-interactive steps so focus & taps cannot leak behind the scrim
  useEffect(() => {
    const appRoot = document.getElementById('app-root');
    if (!appRoot) return;
    const shouldInert = tour.active && !isInteractiveStep;
    appRoot.toggleAttribute('inert', shouldInert);
    return () => {
      appRoot.removeAttribute('inert');
    };
  }, [isInteractiveStep, tour.active]);

  // Measure target rect, viewport size, controls height, and open app dialogs
  const measure = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    setViewport({ w, h });

    const bottomBarEl = findVisibleTourTarget('bottom-bar');
    if (bottomBarEl) {
      const barRect = bottomBarEl.getBoundingClientRect();
      setBottomBarHeight(Math.max(0, Math.round(h - barRect.top)));
    } else {
      setBottomBarHeight(0);
    }

    const openDialog = findOpenAppDialog();
    const isOpen = Boolean(openDialog);
    setAppDialogOpen(isOpen);

    if (step?.advance === 'target-tap') {
      if (isOpen) {
        setMilestoneOpened(true);
      } else if (prevDialogOpenRef.current && !isOpen) {
        // Parent opened the milestone overview and then closed it: continue the tour cleanly
        prevDialogOpenRef.current = false;
        advanceTour();
        return;
      }
    }
    prevDialogOpenRef.current = isOpen;

    if (!tour.active || !step?.target) {
      setRect(null);
      return;
    }

    // During Step 5 (folder), if the History drawer is open, spotlight the Allow photos once button inside it
    const activeTarget =
      step.advance === 'folder' && isOpen ? 'allow-photos-button' : step.target;
    const el = findVisibleTourTarget(activeTarget) ?? findVisibleTourTarget(step.target);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: Math.max(0, r.top - PAD),
      left: Math.max(0, r.left - PAD),
      width: r.width + PAD * 2,
      height: r.height + PAD * 2,
    });
  }, [advanceTour, step, tour.active]);

  useLayoutEffect(() => {
    if (!tour.active || !step) return;
    measure();

    // Bring current-milestone smoothly into view once when entering its step
    if (step.target === 'current-milestone' && scrolledStepRef.current !== tour.step) {
      scrolledStepRef.current = tour.step;
      const el = findVisibleTourTarget('current-milestone');
      if (el) {
        const prefersReduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ block: 'center', behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    } else if (step.target !== 'current-milestone') {
      scrolledStepRef.current = null;
    }

    const onResizeOrScroll = () => measure();
    window.addEventListener('resize', onResizeOrScroll, { passive: true });
    window.addEventListener('scroll', onResizeOrScroll, { passive: true, capture: true });

    const appRoot = document.getElementById('app-root');
    const mutationObserver = appRoot
      ? new MutationObserver(() => measure())
      : null;
    if (appRoot && mutationObserver) {
      mutationObserver.observe(appRoot, { childList: true, subtree: true, attributes: true });
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null;
    if (resizeObserver && appRoot) {
      resizeObserver.observe(appRoot);
    }

    const rafId = window.requestAnimationFrame(measure);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, { capture: true });
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
    };
  }, [measure, step, tour.active, tour.step]);

  // Step 4 (wake-word): advance as soon as "Hey Jaya" wakes Jaya
  useEffect(() => {
    if (!tour.active || step?.advance !== 'wake-word') return;
    const onWake = () => {
      advanceTour();
    };
    window.addEventListener('log-jaya-wake', onWake);
    return () => window.removeEventListener('log-jaya-wake', onWake);
  }, [advanceTour, step?.advance, tour.active]);

  // Step 5 (folder): advance as soon as the user approves a photo folder / one-time photos
  useEffect(() => {
    if (!tour.active || step?.advance !== 'folder') return;
    const onApproved = () => {
      closeOpenAppDialog();
      advanceTour();
    };
    window.addEventListener('log-tour-folder-approved', onApproved);
    return () => window.removeEventListener('log-tour-folder-approved', onApproved);
  }, [advanceTour, step?.advance, tour.active]);

  // Escape skips tour when no underlying app dialog is open
  useEffect(() => {
    if (!tour.active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !findOpenAppDialog()) {
        skipTour();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [skipTour, tour.active]);

  if (!tour.active || !step) return null;

  const mascot = resolveMascot(profile.mascotId);
  const isLast = tour.step === TOUR_STEPS.length - 1;
  const isFirst = tour.step === 0;
  const canStepForward = step.advance === 'slide' || step.advance === 'tap';

  const say =
    step.advance === 'target-tap' && milestoneOpened
      ? 'Ready for the next stop?'
      : step.advance === 'folder' && appDialogOpen
        ? 'Tap Allow photos once.'
        : formatTourSay(step.say, profile.mascotId);

  const mood: MascotMood =
    isLast || isFirst
      ? 'cheer'
      : step.advance === 'slide'
        ? 'idle'
        : step.advance === 'target-tap' || step.advance === 'folder'
          ? 'point'
          : 'talk';

  // Anchor the mascot directly on top of the lower tab bar (mobile/tablet) or flush on the
  // viewport bottom / sidebar spotlight edge (desktop) so the bust portrait never floats in air.
  const targetCoversBottom =
    Boolean(rect) &&
    rect!.top + rect!.height > viewport.h - 140 &&
    rect!.top > viewport.h * 0.45 &&
    !appDialogOpen;

  const spotlightBottomPx =
    targetCoversBottom && rect ? Math.max(0, Math.round(viewport.h - rect.top)) : 0;

  const dockBottomPx = appDialogOpen
    ? 0
    : bottomBarHeight > 0
      ? bottomBarHeight
      : spotlightBottomPx;

  // Use safe-area inset only when sitting flush against the viewport bottom edge (the tab bar
  // itself already accounts for env(safe-area-inset-bottom) when measured via getBoundingClientRect).
  const dockBottomCss =
    dockBottomPx > 0 ? `${Math.max(0, dockBottomPx - 1)}px` : 'env(safe-area-inset-bottom)';

  // Move Skip button to top-left if the spotlighted element sits in the top-right corner
  const targetNearTopRight =
    Boolean(rect) && rect!.top < 115 && rect!.left + rect!.width > viewport.w - 190 && !appDialogOpen;

  const handleEnableVoice = async () => {
    const res = await jayaEngine.enableVoiceForTour();
    setVoiceEnabledInStep(true);
    if (!res.supported || !res.granted) {
      setVoiceUnavailable(true);
    }
  };

  const handleContinueAfterMilestone = () => {
    closeOpenAppDialog();
    prevDialogOpenRef.current = false;
    advanceTour();
  };

  const showDimMask = !appDialogOpen;

  return (
    <div
      className={`fixed inset-0 z-40 ${isInteractiveStep ? 'pointer-events-none' : 'pointer-events-auto'}`}
      role="dialog"
      aria-modal={!isInteractiveStep}
      aria-label={`Guided tour step ${tour.step + 1}: ${step.title}`}
    >
      {/* Dimmed backdrop + spotlight cutout (never blocks underlying modal/drawer when open) */}
      {showDimMask && (
        <>
          <div
            aria-hidden="true"
            className={`absolute pointer-events-none transition-all duration-200 ${
              rect
                ? 'rounded-2xl ring-2 ring-sun-gold shadow-[0_0_0_9999px_rgba(0,0,0,0.62)]'
                : 'inset-0 bg-black/62'
            }`}
            style={
              rect
                ? {
                    top: rect.top,
                    left: rect.left,
                    width: rect.width,
                    height: rect.height,
                  }
                : undefined
            }
          />

          {/* For interactive steps, block taps everywhere outside the spotlight hole */}
          {isInteractiveStep && rect && (
            <>
              <div
                aria-hidden="true"
                className="absolute left-0 right-0 top-0 pointer-events-auto"
                style={{ height: Math.max(0, rect.top) }}
              />
              <div
                aria-hidden="true"
                className="absolute left-0 pointer-events-auto"
                style={{
                  top: rect.top,
                  width: Math.max(0, rect.left),
                  height: rect.height,
                }}
              />
              <div
                aria-hidden="true"
                className="absolute right-0 pointer-events-auto"
                style={{
                  top: rect.top,
                  left: rect.left + rect.width,
                  height: rect.height,
                }}
              />
              <div
                aria-hidden="true"
                className="absolute left-0 right-0 bottom-0 pointer-events-auto"
                style={{ top: rect.top + rect.height }}
              />
            </>
          )}
        </>
      )}

      {/* Skip tour only (step count lives inside the mascot bubble) */}
      {!appDialogOpen && (
        <div
          className={`fixed top-[max(1rem,env(safe-area-inset-top))] left-[max(1rem,env(safe-area-inset-left))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex items-center pointer-events-none ${
            targetNearTopRight ? 'justify-start' : 'justify-end'
          }`}
        >
          <button
            type="button"
            onClick={skipTour}
            className="pointer-events-auto min-h-[44px] px-4 rounded-full bg-[#1D1C1A]/85 md:backdrop-blur-md border border-[#FFFDF8]/25 font-friendly text-xs font-bold text-[#FFFDF8] hover:bg-[#1D1C1A] shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
          >
            Skip
          </button>
        </div>
      )}

      {/* Grounded mascot + speech bubble + controls tucked behind the lower tab bar edge */}
      <div
        className="fixed left-0.5 right-3 sm:left-2 sm:right-6 lg:right-auto lg:w-[32rem] z-20 flex items-end gap-2 sm:gap-2.5 pointer-events-none transition-[bottom] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ bottom: dockBottomCss }}
      >
        <div className="mascot-ledge-pocket relative shrink-0 flex items-end pointer-events-none">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1.5 left-1.5 right-1.5 h-3.5 rounded-full bg-black/35 blur-md"
          />
          <div className="mascot-stage-enter relative flex items-end">
            <div
              key={tour.step}
              className="mascot-step-react flex items-end -mb-[18px] sm:-mb-[20px] lg:-mb-[22px]"
            >
              <Mascot
                kind={mascot.kind}
                mood={mood}
                size={viewport.w < 640 ? 90 : viewport.w < 1024 ? 110 : 124}
                perched
                className="drop-shadow-[2px_0_12px_rgba(0,0,0,0.28)]"
              />
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-2 pb-2.5 sm:pb-3.5 pointer-events-auto">
          <div
            key={tour.step}
            className="tour-bubble-card tour-bubble-pop relative rounded-2xl rounded-bl-sm bg-cream-card border border-outline-variant px-3.5 py-2.5 flex flex-col gap-2 max-h-[60svh] overflow-y-auto"
          >
            <span
              aria-hidden="true"
              className="w-3 h-3 bg-cream-card border-l border-b border-outline-variant rotate-45 absolute -left-[7px] bottom-3.5"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green shrink-0">
                  {mascot.name}
                </span>
                <span aria-hidden="true" className="text-on-surface-variant/60 text-xs">
                  ·
                </span>
                <span className="font-friendly text-xs font-semibold text-on-surface-variant truncate">
                  {step.title}
                </span>
              </div>
              <span className="font-friendly text-xs font-semibold text-on-surface-variant tabular-nums shrink-0">
                {tour.step + 1}/{TOUR_STEPS.length}
              </span>
            </div>
            <p className="font-friendly text-sm font-semibold text-ink-black leading-snug">
              {say}
            </p>
            {step.journeySummary && step.journeySummary.length > 0 && (
              <ol className="flex flex-col gap-1.5 rounded-xl bg-surface-low/90 border border-outline-variant/60 p-2.5">
                {step.journeySummary.map((item, idx) => (
                  <li key={item.label} className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-meadow-light text-meadow-green font-friendly text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-friendly text-xs font-bold text-ink-black leading-tight">
                        {item.label}
                      </p>
                      <p className="font-friendly text-xs text-on-surface-variant leading-snug mt-0.5">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                disabled={isFirst}
                onClick={() => goToTourStep(tour.step - 1)}
                aria-label="Previous step"
                className="chip-neu-raised min-w-[44px] min-h-[44px] rounded-full text-ink-black flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed active:scale-95 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              {canStepForward && !isLast ? (
                <button
                  type="button"
                  onClick={advanceTour}
                  aria-label={step.ctaLabel ?? 'Next step'}
                  className="min-w-[44px] min-h-[44px] px-4 rounded-full bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold inline-flex items-center justify-center gap-1 hover:opacity-95 active:scale-95 transition-transform duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                >
                  <span>{step.ctaLabel ?? 'Next'}</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : isLast ? (
                <div className="flex items-center gap-2 flex-wrap justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      completeTour();
                      setScreen('passport');
                    }}
                    className="min-h-[44px] px-3.5 rounded-full border border-outline-variant bg-surface-lowest text-ink-black font-friendly text-xs font-bold hover:bg-surface-low whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                  >
                    Peek at Passport
                  </button>
                  <button
                    type="button"
                    onClick={completeTour}
                    className="min-h-[44px] px-4 rounded-full bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold hover:opacity-95 whitespace-nowrap active:scale-95 transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                  >
                    Start my book
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (step.advance === 'target-tap' && milestoneOpened) {
                      handleContinueAfterMilestone();
                      return;
                    }
                    if (step.advance === 'folder' && appDialogOpen) {
                      closeOpenAppDialog();
                    }
                    advanceTour();
                  }}
                  aria-label="Skip to next step"
                  className="chip-neu-raised min-w-[44px] min-h-[44px] rounded-full text-ink-black flex items-center justify-center active:scale-95 transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {step.advance === 'wake-word' && (
            <button
              type="button"
              onClick={() => void handleEnableVoice()}
              className="min-h-[44px] w-full px-4 rounded-full bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold shadow-lg inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
            >
              {voiceEnabledInStep && !voiceUnavailable ? (
                <>
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Listening… say “Hey Jaya”</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Enable voice</span>
                </>
              )}
            </button>
          )}

          {step.hint && !(step.advance === 'target-tap' && milestoneOpened) && !appDialogOpen && (
            <p className="self-start px-3 py-1 rounded-full bg-[#1D1C1A]/85 border border-[#FFFDF8]/20 font-friendly text-xs font-semibold text-[#FFFDF8] shadow-sm">
              {step.hint}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
