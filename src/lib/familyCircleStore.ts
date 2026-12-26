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
