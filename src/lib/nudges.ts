/**
 * Jaya's nudges — the one personalised notification a day.
 *
 * The rules are local and deterministic (pickNudgeCandidate); the wording can be
 * written by a Token Factory model (POST /api/sarvam/nudge). When the AI is
 * unavailable the local title/body is used, so a nudge is never lost.
 *
 * Nothing here fires by itself: the screen asks, the parent opts in to the
 * browser notification, and at most one nudge is shown per day.
 */

import { MILESTONE_CATALOG } from '../data/milestones';
import { isMilestoneCompleted, type MilestoneProgress } from '../types/log';
import { fillQuestion, getWeekKey, pickElderQuestion, pickWeeklyQuestion } from './familyCircle';

export type NudgeReason = 'milestone-window' | 'weekly-question' | 'family-page' | 'quiet' | 'then-now';

export interface NudgeCandidate {
  reason: NudgeReason;
  /** Local copy, used as-is when the AI is unreachable. */
  title: string;
  body: string;
  /** What the AI is told (never shown). */
  context: string;
}

export interface NudgeInput {
  childName: string;
  ageMonths: number | null;
  /** Local date, YYYY-MM-DD. */
  todayKey: string;
  weekKey: string;
  voicesThisWeek: number;
  hasPageThisWeek: boolean;
  /** ISO timestamp of the newest saved entry, or null. */
  lastEntryAt?: string | null;
  progressMap: Record<string, MilestoneProgress>;
  hasThenNow: boolean;
}

export interface LastNudge {
  dateKey: string;
  reason: NudgeReason;
}

const LAST_NUDGE_KEY = 'log_nudge_last_v1';

export function localDateKey(at: Date | string = new Date()): string {
  const d = typeof at === 'string' ? new Date(at) : at;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysSince(iso: string, todayKey: string): number {
  const then = new Date(iso).getTime();
  const now = new Date(`${todayKey}T00:00:00`).getTime();
  if (!Number.isFinite(then) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.floor((now - then) / 86400000));
}

/** No notification in the night: before 08:00 or after 21:00 local time. */
export function isQuietHour(at: Date = new Date()): boolean {
  const hour = at.getHours();
  return hour >= 21 || hour < 8;
}

/** The one milestone whose typical window is open right now and is not logged. */
export function milestoneInWindow(
  ageMonths: number | null,
  progressMap: Record<string, MilestoneProgress>,
) {
  if (ageMonths === null || !Number.isFinite(ageMonths)) return null;
  return (
    MILESTONE_CATALOG.find(
      (m) =>
        !isMilestoneCompleted(progressMap[m.id]) &&
        ageMonths >= m.avgWindowMonths[0] &&
        ageMonths <= m.avgWindowMonths[1],
    ) ?? null
  );
}

/**
 * Pick the single nudge worth showing today, or null when there is nothing
 * worth a parent's attention. Priority: a milestone window that is open now,
 * then the week's unanswered question, then a page waiting to be woven, then
 * a quiet week, then a Then & Now pair that was never made.
 */
export function pickNudgeCandidate(input: NudgeInput): NudgeCandidate | null {
  const child = input.childName.trim() || 'your little one';

  const due = milestoneInWindow(input.ageMonths, input.progressMap);
  if (due) {
    return {
      reason: 'milestone-window',
      title: `${child} is in the “${due.title}” window`,
      body: `${due.avgWindowLabel}. Tell Jaya what you see this week.`,
      context: `Child ${child}, about ${input.ageMonths} months old. The milestone “${due.title}” (typical window ${due.avgWindowLabel}) is open now and has not been logged.`,
    };
  }

  if (input.voicesThisWeek === 0) {
    const question = fillQuestion(pickWeeklyQuestion(input.weekKey, input.ageMonths).text, input.childName);
    return {
      reason: 'weekly-question',
      title: 'This week’s family question is waiting',
      body: question,
      context: `Nobody has answered this week’s Family Page question yet: “${question}”.`,
    };
  }

  if (input.voicesThisWeek > 0 && !input.hasPageThisWeek) {
    return {
      reason: 'family-page',
      title: `${input.voicesThisWeek} ${input.voicesThisWeek === 1 ? 'voice is' : 'voices are'} in`,
      body: `Weave this week’s page for ${child}.`,
      context: `${input.voicesThisWeek} family voices have answered this week’s question; the page has not been woven yet.`,
    };
  }

  if (input.lastEntryAt) {
    const days = daysSince(input.lastEntryAt, input.todayKey);
    if (days >= 4) {
      return {
        reason: 'quiet',
        title: `It has been ${days} days since the last memory`,
        body: `One sentence about ${child} is enough — say it to Jaya.`,
        context: `The newest saved memory is ${days} days old.`,
      };
    }
  }

  if (!input.hasThenNow) {
    const question = pickElderQuestion(input.weekKey, undefined);
    return {
      reason: 'then-now',
      title: 'Ask an elder about their own childhood',
      body: question.text,
      context: `No Then & Now pair has been made yet. Suggested elder question: “${question.text}”.`,
    };
  }

  return null;
}

/** The context the server's /api/sarvam/nudge prompt receives. */
export function buildNudgeRequest(
  candidate: NudgeCandidate,
  childName: string,
  languageCode: string,
): { reason: NudgeReason; context: string; childName: string; languageCode: string } {
  return { reason: candidate.reason, context: candidate.context, childName, languageCode };
}

// ------------------------------------------------------------------- storage

export function loadLastNudge(): LastNudge | null {
  try {
    const raw = window.localStorage.getItem(LAST_NUDGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastNudge>;
    if (typeof parsed?.dateKey === 'string' && typeof parsed?.reason === 'string') {
      return { dateKey: parsed.dateKey, reason: parsed.reason as NudgeReason };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLastNudge(nudge: LastNudge): void {
  try {
    window.localStorage.setItem(LAST_NUDGE_KEY, JSON.stringify(nudge));
  } catch {
    // quota: a nudge is not worth breaking the page for
  }
}

/** True when no nudge has been shown today yet. */
export function nudgeAllowedToday(todayKey: string): boolean {
  const last = loadLastNudge();
  return !last || last.dateKey !== todayKey;
}

/** Re-exported so the screen and the tests share one definition of "this week". */
export function currentWeekKey(at: Date | string = new Date()): string {
  return getWeekKey(at);
}
