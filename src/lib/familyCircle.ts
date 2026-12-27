/**
 * Family Circle — the logic behind the two AI features.
 *
 * 1. Family Page: one question a week, every voice in the family answers (voice
 *    or text, in their own language), and one page is woven from all of them.
 * 2. Then & Now: one question asked to the elders about their own childhood, set
 *    beside the child's own moment at the same age, with one thread joining them.
 *
 * Everything here is pure and deterministic: no network, no storage, no React.
 * The AI call lives in server.ts (`/api/sarvam/family-page`) and the client
 * wrapper in sarvam.ts. When the AI is unavailable, localWeave()/localThread()
 * still produce a finished page, so a bad API day never loses a family's words.
 */

import {
  FAMILY_QUESTIONS,
  THEN_NOW_QUESTIONS,
  MAX_VOICE_CHARS,
  type ElderQuestion,
  type FamilyAgeBand,
  type FamilyQuestion,
} from '../data/familyQuestions';

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  languageCode: string;
  isSample?: boolean;
}

export interface FamilyVoice {
  id: string;
  questionId: string;
  weekKey: string;
  speakerId: string;
  speakerName: string;
  relation: string;
  /** Exactly what the speaker said, in their own language. */
  text: string;
  /** The same voice translated into the page language by Sarvam Translate, when it differs. */
  sharedText?: string;
  languageCode: string;
  createdAt: string;
  isSample?: boolean;
}

export interface FamilyPage {
  id: string;
  questionId: string;
  weekKey: string;
  title: string;
  page: string;
  voiceIds: string[];
  createdAt: string;
  source: 'ai' | 'local';
  isSample?: boolean;
}

export interface ThenNowPage {
  id: string;
  questionId: string;
  question: string;
  childText: string;
  childAgeLabel: string;
  elderName: string;
  elderRelation: string;
  elderText: string;
  elderAgeLabel: string;
  thread: string;
  createdAt: string;
  source: 'ai' | 'local';
  isSample?: boolean;
}

export interface FamilyPageDraft {
  title: string;
  page: string;
}

// --------------------------------------------------------------- week helpers

/** ISO week key of a date, in the user's own local calendar: "2026-W52". */
export function getWeekKey(atIso: string | Date = new Date().toISOString()): string {
  const d = typeof atIso === 'string' ? new Date(atIso) : atIso;
  if (Number.isNaN(d.getTime())) return '';
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** "21 Dec – 27 Dec" for the week that `weekKey` names (Monday to Sunday). */
export function formatWeekRange(weekKey: string): string {
  const m = /^(\d{4})-W(\d{2})$/.exec(weekKey.trim());
  if (!m) return '';
  const year = Number(m[1]);
  const week = Number(m[2]);
  if (week < 1 || week > 53) return '';
  // 4 January is always in ISO week 1.
  const jan4 = new Date(year, 0, 4);
  const jan4Day = jan4.getDay() || 7;
  const monday = new Date(year, 0, 4 - (jan4Day - 1) + (week - 1) * 7);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return `${fmt(monday)} – ${fmt(sunday)}`;
}

// ----------------------------------------------------------- question picking

export function ageBandForMonths(ageMonths: number | null): FamilyAgeBand | null {
  if (ageMonths === null || !Number.isFinite(ageMonths) || ageMonths < 0) return null;
  if (ageMonths < 6) return '0-6m';
  if (ageMonths < 24) return '6-24m';
  if (ageMonths < 72) return '2-6y';
  return '6y+';
}

/** FNV-1a: a small stable hash so the same week always picks the same question. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function pickWeeklyQuestion(weekKey: string, ageMonths: number | null): FamilyQuestion {
  const band = ageBandForMonths(ageMonths);
  const pool = band ? FAMILY_QUESTIONS.filter((q) => q.bands.includes(band)) : FAMILY_QUESTIONS;
  const list = pool.length > 0 ? pool : FAMILY_QUESTIONS;
  const idx = hashString(`${weekKey}|${band ?? 'any'}`) % list.length;
  return list[idx];
}

export function fillQuestion(template: string, childName: string): string {
  const name = childName.trim() || 'your little one';
  return template.replace(/\{child\}/g, name);
}

/** The elder question that fits a milestone the child has just reached. */
export function pickElderQuestion(weekKey: string, milestoneId?: string): ElderQuestion {
  if (milestoneId) {
    const exact = THEN_NOW_QUESTIONS.find((q) => q.anchorMilestoneIds.includes(milestoneId));
    if (exact) return exact;
  }
  const idx = hashString(`then-now|${weekKey}`) % THEN_NOW_QUESTIONS.length;
  return THEN_NOW_QUESTIONS[idx];
}

// ------------------------------------------------------------------- the weave

/** Trim, collapse whitespace and cap a voice so a prompt never grows unbounded. */
export function cleanVoiceText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_VOICE_CHARS);
}

/** Used when the AI is not available: every voice kept, in the order they spoke. */
export function localWeave(voices: FamilyVoice[]): FamilyPageDraft {
  const lines = voices
    .filter((v) => v.text.trim().length > 0)
    .map((v) => `${v.speakerName}: “${cleanVoiceText(v.text)}”`);
  return {
    title: 'Around the table',
    page: lines.join('\n\n'),
  };
}

/** Used when the AI is not available: one plain sentence, no judgement. */
export function localThread(
  childName: string,
  childAgeLabel: string,
  elderName: string,
  elderAgeLabel: string,
): string {
  const child = childName.trim() || 'the little one';
  const elder = elderName.trim() || 'the elder';
  return `${child} at ${childAgeLabel} and ${elder} at ${elderAgeLabel} — the same small moment, a lifetime apart.`;
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

function firstJsonObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // fall through to the plain-text path
  }
  return null;
}

/**
 * Read the model's answer. A JSON object {"title","page"} is expected; a plain
 * paragraph is still accepted as the page (the family's words are never lost to
 * a formatting slip).
 */
export function parseFamilyPageJson(raw: string): FamilyPageDraft | null {
  const text = stripCodeFence(raw || '');
  if (!text) return null;
  const obj = firstJsonObject(text);
  if (obj && typeof obj.page === 'string' && obj.page.trim()) {
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 80) : '';
    return { title, page: obj.page.trim().slice(0, 1400) };
  }
  return { title: '', page: text.slice(0, 1400) };
}

/** Read the model's one-line thread. */
export function parseThreadJson(raw: string): string | null {
  const text = stripCodeFence(raw || '');
  if (!text) return null;
  const obj = firstJsonObject(text);
  if (obj && typeof obj.thread === 'string' && obj.thread.trim()) {
    return obj.thread.trim().slice(0, 240);
  }
  const firstLine = text.split(/\n+/).map((l) => l.trim()).find((l) => l.length > 0) ?? '';
  const unquoted = firstLine.replace(/^["“']|["”']$/g, '').trim();
  return unquoted ? unquoted.slice(0, 240) : null;
}

// -------------------------------------------------------------- voice payload

export interface FamilyVoicePayload {
  speaker: string;
  relation: string;
  languageCode: string;
  text: string;
}

/** The exact payload the server accepts (already cleaned and capped). */
export function toVoicePayload(voices: FamilyVoice[]): FamilyVoicePayload[] {
  return voices
    .filter((v) => v.text.trim().length > 0)
    .slice(0, 8)
    .map((v) => ({
      speaker: v.speakerName.trim().slice(0, 40) || 'Family',
      relation: v.relation.trim().slice(0, 40),
      languageCode: v.languageCode,
      text: cleanVoiceText(v.sharedText || v.text),
    }));
}

/** Which voices belong to the page for this week's question. */
export function voicesForWeek(voices: FamilyVoice[], weekKey: string, questionId: string): FamilyVoice[] {
  return voices.filter((v) => v.weekKey === weekKey && v.questionId === questionId);
}

/** How many family voices have been heard for this week (0..8). */
export function voiceCountForWeek(voices: FamilyVoice[], weekKey: string, questionId: string): number {
  return voicesForWeek(voices, weekKey, questionId).length;
}

/** One voice per speaker per week: a second answer from the same person replaces the first. */
export function upsertVoice(voices: FamilyVoice[], next: FamilyVoice): FamilyVoice[] {
  const withoutSameSpeaker = voices.filter(
    (v) => !(v.weekKey === next.weekKey && v.questionId === next.questionId && v.speakerId === next.speakerId),
  );
  return [...withoutSameSpeaker, next];
}

export function buildFamilyPageId(prefix: string, now: number): string {
  return `${prefix}-${now}-${Math.random().toString(36).slice(2, 7)}`;
}
