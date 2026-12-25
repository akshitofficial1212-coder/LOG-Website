import { MAX_MEDIA_ITEMS } from '../types/log';
import type { FamilyProfile, JournalEntry, MediaKind, MilestoneProgress } from '../types/log';

const DB_NAME = 'log_journal_db';
const DB_VERSION = 1;
const ENTRIES_STORE = 'entries';
const PROGRESS_STORE = 'milestoneProgress';
const PROFILE_KEY = 'log_family_profile_v2';
const LEGACY_PROFILE_KEY = 'foxtale_journal_state_v1';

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

export function enforceMediaCap(
  blobs: Blob[],
  types: MediaKind[],
): { mediaBlobs: Blob[]; mediaTypes: MediaKind[]; trimmed: boolean } {
  const safeCount = Math.min(blobs.length, types.length, MAX_MEDIA_ITEMS);
  return {
    mediaBlobs: blobs.slice(0, safeCount),
    mediaTypes: types.slice(0, safeCount),
    trimmed: blobs.length > MAX_MEDIA_ITEMS,
  };
}

export async function getAllEntries(): Promise<JournalEntry[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, 'readonly');
    const req = tx.objectStore(ENTRIES_STORE).getAll();
    req.onsuccess = () => {
      const list = (Array.isArray(req.result) ? req.result : []) as JournalEntry[];
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      resolve(list);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read entries'));
  });
}

export async function saveJournalEntry(raw: Omit<JournalEntry, 'year'> & { year?: number }): Promise<JournalEntry> {
  // App-enforced guardrails: never delegated to LLM
  const { mediaBlobs, mediaTypes } = enforceMediaCap(raw.mediaBlobs, raw.mediaTypes);
  const createdAt = raw.createdAt || new Date().toISOString();
  const parsedDate = new Date(createdAt);
  const year = Number.isNaN(parsedDate.getTime()) ? new Date().getFullYear() : parsedDate.getFullYear();

  const sanitized: JournalEntry = {
    id: raw.id || `entry-${Date.now()}`,
    format: raw.format === 'voice' ? 'voice' : 'text',
    transcript: raw.transcript.trim(),
    // Strict format separation: discard command audio whenever format === 'text'
    ...(raw.format === 'voice' && raw.audioBlob ? { audioBlob: raw.audioBlob } : {}),
    mediaBlobs,
    mediaTypes,
    createdAt,
    year,
    ...(raw.milestoneId ? { milestoneId: raw.milestoneId } : {}),
    ...(raw.verificationStatus ? { verificationStatus: raw.verificationStatus } : {}),
    ...(raw.verificationReason ? { verificationReason: raw.verificationReason } : {}),
  };

  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, 'readwrite');
    const req = tx.objectStore(ENTRIES_STORE).put(sanitized);
    req.onsuccess = () => resolve(sanitized);
    req.onerror = () => reject(req.error ?? new Error('Failed to save entry'));
  });
}

export async function deleteJournalEntry(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, 'readwrite');
    const req = tx.objectStore(ENTRIES_STORE).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to delete entry'));
  });
}

export async function getAllMilestoneProgress(): Promise<Record<string, MilestoneProgress>> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, 'readonly');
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
  });
}

export async function saveMilestoneProgress(progress: MilestoneProgress): Promise<MilestoneProgress> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, 'readwrite');
    const req = tx.objectStore(PROGRESS_STORE).put(progress);
    req.onsuccess = () => resolve(progress);
    req.onerror = () => reject(req.error ?? new Error('Failed to save milestone progress'));
  });
}

export async function clearAllLogData(): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([ENTRIES_STORE, PROGRESS_STORE], 'readwrite');
    tx.objectStore(ENTRIES_STORE).clear();
    tx.objectStore(PROGRESS_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to clear database'));
  });
}

export function loadFamilyProfile(): FamilyProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FamilyProfile>;
      return {
        ...DEFAULT_PROFILE,
        ...parsed,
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
  const baby = profile.childName.trim();
  if (baby) {
    return `Hey ${parent}, what is ${baby} doing?`;
  }
  return `Hey ${parent}, how is your little one doing?`;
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
): string {
  return JSON.stringify(
    {
      app: 'LOG (with Jaya voice assistant)',
      exportedAt: new Date().toISOString(),
      profile,
      milestoneProgress: Object.values(progress),
      entries: entries.map((e) => ({
        id: e.id,
        year: e.year,
        format: e.format,
        transcript: e.transcript,
        hasAudioBlob: Boolean(e.audioBlob),
        mediaCount: e.mediaBlobs.length,
        mediaTypes: e.mediaTypes,
        milestoneId: e.milestoneId ?? null,
        verificationStatus: e.verificationStatus ?? 'verified',
        createdAt: e.createdAt,
      })),
    },
    null,
    2,
  );
}
