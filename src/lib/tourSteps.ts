import type { AppScreen } from '../types/log';
import { resolveMascot, type MascotKind } from './mascots';

export const TOUR_KEY = 'log_tour_v1';

export type TourAdvance = 'tap' | 'slide' | 'target-tap' | 'wake-word' | 'folder';

export interface TourState {
  active: boolean;
  step: number;
}

export interface TourStep {
  id: string;
  /** data-tour value of the element to spotlight; undefined = no spotlight */
  target?: string;
  /** optional screen the app should show while explaining this step */
  screen?: AppScreen;
  title: string;
  say: string;
  advance: TourAdvance;
  /** shown when the step needs a real action instead of tapping Next */
  hint?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'current-milestone',
    screen: 'quests',
    target: 'current-milestone',
    title: 'Current stage',
    say: "Tap Start to see what's typical, add a note, or check off a tooth.",
    advance: 'target-tap',
    hint: 'Tap Start or the glowing milestone',
  },
  {
    id: 'jaya-voice',
    screen: 'quests',
    target: 'jaya-mic',
    title: 'Voice capture',
    say: 'Hands full? Say “Hey Jaya” to save a memory in seconds.',
    advance: 'wake-word',
    hint: 'Tap Enable voice, then say Hey Jaya',
  },
  {
    id: 'passport-value',
    screen: 'quests',
    title: 'Your yearly book',
    say: 'Every saved moment builds a printable Yearly Passport on this device.',
    advance: 'tap',
  },
];

export const INITIAL_TOUR_STATE: TourState = { active: false, step: 0 };

export function clampTourStep(step: number): number {
  if (!Number.isFinite(step)) return 0;
  return Math.max(0, Math.min(TOUR_STEPS.length - 1, Math.floor(step)));
}

/**
 * Parses stored tour progress safely.
 * Out-of-range indices from the legacy 9-step tour (>= TOUR_STEPS.length)
 * resolve to INITIAL_TOUR_STATE so returning users never land on the wrap-up.
 */
export function parseStoredTourState(raw: string | null): TourState {
  if (!raw) return INITIAL_TOUR_STATE;
  try {
    const parsed = JSON.parse(raw) as Partial<TourState>;
    if (parsed.active !== true) return INITIAL_TOUR_STATE;
    if (typeof parsed.step !== 'number' || !Number.isFinite(parsed.step)) {
      return { active: true, step: 0 };
    }
    const floored = Math.floor(parsed.step);
    if (floored < 0) return { active: true, step: 0 };
    if (floored >= TOUR_STEPS.length) return INITIAL_TOUR_STATE;
    return { active: true, step: floored };
  } catch {
    return INITIAL_TOUR_STATE;
  }
}

export function advanceTourState(state: TourState): TourState {
  if (!state.active) return state;
  const nextStep = state.step + 1;
  if (nextStep >= TOUR_STEPS.length) {
    return { active: false, step: 0 };
  }
  return { active: true, step: nextStep };
}

export function formatTourSay(template: string, mascotId?: MascotKind): string {
  const mascot = resolveMascot(mascotId);
  return template.replaceAll('{name}', mascot.name);
}

export function getSlideProgress(x: number, maxX: number): number {
  if (maxX <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((x / maxX) * 100)));
}

export function isSlideComplete(x: number, maxX: number, threshold = 0.85): boolean {
  if (maxX <= 0) return false;
  return x / maxX >= threshold;
}
