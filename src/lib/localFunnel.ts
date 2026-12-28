import { getWeekKey } from './familyCircle';

export type LocalFunnelEvent =
  | 'app_open'
  | 'profile_completed'
  | 'memory_saved'
  | 'photo_attached'
  | 'family_voice_added'
  | 'page_woven'
  | 'letter_written'
  | 'sample_seeded';

export interface LocalFunnelState {
  version: 1;
  firstSeenAt: string;
  firstValueAt?: string;
  lastEventAt?: string;
  totals: Record<LocalFunnelEvent, number>;
  weekly: Record<string, Partial<Record<LocalFunnelEvent, number>>>;
}

export interface WeeklyFunnelSnapshot {
  weekKey: string;
  firstSeenAt: string;
  firstValueAt?: string;
  appOpens: number;
  profileCompleted: number;
  memoriesSaved: number;
  photosAttached: number;
  familyVoicesAdded: number;
  pagesWoven: number;
  lettersWritten: number;
  sampleSeeded: number;
  activated: boolean;
}

const STORAGE_KEY = 'log.localFunnel.v1';
const MAX_STORED_WEEKS = 12;

export const LOCAL_FUNNEL_EVENTS: readonly LocalFunnelEvent[] = [
  'app_open',
  'profile_completed',
  'memory_saved',
  'photo_attached',
  'family_voice_added',
  'page_woven',
  'letter_written',
  'sample_seeded',
];

function emptyTotals(): Record<LocalFunnelEvent, number> {
  return {
    app_open: 0,
    profile_completed: 0,
    memory_saved: 0,
    photo_attached: 0,
    family_voice_added: 0,
    page_woven: 0,
    letter_written: 0,
    sample_seeded: 0,
  };
}

function asNonNegativeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

export function normalizeLocalFunnelState(raw: unknown, nowIso = new Date().toISOString()): LocalFunnelState {
  if (!raw || typeof raw !== 'object') {
    return { version: 1, firstSeenAt: nowIso, totals: emptyTotals(), weekly: {} };
  }
  const obj = raw as Record<string, unknown>;
  const rawTotals = obj.totals && typeof obj.totals === 'object' ? (obj.totals as Record<string, unknown>) : {};
  const totals = emptyTotals();
  for (const key of LOCAL_FUNNEL_EVENTS) {
    totals[key] = asNonNegativeInt(rawTotals[key]);
  }

  const weekly: Record<string, Partial<Record<LocalFunnelEvent, number>>> = {};
  if (obj.weekly && typeof obj.weekly === 'object') {
    const entries = Object.entries(obj.weekly as Record<string, unknown>)
      .filter(([wk, val]) => /^\d{4}-W\d{2}$/.test(wk) && val && typeof val === 'object')
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, MAX_STORED_WEEKS);
    for (const [wk, val] of entries) {
      const bucketRaw = val as Record<string, unknown>;
      const bucket: Partial<Record<LocalFunnelEvent, number>> = {};
      for (const key of LOCAL_FUNNEL_EVENTS) {
        const count = asNonNegativeInt(bucketRaw[key]);
        if (count > 0) bucket[key] = count;
      }
      if (Object.keys(bucket).length > 0) {
        weekly[wk] = bucket;
      }
    }
  }

  return {
    version: 1,
    firstSeenAt: typeof obj.firstSeenAt === 'string' && obj.firstSeenAt ? obj.firstSeenAt : nowIso,
    firstValueAt: typeof obj.firstValueAt === 'string' && obj.firstValueAt ? obj.firstValueAt : undefined,
    lastEventAt: typeof obj.lastEventAt === 'string' && obj.lastEventAt ? obj.lastEventAt : undefined,
    totals,
    weekly,
  };
}

export function applyLocalFunnelEvent(
  state: LocalFunnelState,
  event: LocalFunnelEvent,
  now = new Date(),
): LocalFunnelState {
  const nowIso = now.toISOString();
  const weekKey = getWeekKey(now);
  const currentBucket = state.weekly[weekKey] ?? {};
  const nextWeekly: Record<string, Partial<Record<LocalFunnelEvent, number>>> = {
    ...state.weekly,
    [weekKey]: {
      ...currentBucket,
      [event]: (currentBucket[event] ?? 0) + 1,
    },
  };

  // Prune to the most recent MAX_STORED_WEEKS buckets to keep localStorage bounded.
  const keptKeys = Object.keys(nextWeekly).sort((a, b) => b.localeCompare(a)).slice(0, MAX_STORED_WEEKS);
  const prunedWeekly: Record<string, Partial<Record<LocalFunnelEvent, number>>> = {};
  for (const key of keptKeys) {
    prunedWeekly[key] = nextWeekly[key];
  }

  const isCoreValue = event === 'memory_saved';

  return {
    version: 1,
    firstSeenAt: state.firstSeenAt || nowIso,
    firstValueAt: isCoreValue && !state.firstValueAt ? nowIso : state.firstValueAt,
    lastEventAt: nowIso,
    totals: {
      ...state.totals,
      [event]: (state.totals[event] ?? 0) + 1,
    },
    weekly: prunedWeekly,
  };
}

export function loadLocalFunnelState(): LocalFunnelState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return normalizeLocalFunnelState(null);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeLocalFunnelState(null);
    return normalizeLocalFunnelState(JSON.parse(raw));
  } catch {
    return normalizeLocalFunnelState(null);
  }
}

export function recordLocalFunnelEvent(event: LocalFunnelEvent, now = new Date()): LocalFunnelState {
  const next = applyLocalFunnelEvent(loadLocalFunnelState(), event, now);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Storage quota or private browsing; counters are strictly best-effort.
  }
  return next;
}

export function clearLocalFunnelState(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore blocked storage.
  }
}

export function buildWeeklyFunnelSnapshot(state: LocalFunnelState, now = new Date()): WeeklyFunnelSnapshot {
  const weekKey = getWeekKey(now);
  const bucket = state.weekly[weekKey] ?? {};
  const memoriesSaved = bucket.memory_saved ?? 0;
  return {
    weekKey,
    firstSeenAt: state.firstSeenAt,
    firstValueAt: state.firstValueAt,
    appOpens: bucket.app_open ?? 0,
    profileCompleted: bucket.profile_completed ?? 0,
    memoriesSaved,
    photosAttached: bucket.photo_attached ?? 0,
    familyVoicesAdded: bucket.family_voice_added ?? 0,
    pagesWoven: bucket.page_woven ?? 0,
    lettersWritten: bucket.letter_written ?? 0,
    sampleSeeded: bucket.sample_seeded ?? 0,
    activated: Boolean(state.firstValueAt) || state.totals.memory_saved > 0,
  };
}

export function getWeeklyFunnelSnapshot(now = new Date()): WeeklyFunnelSnapshot {
  return buildWeeklyFunnelSnapshot(loadLocalFunnelState(), now);
}
