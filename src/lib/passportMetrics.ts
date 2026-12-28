import { MILESTONE_CATALOG, getHumanizedAgeOneLiner, getMilestoneById } from '../data/milestones';
import { calculateAgeMonths, formatChildAge, getStartingQuestIndex } from './guardrails';
import { getPassportRecapText } from './languageCopy';
import { resolveMascot, type MascotKind } from './mascots';
import {
  isMilestoneCompleted,
  type FamilyProfile,
  type JournalEntry,
  type MediaKind,
  type MilestoneProgress,
} from '../types/log';

export interface PassportMediaCard {
  id: string;
  entryId: string;
  title: string;
  shortCode: string;
  caption: string;
  dateLabel: string;
  createdAt: string;
  format: 'text' | 'voice';
  mediaBlob?: Blob;
  mediaKind?: MediaKind;
  milestoneTitle?: string;
  bg: string;
  textColor: string;
  rotate: string;
}

export interface PassportMonthStamp {
  code: string;
  name: string;
  count: number;
  activeDays: number;
  state: 'empty' | 'ring' | 'peak';
}

export interface PassportHeatmapRow {
  month: string;
  bars: Array<{ day: number; pos: number; alpha: number }>;
}

export interface PassportTimelinePin {
  questId: string;
  title: string;
  shortTitle: string;
  dateLabel: string;
  monthIndex: number;
  startPct: number;
  color: string;
  code: string;
}

export interface PassportVoiceClip {
  id: string;
  title: string;
  transcript: string;
  dateLabel: string;
  audioBlob: Blob;
}

export interface PassportYearStats {
  selectedYear: number;
  childName: string;
  childInitials: string;
  mascotId: MascotKind;
  birthYear: number;
  ageLabel: string;
  ageSpanLabel: string;
  languageLabel: string;
  totalEntries: number;
  distinctDaysCount: number;
  photoCount: number;
  videoCount: number;
  voiceCount: number;
  textCount: number;
  latestPhotoBlob: Blob | null;
  earliestPhotoBlob: Blob | null;
  earliestPhotoDate: string | null;
  latestPhotoDate: string | null;
  startMonthName: string;
  busiestMonthName: string;
  monthStamps: PassportMonthStamp[];
  heatmapRows: PassportHeatmapRow[];
  mediaCards: PassportMediaCard[];
  unlockedMilestonesCount: number;
  totalMilestonesCount: number;
  actsExploredCount: number;
  sideQuestsCompletedCount: number;
  completionPct: number;
  featuredStory: string;
  featuredStoryDate: string;
  eruptedTeethCount: number;
  voicesAndWordsCount: number;
  yearMilestoneTimeline: PassportTimelinePin[];
  hourHistogram: number[];
  peakHourStart: number;
  peakWindowLabel: string;
  peakDayName: string;
  peakDayPart: string;
  weekdayBars: Array<{ day: string; count: number; pct: number; active: boolean }>;
  longestStreak: {
    days: number;
    rangeLabel: string;
    tiles: Array<{ dayNum: number; label: string }>;
  };
  voiceClips: PassportVoiceClip[];
  parentQuotes: Array<{ quote: string; dateLabel: string; label: string }>;
  recapSpokenSummary: string;
  nextMilestone: {
    actNumber: number;
    code: string;
    title: string;
    avgWindowLabel: string;
    upcomingTeaser: string;
  } | null;
  mrzLine1: string;
  mrzLine2: string;
}

const MONTH_CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAY_CODES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const CARD_PALETTES = [
  { bg: '#20382D', textColor: '#F6E7B4', rotate: '-3deg' },
  { bg: '#A8DEC2', textColor: '#17281E', rotate: '2.5deg' },
  { bg: '#D4D0F5', textColor: '#1C1B19', rotate: '-1.2deg' },
  { bg: '#D95367', textColor: '#FFFDF8', rotate: '1.8deg' },
  { bg: '#F4CE54', textColor: '#1C1B19', rotate: '-2.2deg' },
];

const TIMELINE_COLORS = ['#8EC5B6', '#F4CE54', '#9BB7E8', '#E996A6', '#B6B4EC', '#96D5BA'];

const LANGUAGE_LABELS: Record<string, string> = {
  'en-IN': 'English (India)',
  'hi-IN': 'Hindi (हिन्दी)',
  'bn-IN': 'Bengali (বাংলা)',
  'ta-IN': 'Tamil (தமிழ்)',
  'te-IN': 'Telugu (తెలుగు)',
  'mr-IN': 'Marathi (मराठी)',
  'gu-IN': 'Gujarati (ગુજરાતી)',
  'kn-IN': 'Kannada (ಕನ್ನಡ)',
  'ml-IN': 'Malayalam (മലയാളം)',
  'pa-IN': 'Punjabi (ਪੰਜਾਬੀ)',
  'od-IN': 'Odia (ଓଡ଼ିଆ)',
};

const LANGUAGE_MILESTONE_IDS = new Set(['q-2-1', 'q-3-2', 'q-4-1', 'q-5-1']);
const VOICE_WORD_REGEX =
  /\b(word|words|spoke|speak|said|babbl|coo|laugh|giggle|amma|mama|mama+|dada|papa|baba|nana|dadi|nani)\b|अम्मा|पापा|बोल|शब्द|माँ/i;

function toLocalDateKey(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${MONTH_CODES[d.getMonth()]} ${d.getDate()}`;
}

function toMrzToken(raw: string): string {
  const ascii = raw
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '<')
    .replace(/^<+|<+$/g, '');
  return ascii || 'CHILD';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'L';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatHourAmPm(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (h === 0) return '12AM';
  if (h < 12) return `${h}AM`;
  if (h === 12) return '12PM';
  return `${h - 12}PM`;
}

function getDayPartFromHour(hour24: number): string {
  if (hour24 >= 5 && hour24 < 12) return 'mornings';
  if (hour24 >= 12 && hour24 < 17) return 'afternoons';
  if (hour24 >= 17 && hour24 < 21) return 'evenings';
  return 'nights';
}

export function computePassportYearStats(
  profile: FamilyProfile,
  entries: JournalEntry[],
  progressMap: Record<string, MilestoneProgress>,
  selectedYear: number,
): PassportYearStats {
  const childName = profile.childName.trim() || 'Little One';
  const childInitials = getInitials(childName);
  const mascotId = resolveMascot(profile.mascotId).kind;
  const birthYear =
    profile.dob && /^\d{4}/.test(profile.dob)
      ? Number(profile.dob.slice(0, 4))
      : profile.appStartYear || selectedYear;
  const ageLabel = formatChildAge(profile.dob) || 'Growing strong';
  const ageMonths = calculateAgeMonths(profile.dob);
  const ageSpanLabel =
    ageMonths !== null
      ? ageMonths < 24
        ? `MONTHS 0–${Math.max(1, Math.round(ageMonths))}`
        : `AGE ${Math.floor(ageMonths / 12)} YR`
      : `YEAR ${selectedYear}`;
  const languageLabel = LANGUAGE_LABELS[profile.languageCode] ?? profile.languageCode ?? 'English (India)';

  const yearEntries = entries
    .filter((e) => e.year === selectedYear)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const totalEntries = yearEntries.length;

  // Distinct days + monthly counts + 12x31 heatmap
  const distinctDays = new Set<string>();
  const monthEntryCounts = new Array<number>(12).fill(0);
  const monthDaySets = Array.from({ length: 12 }, () => new Set<string>());
  const monthDayCountMap = Array.from({ length: 12 }, () => new Map<number, number>());

  let photoCount = 0;
  let videoCount = 0;
  let voiceCount = 0;
  let textCount = 0;

  // Strict image-only collection for portrait & Earliest/Latest pair
  const imageRecords: Array<{ blob: Blob; createdAt: string }> = [];

  // Hour histogram (0..23) + Weekday counts (0=Mon..6=Sun)
  const hourHistogram = new Array<number>(24).fill(0);
  const weekdayCounts = new Array<number>(7).fill(0);

  for (const entry of yearEntries) {
    if (entry.format === 'voice' || entry.audioBlob) voiceCount += 1;
    else textCount += 1;

    const types = Array.isArray(entry.mediaTypes) ? entry.mediaTypes : [];
    const blobs = Array.isArray(entry.mediaBlobs) ? entry.mediaBlobs : [];
    types.forEach((kind, idx) => {
      const blob = blobs[idx];
      if (!blob) return;
      if (kind === 'image') {
        photoCount += 1;
        imageRecords.push({ blob, createdAt: entry.createdAt });
      } else if (kind === 'video') {
        videoCount += 1;
      }
    });

    const d = new Date(entry.createdAt);
    if (!Number.isNaN(d.getTime())) {
      const m = d.getMonth();
      const dayOfMonth = d.getDate();
      monthEntryCounts[m] += 1;
      const key = toLocalDateKey(entry.createdAt);
      if (key) {
        distinctDays.add(key);
        monthDaySets[m].add(key);
      }
      monthDayCountMap[m].set(dayOfMonth, (monthDayCountMap[m].get(dayOfMonth) ?? 0) + 1);
      hourHistogram[d.getHours()] += 1;
      const jsDay = d.getDay(); // 0=Sun..6=Sat
      const monIdx = jsDay === 0 ? 6 : jsDay - 1;
      weekdayCounts[monIdx] += 1;
    }
  }

  const distinctDaysCount = distinctDays.size;

  // Chronological photo ends (images only)
  const sortedImagesNewest = [...imageRecords].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const latestPhotoBlob = sortedImagesNewest[0]?.blob ?? null;
  const latestPhotoDate = sortedImagesNewest[0] ? formatShortDate(sortedImagesNewest[0].createdAt) : null;
  const earliestRecord =
    sortedImagesNewest.length >= 2 ? sortedImagesNewest[sortedImagesNewest.length - 1] : null;
  const earliestPhotoBlob = earliestRecord?.blob ?? null;
  const earliestPhotoDate = earliestRecord ? formatShortDate(earliestRecord.createdAt) : null;

  // Busiest month & start month
  let busiestIdx = -1;
  let busiestMax = 0;
  let firstActiveIdx = -1;
  for (let m = 0; m < 12; m += 1) {
    if (monthEntryCounts[m] > 0 && firstActiveIdx === -1) firstActiveIdx = m;
    if (monthEntryCounts[m] > busiestMax) {
      busiestMax = monthEntryCounts[m];
      busiestIdx = m;
    }
  }

  const startMonthName = firstActiveIdx >= 0 ? MONTH_NAMES[firstActiveIdx] : MONTH_NAMES[0];
  const busiestMonthName = busiestIdx >= 0 ? MONTH_NAMES[busiestIdx] : MONTH_NAMES[new Date().getMonth()];

  const monthStamps: PassportMonthStamp[] = MONTH_CODES.map((code, idx) => {
    const count = monthEntryCounts[idx];
    const activeDays = monthDaySets[idx].size;
    const state: PassportMonthStamp['state'] =
      count === 0 ? 'empty' : idx === busiestIdx ? 'peak' : 'ring';
    return {
      code,
      name: MONTH_NAMES[idx],
      count,
      activeDays,
      state,
    };
  });

  const heatmapRows: PassportHeatmapRow[] = MONTH_CODES.map((month, m) => {
    const map = monthDayCountMap[m];
    const bars = Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([day, count]) => ({
        day,
        pos: Math.min(96, Math.max(2, Math.round(((day - 1) / 30) * 94) + 2)),
        alpha: Math.min(1, 0.42 + count * 0.25),
      }));
    return { month, bars };
  });

  // Up to 5 Polaroid cards: prioritize entries with media, then milestone-linked, then recent
  const prioritizedEntries = [...yearEntries].sort((a, b) => {
    const aMedia = a.mediaBlobs.length > 0 ? 2 : 0;
    const bMedia = b.mediaBlobs.length > 0 ? 2 : 0;
    const aQuest = a.milestoneId ? 1 : 0;
    const bQuest = b.milestoneId ? 1 : 0;
    const scoreDiff = bMedia + bQuest - (aMedia + aQuest);
    if (scoreDiff !== 0) return scoreDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const mediaCards: PassportMediaCard[] = prioritizedEntries.slice(0, 5).map((entry, idx) => {
    const palette = CARD_PALETTES[idx % CARD_PALETTES.length];
    const milestone = getMilestoneById(entry.milestoneId);
    const firstMediaIdx = entry.mediaBlobs.findIndex(Boolean);
    const mediaBlob = firstMediaIdx >= 0 ? entry.mediaBlobs[firstMediaIdx] : undefined;
    const mediaKind = firstMediaIdx >= 0 ? entry.mediaTypes[firstMediaIdx] : undefined;
    const rawTitle = milestone?.title ?? (entry.format === 'voice' ? 'Voice Keepsake' : 'Family Moment');
    const shortCode = milestone
      ? milestone.code
      : entry.format === 'voice'
        ? 'MIC'
        : `D${new Date(entry.createdAt).getDate() || idx + 1}`;
    return {
      id: `card-${entry.id}`,
      entryId: entry.id,
      title: rawTitle,
      shortCode,
      caption: entry.transcript || rawTitle,
      dateLabel: formatShortDate(entry.createdAt),
      createdAt: entry.createdAt,
      format: entry.format,
      mediaBlob,
      mediaKind,
      milestoneTitle: milestone?.title,
      bg: palette.bg,
      textColor: palette.textColor,
      rotate: palette.rotate,
    };
  });

  // Year-scoped Milestone progress (achieved <= selectedYear)
  const progressThroughYear = Object.values(progressMap).filter((p) => {
    const y = new Date(p.achievedAt).getFullYear();
    return Number.isFinite(y) ? y <= selectedYear : true;
  });
  const achievedThroughYear = progressThroughYear.filter(isMilestoneCompleted);

  const unlockedSet = new Set(achievedThroughYear.map((p) => p.questId));
  const unlockedMilestonesCount = unlockedSet.size;
  const totalMilestonesCount = MILESTONE_CATALOG.length;
  const completionPct = Math.round((unlockedMilestonesCount / Math.max(1, totalMilestonesCount)) * 100);

  const actNumbers = new Set<number>();
  let sideQuestsCompletedCount = 0;
  for (const p of progressThroughYear) {
    const def = getMilestoneById(p.questId);
    if (def && (isMilestoneCompleted(p) || (p.completedSideQuestIds?.length ?? 0) > 0)) {
      actNumbers.add(def.actNumber);
    }
    sideQuestsCompletedCount += p.completedSideQuestIds?.length ?? 0;
  }
  for (const e of yearEntries) {
    const def = getMilestoneById(e.milestoneId);
    if (def) actNumbers.add(def.actNumber);
  }
  const actsExploredCount = actNumbers.size;

  // Featured story excerpt
  const featuredEntry =
    [...yearEntries].sort((a, b) => {
      const aScore = a.transcript.length + (a.milestoneId ? 40 : 0);
      const bScore = b.transcript.length + (b.milestoneId ? 40 : 0);
      return bScore - aScore;
    })[0] ?? null;

  const ageOneLiner = getHumanizedAgeOneLiner(calculateAgeMonths(profile.dob));
  const featuredStory =
    featuredEntry?.transcript ||
    ageOneLiner ||
    `Every giggle, sleepy curl, and first discovery with ${childName} belongs on these pages.`;
  const featuredStoryDate = featuredEntry ? formatShortDate(featuredEntry.createdAt) : `${selectedYear}`;

  // ADA Teeth Arch count (X / 20) strictly <= selectedYear
  const eruptedTeethSet = new Set<string>();
  for (const p of progressThroughYear) {
    for (const tid of p.loggedToothIds ?? []) eruptedTeethSet.add(tid);
  }
  const eruptedTeethCount = Math.min(20, eruptedTeethSet.size);

  // Voices & Words count
  let voicesAndWordsCount = 0;
  for (const e of yearEntries) {
    const isVoice = e.format === 'voice' || Boolean(e.audioBlob);
    const isLangQuest = Boolean(e.milestoneId && LANGUAGE_MILESTONE_IDS.has(e.milestoneId));
    const hasSpeechKeywords = VOICE_WORD_REGEX.test(e.transcript);
    if (isVoice || isLangQuest || hasSpeechKeywords) {
      voicesAndWordsCount += 1;
    }
  }

  // Spread 04 Timeline pins: milestones achieved specifically in selectedYear
  const yearMilestoneTimeline: PassportTimelinePin[] = Object.values(progressMap)
    .filter((p) => {
      if (!isMilestoneCompleted(p)) return false;
      const d = new Date(p.achievedAt);
      return !Number.isNaN(d.getTime()) && d.getFullYear() === selectedYear;
    })
    .sort((a, b) => new Date(a.achievedAt).getTime() - new Date(b.achievedAt).getTime())
    .slice(0, 5)
    .map((p, idx) => {
      const def = getMilestoneById(p.questId);
      const d = new Date(p.achievedAt);
      const mIdx = Number.isNaN(d.getTime()) ? 0 : d.getMonth();
      const startPct = Math.min(72, Math.max(2, Math.round((mIdx / 11) * 70)));
      const fullTitle = def?.title ?? 'Milestone';
      const shortTitle =
        fullTitle.length > 22 ? `${fullTitle.replace(/^The\s+/i, '').slice(0, 20)}…` : fullTitle;
      return {
        questId: p.questId,
        title: fullTitle,
        shortTitle,
        dateLabel: formatShortDate(p.achievedAt),
        monthIndex: mIdx,
        startPct,
        color: TIMELINE_COLORS[idx % TIMELINE_COLORS.length],
        code: def?.code ?? '•',
      };
    });

  // Peak hour & weekday rhythm
  let peakHourStart = 9;
  let maxHourVal = 0;
  for (let h = 0; h < 24; h += 1) {
    if (hourHistogram[h] > maxHourVal) {
      maxHourVal = hourHistogram[h];
      peakHourStart = h;
    }
  }
  const peakWindowLabel =
    totalEntries > 0
      ? `${formatHourAmPm(peakHourStart)}–${formatHourAmPm(peakHourStart + 2)}`
      : 'MORNINGS';

  let peakDayIdx = 6; // Sunday default if empty
  let maxDayVal = 0;
  for (let i = 0; i < 7; i += 1) {
    if (weekdayCounts[i] > maxDayVal) {
      maxDayVal = weekdayCounts[i];
      peakDayIdx = i;
    }
  }
  const peakDayName = WEEKDAY_NAMES[peakDayIdx];
  const peakDayPart = totalEntries > 0 ? getDayPartFromHour(peakHourStart) : 'mornings';

  const weekdayBars = WEEKDAY_CODES.map((day, i) => ({
    day,
    count: weekdayCounts[i],
    pct:
      maxDayVal > 0
        ? weekdayCounts[i] === 0
          ? 6
          : Math.max(18, Math.round((weekdayCounts[i] / maxDayVal) * 96))
        : 10,
    active: totalEntries > 0 && i === peakDayIdx,
  }));

  // Longest daily streak in selectedYear
  const sortedDayKeys = Array.from(distinctDays).sort();
  let bestRun: string[] = [];
  let curRun: string[] = [];
  for (const key of sortedDayKeys) {
    if (curRun.length === 0) {
      curRun = [key];
    } else {
      const prevMs = new Date(`${curRun[curRun.length - 1]}T12:00:00`).getTime();
      const curMs = new Date(`${key}T12:00:00`).getTime();
      const diffDays = Math.round((curMs - prevMs) / 86_400_000);
      if (diffDays === 1) {
        curRun.push(key);
      } else {
        if (curRun.length >= bestRun.length) bestRun = curRun;
        curRun = [key];
      }
    }
  }
  if (curRun.length >= bestRun.length) bestRun = curRun;

  const streakSlice = bestRun.slice(-6);
  const longestStreak = {
    days: bestRun.length,
    rangeLabel:
      bestRun.length > 0
        ? bestRun.length === 1
          ? formatShortDate(`${bestRun[0]}T12:00:00`)
          : `${formatShortDate(`${bestRun[0]}T12:00:00`)} – ${formatShortDate(`${bestRun[bestRun.length - 1]}T12:00:00`)}`
        : `NO ENTRIES YET IN ${selectedYear}`,
    tiles: streakSlice.map((k) => {
      const dt = new Date(`${k}T12:00:00`);
      return {
        dayNum: dt.getDate(),
        label: formatShortDate(`${k}T12:00:00`),
      };
    }),
  };

  // Voice clips with real Audio Blobs for Pocket Radio Player
  const voiceClips: PassportVoiceClip[] = yearEntries
    .filter((e) => Boolean(e.audioBlob))
    .map((e, idx) => {
      const milestone = getMilestoneById(e.milestoneId);
      const raw = e.transcript.trim();
      const title =
        milestone?.title ??
        (raw.length > 28 ? `${raw.slice(0, 28)}…` : raw || `Voice Memory #${idx + 1}`);
      return {
        id: e.id,
        title,
        transcript: raw || 'Recorded voice keepsake',
        dateLabel: formatShortDate(e.createdAt),
        audioBlob: e.audioBlob!,
      };
    });

  // Up to 2 Parent Quotes for Spread 06 Keep-Sake Tickets
  const quoteCandidates = [...yearEntries].sort((a, b) => {
    const aScore = (a.milestoneId ? 50 : 0) + a.transcript.length;
    const bScore = (b.milestoneId ? 50 : 0) + b.transcript.length;
    return bScore - aScore;
  });

  const parentQuotes = quoteCandidates.slice(0, 2).map((e) => ({
    quote: e.transcript,
    dateLabel: formatShortDate(e.createdAt),
    label: getMilestoneById(e.milestoneId)?.title ?? 'FAMILY MEMORY',
  }));

  // Spoken recap string for Jaya TTS (strictly in preferred language)
  const recapSpokenSummary = getPassportRecapText(profile.languageCode, {
    selectedYear,
    childName,
    totalEntries,
    distinctDaysCount,
    unlockedMilestonesCount,
    eruptedTeethCount,
  });

  // Next unachieved milestone starting from the child's current age stage
  const startIdx = getStartingQuestIndex(ageMonths);
  const nextDef =
    MILESTONE_CATALOG.slice(startIdx).find((m) => !unlockedSet.has(m.id)) ??
    MILESTONE_CATALOG.find((m) => !unlockedSet.has(m.id)) ??
    null;
  const nextMilestone = nextDef
    ? {
        actNumber: nextDef.actNumber,
        code: nextDef.code,
        title: nextDef.title,
        avgWindowLabel: nextDef.avgWindowLabel,
        upcomingTeaser: nextDef.upcomingTeaser,
      }
    : null;

  const mrzChild = toMrzToken(childName).slice(0, 14);
  const mrzMonth = MONTH_CODES[busiestIdx >= 0 ? busiestIdx : new Date().getMonth()];
  const mrzLine1 = `P<LOG<<${mrzChild}<<YEAR<${selectedYear}<<<<<<<<<<<<<<<<<`.slice(0, 44);
  const mrzLine2 = `LOG${selectedYear}<<${String(distinctDaysCount).padStart(2, '0')}D<<${String(
    unlockedMilestonesCount,
  ).padStart(2, '0')}Q<<PEAK<${mrzMonth}<<<<<<<<<<<<<${String(selectedYear).slice(-2)}`.slice(0, 44);

  return {
    selectedYear,
    childName,
    childInitials,
    mascotId,
    birthYear,
    ageLabel,
    ageSpanLabel,
    languageLabel,
    totalEntries,
    distinctDaysCount,
    photoCount,
    videoCount,
    voiceCount,
    textCount,
    latestPhotoBlob,
    earliestPhotoBlob,
    earliestPhotoDate,
    latestPhotoDate,
    startMonthName,
    busiestMonthName,
    monthStamps,
    heatmapRows,
    mediaCards,
    unlockedMilestonesCount,
    totalMilestonesCount,
    actsExploredCount,
    sideQuestsCompletedCount,
    completionPct,
    featuredStory,
    featuredStoryDate,
    eruptedTeethCount,
    voicesAndWordsCount,
    yearMilestoneTimeline,
    hourHistogram,
    peakHourStart,
    peakWindowLabel,
    peakDayName,
    peakDayPart,
    weekdayBars,
    longestStreak,
    voiceClips,
    parentQuotes,
    recapSpokenSummary,
    nextMilestone,
    mrzLine1,
    mrzLine2,
  };
}
