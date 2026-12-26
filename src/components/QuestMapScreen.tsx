import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, ChevronUp, Clock, Heart, MapPin, Mic, Star, X } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG, PERMANENT_DENTAL_PHASES } from '../data/milestones';
import { calculateAgeMonths, formatChildAge, getActiveQuestForChild, getStartingQuestIndex } from '../lib/guardrails';
import { triggerHaptic } from '../lib/haptics';
import { isMilestoneCompleted, type JournalEntry, type MilestoneDefinition, type SideQuest } from '../types/log';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { APP_IMAGES } from '../lib/images';
import { CollapsibleMomentsList } from './CollapsibleMomentsList';
import { MilestoneMedallionIcon } from './MilestoneMedallionIcon';

const TeethArchTracker = lazy(() =>
  import('./TeethArchTracker').then((m) => ({ default: m.TeethArchTracker })),
);

type QuestState = 'past' | 'current' | 'upcoming';

interface ShortMeta {
  shortLabel: string;
  ageChip: string;
  align: 'left' | 'right' | 'center';
  isLandmark?: boolean;
  bannerBefore?: string;
}

const NODE_META: Record<string, ShortMeta> = {
  'q-2-1': { shortLabel: 'Cooing & Belly Laughs', ageChip: '3–4m', align: 'left' },
  'q-2-2': { shortLabel: 'Rolling & Mirror Buddy', ageChip: '5–6m', align: 'right' },
  'q-3-1': {
    shortLabel: 'Teething Chain',
    ageChip: '6–16m',
    align: 'left',
    bannerBefore: 'Act 3: Teething, Babbling & First Steps (6–16m)',
  },
  'q-3-2': { shortLabel: 'First Word Milestone', ageChip: '9–12m', align: 'right', isLandmark: true },
  'q-3-3': { shortLabel: 'First Solo Steps', ageChip: '10–14m', align: 'left' },
  'q-4-1': {
    shortLabel: 'Molars, Canines & Words',
    ageChip: '13–23m',
    align: 'right',
    bannerBefore: 'Acts 4 & 5: Sense of Self (13–36m)',
  },
  'q-4-2': { shortLabel: 'Mirror Moment', ageChip: '18–24m', align: 'left', isLandmark: true },
  'q-5-1': { shortLabel: 'Full 20 Teeth & Identity', ageChip: '24–36m', align: 'center', isLandmark: true },
  'q-6-1': {
    shortLabel: 'Theory of Mind & Stories',
    ageChip: '3.5–4y',
    align: 'left',
    isLandmark: true,
    bannerBefore: 'Act 6: The "Why?" Universe & Invisible Worlds (3–5 Yrs)',
  },
  'q-6-2': { shortLabel: 'Time Travelers & Rhymes', ageChip: '4.5–5y', align: 'right' },
  'q-7-1': {
    shortLabel: 'Wobbly Tooth & 6-Yr Molars',
    ageChip: '6–7y',
    align: 'left',
    isLandmark: true,
    bannerBefore: 'Act 7: The Tooth Fairy & Big-Kid Leap (6–8 Yrs)',
  },
  'q-7-2': { shortLabel: 'Logic, Rules & Two-Wheeler', ageChip: '7–8y', align: 'right' },
  'q-8-1': {
    shortLabel: 'Peer Shift & Premolars',
    ageChip: '9–11y',
    align: 'left',
    bannerBefore: 'Act 8: The Crew, Grit & Great Tooth Swap (9–12 Yrs)',
  },
  'q-8-2': { shortLabel: '12-Yr Molars & Growth Spurt', ageChip: '11–13y', align: 'right', isLandmark: true },
  'q-9-1': {
    shortLabel: '11 PM Brain & Pruning',
    ageChip: '13–15y',
    align: 'left',
    isLandmark: true,
    bannerBefore: 'Act 9: The Midnight Clock & Identity Fire (13–15 Yrs)',
  },
  'q-9-2': { shortLabel: 'Own Voice & Principles', ageChip: '14–16y', align: 'right' },
  'q-10-1': {
    shortLabel: 'Executive Wings & Solo',
    ageChip: '16–17y',
    align: 'left',
    bannerBefore: 'Act 10: The Horizon & Launching Solo (16–18 Yrs)',
  },
  'q-10-2': { shortLabel: 'Wisdom Teeth & Adult Leap', ageChip: '17–18+y', align: 'center', isLandmark: true },
};

const SUB_WAVE_POSITIONS: Array<{ rowClass: string; labelSide: 'right' | 'left' }> = [
  { rowClass: 'justify-start pl-[8%] sm:pl-[14%] md:pl-[18%]', labelSide: 'right' },
  { rowClass: 'justify-start pl-[20%] sm:pl-[28%] md:pl-[33%]', labelSide: 'right' },
  { rowClass: 'justify-end pr-[20%] sm:pr-[28%] md:pr-[33%]', labelSide: 'left' },
  { rowClass: 'justify-end pr-[8%] sm:pr-[14%] md:pr-[18%]', labelSide: 'left' },
  { rowClass: 'justify-end pr-[20%] sm:pr-[28%] md:pr-[33%]', labelSide: 'left' },
  { rowClass: 'justify-start pl-[20%] sm:pl-[28%] md:pl-[33%]', labelSide: 'right' },
];

interface TrackGeometry {
  width: number;
  height: number;
  fullPath: string;
  goldPath: string;
}

function buildSmoothSCurve(points: Array<{ x: number; y: number }>): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const pPrev = points[Math.max(0, i - 1)];
    const p0 = points[i];
    const p1 = points[i + 1];
    const pNext = points[Math.min(points.length - 1, i + 2)];
    const c1x = p0.x + (p1.x - pPrev.x) * 0.16;
    const c1y = p0.y + (p1.y - pPrev.y) * 0.16;
    const c2x = p1.x - (pNext.x - p0.x) * 0.16;
    const c2y = p1.y - (pNext.y - p0.y) * 0.16;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export const QuestMapScreen: React.FC = () => {
  const {
    profile,
    entries,
    progressMap,
    openCaptureForQuest,
    removeEntry,
    toggleSideQuest,
    toggleTooth,
    markQuestAchieved,
    hasSampleData,
    clearSampleData,
  } = useLog();

  const [selectedQuest, setSelectedQuest] = useState<MilestoneDefinition | null>(null);
  const [selectedSubQuest, setSelectedSubQuest] = useState<{
    quest: MilestoneDefinition;
    sideQuest: SideQuest;
  } | null>(null);
  const [showEarlierChapters, setShowEarlierChapters] = useState(false);
  const [expandedMomentGroups, setExpandedMomentGroups] = useState<Record<string, boolean>>({});
  const [sheetSections, setSheetSections] = useState<{
    moments: boolean;
    sideQuests: boolean;
    dental: boolean;
  }>({ moments: true, sideQuests: true, dental: false });
  const trackWrapRef = useRef<HTMLDivElement | null>(null);
  const circleRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    locked: boolean;
    pointerId: number;
    startY: number;
    currentY: number;
    lastY: number;
    lastT: number;
    velocity: number;
  }>({
    active: false,
    locked: false,
    pointerId: -1,
    startY: 0,
    currentY: 0,
    lastY: 0,
    lastT: 0,
    velocity: 0,
  });
  const [dragY, setDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const [isDismissingSheet, setIsDismissingSheet] = useState(false);
  const [sheetEntered, setSheetEntered] = useState(false);
  const dismissTimerRef = useRef<number | null>(null);

  const [trackGeo, setTrackGeo] = useState<TrackGeometry>({
    width: 0,
    height: 0,
    fullPath: '',
    goldPath: '',
  });

  useEffect(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    setSheetEntered(false);
    setDragY(0);
    setIsDraggingSheet(false);
    setIsDismissingSheet(false);
    if (selectedQuest) {
      setSheetSections({
        moments: true,
        sideQuests: false,
        dental: selectedQuest.actNumber <= 5,
      });
    }
  }, [selectedQuest]);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, []);

  const dismissSheet = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    setIsDismissingSheet(true);
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      setSelectedQuest(null);
      setDragY(0);
      setIsDraggingSheet(false);
      setIsDismissingSheet(false);
      setSheetEntered(false);
    }, 220);
  }, []);

  const questDialogRef = useDialogFocus<HTMLDivElement>(Boolean(selectedQuest), dismissSheet);
  const subQuestDialogRef = useDialogFocus<HTMLDivElement>(
    Boolean(selectedSubQuest),
    () => setSelectedSubQuest(null),
  );

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setIsDismissingSheet(false);
    setSheetEntered(true);
    dragStateRef.current = {
      active: true,
      locked: false,
      pointerId: e.pointerId,
      startY: e.clientY,
      currentY: dragY,
      lastY: e.clientY,
      lastT: performance.now(),
      velocity: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSheetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const rawDelta = e.clientY - st.startY;

    // 10px hysteresis before committing drag
    if (!st.locked) {
      if (Math.abs(rawDelta) < 10) return;
      st.locked = true;
      setIsDraggingSheet(true);
    }

    const now = performance.now();
    const dt = Math.max(8, now - st.lastT);
    st.velocity = ((e.clientY - st.lastY) / dt) * 1000;
    st.lastY = e.clientY;
    st.lastT = now;

    // Progressive rubber-band resistance above rest position; 1:1 downward tracking
    const nextY =
      rawDelta < 0
        ? -((Math.abs(rawDelta) * 160 * 0.55) / (160 + 0.55 * Math.abs(rawDelta)))
        : rawDelta;
    st.currentY = nextY;
    setDragY(nextY);
  };

  const handleSheetPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    st.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    if (!st.locked) {
      setIsDraggingSheet(false);
      return;
    }

    setIsDraggingSheet(false);
    // Momentum projection downward: current + (v / 1000) * d / (1 - d)
    const projectedY = st.currentY + (st.velocity / 1000) * (0.998 / 0.002) * 0.18;
    if (st.currentY > 110 || projectedY > 170) {
      triggerHaptic('tap');
      dismissSheet();
    } else {
      setDragY(0);
    }
  };

  useEffect(() => {
    if (!selectedQuest && !selectedSubQuest) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedSubQuest) setSelectedSubQuest(null);
        else dismissSheet();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissSheet, selectedQuest, selectedSubQuest]);

  const babyAgeMonths = useMemo(() => calculateAgeMonths(profile.dob), [profile.dob]);
  const babyAgeLabel = useMemo(() => formatChildAge(profile.dob), [profile.dob]);

  const startQuestIndex = useMemo(() => getStartingQuestIndex(babyAgeMonths), [babyAgeMonths]);

  // Reset earlier-chapter fold when DOB shifts the child's starting stage
  useEffect(() => {
    setShowEarlierChapters(false);
  }, [startQuestIndex]);

  const visibleCatalog = useMemo(
    () => (showEarlierChapters || startQuestIndex <= 0 ? MILESTONE_CATALOG : MILESTONE_CATALOG.slice(startQuestIndex)),
    [showEarlierChapters, startQuestIndex],
  );

  const allLoggedTeethIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of Object.values(progressMap)) {
      for (const tid of p.loggedToothIds ?? []) set.add(tid);
    }
    return Array.from(set);
  }, [progressMap]);

  const frontTeethLoggedCount = useMemo(() => {
    let count = 0;
    for (let n = 1; n <= 8; n += 1) {
      if (allLoggedTeethIds.includes(`t-${n}`)) count += 1;
    }
    return count;
  }, [allLoggedTeethIds]);

  // Single clear active milestone medallion matching the child's current age & progress
  const activeQuestId = useMemo(
    () => getActiveQuestForChild(babyAgeMonths, progressMap).id,
    [babyAgeMonths, progressMap],
  );

  // Map every user recording / journal entry onto its matching milestone (linked or age-matched)
  const momentsByQuestId = useMemo(() => {
    const map: Record<string, JournalEntry[]> = {};
    const validIds = new Set(MILESTONE_CATALOG.map((q) => q.id));

    for (const entry of entries) {
      let targetId =
        entry.milestoneId && validIds.has(entry.milestoneId) ? entry.milestoneId : undefined;
      if (!targetId) {
        const ageAtEntry = calculateAgeMonths(profile.dob, entry.createdAt);
        if (ageAtEntry !== null) {
          targetId = MILESTONE_CATALOG[getStartingQuestIndex(ageAtEntry)]?.id;
        }
      }
      if (!targetId) targetId = activeQuestId;
      if (!map[targetId]) map[targetId] = [];
      map[targetId].push(entry);
    }

    for (const list of Object.values(map)) {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return map;
  }, [activeQuestId, entries, profile.dob]);

  const hiddenEarlierMomentsCount = useMemo(() => {
    if (showEarlierChapters || startQuestIndex <= 0) return 0;
    let total = 0;
    for (let i = 0; i < startQuestIndex; i += 1) {
      total += momentsByQuestId[MILESTONE_CATALOG[i].id]?.length ?? 0;
    }
    return total;
  }, [momentsByQuestId, showEarlierChapters, startQuestIndex]);

  const getQuestState = useCallback(
    (quest: MilestoneDefinition): QuestState => {
      if (isMilestoneCompleted(progressMap[quest.id])) return 'past';
      if (quest.id === activeQuestId) return 'current';
      return 'upcoming';
    },
    [activeQuestId, progressMap]
  );

  // Measure actual medallion & sub-milestone circle centers so the em-dash SVG track stays pixel-aligned
  const recomputeTrack = useCallback(() => {
    const wrap = trackWrapRef.current;
    if (!wrap) return;
    const wrapRect = wrap.getBoundingClientRect();
    const pts: Array<{ key: string; reached: boolean; x: number; y: number }> = [];

    for (const q of visibleCatalog) {
      const completedSubs = progressMap[q.id]?.completedSideQuestIds ?? [];
      const questCompleted = isMilestoneCompleted(progressMap[q.id]);
      for (const sq of q.sideQuests) {
        const subKey = `sub-${q.id}-${sq.id}`;
        const subEl = circleRefs.current[subKey];
        if (!subEl) continue;
        const r = subEl.getBoundingClientRect();
        pts.push({
          key: subKey,
          reached: questCompleted || completedSubs.includes(sq.id),
          x: r.left - wrapRect.left + r.width / 2,
          y: r.top - wrapRect.top + r.height / 2,
        });
      }

      const momentsKey = `moments-${q.id}`;
      const momentsEl = circleRefs.current[momentsKey];
      if (momentsEl) {
        const r = momentsEl.getBoundingClientRect();
        pts.push({
          key: momentsKey,
          reached: questCompleted || (momentsByQuestId[q.id]?.length ?? 0) > 0,
          x: r.left - wrapRect.left + r.width / 2,
          y: r.top - wrapRect.top + r.height / 2,
        });
      }

      const el = circleRefs.current[q.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      pts.push({
        key: q.id,
        reached: questCompleted || q.id === activeQuestId,
        x: r.left - wrapRect.left + r.width / 2,
        y: r.top - wrapRect.top + r.height / 2,
      });
    }

    if (pts.length < 2) return;

    // Gold path extends through the furthest completed sub-milestone, completed milestone, or active node
    let goldEndIdx = 0;
    pts.forEach((pt, idx) => {
      if (pt.reached) {
        goldEndIdx = Math.max(goldEndIdx, idx);
      }
    });

    setTrackGeo({
      width: Math.max(1, wrapRect.width),
      height: Math.max(1, wrapRect.height),
      fullPath: buildSmoothSCurve(pts),
      goldPath: goldEndIdx > 0 ? buildSmoothSCurve(pts.slice(0, goldEndIdx + 1)) : '',
    });
  }, [activeQuestId, momentsByQuestId, progressMap, visibleCatalog]);

  useLayoutEffect(() => {
    recomputeTrack();
    const raf = window.requestAnimationFrame(recomputeTrack);
    const wrap = trackWrapRef.current;
    if (!wrap) return () => window.cancelAnimationFrame(raf);

    const observer = new ResizeObserver(() => recomputeTrack());
    observer.observe(wrap);
    window.addEventListener('resize', recomputeTrack, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', recomputeTrack);
    };
  }, [recomputeTrack]);

  const pinText = profile.childName
    ? babyAgeLabel
      ? `${profile.childName}, ${babyAgeLabel}`
      : profile.childName
    : babyAgeLabel
      ? `${babyAgeMonths !== null && babyAgeMonths >= 24 ? 'Child' : 'Baby'}, ${babyAgeLabel}`
      : 'You are here';

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Open top sky showcase matching user layout preference */}
      <header className="px-4 sm:px-8 pt-6 pb-2" aria-hidden="true">
        <div className="max-w-4xl mx-auto h-20 sm:h-28" />
      </header>

      {/* Transparent S-Curved Em-Dash Track & Tactile Circular Medallions over the Living Backdrop */}
      <main className="flex-1 px-4 sm:px-8 pt-2 pb-40 lg:pb-16">
        {hasSampleData && (
          <div className="max-w-4xl mx-auto mb-3 flex justify-center">
            <div className="px-4 py-2 rounded-2xl bg-sun-gold-light/95 dark:bg-[#1E1B4B]/92 backdrop-blur-md border border-sun-gold/55 text-on-sun-gold dark:text-[#FDE68A] font-friendly text-xs font-semibold shadow-xs flex items-center gap-3 flex-wrap justify-center">
              <span>Showing demo sample memories and quests.</span>
              <button
                type="button"
                onClick={() => void clearSampleData()}
                className="font-playful text-xs font-bold underline hover:opacity-80 cursor-pointer"
              >
                Clear sample data
              </button>
            </div>
          </div>
        )}
        {startQuestIndex > 0 && (
          <div className="max-w-4xl mx-auto mb-3 flex justify-center">
            <button
              type="button"
              onClick={() => setShowEarlierChapters((prev) => !prev)}
              className="min-h-[40px] px-4 py-1.5 rounded-2xl bg-[#FAF7F0]/90 dark:bg-[#1E1B4B]/88 backdrop-blur-md border border-[#14746F]/45 dark:border-[#F4CE54]/40 text-[#1E325C] dark:text-[#F8FAFC] font-playful text-xs font-bold shadow-xs inline-flex items-center gap-2 hover:opacity-95 cursor-pointer transition-opacity"
            >
              {showEarlierChapters ? (
                <>
                  <ChevronUp className="w-4 h-4 shrink-0 text-[#14746F] dark:text-[#F4CE54]" />
                  <span>
                    Focus on {profile.childName ? `${profile.childName}’s` : 'current'} stage (
                    {babyAgeLabel ?? MILESTONE_CATALOG[startQuestIndex]?.avgWindowLabel})
                  </span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4 shrink-0 text-[#14746F] dark:text-[#F4CE54]" />
                  <span>
                    Starting at {babyAgeLabel ?? MILESTONE_CATALOG[startQuestIndex]?.avgWindowLabel} · Show {startQuestIndex} earlier{' '}
                    {startQuestIndex === 1 ? 'milestone' : 'milestones'}
                    {hiddenEarlierMomentsCount > 0
                      ? ` (${hiddenEarlierMomentsCount} ${hiddenEarlierMomentsCount === 1 ? 'moment' : 'moments'})`
                      : ''}
                  </span>
                </>
              )}
            </button>
          </div>
        )}

        <div ref={trackWrapRef} className="max-w-4xl mx-auto relative">
          {/* Dynamic S-Curved Rounded Em-Dash Track SVG */}
          {trackGeo.width > 0 && trackGeo.fullPath && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox={`0 0 ${trackGeo.width} ${trackGeo.height}`}
              aria-hidden="true"
            >
              {/* Soft readability halo so dashes stay crisp over clouds, hills, or starry night */}
              <path
                d={trackGeo.fullPath}
                fill="none"
                stroke="rgba(30, 50, 92, 0.22)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray="22 20"
              />
              {/* Upcoming Cream/Slate Rounded Em-Dash Track */}
              <path
                d={trackGeo.fullPath}
                fill="none"
                stroke="#F8FAFC"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="22 20"
                opacity="0.92"
              />
              {/* Completed / Active Progress Gold Em-Dash Track */}
              {trackGeo.goldPath && (
                <path
                  d={trackGeo.goldPath}
                  fill="none"
                  stroke="#F4CE54"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray="22 20"
                />
              )}
            </svg>
          )}

          {/* Alternating Tactile Circular Medallions & Sub-Milestone Stepping Stones */}
          <div className="relative z-10 flex flex-col gap-6 sm:gap-7 py-4">
            {(() => {
              let waveStep = 0;
              return visibleCatalog.map((quest, qIdx) => {
                const meta = NODE_META[quest.id] ?? {
                  shortLabel: quest.title,
                  ageChip: quest.avgWindowLabel,
                  align: 'center',
                };
                const topBannerText =
                  meta.bannerBefore ??
                  (qIdx === 0
                    ? `Act ${quest.actNumber}: ${quest.actTitle} (${quest.actRangeLabel})`
                    : undefined);
                const state = getQuestState(quest);
                const isPast = state === 'past';
                const isCurrent = state === 'current';
                const isLandmark = Boolean(meta.isLandmark);
                const isTeethingMain = quest.id === 'q-3-1';
                const completedSubIds = progressMap[quest.id]?.completedSideQuestIds ?? [];

                const rowAlignClass =
                  meta.align === 'right'
                    ? 'justify-end pr-4 sm:pr-12 md:pr-24'
                    : meta.align === 'left'
                      ? 'justify-start pl-4 sm:pl-12 md:pl-24'
                      : 'justify-center';

                const medallionCircleClasses = isPast
                  ? 'w-20 h-20 sm:w-[86px] sm:h-[86px] bg-[#F4CE54] border-4 border-[#FFFDF8] medallion-gold'
                  : isCurrent
                    ? 'w-24 h-24 sm:w-[104px] sm:h-[104px] bg-[#14746F] border-4 border-[#FFFDF8] medallion-teal medallion-active-bob'
                    : isLandmark
                      ? 'w-20 h-20 sm:w-[86px] sm:h-[86px] bg-[#FAF7F0] border-4 border-[#F4CE54] medallion-boss-upcoming'
                      : 'w-20 h-20 sm:w-[84px] sm:h-[84px] bg-[#FAF7F0] border-4 border-[#FFFDF8] medallion-locked';

                return (
                  <React.Fragment key={quest.id}>
                    {/* Minimal Centered Act Pill Divider */}
                    {topBannerText && (
                      <div className="flex justify-center py-2">
                        <span className="px-4 py-1.5 rounded-2xl bg-[#FAF7F0]/92 dark:bg-[#1E1B4B]/90 backdrop-blur-md border border-[#14746F]/60 dark:border-[#F4CE54]/50 text-[#1E325C] dark:text-[#F8FAFC] font-playful text-xs font-bold shadow-sm text-center">
                          {topBannerText}
                        </span>
                      </div>
                    )}

                    {/* Sub-Milestone Stepping Stones leading up to this Major Milestone */}
                    {quest.sideQuests.map((sq, sqIdx) => {
                      const pos = SUB_WAVE_POSITIONS[waveStep % SUB_WAVE_POSITIONS.length];
                      waveStep += 1;
                      const isSubDone = isPast || completedSubIds.includes(sq.id);
                      const isSubActive = !isSubDone && isCurrent;
                      const subRefKey = `sub-${quest.id}-${sq.id}`;

                      return (
                        <div key={sq.id} className={`flex ${pos.rowClass}`}>
                          <button
                            type="button"
                            onClick={() => setSelectedSubQuest({ quest, sideQuest: sq })}
                            className={`medallion-tappable group flex items-center gap-3 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2DD4BF]/60 rounded-2xl ${
                              pos.labelSide === 'left' ? 'flex-row-reverse text-right' : 'flex-row text-left'
                            }`}
                          >
                            <div
                              ref={(el) => {
                                circleRefs.current[subRefKey] = el;
                              }}
                              className={`relative w-12 h-12 rounded-full shrink-0 border-[3px] flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
                                isSubDone
                                  ? 'bg-[#F4CE54] border-[#FFFDF8] text-[#1E325C] shadow-[2px_4px_0_#D99B26]'
                                  : isSubActive
                                    ? 'bg-[#14746F] border-[#FFFDF8] text-[#FFFDF8] shadow-[2px_4px_0_#0F5652]'
                                    : 'bg-[#FAF7F0] dark:bg-[#1E293B] border-[#FFFDF8] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] shadow-[2px_4px_0_#94A3B8] dark:shadow-[2px_4px_0_rgba(15,23,42,0.85)]'
                              }`}
                            >
                              {isSubDone ? (
                                <Check className="w-5 h-5" strokeWidth={3} />
                              ) : (
                                <span className="font-playful text-sm font-bold tabular-nums leading-none">
                                  {sqIdx + 1}
                                </span>
                              )}
                            </div>

                            <div className="max-w-[185px] sm:max-w-[235px] px-3 py-1.5 rounded-xl bg-[#FFFDF8]/92 dark:bg-[#1E1B4B]/88 backdrop-blur-sm border border-[#CBD5E1]/85 dark:border-white/15 shadow-xs">
                              <p className="font-playful text-xs font-bold text-[#1E325C] dark:text-[#F8FAFC] leading-snug">
                                {sq.title}
                              </p>
                              <p className="font-friendly text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] leading-tight mt-0.5">
                                {isSubDone ? 'Done' : `Avg ${sq.avgTime}`}
                              </p>
                            </div>
                          </button>
                        </div>
                      );
                    })}

                    {/* Collapsible "Your Moments" Node in between Sub-Milestones & Major Milestone */}
                    {(() => {
                      const questEntries = momentsByQuestId[quest.id] ?? [];
                      if (questEntries.length === 0 && !isCurrent) return null;

                      const momentsPos = SUB_WAVE_POSITIONS[waveStep % SUB_WAVE_POSITIONS.length];
                      waveStep += 1;
                      const momentsRefKey = `moments-${quest.id}`;
                      const isMomentsOpen = Boolean(expandedMomentGroups[quest.id]);
                      const voiceCount = questEntries.filter((e) => e.format === 'voice' || Boolean(e.audioBlob)).length;
                      const noteCount = questEntries.length - voiceCount;
                      const summaryParts = [
                        voiceCount > 0 ? `${voiceCount} voice` : '',
                        noteCount > 0 ? `${noteCount} ${noteCount === 1 ? 'note' : 'notes'}` : '',
                      ].filter(Boolean);

                      return (
                        <div className="flex flex-col gap-3">
                          <div className={`flex ${momentsPos.rowClass}`}>
                            <button
                              type="button"
                              aria-expanded={isMomentsOpen}
                              onClick={() =>
                                setExpandedMomentGroups((prev) => ({
                                  ...prev,
                                  [quest.id]: !prev[quest.id],
                                }))
                              }
                              className={`medallion-tappable group flex items-center gap-3 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2DD4BF]/60 rounded-2xl ${
                                momentsPos.labelSide === 'left' ? 'flex-row-reverse text-right' : 'flex-row text-left'
                              }`}
                            >
                              <div
                                ref={(el) => {
                                  circleRefs.current[momentsRefKey] = el;
                                }}
                                className={`relative w-12 h-12 rounded-full shrink-0 border-[3px] flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
                                  questEntries.length > 0
                                    ? 'bg-[#E85D75] border-[#FFFDF8] text-[#FFFDF8] shadow-[2px_4px_0_#BE185D]'
                                    : 'bg-[#FFFDF8] dark:bg-[#1E293B] border-[#E85D75]/70 text-[#E85D75] shadow-[2px_4px_0_#FDA4AF] dark:shadow-[2px_4px_0_rgba(15,23,42,0.85)]'
                                }`}
                              >
                                <Heart className={`w-5 h-5 ${questEntries.length > 0 ? 'fill-current' : ''}`} />
                                {questEntries.length > 0 && (
                                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#1E325C] text-[#FFFDF8] border-2 border-[#FFFDF8] font-playful text-[10px] font-bold flex items-center justify-center tabular-nums">
                                    {questEntries.length}
                                  </span>
                                )}
                              </div>

                              <div className="max-w-[215px] sm:max-w-[265px] px-3 py-1.5 rounded-xl bg-[#FFFDF8]/94 dark:bg-[#1E1B4B]/90 backdrop-blur-sm border border-[#E85D75]/45 dark:border-[#FDA4AF]/30 shadow-xs flex items-center gap-2">
                                <div className="min-w-0 flex-1">
                                  <p className="font-playful text-xs font-bold text-[#1E325C] dark:text-[#F8FAFC] leading-snug">
                                    Your Moments {questEntries.length > 0 ? `(${questEntries.length})` : ''}
                                  </p>
                                  <p className="font-friendly text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] leading-tight mt-0.5 truncate">
                                    {summaryParts.length > 0
                                      ? summaryParts.join(' · ')
                                      : 'Tap to record or view moments'}
                                  </p>
                                </div>
                                <span className="text-[#475569] dark:text-[#CBD5E1] shrink-0">
                                  {isMomentsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                </span>
                              </div>
                            </button>
                          </div>

                          {isMomentsOpen && (
                            <div className="w-full max-w-xl mx-auto px-2 sm:px-6 animate-pop-in">
                              <div className="rounded-2xl bg-cream-card/95 dark:bg-[#1E1B4B]/92 backdrop-blur-md border border-[#E85D75]/40 dark:border-white/15 shadow-md p-3.5 flex flex-col gap-2.5">
                                <div className="flex items-center justify-between gap-2 px-0.5">
                                  <span className="font-playful text-xs font-bold text-ink-black">
                                    Your Moments · {NODE_META[quest.id]?.shortLabel ?? quest.title}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedMomentGroups((prev) => ({ ...prev, [quest.id]: false }))
                                    }
                                    className="font-friendly text-[11px] font-semibold text-on-surface-variant hover:text-ink-black cursor-pointer"
                                  >
                                    Collapse
                                  </button>
                                </div>

                                <CollapsibleMomentsList
                                  entries={questEntries}
                                  onRemoveEntry={removeEntry}
                                  onRecordMoment={() => openCaptureForQuest(quest.id, quest.title)}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Major Milestone Medallion */}
                    <div className={`flex ${rowAlignClass} py-1`}>
                      <button
                        type="button"
                        onClick={() => setSelectedQuest(quest)}
                        className="medallion-tappable group relative flex flex-col items-center gap-2 text-center cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2DD4BF]/60 medallion-squircle"
                      >
                        {isCurrent && (
                          <div className="pin-gentle-float px-3.5 py-1 rounded-2xl bg-[#1E325C] text-[#FFFDF8] font-playful text-xs font-semibold shadow-sm flex items-center gap-1.5 border border-[#FFFDF8]/30">
                            <MapPin className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" strokeWidth={2.5} aria-hidden="true" />
                            <span>{pinText}</span>
                          </div>
                        )}

                        <div
                          ref={(el) => {
                            circleRefs.current[quest.id] = el;
                          }}
                          data-active-milestone={isCurrent ? 'true' : undefined}
                          className={`relative medallion-squircle flex items-center justify-center transition-transform duration-150 hover-scale ${medallionCircleClasses}`}
                        >
                          {isCurrent && (
                            <span
                              className="absolute -inset-1 medallion-squircle border-2 border-[#2DD4BF] active-pulse pointer-events-none"
                              aria-hidden="true"
                            />
                          )}

                          <MilestoneMedallionIcon
                            questId={quest.id}
                            state={state}
                            size={isCurrent ? 64 : 54}
                          />

                          {/* Corner Status Badge */}
                          {isTeethingMain ? (
                            <span
                              className={`absolute -top-1.5 -right-1.5 px-1.5 py-0.5 min-w-[28px] rounded-xl border-2 border-[#FFFDF8] font-playful text-xs font-bold leading-tight shadow-xs ${
                                isPast || frontTeethLoggedCount > 0
                                  ? 'bg-[#14746F] text-[#FFFDF8]'
                                  : 'bg-[#1E325C] text-[#FFFDF8]'
                              }`}
                            >
                              {frontTeethLoggedCount}/8
                            </span>
                          ) : isPast ? (
                            <span className="absolute -top-1.5 -right-1.5 w-7 h-7 rounded-xl bg-[#14746F] text-[#FFFDF8] border-2 border-[#FFFDF8] flex items-center justify-center shadow-xs">
                              <Check className="w-4 h-4" strokeWidth={3} />
                            </span>
                          ) : !isCurrent ? (
                            <span
                              className={`absolute -top-1.5 -right-1.5 w-7 h-7 rounded-xl border-2 border-[#FFFDF8] flex items-center justify-center shadow-xs ${
                                isLandmark
                                  ? 'bg-[#F4CE54] text-[#1E325C]'
                                  : 'bg-[#FFFDF8] text-[#475569]'
                              }`}
                              aria-label={isLandmark ? 'Signature milestone' : 'Upcoming milestone'}
                            >
                              {isLandmark ? (
                                <Star className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" strokeWidth={2.4} />
                              )}
                            </span>
                          ) : null}
                        </div>

                        <span
                          className={`px-3.5 py-1.5 rounded-2xl font-playful text-xs font-semibold shadow-sm whitespace-nowrap backdrop-blur-sm ${
                            isCurrent
                              ? 'bg-[#14746F] text-[#FFFDF8] border border-[#FFFDF8]/40'
                              : isPast
                                ? 'bg-[#FAF7F0]/95 text-[#1E325C] border border-[#D99B26]'
                                : isLandmark
                                  ? 'bg-[#FFFDF8]/95 text-[#1E325C] border border-[#D99B26]'
                                  : 'bg-[#FFFDF8]/92 text-[#334155] border border-[#CBD5E1]'
                          }`}
                        >
                          {meta.shortLabel} ({meta.ageChip})
                        </span>
                      </button>
                    </div>
                  </React.Fragment>
                );
              });
            })()}
          </div>
        </div>
      </main>

      {/* Quest Detail Sheet / Interruptible 1:1 Drag-to-Dismiss Modal */}
      {selectedQuest && (
        <div
          ref={questDialogRef}
          className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/45 backdrop-blur-[2px] p-0 sm:p-4 transition-opacity duration-200 focus:outline-none ${
            isDismissingSheet ? 'opacity-0' : 'opacity-100'
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="quest-detail-title"
          onClick={dismissSheet}
        >
          <div
            ref={sheetRef}
            onAnimationEnd={() => setSheetEntered(true)}
            className={`${
              !sheetEntered && !isDraggingSheet && dragY === 0 && !isDismissingSheet
                ? 'animate-sheet-enter '
                : ''
            }w-full max-w-2xl max-h-[88dvh] overscroll-contain overflow-y-auto rounded-t-[28px] sm:rounded-3xl bg-cream-card border border-outline-variant shadow-xl p-5 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-5 will-change-transform`}
            style={
              sheetEntered || isDraggingSheet || dragY !== 0 || isDismissingSheet
                ? {
                    transform: isDismissingSheet
                      ? 'translate3d(0, 100%, 0)'
                      : `translate3d(0, ${dragY.toFixed(1)}px, 0)`,
                    transition: isDraggingSheet
                      ? 'none'
                      : 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)',
                  }
                : undefined
            }
            onClick={(e) => e.stopPropagation()}
          >
            {/* 1:1 Pointer-captured Drag Handle + Header Zone */}
            <div
              onPointerDown={handleSheetPointerDown}
              onPointerMove={handleSheetPointerMove}
              onPointerUp={handleSheetPointerEnd}
              onPointerCancel={handleSheetPointerEnd}
              className="touch-none -mx-5 -mt-5 px-5 pt-3 pb-2 flex flex-col gap-3 cursor-grab active:cursor-grabbing"
            >
              <div className="sm:hidden w-10 h-1.5 rounded-full bg-outline-variant mx-auto" aria-hidden="true" />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-14 h-14 medallion-squircle shrink-0 flex items-center justify-center border-2 border-[#FFFDF8] shadow-xs ${
                      isMilestoneCompleted(progressMap[selectedQuest.id])
                        ? 'bg-[#F4CE54]'
                        : selectedQuest.id === activeQuestId
                          ? 'bg-[#14746F]'
                          : 'bg-[#FAF7F0]'
                    }`}
                  >
                    <MilestoneMedallionIcon
                      questId={selectedQuest.id}
                      state={getQuestState(selectedQuest)}
                      size={40}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-friendly text-xs font-semibold text-on-surface-variant flex items-center gap-1.5 flex-wrap">
                      <span>
                        Act {selectedQuest.actNumber}, Quest {selectedQuest.code} (Avg {selectedQuest.avgWindowLabel})
                      </span>
                      {progressMap[selectedQuest.id]?.isSample && (
                        <span className="px-1.5 py-0.5 rounded-md bg-sun-gold-light/90 border border-sun-gold/50 text-on-sun-gold text-[10px] font-bold">
                          Demo
                        </span>
                      )}
                    </p>
                    <h2 id="quest-detail-title" className="font-storybook text-2xl font-bold text-ink-black mt-0.5">
                      {selectedQuest.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={dismissSheet}
                  aria-label="Close quest details"
                  className="min-w-[44px] min-h-[44px] rounded-full bg-surface-low text-ink-black flex items-center justify-center hover:bg-surface-container cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <p className="font-friendly text-sm text-on-surface-variant leading-relaxed">
              {selectedQuest.summary}
            </p>

            {/* Dual Fun Facts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-sun-gold-light/75 border border-sun-gold/50 p-4">
                <p className="font-playful text-xs font-bold text-on-sun-gold">
                  Upcoming Quest Teaser
                </p>
                <p className="font-friendly text-xs text-on-sun-gold/90 mt-1 leading-relaxed">
                  {selectedQuest.upcomingTeaser}
                </p>
              </div>
              <div
                className={`rounded-2xl border p-4 flex items-center gap-3 ${
                  isMilestoneCompleted(progressMap[selectedQuest.id])
                    ? 'bg-meadow-light border-meadow-green/40'
                    : 'bg-surface-low border-outline-variant opacity-80'
                }`}
              >
                {isMilestoneCompleted(progressMap[selectedQuest.id]) && (
                  <img
                    src={APP_IMAGES.celebrationFox.src}
                    width={APP_IMAGES.celebrationFox.width}
                    height={APP_IMAGES.celebrationFox.height}
                    alt="Milestone unlocked illustration"
                    loading="lazy"
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border border-meadow-green/30"
                  />
                )}
                <div className="min-w-0">
                  <p
                    className={`font-playful text-xs font-bold ${
                      isMilestoneCompleted(progressMap[selectedQuest.id]) ? 'text-meadow-green' : 'text-on-surface-variant'
                    }`}
                  >
                    {isMilestoneCompleted(progressMap[selectedQuest.id]) ? 'Unlocked Reward Fact' : 'Reward Fact (Log to unlock)'}
                  </p>
                  <p className="font-friendly text-xs text-ink-black mt-1 leading-relaxed">
                    {isMilestoneCompleted(progressMap[selectedQuest.id])
                      ? selectedQuest.unlockedRewardFact
                      : 'Record this milestone with Jaya or mark it complete to reveal the science reward fact.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Collapsible "Your Moments" Recordings Section */}
            {(() => {
              const questEntries = momentsByQuestId[selectedQuest.id] ?? [];
              const isOpen = sheetSections.moments;
              return (
                <div className="rounded-2xl border border-outline-variant bg-surface-lowest/70 overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setSheetSections((prev) => ({ ...prev, moments: !prev.moments }))
                    }
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-low/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Heart className={`w-4 h-4 shrink-0 text-coral-joy ${questEntries.length > 0 ? 'fill-current' : ''}`} />
                      <span className="font-playful text-sm font-bold text-ink-black">
                        Your Moments ({questEntries.length})
                      </span>
                    </div>
                    <span className="text-on-surface-variant shrink-0">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-1 border-t border-outline-variant/60">
                      <CollapsibleMomentsList
                        entries={questEntries}
                        onRemoveEntry={removeEntry}
                        onRecordMoment={() => {
                          const q = selectedQuest;
                          setSelectedQuest(null);
                          openCaptureForQuest(q.id, q.title);
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Collapsible Side Quests Checklist */}
            {(() => {
              const completedSubIds = progressMap[selectedQuest.id]?.completedSideQuestIds ?? [];
              const doneCount = selectedQuest.sideQuests.filter((sq) =>
                completedSubIds.includes(sq.id),
              ).length;
              const isOpen = sheetSections.sideQuests;
              return (
                <div className="rounded-2xl border border-outline-variant bg-surface-lowest/70 overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setSheetSections((prev) => ({ ...prev, sideQuests: !prev.sideQuests }))
                    }
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-low/70 transition-colors cursor-pointer"
                  >
                    <span className="font-playful text-sm font-bold text-ink-black">
                      Side Quests ({doneCount}/{selectedQuest.sideQuests.length})
                    </span>
                    <span className="text-on-surface-variant shrink-0">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-outline-variant/60 flex flex-col gap-2">
                      {selectedQuest.sideQuests.map((sq) => {
                        const done = completedSubIds.includes(sq.id);
                        return (
                          <button
                            key={sq.id}
                            type="button"
                            onClick={() => void toggleSideQuest(selectedQuest.id, sq.id)}
                            className={`w-full text-left rounded-xl border p-3 flex items-start gap-3 transition-colors cursor-pointer ${
                              done
                                ? 'bg-meadow-light/60 border-meadow-green/40'
                                : 'bg-surface-lowest border-outline-variant hover:bg-surface-low'
                            }`}
                          >
                            <CheckCircle2
                              className={`w-5 h-5 shrink-0 mt-0.5 ${
                                done ? 'text-meadow-green' : 'text-outline-variant'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                                <span className="font-playful text-sm font-semibold text-ink-black">
                                  {sq.title}
                                </span>
                                <span className="font-friendly text-xs font-semibold text-on-surface-variant">
                                  Avg {sq.avgTime}
                                </span>
                              </div>
                              <p className="font-friendly text-xs text-on-surface-variant mt-0.5">
                                {sq.detail}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ADA Teeth Progression Arch on Baby Dental Quests or Collapsible Permanent Dental Roadmap (20 -> 32) on Acts VII–X */}
            {selectedQuest.isDentalQuest && selectedQuest.actNumber <= 5 && (
              <Suspense
                fallback={
                  <div className="rounded-2xl bg-surface-lowest/70 border border-outline-variant p-6 text-center font-friendly text-sm text-meadow-green/80">
                    Loading the tooth arch…
                  </div>
                }
              >
                <TeethArchTracker
                  dob={profile.dob}
                  loggedToothIds={allLoggedTeethIds}
                  onToggleTooth={(qId, toothId, status) => void toggleTooth(qId, toothId, status)}
                />
              </Suspense>
            )}

            {selectedQuest.isDentalQuest && selectedQuest.actNumber >= 7 && (
              <div className="rounded-2xl bg-surface-lowest/70 border border-outline-variant overflow-hidden">
                <button
                  type="button"
                  aria-expanded={sheetSections.dental}
                  onClick={() =>
                    setSheetSections((prev) => ({ ...prev, dental: !prev.dental }))
                  }
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-low/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-playful text-sm font-bold text-ink-black">
                      Dental Story After 20 Baby Teeth (ADA)
                    </span>
                    <span className="font-friendly text-xs font-semibold text-meadow-green">
                      20 → 32
                    </span>
                  </div>
                  <span className="text-on-surface-variant shrink-0">
                    {sheetSections.dental ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </button>
                {sheetSections.dental && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-outline-variant/60 flex flex-col gap-2">
                    {PERMANENT_DENTAL_PHASES.map((phase) => (
                      <div
                        key={phase.ageLabel}
                        className="rounded-xl bg-cream-card border border-outline-variant/80 px-3.5 py-2.5 flex flex-col gap-0.5"
                      >
                        <div className="flex items-baseline justify-between gap-2 flex-wrap">
                          <span className="font-playful text-xs font-bold text-ink-black">
                            {phase.ageLabel} · {phase.title}
                          </span>
                          <span className="font-friendly text-[11px] font-semibold text-on-surface-variant tabular-nums">
                            {phase.toothCountRange}
                          </span>
                        </div>
                        <p className="font-friendly text-xs text-on-surface-variant leading-relaxed">
                          {phase.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Primary Actions */}
            <div className="flex items-center gap-3 flex-wrap pt-2 border-t border-outline-variant">
              <button
                type="button"
                onClick={() => {
                  const q = selectedQuest;
                  setSelectedQuest(null);
                  openCaptureForQuest(q.id, q.title);
                }}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-coral-joy text-[#FFFDF8] font-playful text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                <Mic className="w-4 h-4" />
                <span>Log with Jaya</span>
              </button>

              {!isMilestoneCompleted(progressMap[selectedQuest.id]) && (
                <button
                  type="button"
                  onClick={() => {
                    void markQuestAchieved(selectedQuest.id, 'verified');
                    dismissSheet();
                  }}
                  className="min-h-[48px] px-5 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-sm font-bold hover:opacity-95 cursor-pointer whitespace-nowrap"
                >
                  Complete Milestone
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Milestone Quick Detail Modal */}
      {selectedSubQuest && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/45 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sub-quest-title"
          onClick={() => setSelectedSubQuest(null)}
        >
          <div
            ref={subQuestDialogRef}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-enter w-full max-w-md rounded-t-[28px] sm:rounded-3xl bg-cream-card border border-outline-variant shadow-xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-4 focus:outline-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-friendly text-xs font-semibold text-on-surface-variant">
                  Act {selectedSubQuest.quest.actNumber} · Step toward {NODE_META[selectedSubQuest.quest.id]?.shortLabel ?? selectedSubQuest.quest.title}
                </p>
                <h2 id="sub-quest-title" className="font-storybook text-xl font-bold text-ink-black mt-0.5">
                  {selectedSubQuest.sideQuest.title}
                </h2>
                <p className="font-friendly text-xs font-semibold text-meadow-green mt-1">
                  Typical age: {selectedSubQuest.sideQuest.avgTime}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubQuest(null)}
                aria-label="Close sub-milestone details"
                className="min-w-[44px] min-h-[44px] rounded-full bg-surface-low text-ink-black flex items-center justify-center hover:bg-surface-container cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="font-friendly text-sm text-on-surface-variant leading-relaxed">
              {selectedSubQuest.sideQuest.detail}
            </p>

            {(() => {
              const isDone =
                isMilestoneCompleted(progressMap[selectedSubQuest.quest.id]) ||
                Boolean(
                  progressMap[selectedSubQuest.quest.id]?.completedSideQuestIds?.includes(
                    selectedSubQuest.sideQuest.id,
                  ),
                );
              return (
                <div className="flex flex-col gap-2.5 pt-2 border-t border-outline-variant">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        void toggleSideQuest(selectedSubQuest.quest.id, selectedSubQuest.sideQuest.id);
                      }}
                      className={`flex-1 min-h-[48px] px-4 rounded-xl font-playful text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
                        isDone
                          ? 'bg-sun-gold-light border border-sun-gold text-on-sun-gold'
                          : 'bg-meadow-green text-on-meadow-green hover:opacity-95'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{isDone ? 'Completed' : 'Mark Completed'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const { quest, sideQuest } = selectedSubQuest;
                        setSelectedSubQuest(null);
                        openCaptureForQuest(quest.id, `${quest.title}: ${sideQuest.title}`);
                      }}
                      className="flex-1 min-h-[48px] px-4 rounded-xl bg-coral-joy text-[#FFFDF8] font-playful text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer whitespace-nowrap"
                    >
                      <Mic className="w-4 h-4 shrink-0" />
                      <span>Log with Jaya</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const q = selectedSubQuest.quest;
                      setSelectedSubQuest(null);
                      setSelectedQuest(q);
                    }}
                    className="min-h-[44px] w-full px-4 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-semibold text-ink-black hover:bg-surface-container cursor-pointer"
                  >
                    Open Full Milestone ({NODE_META[selectedSubQuest.quest.id]?.shortLabel ?? selectedSubQuest.quest.title})
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
