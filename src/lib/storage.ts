import { MAX_MEDIA_ITEMS } from '../types/log';
import type { ChatSession, FamilyProfile, JournalEntry, MediaKind, MilestoneProgress, ThemeOverride } from '../types/log';

const DB_NAME = 'log_journal_db';
const DB_VERSION = 1;
const ENTRIES_STORE = 'entries';
const PROGRESS_STORE = 'milestoneProgress';
const PROFILE_KEY = 'log_family_profile_v2';
const LEGACY_PROFILE_KEY = 'foxtale_journal_state_v1';
const CHAT_HISTORY_KEY = 'log_chat_history_v1';
const THEME_OVERRIDE_KEY = 'log_theme_override_v1';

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
  try {
    window.localStorage.removeItem(CHAT_HISTORY_KEY);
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
  const greetings = [
    `Hey ${parent}, what is ${baby} doing today?`,
    `Hello ${parent}! What wonderful memory are we recording for ${baby} right now?`,
    `Hi there ${parent}! Did ${baby} do anything exciting or learn a new trick?`,
    `Hey ${parent}, how is ${baby} doing this fine day?`,
    `Hello! Ready to log a special milestone for ${baby}?`,
  ];
  const idx = Math.floor(Math.random() * greetings.length);
  return greetings[idx] ?? `Hey ${parent}, what is ${baby} doing?`;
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

/** Synthesizes a gentle, valid 16-bit PCM WAV lullaby chime so the sample voice memory plays offline. */
function createSampleVoiceWavBlob(): Blob {
  const sampleRate = 22050;
  const durationSec = 1.6;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  // Soft music-box arpeggio (C5 - E5 - G5 - C6)
  const notes = [
    { start: 0.0, freq: 523.25 },
    { start: 0.3, freq: 659.25 },
    { start: 0.6, freq: 783.99 },
    { start: 0.9, freq: 1046.5 },
  ];

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    let sample = 0;
    for (const note of notes) {
      if (t >= note.start) {
        const dt = t - note.start;
        const env = Math.min(1, dt * 35) * Math.exp(-dt * 4.2);
        sample += Math.sin(2 * Math.PI * note.freq * dt) * env * 0.22;
      }
    }
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, clamped * 0x7fff, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function monthsAgoIso(monthsAgo: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  return d.toISOString();
}

export async function seedSampleFamilyBook(): Promise<{
  profile: FamilyProfile;
  entries: JournalEntry[];
  progressMap: Record<string, MilestoneProgress>;
}> {
  await clearAllLogData();

  const dobDate = new Date();
  dobDate.setMonth(dobDate.getMonth() - 10);
  const dobIso = dobDate.toISOString().slice(0, 10);

  const sampleProfile: FamilyProfile = {
    childName: 'Raju',
    dob: dobIso,
    fatherName: 'Arjun',
    motherName: 'Priya',
    primaryParentName: 'Priya',
    languageCode: 'en-IN',
    appStartYear: dobDate.getFullYear(),
    hasCompletedProfileSetup: true,
  };
  saveFamilyProfile(sampleProfile);

  const rawEntries: Array<Omit<JournalEntry, 'year'>> = [
    {
      id: 'sample-entry-7',
      format: 'text',
      transcript: 'Raju looked right at me during breakfast and said "Amma" twice clearly!',
      mediaBlobs: [],
      mediaTypes: [],
      createdAt: monthsAgoIso(0),
      milestoneId: 'q-3-2',
      verificationStatus: 'verified',
    },
    {
      id: 'sample-entry-6',
      format: 'voice',
      transcript: 'Sweet bedtime giggle and soft coo while listening to his favorite lullaby.',
      audioBlob: createSampleVoiceWavBlob(),
      mediaBlobs: [],
      mediaTypes: [],
      createdAt: monthsAgoIso(1),
      milestoneId: 'q-2-1',
      verificationStatus: 'verified',
    },
    {
      id: 'sample-entry-5',
      format: 'text',
      transcript: 'Upper front teeth (#3 and #4) peeked through right before our Sunday family walk.',
      mediaBlobs: [],
      mediaTypes: [],
      createdAt: monthsAgoIso(2),
      milestoneId: 'q-3-1',
      verificationStatus: 'verified',
    },
    {
      id: 'sample-entry-4',
      format: 'text',
      transcript: 'Spotted his first tiny lower tooth (#1) shining during morning giggle time.',
      mediaBlobs: [],
      mediaTypes: [],
      createdAt: monthsAgoIso(3),
      milestoneId: 'q-3-1',
      verificationStatus: 'verified',
    },
    {
      id: 'sample-entry-3',
      format: 'text',
      transcript: 'Rolled from tummy to back all by himself and smiled proudly at the bathroom mirror.',
      mediaBlobs: [],
      mediaTypes: [],
      createdAt: monthsAgoIso(4),
      milestoneId: 'q-2-2',
      verificationStatus: 'verified',
    },
    {
      id: 'sample-entry-2',
      format: 'text',
      transcript: 'First big belly laugh when Arjun played peek-a-boo behind the muslin blanket.',
      mediaBlobs: [],
      mediaTypes: [],
      createdAt: monthsAgoIso(6),
      milestoneId: 'q-2-1',
      verificationStatus: 'verified',
    },
    {
      id: 'sample-entry-1',
      format: 'text',
      transcript: 'Held my gaze during quiet morning feeding and gave his very first real smile.',
      mediaBlobs: [],
      mediaTypes: [],
      createdAt: monthsAgoIso(8),
      milestoneId: 'q-1-1',
      verificationStatus: 'verified',
    },
  ];

  const savedEntries: JournalEntry[] = [];
  for (const raw of rawEntries) {
    savedEntries.push(await saveJournalEntry(raw));
  }
  savedEntries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const progressList: MilestoneProgress[] = [
    {
      questId: 'q-1-1',
      achievedAt: monthsAgoIso(8),
      ageAtAchievementMonths: 2,
      linkedEntryId: 'sample-entry-1',
      status: 'verified',
      completedSideQuestIds: ['sq-1-1-a', 'sq-1-1-b', 'sq-1-1-c', 'sq-1-1-d'],
      loggedToothIds: [],
    },
    {
      questId: 'q-2-1',
      achievedAt: monthsAgoIso(6),
      ageAtAchievementMonths: 4,
      linkedEntryId: 'sample-entry-2',
      status: 'verified',
      completedSideQuestIds: ['sq-2-1-a', 'sq-2-1-b', 'sq-2-1-c'],
      loggedToothIds: [],
    },
    {
      questId: 'q-2-2',
      achievedAt: monthsAgoIso(4),
      ageAtAchievementMonths: 6,
      linkedEntryId: 'sample-entry-3',
      status: 'verified',
      completedSideQuestIds: ['sq-2-2-a', 'sq-2-2-b', 'sq-2-2-c'],
      loggedToothIds: [],
    },
    {
      questId: 'q-3-1',
      achievedAt: monthsAgoIso(3),
      ageAtAchievementMonths: 7,
      linkedEntryId: 'sample-entry-4',
      status: 'verified',
      completedSideQuestIds: ['sq-3-1-1', 'sq-3-1-2', 'sq-3-1-3'],
      loggedToothIds: ['t-1', 't-2', 't-3', 't-4'],
    },
  ];

  const progressMap: Record<string, MilestoneProgress> = {};
  for (const p of progressList) {
    await saveMilestoneProgress(p);
    progressMap[p.questId] = p;
  }

  return { profile: sampleProfile, entries: savedEntries, progressMap };
}
