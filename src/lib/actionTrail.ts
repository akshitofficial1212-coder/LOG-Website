/**
 * Jaya's action trail: a small, parent-readable record of what the agent did
 * (saved, deleted, attached a photo), kept on this device so it survives a
 * reload. It is the "what did Jaya do" answer, and the evidence behind it.
 */
export interface ActionTrailEntry {
  at: string;
  summary: string;
}

const TRAIL_KEY = 'log_action_trail_v1';
const MAX_ENTRIES = 50;

export function loadActionTrail(): ActionTrailEntry[] {
  try {
    const raw = window.localStorage.getItem(TRAIL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is ActionTrailEntry =>
        typeof e === 'object' && e !== null && typeof (e as ActionTrailEntry).at === 'string' && typeof (e as ActionTrailEntry).summary === 'string')
      .slice(-MAX_ENTRIES);
  } catch {
    return [];
  }
}

export function appendActionTrail(summary: string): void {
  const clean = summary.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 150);
  if (!clean) return;
  try {
    const next = [...loadActionTrail(), { at: new Date().toISOString(), summary: clean }].slice(-MAX_ENTRIES);
    window.localStorage.setItem(TRAIL_KEY, JSON.stringify(next));
  } catch {
    // A full quota must never break the turn.
  }
}

export function clearActionTrail(): void {
  try {
    window.localStorage.removeItem(TRAIL_KEY);
  } catch {
    // ignore
  }
}
