/**
 * Family Circle storage — everything stays on this device, like the rest of LOG.
 *
 * Four small lists in localStorage: the family members (name + relation + the
 * language they speak), the voices they have given, the pages woven from them,
 * and the Then & Now pairs.
 */

import { MAX_FAMILY_MEMBERS, MAX_VOICES_PER_PAGE, SUGGESTED_RELATIONS } from '../data/familyQuestions';
import type { FamilyProfile } from '../types/log';
import {
  formatWeekRange,
  pickWeeklyQuestion,
  upsertVoice,
  type FamilyMember,
  type FamilyPage,
  type FamilyVoice,
  type ThenNowPage,
} from './familyCircle';
import type { WeeklyLetter } from './weeklyLetter';

const MEMBERS_KEY = 'log_family_members_v1';
const VOICES_KEY = 'log_family_voices_v1';
const PAGES_KEY = 'log_family_pages_v1';
const THEN_NOW_KEY = 'log_then_now_pages_v1';

const MAX_VOICES = 240;
const MAX_PAGES = 80;

function readList<T>(key: string, isValid: (value: unknown) => value is T): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValid);
  } catch {
    return [];
  }
}

function writeList(key: string, value: unknown[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // A full quota must never break the family's words.
  }
}

function isString(v: unknown): v is string {
  return typeof v === 'string';
}

function isMember(v: unknown): v is FamilyMember {
  const m = v as FamilyMember | null;
  return Boolean(m) && isString(m?.id) && isString(m?.name) && isString(m?.relation);
}

function isVoice(v: unknown): v is FamilyVoice {
  const x = v as FamilyVoice | null;
  return Boolean(x) && isString(x?.id) && isString(x?.speakerName) && isString(x?.text) && isString(x?.weekKey);
}

function isPage(v: unknown): v is FamilyPage {
  const x = v as FamilyPage | null;
  return Boolean(x) && isString(x?.id) && isString(x?.page) && isString(x?.weekKey);
}

function isThenNow(v: unknown): v is ThenNowPage {
  const x = v as ThenNowPage | null;
  return Boolean(x) && isString(x?.id) && isString(x?.childText) && isString(x?.elderText);
}

// ------------------------------------------------------------------- members

/** The parents from the profile, plus anyone the family adds later (Ajji, Thatha…). */
export function defaultFamilyMembers(profile: FamilyProfile): FamilyMember[] {
  const members: FamilyMember[] = [];
  const language = profile.languageCode || 'en-IN';
  const mother = profile.motherName.trim();
  const father = profile.fatherName.trim();
  const primary = profile.primaryParentName.trim();

  if (mother) members.push({ id: 'member-mother', name: mother, relation: 'Amma', languageCode: language });
  if (father) {
    members.push({
      id: 'member-father',
      name: father,
      relation: 'Appa',
      languageCode: profile.secondParentLanguageCode || language,
    });
  }
  if (primary && primary !== mother && primary !== father) {
    members.push({ id: 'member-primary', name: primary, relation: 'Parent', languageCode: language });
  }
  return members.slice(0, MAX_FAMILY_MEMBERS);
}

export function loadFamilyMembers(profile: FamilyProfile): FamilyMember[] {
  const saved = readList(MEMBERS_KEY, isMember);
  if (saved.length > 0) return saved.slice(0, MAX_FAMILY_MEMBERS);
  return defaultFamilyMembers(profile);
}

export function saveFamilyMembers(members: FamilyMember[]): void {
  writeList(MEMBERS_KEY, members.slice(0, MAX_FAMILY_MEMBERS));
}

export function addFamilyMember(member: FamilyMember, base?: FamilyMember[]): FamilyMember[] {
  const current = base ?? readList(MEMBERS_KEY, isMember);
  const next = [...current.filter((m) => m.id !== member.id), member].slice(-MAX_FAMILY_MEMBERS);
  writeList(MEMBERS_KEY, next);
  return next;
}

export function relationSuggestions(): readonly string[] {
  return SUGGESTED_RELATIONS;
}

// -------------------------------------------------------------------- voices

export function loadFamilyVoices(): FamilyVoice[] {
  return readList(VOICES_KEY, isVoice).slice(-MAX_VOICES);
}

export function addFamilyVoice(voice: FamilyVoice): FamilyVoice[] {
  const next = upsertVoice(loadFamilyVoices(), voice).slice(-MAX_VOICES);
  writeList(VOICES_KEY, next);
  return next;
}

export function removeFamilyVoice(voiceId: string): FamilyVoice[] {
  const next = loadFamilyVoices().filter((v) => v.id !== voiceId);
  writeList(VOICES_KEY, next);
  return next;
}

// --------------------------------------------------------------------- pages

export function loadFamilyPages(): FamilyPage[] {
  return readList(PAGES_KEY, isPage).slice(-MAX_PAGES);
}

export function addFamilyPage(page: FamilyPage): FamilyPage[] {
  const next = [...loadFamilyPages().filter((p) => p.id !== page.id), page].slice(-MAX_PAGES);
  writeList(PAGES_KEY, next);
  return next;
}

export function latestFamilyPageForWeek(weekKey: string, questionId: string): FamilyPage | null {
  const pages = loadFamilyPages().filter((p) => p.weekKey === weekKey && p.questionId === questionId);
  return pages.length > 0 ? pages[pages.length - 1] : null;
}

// ------------------------------------------------------------------ then-now

export function loadThenNowPages(): ThenNowPage[] {
  return readList(THEN_NOW_KEY, isThenNow).slice(-MAX_PAGES);
}

export function addThenNowPage(page: ThenNowPage): ThenNowPage[] {
  const next = [...loadThenNowPages().filter((p) => p.id !== page.id), page].slice(-MAX_PAGES);
  writeList(THEN_NOW_KEY, next);
  return next;
}

/** Voices left for this week's page (never more than one page's worth). */
export function remainingVoiceSlots(voicesForWeekCount: number): number {
  return Math.max(0, MAX_VOICES_PER_PAGE - voicesForWeekCount);
}

// ------------------------------------------------------------ weekly letters

const LETTERS_KEY = 'log_weekly_letters_v1';

function isWeeklyLetter(v: unknown): v is WeeklyLetter {
  const x = v as WeeklyLetter | null;
  return Boolean(x) && isString(x?.id) && isString(x?.letter) && isString(x?.weekKey);
}

export function loadWeeklyLetters(): WeeklyLetter[] {
  return readList(LETTERS_KEY, isWeeklyLetter).slice(-MAX_PAGES);
}

export function addWeeklyLetter(letter: WeeklyLetter): WeeklyLetter[] {
  const next = [...loadWeeklyLetters().filter((l) => l.id !== letter.id), letter].slice(-MAX_PAGES);
  writeList(LETTERS_KEY, next);
  return next;
}

export function latestWeeklyLetterForWeek(weekKey: string): WeeklyLetter | null {
  const letters = loadWeeklyLetters().filter((l) => l.weekKey === weekKey);
  return letters.length > 0 ? letters[letters.length - 1] : null;
}

// -------------------------------------------------------------- Jaya's pen
// Token Factory: which model does the writing. Sarvam 105B is the default and
// the only one tuned for Indian languages; the open-weight models are cheaper.

export interface JayaPen {
  id: string;
  label: string;
  note: string;
}

export const JAYA_PENS: JayaPen[] = [
  { id: 'sarvam-105b', label: 'Sarvam 105B', note: 'Default — best for Indian languages' },
  { id: 'glm5.3-flash', label: 'GLM-5.3 Flash', note: 'Cheapest open-weight model' },
  { id: 'gemma4', label: 'Gemma 4 31B', note: 'Fast, reasoning off by default' },
  { id: 'deepseekv4.1-flash-1214', label: 'DeepSeek V4.1 Flash', note: 'Low-cost reasoning' },
  { id: 'qwen38-27b', label: 'Qwen 3.8 27B', note: 'Mid-size reasoning' },
  { id: 'glm5.3', label: 'GLM-5.3', note: 'Strongest reasoning, priciest' },
];

const PEN_KEY = 'log_jaya_pen_v1';

export function loadJayaPen(): string {
  try {
    const raw = window.localStorage.getItem(PEN_KEY);
    return raw && JAYA_PENS.some((p) => p.id === raw) ? raw : 'sarvam-105b';
  } catch {
    return 'sarvam-105b';
  }
}

export function saveJayaPen(id: string): void {
  try {
    window.localStorage.setItem(PEN_KEY, JAYA_PENS.some((p) => p.id === id) ? id : 'sarvam-105b');
  } catch {
    // ignore
  }
}

// ----------------------------------------------------------------- sample data

const SAMPLE_MEMBER_IDS = ['sample-member-mother', 'sample-member-ajji'] as const;
const SAMPLE_VOICE_IDS = ['sample-voice-1', 'sample-voice-2'] as const;
const SAMPLE_PAGE_ID = 'sample-page-1';
const SAMPLE_THEN_NOW_ID = 'sample-thennow-1';
const SAMPLE_LETTER_ID = 'sample-letter-1';

export function hasSampleFamilyData(): boolean {
  const members = readList(MEMBERS_KEY, isMember);
  const voices = readList(VOICES_KEY, isVoice);
  const pages = readList(PAGES_KEY, isPage);
  const thenNow = readList(THEN_NOW_KEY, isThenNow);
  const letters = readList(LETTERS_KEY, isWeeklyLetter);
  return (
    members.some((m) => Boolean(m.isSample)) ||
    voices.some((v) => Boolean(v.isSample)) ||
    pages.some((p) => Boolean(p.isSample)) ||
    thenNow.some((p) => Boolean(p.isSample)) ||
    letters.some((l) => Boolean(l.isSample))
  );
}

/**
 * Seeds rich Family Circle demo data (members, multilingual voices, woven page,
 * Then & Now pair, and Sunday letter) marked `isSample: true` without clobbering
 * user-created items.
 */
export function seedSampleFamilyData(
  profile: FamilyProfile,
  ageMonths: number | null,
  weekKey: string,
): void {
  const childName = profile.childName.trim() || 'Aarav';
  const question = pickWeeklyQuestion(weekKey, ageMonths);
  const weekRange = formatWeekRange(weekKey);
  const nowIso = new Date().toISOString();

  // Members: preserve existing saved or default members, add sample Amma + Ajji if absent
  const existingMembers = loadFamilyMembers(profile);
  const nextMembers = [...existingMembers];
  const sampleMother: FamilyMember = {
    id: SAMPLE_MEMBER_IDS[0],
    name: profile.motherName.trim() || 'Priya',
    relation: 'Amma',
    languageCode: profile.languageCode || 'en-IN',
    isSample: true,
  };
  const sampleAjji: FamilyMember = {
    id: SAMPLE_MEMBER_IDS[1],
    name: 'Lakshmi',
    relation: 'Ajji',
    languageCode: 'ta-IN',
    isSample: true,
  };
  if (!nextMembers.some((m) => m.id === sampleMother.id || m.name.toLowerCase() === sampleMother.name.toLowerCase())) {
    nextMembers.push(sampleMother);
  }
  if (!nextMembers.some((m) => m.id === sampleAjji.id || m.name.toLowerCase() === sampleAjji.name.toLowerCase())) {
    nextMembers.push(sampleAjji);
  }
  saveFamilyMembers(nextMembers);

  // Two voices for this week's exact question (one English, one Tamil with translation)
  addFamilyVoice({
    id: SAMPLE_VOICE_IDS[0],
    questionId: question.id,
    weekKey,
    speakerId: sampleMother.id,
    speakerName: sampleMother.name,
    relation: sampleMother.relation,
    text: `${childName} held the sofa edge, let go for three brave seconds, and grinned straight at us.`,
    languageCode: sampleMother.languageCode,
    createdAt: nowIso,
    isSample: true,
  });
  addFamilyVoice({
    id: SAMPLE_VOICE_IDS[1],
    questionId: question.id,
    weekKey,
    speakerId: sampleAjji.id,
    speakerName: sampleAjji.name,
    relation: sampleAjji.relation,
    text: 'அவன் இன்று என் கைவிரலைப் பிடித்து இரண்டு அடி எடுத்து வைத்தான்.',
    sharedText: 'He held my finger and took two tiny steps today.',
    languageCode: sampleAjji.languageCode,
    createdAt: nowIso,
    isSample: true,
  });

  // Woven family page for this week
  addFamilyPage({
    id: SAMPLE_PAGE_ID,
    questionId: question.id,
    weekKey,
    title: 'Three brave seconds',
    page: `${sampleMother.name} caught the quiet triumph first: ${childName} let go of the sofa edge for three whole seconds and beamed right back at them.\n\nBy afternoon, ${sampleAjji.name} felt his small fingers tighten around hers as he took two steady steps across the room — two generations holding hands in the same afternoon.`,
    voiceIds: [...SAMPLE_VOICE_IDS],
    createdAt: nowIso,
    source: 'ai',
    isSample: true,
  });

  // Then & Now childhood pairing
  addThenNowPage({
    id: SAMPLE_THEN_NOW_ID,
    questionId: 'tn-first-steps',
    question: 'When did you first walk on your own, and what were you holding?',
    childText: `${childName} took his first independent step across the park grass!`,
    childAgeLabel: 'about 14 months',
    elderName: 'Lakshmi',
    elderRelation: 'Ajji',
    elderText: 'I held onto my grandmother’s brass tiffin carrier and walked straight to the kitchen verandah.',
    elderAgeLabel: 'about 13 months',
    thread: `Fifty years apart, both first steps ended with a grin toward the person waiting on the other side.`,
    createdAt: nowIso,
    source: 'ai',
    isSample: true,
  });

  // Sunday letter for the current week
  addWeeklyLetter({
    id: SAMPLE_LETTER_ID,
    weekKey,
    weekRange,
    subject: `${childName}’s busy week`,
    letter: `Dear family,\n\nThis was the week ${childName} found his balance. In the living room he let go of the sofa edge for three brave seconds, and in the park his small shoes pressed onto real grass for his first solo steps. Even Ajji remembered the brass tiffin carrier she gripped at the same age.\n\nKeep these three seconds close — next week he will be running.\n\nWith love,\nJaya`,
    entryCount: 1,
    createdAt: nowIso,
    source: 'ai',
    isSample: true,
  });
}

function stripSampleFromList<T extends { isSample?: boolean }>(
  key: string,
  isValid: (v: unknown) => v is T,
  removeEmptyKey = false,
): void {
  const existing = readList(key, isValid);
  const kept = existing.filter((item) => !item.isSample);
  if (kept.length === 0 && removeEmptyKey) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
    return;
  }
  writeList(key, kept);
}

/** Removes only `isSample` records from Family Circle lists, preserving user items. */
export function clearSampleFamilyData(): void {
  stripSampleFromList(MEMBERS_KEY, isMember, true);
  stripSampleFromList(VOICES_KEY, isVoice);
  stripSampleFromList(PAGES_KEY, isPage);
  stripSampleFromList(THEN_NOW_KEY, isThenNow);
  stripSampleFromList(LETTERS_KEY, isWeeklyLetter);
}
