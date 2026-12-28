import { MAX_MEDIA_ITEMS } from '../types/log';
import type {
  AppScreen,
  ChatSession,
  FamilyProfile,
  JayaActivityEntry,
  JournalEntry,
  MediaKind,
  MilestoneProgress,
  ThemeOverride,
} from '../types/log';
import { getWakeGreetings } from './languageCopy';
import { isMascotKind } from './mascots';
import { TOUR_KEY } from './tourSteps';

const DB_NAME = 'log_journal_db';
const DB_VERSION = 1;
const ENTRIES_STORE = 'entries';
const PROGRESS_STORE = 'milestoneProgress';
const PROFILE_KEY = 'log_family_profile_v2';
const LEGACY_PROFILE_KEY = 'foxtale_journal_state_v1';
const CHAT_HISTORY_KEY = 'log_chat_history_v1';
const JAYA_ACTIVITY_KEY = 'log_jaya_activity_v1';
const MAX_ACTIVITY_ENTRIES = 100;
const THEME_OVERRIDE_KEY = 'log_theme_override_v1';
const LAST_SCREEN_KEY = 'log_last_screen_v1';
const REC_CACHE_KEY = 'log_capture_recommendations_cache_v3';

const CURRENT_YEAR = new Date().getFullYear();

export const DEFAULT_PROFILE: FamilyProfile = {
  childName: '',
  dob: '',
  fatherName: '',
  motherName: '',
  primaryParentName: '',
  languageCode: 'en-IN',
  appStartYear: CURRENT_YEAR,
  hasCompletedProfileSetup: false,
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ENTRIES_STORE)) {
        const store = db.createObjectStore(ENTRIES_STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('year', 'year', { unique: false });
      }
      if (!db.objectStoreNames.contains(PROGRESS_STORE)) {
        db.createObjectStore(PROGRESS_STORE, { keyPath: 'questId' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open local database'));
    };
  });
  return dbPromise;
}

async function withDb<T>(
  stores: string | string[],
  mode: IDBTransactionMode,
  executor: (tx: IDBTransaction) => Promise<T>,
): Promise<T> {
  try {
    const db = await openDB();
    const tx = db.transaction(stores, mode);
    return await executor(tx);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'InvalidStateError') {
      dbPromise = null;
      const db = await openDB();
      const tx = db.transaction(stores, mode);
      return await executor(tx);
    }
    throw err;
  }
}

export function enforceMediaCap(
  blobs: Blob[],
  types: MediaKind[],
): { mediaBlobs: Blob[]; mediaTypes: MediaKind[]; trimmed: boolean } {
  const safeBlobs = Array.isArray(blobs) ? blobs : [];
  const safeTypes = Array.isArray(types) ? types : [];
  const safeCount = Math.min(safeBlobs.length, safeTypes.length, MAX_MEDIA_ITEMS);
  return {
    mediaBlobs: safeBlobs.slice(0, safeCount),
    mediaTypes: safeTypes.slice(0, safeCount),
    trimmed: safeBlobs.length > MAX_MEDIA_ITEMS,
  };
}

/**
 * A record read from IndexedDB can be older than the current JournalEntry
 * shape (a field added in a later version, a half-written record). Fill the
 * missing parts so no screen can crash on it; drop the record only when it
 * has no id at all.
 */
export function normalizeStoredEntry(raw: unknown): JournalEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id : null;
  if (!id) return null;
  const createdAt =
    typeof r.createdAt === 'string' && !Number.isNaN(new Date(r.createdAt).getTime())
      ? r.createdAt
      : new Date().toISOString();
  const { mediaBlobs, mediaTypes } = enforceMediaCap(
    Array.isArray(r.mediaBlobs) ? (r.mediaBlobs as Blob[]) : [],
    Array.isArray(r.mediaTypes) ? (r.mediaTypes as MediaKind[]) : [],
  );
  const verificationStatus =
    r.verificationStatus === 'verified' ||
    r.verificationStatus === 'overridden' ||
    r.verificationStatus === 'unverified_note'
      ? r.verificationStatus
      : undefined;
  return {
    id,
    format: r.format === 'voice' ? 'voice' : 'text',
    transcript: typeof r.transcript === 'string' ? r.transcript : '',
    ...(r.format === 'voice' && r.audioBlob ? { audioBlob: r.audioBlob as Blob } : {}),
    mediaBlobs,
    mediaTypes,
    createdAt,
    year:
      typeof r.year === 'number' && Number.isFinite(r.year)
        ? r.year
        : new Date(createdAt).getFullYear(),
    ...(typeof r.milestoneId === 'string' && r.milestoneId ? { milestoneId: r.milestoneId } : {}),
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(typeof r.verificationReason === 'string' ? { verificationReason: r.verificationReason } : {}),
    ...(r.isSample === true ? { isSample: true } : {}),
  };
}

export async function getAllEntries(): Promise<JournalEntry[]> {
  return withDb(ENTRIES_STORE, 'readonly', (tx) =>
    new Promise((resolve, reject) => {
      const req = tx.objectStore(ENTRIES_STORE).getAll();
      req.onsuccess = () => {
        const list = (Array.isArray(req.result) ? req.result : [])
          .map(normalizeStoredEntry)
          .filter((e): e is JournalEntry => e !== null);
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        resolve(list);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read entries'));
    }),
  );
}

export async function saveJournalEntry(raw: Omit<JournalEntry, 'year'> & { year?: number }): Promise<JournalEntry> {
  // App-enforced guardrails: never delegated to LLM
  const { mediaBlobs, mediaTypes } = enforceMediaCap(raw.mediaBlobs, raw.mediaTypes);
  const createdAt = raw.createdAt || new Date().toISOString();
  const parsedDate = new Date(createdAt);
  const year = Number.isNaN(parsedDate.getTime()) ? new Date().getFullYear() : parsedDate.getFullYear();

  const sanitized: JournalEntry = {
    id: raw.id || `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    format: raw.format === 'voice' ? 'voice' : 'text',
    transcript: (raw.transcript ?? '').trim(),
    // Strict format separation: discard command audio whenever format === 'text'
    ...(raw.format === 'voice' && raw.audioBlob ? { audioBlob: raw.audioBlob } : {}),
    mediaBlobs,
    mediaTypes,
    createdAt,
    year,
    ...(raw.milestoneId ? { milestoneId: raw.milestoneId } : {}),
    ...(raw.verificationStatus ? { verificationStatus: raw.verificationStatus } : {}),
    ...(raw.verificationReason ? { verificationReason: raw.verificationReason } : {}),
    ...(raw.isSample ? { isSample: true } : {}),
  };

  return withDb(ENTRIES_STORE, 'readwrite', (tx) =>
    new Promise((resolve, reject) => {
      const req = tx.objectStore(ENTRIES_STORE).put(sanitized);
      req.onsuccess = () => resolve(sanitized);
      req.onerror = () => reject(req.error ?? new Error('Failed to save entry'));
    }),
  );
}

export async function deleteJournalEntry(id: string): Promise<void> {
  return withDb(ENTRIES_STORE, 'readwrite', (tx) =>
    new Promise((resolve, reject) => {
      const req = tx.objectStore(ENTRIES_STORE).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to delete entry'));
    }),
  );
}

export async function getAllMilestoneProgress(): Promise<Record<string, MilestoneProgress>> {
  return withDb(PROGRESS_STORE, 'readonly', (tx) =>
    new Promise((resolve, reject) => {
      const req = tx.objectStore(PROGRESS_STORE).getAll();
      req.onsuccess = () => {
        const list = (Array.isArray(req.result) ? req.result : []) as MilestoneProgress[];
        const map: Record<string, MilestoneProgress> = {};
        for (const item of list) {
          map[item.questId] = item;
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read milestone progress'));
    }),
  );
}

export async function saveMilestoneProgress(progress: MilestoneProgress): Promise<MilestoneProgress> {
  return withDb(PROGRESS_STORE, 'readwrite', (tx) =>
    new Promise((resolve, reject) => {
      const req = tx.objectStore(PROGRESS_STORE).put(progress);
      req.onsuccess = () => resolve(progress);
      req.onerror = () => reject(req.error ?? new Error('Failed to save milestone progress'));
    }),
  );
}

export async function deleteMilestoneProgress(questId: string): Promise<void> {
  return withDb(PROGRESS_STORE, 'readwrite', (tx) =>
    new Promise((resolve, reject) => {
      const req = tx.objectStore(PROGRESS_STORE).delete(questId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to delete milestone progress'));
    }),
  );
}

export async function clearAllLogData(): Promise<void> {
  await withDb([ENTRIES_STORE, PROGRESS_STORE], 'readwrite', (tx) =>
    new Promise<void>((resolve, reject) => {
      tx.objectStore(ENTRIES_STORE).clear();
      tx.objectStore(PROGRESS_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear database'));
    }),
  );
  try {
    window.localStorage.removeItem(CHAT_HISTORY_KEY);
    window.localStorage.removeItem(JAYA_ACTIVITY_KEY);
    window.localStorage.removeItem(REC_CACHE_KEY);
    window.localStorage.removeItem(LAST_SCREEN_KEY);
    window.localStorage.removeItem(TOUR_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadFamilyProfile(): FamilyProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FamilyProfile>;
      return {
        ...DEFAULT_PROFILE,
        ...parsed,
        mascotId: isMascotKind(parsed.mascotId) ? parsed.mascotId : undefined,
        appStartYear:
          typeof parsed.appStartYear === 'number' && parsed.appStartYear >= 2000
            ? parsed.appStartYear
            : CURRENT_YEAR,
      };
    }

    // Gentle migration of family fields only from legacy FoxTale state (drops coins/store/stickers)
    const legacyRaw = window.localStorage.getItem(LEGACY_PROFILE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        profile?: {
          name?: string;
          dob?: string;
          fatherName?: string;
          motherName?: string;
          parentName?: string;
          hasCompletedProfileSetup?: boolean;
        };
      };
      if (legacy.profile) {
        const p = legacy.profile;
        return {
          ...DEFAULT_PROFILE,
          childName: p.hasCompletedProfileSetup ? (p.name ?? '') : '',
          dob: p.dob ?? '',
          fatherName: p.fatherName ?? '',
          motherName: p.motherName ?? '',
          primaryParentName: p.motherName || p.fatherName || p.parentName || '',
          hasCompletedProfileSetup: Boolean(p.hasCompletedProfileSetup),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_PROFILE;
}

export function saveFamilyProfile(profile: FamilyProfile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
}

export function buildWakeGreeting(profile: FamilyProfile): string {
  const parent = profile.primaryParentName.trim() || profile.motherName.trim() || profile.fatherName.trim() || 'there';
  const baby = profile.childName.trim() || 'your little one';
  const greetings = getWakeGreetings(profile.languageCode, parent, baby);
  const idx = Math.floor(Math.random() * greetings.length);
  return greetings[idx] ?? greetings[0] ?? `Hey ${parent}, what is ${baby} doing?`;
}

export function getAvailableYears(profile: FamilyProfile, entries: JournalEntry[]): number[] {
  const years = new Set<number>();
  const nowYear = new Date().getFullYear();
  const start = Math.min(profile.appStartYear || nowYear, nowYear);
  for (let y = start; y <= nowYear; y += 1) {
    years.add(y);
  }
  if (profile.dob) {
    const birthYear = Number(profile.dob.slice(0, 4));
    if (Number.isFinite(birthYear) && birthYear >= 2000 && birthYear <= nowYear) {
      years.add(birthYear);
    }
  }
  for (const e of entries) {
    if (Number.isFinite(e.year)) years.add(e.year);
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function exportLogSummaryJson(
  profile: FamilyProfile,
  entries: JournalEntry[],
  progress: Record<string, MilestoneProgress>,
  activityLog?: JayaActivityEntry[],
): string {
  return JSON.stringify(
    {
      app: 'LOG (with Jaya voice assistant)',
      exportedAt: new Date().toISOString(),
      profile,
      milestoneProgress: Object.values(progress),
      jayaActivityLog: activityLog ?? loadJayaActivityLog(),
      entries: entries.map((e) => ({
        id: e.id,
        year: e.year,
        format: e.format,
        transcript: e.transcript,
        hasAudioBlob: Boolean(e.audioBlob),
        mediaCount: Array.isArray(e.mediaBlobs) ? e.mediaBlobs.length : 0,
        mediaTypes: Array.isArray(e.mediaTypes) ? e.mediaTypes : [],
        milestoneId: e.milestoneId ?? null,
        verificationStatus: e.verificationStatus ?? 'verified',
        createdAt: e.createdAt,
      })),
    },
    null,
    2,
  );
}

export function loadJayaActivityLog(): JayaActivityEntry[] {
  try {
    const raw = window.localStorage.getItem(JAYA_ACTIVITY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as JayaActivityEntry[])
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.timestamp === 'string' &&
          typeof item.action === 'string' &&
          typeof item.summary === 'string',
      )
      .slice(0, MAX_ACTIVITY_ENTRIES);
  } catch {
    return [];
  }
}

export function appendJayaActivityLog(
  entry: Omit<JayaActivityEntry, 'id' | 'timestamp'> & { timestamp?: string },
): JayaActivityEntry[] {
  const record: JayaActivityEntry = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: entry.timestamp ?? new Date().toISOString(),
    action: entry.action.slice(0, 60),
    summary: entry.summary.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 200),
    outcome: entry.outcome,
  };
  const next = [record, ...loadJayaActivityLog()].slice(0, MAX_ACTIVITY_ENTRIES);
  try {
    window.localStorage.setItem(JAYA_ACTIVITY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function clearJayaActivityLog(): void {
  try {
    window.localStorage.removeItem(JAYA_ACTIVITY_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadChatSessions(): ChatSession[] {
  try {
    const raw = window.localStorage.getItem(CHAT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as ChatSession[])
      .filter((s) => s && typeof s.id === 'string' && Array.isArray(s.turns) && s.turns.length > 0)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch {
    return [];
  }
}

export function saveChatSession(session: ChatSession): ChatSession[] {
  if (!session.turns || session.turns.length === 0) return loadChatSessions();
  const existing = loadChatSessions().filter((s) => s.id !== session.id);
  const next = [session, ...existing]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 60);
  try {
    window.localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function deleteChatSession(sessionId: string): ChatSession[] {
  const next = loadChatSessions().filter((s) => s.id !== sessionId);
  try {
    window.localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function loadThemeOverride(): ThemeOverride {
  try {
    const raw = window.localStorage.getItem(THEME_OVERRIDE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'starry' || raw === 'auto') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

export function saveThemeOverride(mode: ThemeOverride): void {
  try {
    window.localStorage.setItem(THEME_OVERRIDE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export type RestorableScreen = 'quests' | 'capture' | 'passport' | 'family';

export function isRestorableScreen(value: unknown): value is RestorableScreen {
  return value === 'quests' || value === 'capture' || value === 'passport' || value === 'family';
}

export function loadLastScreen(): RestorableScreen | null {
  try {
    const raw = window.localStorage.getItem(LAST_SCREEN_KEY);
    return isRestorableScreen(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveLastScreen(screen: AppScreen): void {
  if (!isRestorableScreen(screen)) return;
  try {
    window.localStorage.setItem(LAST_SCREEN_KEY, screen);
  } catch {
    // Ignore storage errors
  }
}
