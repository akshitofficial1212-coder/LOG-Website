import { MILESTONE_CATALOG, getMilestoneById } from '../data/milestones';
import { isMilestoneCompleted, type AppScreen, type MilestoneDefinition, type MilestoneProgress, type ToothDefinition, type VerificationIssue } from '../types/log';

export function getStartingQuestIndex(ageMonths: number | null): number {
  if (ageMonths === null || !Number.isFinite(ageMonths)) return 0;
  // The quest whose average window contains the age...
  const containing = MILESTONE_CATALOG.findIndex(
    (q) => ageMonths >= q.avgWindowMonths[0] && ageMonths <= q.avgWindowMonths[1],
  );
  if (containing >= 0) return containing;
  // ...else the next quest that opens after this age, else the last quest.
  const upcoming = MILESTONE_CATALOG.findIndex((q) => q.avgWindowMonths[0] > ageMonths);
  return upcoming >= 0 ? upcoming : MILESTONE_CATALOG.length - 1;
}

export function getActiveQuestForChild(
  ageMonths: number | null,
  progressMap: Record<string, MilestoneProgress>,
): MilestoneDefinition {
  const startIdx = getStartingQuestIndex(ageMonths);
  const fromAgeOnward = MILESTONE_CATALOG.slice(startIdx).find(
    (q) => !isMilestoneCompleted(progressMap[q.id]),
  );
  if (fromAgeOnward) return fromAgeOnward;

  const anyUnachieved = MILESTONE_CATALOG.find((q) => !isMilestoneCompleted(progressMap[q.id]));
  return anyUnachieved ?? MILESTONE_CATALOG[MILESTONE_CATALOG.length - 1];
}

export function calculateAgeMonths(dobIso: string, atIso = new Date().toISOString()): number | null {
  if (!dobIso || !/^\d{4}-\d{2}-\d{2}$/.test(dobIso.trim())) return null;
  const [y, m, d] = dobIso.trim().split('-').map(Number);
  if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const birth = new Date(y, m - 1, d);
  if (birth.getFullYear() !== y || birth.getMonth() !== m - 1 || birth.getDate() !== d) {
    return null;
  }
  const atTrim = atIso.trim();
  let at: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(atTrim)) {
    const [ay, am, ad] = atTrim.split('-').map(Number);
    at = new Date(ay, am - 1, ad);
    if (at.getFullYear() !== ay || at.getMonth() !== am - 1 || at.getDate() !== ad) {
      return null;
    }
  } else {
    at = new Date(atIso);
  }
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

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeywordBoundary(text: string, keyword: string): boolean {
  const escaped = escapeRegex(keyword.trim());
  if (!escaped) return false;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${escaped}(?![\\p{L}\\p{N}\\p{M}])`, 'iu');
  return pattern.test(text);
}

function ageWindowDistance(ageMonths: number, m: MilestoneDefinition): number {
  const [minW, maxW] = m.plausibleWindowMonths;
  if (ageMonths >= minW && ageMonths <= maxW) return 0;
  return ageMonths < minW ? minW - ageMonths : ageMonths - maxW;
}

export function matchMilestoneFromText(
  text: string,
  ageMonths?: number | null,
): string | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;

  const detectedAge = detectExplicitAgeMonths(trimmed);
  const referenceAge = detectedAge ?? (ageMonths !== undefined ? ageMonths : null);

  let bestId: string | undefined;
  let bestKeywordLen = -1;
  let bestAgeDist = Infinity;
  let bestCatalogIdx = -1;

  MILESTONE_CATALOG.forEach((m, idx) => {
    let longestMatch = -1;
    for (const kw of m.matchKeywords) {
      if (matchesKeywordBoundary(trimmed, kw) && kw.length > longestMatch) {
        longestMatch = kw.length;
      }
    }
    if (longestMatch < 0) return;

    const dist =
      referenceAge !== null && Number.isFinite(referenceAge)
        ? ageWindowDistance(referenceAge, m)
        : 0;

    // Prefer: 1) significantly closer age window when age is known (for shared keywords like 'canine' or 'teeth'),
    //         2) longer / more specific keyword match,
    //         3) later quest index as final tie-breaker
    const isBetter =
      bestId === undefined ||
      (referenceAge !== null && dist !== bestAgeDist && longestMatch === bestKeywordLen && dist < bestAgeDist) ||
      (longestMatch > bestKeywordLen && (referenceAge === null || dist <= bestAgeDist + 6)) ||
      (longestMatch === bestKeywordLen && dist === bestAgeDist && idx > bestCatalogIdx) ||
      (referenceAge !== null && dist < bestAgeDist && bestAgeDist > 12 && dist === 0);

    if (isBetter) {
      bestId = m.id;
      bestKeywordLen = longestMatch;
      bestAgeDist = dist;
      bestCatalogIdx = idx;
    }
  });

  return bestId;
}

function detectExplicitAgeMonths(text: string): number | null {
  const yMatch = text.match(/\b(\d{1,2}(?:\.\d+)?)\s*(?:years?|yrs?)\s*(?:old)?\b/i);
  if (yMatch) return Math.round(Number(yMatch[1]) * 12);
  const mMatch = text.match(/\b(\d{1,2})\s*(?:(?:months?|mos?)(?:\s*old)?|m\s*old)\b/i);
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
  const explicitAge = detectExplicitAgeMonths(text);
  const computedAge = calculateAgeMonths(dob, atIso);
  const ageMonths = explicitAge ?? computedAge;

  const resolvedId = milestoneId ?? matchMilestoneFromText(text, ageMonths);
  const milestone = getMilestoneById(resolvedId);

  // 1. ASR / Typo Disambiguation checks (ignore duration phrases like "for 2 months" on older kids)
  const isTwoMonthsDuration = /\b(for|past|last|over)\s+2\s*months?\b/i.test(text);
  if (
    /\b2\s*months?\b/i.test(text) &&
    !isTwoMonthsDuration &&
    /\b(first word|spoke|said|walk|walking|tooth|teeth|mirror)\b/i.test(lower)
  ) {
    return {
      kind: 'asr_disambiguation',
      milestoneId: milestone?.id,
      headline: 'Quick check on the age',
      question: 'I heard "2 months." Did you mean 12 months, or would you like to save this as a Family Note?',
      detail: 'Voice typing sometimes mixes up "2 months" and "12 months."',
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
      headline: 'Typical window check',
      question: `Most babies speak their first intentional words around 7–15 months, rather than full sentences at ${ageMonths}m. Did you mean babbling, or save as a Family Note?`,
      detail: 'Typical window based on CDC & AAP guidance.',
    };
  }

  if (/\b(all\s*20\s*teeth|20\s*teeth)\b/i.test(lower) && ageMonths !== null && ageMonths < 18) {
    return {
      kind: 'age_window',
      milestoneId: 'q-5-1',
      headline: 'Typical teething window',
      question: `All 20 baby teeth typically finish arriving around 23–33 months. Did you mean a different tooth count, or save as a Family Note?`,
      detail: 'Typical window: 21–36 months (ADA tooth chart).',
    };
  }

  if (/\b(rouge test|self[- ]?recognition|recognizes?\s+(him|her)?self\s+in\s+mirror)\b/i.test(lower) && ageMonths !== null && ageMonths < 12) {
    return {
      kind: 'age_window',
      milestoneId: 'q-4-2',
      headline: 'Mirror Buddy vs Mirror Moment',
      question: `Before 12 months babies usually greet their reflection as a "Mirror Buddy." True self-recognition arrives around 15–26m. Save as Mirror Buddy, or as an Early Bloomer?`,
      detail: 'Age tip: Mirror Buddy usually comes around 6m, self-recognition around 18–24m.',
    };
  }

  if (/\b(first tooth|tooth\s*#?1)\b/i.test(lower) && ageMonths !== null && ageMonths < 3) {
    return {
      kind: 'age_window',
      milestoneId: 'q-3-1',
      headline: 'Early tooth check',
      question: `Tooth #1 usually arrives around 6–10 months (often from 4m). Was this a natal tooth or a date slip, or should I save it as an Early Bloomer?`,
      detail: 'Age tip: First lower tooth typically arrives after 3 months.',
    };
  }

  if (/\b(wobbly tooth|lost tooth|tooth fairy|6-year molar|first permanent tooth)\b/i.test(lower) && ageMonths !== null && ageMonths < 48) {
    return {
      kind: 'age_window',
      milestoneId: 'q-7-1',
      headline: 'Permanent tooth window check',
      question: `Baby teeth usually start shedding and 6-year molars erupt around ages 6–7. At ${ageMonths}m, would you like to save this as an Early Bloomer or Family Note?`,
      detail: 'Typical window: 5–8 years (ADA mixed dentition).',
    };
  }

  if (/\b(wisdom tooth|wisdom teeth)\b/i.test(lower) && ageMonths !== null && ageMonths < 144) {
    return {
      kind: 'age_window',
      milestoneId: 'q-10-2',
      headline: 'Wisdom teeth window check',
      question: `Third molars (wisdom teeth) typically emerge around ages 17–21. Did you mean another molar, or save as a Family Note?`,
      detail: 'Typical window: 17–21 years (ADA).',
    };
  }

  if (!milestone) return null;

  // 3. Generic Quest Plausible Window Check
  const [minM, maxM] = milestone.plausibleWindowMonths;
  if (ageMonths !== null && ageMonths < minM) {
    return {
      kind: 'age_window',
      milestoneId: milestone.id,
      headline: `Age Tip: ${milestone.avgWindowLabel}`,
      question: `Most babies reach "${milestone.title}" around ${milestone.avgWindowLabel}. At ${ageMonths}m, would you like to double-check, save as an Early Bloomer, or tuck it away as a Family Note?`,
      detail: `Typical window: ${milestone.avgWindowLabel}.`,
    };
  }

  if (ageMonths !== null && ageMonths > maxM + 6 && /\b(first|new)\b/i.test(lower)) {
    // Gentle non-alarmist info note only if very far past window
    return null;
  }

  // 4. Prerequisite / Order Checks (skip prerequisites from stages prior to the child's current age)
  const missingPrereqs = milestone.prerequisites.filter((pid) => {
    if (isMilestoneCompleted(progressMap[pid])) return false;
    const prereqDef = getMilestoneById(pid);
    if (prereqDef && computedAge !== null && computedAge > prereqDef.avgWindowMonths[1] + 6) {
      return false;
    }
    return true;
  });
  if (missingPrereqs.length > 0 && (milestone.isDentalQuest || milestone.id === 'q-4-1')) {
    const firstMissing = getMilestoneById(missingPrereqs[0]);
    if (firstMissing) {
      return {
        kind: 'prerequisite',
        milestoneId: milestone.id,
        headline: 'Earlier milestone not logged yet',
        question: `"${milestone.title}" usually follows "${firstMissing.title}." Save it anyway as an Early Bloomer or Family Note?`,
        detail: `Typical window: ${milestone.avgWindowLabel}.`,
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
        question: `Lower/central incisors usually come in before ${tooth.label}. Save this tooth anyway as an Early Bloomer?`,
        detail: `Typical window: ${tooth.avgMonths[0]}–${tooth.avgMonths[1]} months.`,
      };
    }
  }

  if (ageMonths !== null && ageMonths < Math.max(3, tooth.avgMonths[0] - 2.5)) {
    return {
      kind: 'age_window',
      milestoneId: tooth.questId,
      headline: `Age Tip: ${tooth.label}`,
      question: `${tooth.label} typically appears around ${tooth.avgMonths[0]}–${tooth.avgMonths[1]} months. Save it at ${ageMonths}m as an Early Bloomer?`,
      detail: 'Every child grows at their own pace — this is just a gentle check.',
    };
  }

  return null;
}

/** Returns true once at least one personal onboarding detail (child name, DOB, or caregiver name) has been added. */
export function hasOnboardingDetails(profile: {
  childName?: string;
  dob?: string;
  primaryParentName?: string;
  motherName?: string;
  fatherName?: string;
}): boolean {
  return Boolean(
    profile.childName?.trim() ||
      profile.dob?.trim() ||
      profile.primaryParentName?.trim() ||
      profile.motherName?.trim() ||
      profile.fatherName?.trim(),
  );
}

/** First-run, incomplete, or unconsented devices land on Family Profile; consented returning devices resume their last tab or Quest Map. */
export function getInitialScreenAfterSplash(
  hasCompletedProfileSetup: boolean,
  consentAt?: string,
  savedScreen?: AppScreen | null,
  hasDetails = true,
): 'profile' | 'quests' | 'capture' | 'passport' | 'family' {
  if (!hasCompletedProfileSetup || !consentAt || !hasDetails) return 'profile';
  if (
    savedScreen === 'quests' ||
    savedScreen === 'capture' ||
    savedScreen === 'passport' ||
    savedScreen === 'family'
  ) {
    return savedScreen;
  }
  return 'quests';
}
