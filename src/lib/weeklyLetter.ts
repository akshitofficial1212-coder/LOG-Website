/**
 * The Sunday letter — the weekly letter, written inside the app.
 *
 * It is the same idea as the Cowork weekly-letter agent (docs/COWORK_WEEKLY_LETTER.md),
 * without the export-and-paste step: the app gathers this week's memories itself
 * and asks Sarvam 105B for the letter. A local letter is written when the AI is
 * unreachable, so the week is never lost.
 */

import type { JournalEntry } from '../types/log';
import { getWeekKey } from './familyCircle';

export interface WeeklyLetter {
  id: string;
  weekKey: string;
  weekRange: string;
  subject: string;
  letter: string;
  entryCount: number;
  createdAt: string;
  /** 'cowork' = the family's Sarvam Cowork agent wrote it; 'ai' = Sarvam 105B; 'local' = this device. */
  source: 'ai' | 'local' | 'cowork';
  isSample?: boolean;
}

export interface WeeklyLetterEntry {
  date: string;
  text: string;
}

const MAX_LETTER_ENTRIES = 12;
const MAX_ENTRY_CHARS = 400;

/** Entries saved inside the given ISO week, oldest first. */
export function entriesForWeek(entries: JournalEntry[], weekKey: string): JournalEntry[] {
  return entries
    .filter((e) => getWeekKey(e.createdAt) === weekKey)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function buildWeeklyLetterEntries(entries: JournalEntry[]): WeeklyLetterEntry[] {
  return entries.slice(0, MAX_LETTER_ENTRIES).map((e) => ({
    date: localDayLabel(e.createdAt),
    text: e.transcript.replace(/\s+/g, ' ').trim().slice(0, MAX_ENTRY_CHARS),
  }));
}

function localDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Used when Sarvam is unreachable: the week's moments, in the order they happened. */
export function localWeeklyLetter(childName: string, entries: JournalEntry[]): { subject: string; letter: string } {
  const child = childName.trim() || 'our little one';
  const subject = `${child}’s week`;
  if (entries.length === 0) {
    return {
      subject,
      letter: `A quiet week for ${child}. Nothing was written down — and that is all right. One sentence next week is enough.`,
    };
  }
  const lines = entries
    .slice(0, 3)
    .map((e) => `${localDayLabel(e.createdAt)}: ${e.transcript.replace(/\s+/g, ' ').trim()}`)
    .join(' ');
  return { subject, letter: `This week with ${child}. ${lines}` };
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

/** Tolerant reader for the model's JSON: {"subject","letter"} or a plain letter. */
export function parseWeeklyLetterJson(raw: string): { subject: string; letter: string } | null {
  const text = stripCodeFence(raw || '');
  if (!text) return null;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
      if (parsed && typeof parsed.letter === 'string' && parsed.letter.trim()) {
        return {
          subject: typeof parsed.subject === 'string' ? parsed.subject.trim().slice(0, 90) : '',
          letter: parsed.letter.trim().slice(0, 1400),
        };
      }
    } catch {
      // fall through to plain text
    }
  }
  return { subject: '', letter: text.slice(0, 1400) };
}
