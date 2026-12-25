import { MILESTONE_CATALOG, getMilestoneById } from '../data/milestones';
import type { MilestoneProgress, ToothDefinition, VerificationIssue } from '../types/log';

export function calculateAgeMonths(dobIso: string, atIso = new Date().toISOString()): number | null {
  if (!dobIso) return null;
  const parts = dobIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [y, m, d] = parts;
  const birth = new Date(y, m - 1, d);
  const at = new Date(atIso);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(at.getTime()) || at < birth) return null;
  const diffDays = (at.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24);
  return Math.round((diffDays / 30.4375) * 10) / 10;
}

export function formatChildAge(dobIso: string, atIso = new Date().toISOString()): string | null {
  const months = calculateAgeMonths(dobIso, atIso);
  if (months === null) return null;
  if (months < 2.2) {
    const weeks = Math.max(0, Math.round(months * 4.345));
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} old`;
  }
  if (months < 24) {
    const whole = Math.floor(months);
    return `${whole} ${whole === 1 ? 'month' : 'months'} old`;
  }
  const years = Math.floor(months / 12);
  const rem = Math.floor(months % 12);
  return rem === 0 ? `${years} yrs old` : `${years} yr ${rem} mo old`;
}

export function matchMilestoneFromText(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (!lower.trim()) return undefined;

  // Prefer more specific later quests first when keywords overlap
  const ordered = [...MILESTONE_CATALOG].reverse();
  for (const m of ordered) {
    if (m.matchKeywords.some((kw) => lower.includes(kw))) {
      return m.id;
    }
  }
  return undefined;
}

function detectExplicitAgeMonths(text: string): number | null {
  const mMatch = text.match(/\b(\d{1,2})\s*(?:months?|mos?|m)\s*(?:old)?\b/i);
  if (mMatch) return Number(mMatch[1]);
  const wMatch = text.match(/\b(\d{1,2})\s*(?:weeks?|wks?)\s*(?:old)?\b/i);
  if (wMatch) return Math.round((Number(wMatch[1]) / 4.345) * 10) / 10;
  return null;
}

interface VerificationInput {
  text: string;
  milestoneId?: string;
  dob: string;
  atIso?: string;
  progressMap: Record<string, MilestoneProgress>;
}

export function evaluateMilestoneVerification({
  text,
  milestoneId,
  dob,
  atIso = new Date().toISOString(),
  progressMap,
}: VerificationInput): VerificationIssue | null {
  const lower = text.toLowerCase();
  const resolvedId = milestoneId ?? matchMilestoneFromText(text);
  const milestone = getMilestoneById(resolvedId);

  const explicitAge = detectExplicitAgeMonths(text);
  const computedAge = calculateAgeMonths(dob, atIso);
  const ageMonths = explicitAge ?? computedAge;

  // 1. ASR / Typo Disambiguation checks
  if (/\b2\s*months?\b/i.test(text) && /\b(first word|spoke|said|walk|walking|tooth|teeth|mirror)\b/i.test(lower)) {
    return {
      kind: 'asr_disambiguation',
      milestoneId: milestone?.id,
      headline: 'Quick check on the age',
      question: 'I heard "2 months." Did you mean 12 months, or would you like to save this as a special note?',
      detail: 'Speech recognition sometimes swaps "2 months" and "12 months."',
      suggestedCorrection: text.replace(/\b2\s*months?\b/i, '12 months'),
    };
  }

  if (/\b(started|first)\s+(walk|walking)\b/i.test(lower) && /\b(word|said|mama|dada|amma)\b/i.test(lower)) {
    return {
      kind: 'asr_disambiguation',
      milestoneId: milestone?.id,
      headline: 'Walk or talk?',
      question: 'Just checking: did you mean "talking" or "walking" for this moment?',
      detail: 'Speech-to-text can sometimes confuse "walk" and "talk."',
    };
  }

  // 2. Specific PDF Matrix Anti-Absurdity Checks
  if (/\b(fluent sentences?|20\+\s*words?|multi-turn)\b/i.test(lower) && ageMonths !== null && ageMonths < 10) {
    return {
      kind: 'age_window',
      milestoneId: milestone?.id ?? 'q-3-2',
      headline: 'Checking speech milestone window',
      question: `Most babies speak their first intentional words around 7–15 months, rather than full sentences at ${ageMonths}m. Did you mean babbling, or save as an atypical note?`,
      detail: 'CDC/AAP developmental plausibility check.',
    };
  }

  if (/\b(all\s*20\s*teeth|20\s*teeth)\b/i.test(lower) && ageMonths !== null && ageMonths < 18) {
    return {
      kind: 'age_window',
      milestoneId: 'q-5-1',
      headline: 'Checking dental milestone window',
      question: `All 20 primary teeth typically finish erupting around 23–33 months. Did you mean a different tooth count, or save as a special note?`,
      detail: 'ADA primary tooth eruption matrix (21–36m plausible window).',
    };
  }

  if (/\b(rouge test|self[- ]?recognition|recognizes?\s+(him|her)?self\s+in\s+mirror)\b/i.test(lower) && ageMonths !== null && ageMonths < 12) {
    return {
      kind: 'age_window',
      milestoneId: 'q-4-2',
      headline: 'Mirror Buddy vs Rouge Test',
      question: `Before 12 months babies usually greet their reflection as a "Mirror Buddy." True self-recognition arrives around 15–26m. Save as Mirror Buddy instead, or confirm override?`,
      detail: 'From Act II (6m Mirror Buddy) vs Act IV (18–24m Rouge Test).',
    };
  }

  if (/\b(first tooth|tooth\s*#?1)\b/i.test(lower) && ageMonths !== null && ageMonths < 3) {
    return {
      kind: 'age_window',
      milestoneId: 'q-3-1',
      headline: 'Early tooth check',
      question: `Tooth #1 usually arrives around 6–10 months (plausible from 4m). Was this a natal tooth or a date typo, or should I save it as an exception?`,
      detail: 'ADA teething window check (Tooth #1 < 3m).',
    };
  }

  if (!milestone) return null;

  // 3. Generic Quest Plausible Window Check
  const [minM, maxM] = milestone.plausibleWindowMonths;
  if (ageMonths !== null && ageMonths < minM) {
    return {
      kind: 'age_window',
      milestoneId: milestone.id,
      headline: `Outside typical window (${milestone.avgWindowLabel})`,
      question: `Just checking: most babies reach "${milestone.title}" around ${milestone.avgWindowLabel} (plausible from ${minM}m). At ${ageMonths}m, would you like to double-check, override, or save as an unverified note?`,
      detail: milestone.guardrailNote,
    };
  }

  if (ageMonths !== null && ageMonths > maxM + 6 && /\b(first|new)\b/i.test(lower)) {
    // Gentle non-alarmist info note only if very far past window
    return null;
  }

  // 4. Prerequisite / Order Checks
  const missingPrereqs = milestone.prerequisites.filter((pid) => !progressMap[pid]);
  if (missingPrereqs.length > 0 && (milestone.isDentalQuest || milestone.id === 'q-4-1')) {
    const firstMissing = getMilestoneById(missingPrereqs[0]);
    if (firstMissing) {
      return {
        kind: 'prerequisite',
        milestoneId: milestone.id,
        headline: 'Prerequisite milestone not logged yet',
        question: `"${milestone.title}" usually comes after "${firstMissing.title}." Want to save it anyway as an override or special note?`,
        detail: milestone.guardrailNote,
      };
    }
  }

  return null;
}

export function evaluateToothToggle(
  tooth: ToothDefinition,
  dob: string,
  loggedToothIds: Set<string>,
): VerificationIssue | null {
  if (loggedToothIds.has(tooth.id)) return null; // unchecking never triggers a warning

  const ageMonths = calculateAgeMonths(dob);
  if (tooth.requiresAnyOf && tooth.requiresAnyOf.length > 0) {
    const hasPrereq = tooth.requiresAnyOf.some((id) => loggedToothIds.has(id));
    if (!hasPrereq) {
      return {
        kind: 'prerequisite',
        milestoneId: tooth.questId,
        headline: `Unusual tooth order (${tooth.label})`,
        question: `Per ADA charts, lower/central incisors usually erupt before ${tooth.label}. Log this tooth anyway as an exception?`,
        detail: `Typical window: ${tooth.avgMonths[0]}–${tooth.avgMonths[1]} months.`,
      };
    }
  }

  if (ageMonths !== null && ageMonths < Math.max(3, tooth.avgMonths[0] - 2.5)) {
    return {
      kind: 'age_window',
      milestoneId: tooth.questId,
      headline: `Early eruption check (${tooth.label})`,
      question: `${tooth.label} typically appears around ${tooth.avgMonths[0]}–${tooth.avgMonths[1]} months. Confirm logging at ${ageMonths}m?`,
      detail: 'Guardrails confirm unusual dates rather than blocking exceptions.',
    };
  }

  return null;
}
