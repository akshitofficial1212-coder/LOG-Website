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
  /** shown when the step needs a real action instead of the slider */
  hint?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    screen: 'quests',
    title: 'Hello',
    say: "Hi, I'm {name}. Let's take a quick look.",
    advance: 'tap',
  },
  {
    id: 'bottom-bar',
    screen: 'quests',
    target: 'bottom-bar',
    title: 'Navigation',
    say: 'Quest Map, Jaya, and Passport live here.',
    advance: 'slide',
  },
  {
    id: 'quest-map',
    screen: 'quests',
    target: 'quest-map',
    title: 'Quest Map',
    say: 'Every milestone from 0–3 months to 18 years.',
    advance: 'slide',
  },
  {
    id: 'current-milestone',
    screen: 'quests',
    target: 'current-milestone',
    title: 'Current quest',
    say: 'Tap the glowing milestone to open it.',
    advance: 'target-tap',
    hint: 'Tap the milestone',
  },
  {
    id: 'jaya-voice',
    screen: 'quests',
    target: 'jaya-mic',
    title: 'Voice',
    say: 'Say "Hey Jaya" to log a memory.',
    advance: 'wake-word',
    hint: 'Enable voice, say Hey Jaya',
  },
  {
    id: 'history-folder',
    screen: 'capture',
    target: 'history-button',
    title: 'Photos',
    say: 'Tap History to allow photos once.',
    advance: 'folder',
    hint: 'Allow photos once',
  },
  {
    id: 'passport',
    screen: 'quests',
    target: 'passport-tab',
    title: 'Passport',
    say: 'Your yearly book of saved memories.',
    advance: 'slide',
  },
  {
    id: 'family',
    screen: 'quests',
    target: 'family-pill',
    title: 'Family',
    say: 'One weekly question for the whole family.',
    advance: 'slide',
  },
  {
    id: 'done',
    screen: 'quests',
    title: 'Ready',
    say: 'All set. Say "Hey Jaya" anytime.',
    advance: 'tap',
  },
];

export const INITIAL_TOUR_STATE: TourState = { active: false, step: 0 };

export function clampTourStep(step: number): number {
  if (!Number.isFinite(step)) return 0;
  return Math.max(0, Math.min(TOUR_STEPS.length - 1, Math.floor(step)));
}

export function parseStoredTourState(raw: string | null): TourState {
  if (!raw) return INITIAL_TOUR_STATE;
  try {
    const parsed = JSON.parse(raw) as Partial<TourState>;
    if (typeof parsed.active !== 'boolean') return INITIAL_TOUR_STATE;
    if (!parsed.active) return INITIAL_TOUR_STATE;
    return {
      active: true,
      step: clampTourStep(typeof parsed.step === 'number' ? parsed.step : 0),
    };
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

/** Quest map stays hidden until the "quest-map" step (index 2, 1-indexed step 3). */
export function isMapGatedForTour(tour: TourState): boolean {
  return tour.active && tour.step < 2;
}

/** Jaya mic stays gated until the "jaya-voice" step (index 4, 1-indexed step 5). */
export function isMicGatedForTour(tour: TourState): boolean {
  return tour.active && tour.step < 4;
}

export function getSlideProgress(x: number, maxX: number): number {
  if (maxX <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((x / maxX) * 100)));
}

export function isSlideComplete(x: number, maxX: number, threshold = 0.85): boolean {
  if (maxX <= 0) return false;
  return x / maxX >= threshold;
}
