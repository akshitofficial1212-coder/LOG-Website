import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Clock, Heart, MapPin, Star } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG } from '../data/milestones';
import { calculateAgeMonths, formatChildAge, getActiveQuestForChild, getStartingQuestIndex } from '../lib/guardrails';
import { isMilestoneCompleted, type JournalEntry, type MilestoneDefinition, type SideQuest } from '../types/log';
import { CollapsibleMomentsList } from './CollapsibleMomentsList';
import { MilestoneMedallionIcon } from './MilestoneMedallionIcon';
import { QuestDetailModals } from './quest/QuestDetailModals';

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

interface TrackPoint {
  key: string;
  reached: boolean;
  isCheckpoint: boolean;
  isMajor: boolean;
  x: number;
  y: number;
}

interface TrackGeometry {
  width: number;
  height: number;
  fullPath: string;
  goldBasePath: string;
  goldActivePath: string;
  streakPath: string;
  checkpointPt: { x: number; y: number } | null;
  streakEndPt: { x: number; y: number } | null;
  checkpointKey: string | null;
  frontierKey: string | null;
}

const EMPTY_TRACK_GEO: TrackGeometry = {
  width: 0,
  height: 0,
  fullPath: '',
  goldBasePath: '',
  goldActivePath: '',
  streakPath: '',
  checkpointPt: null,
  streakEndPt: null,
  checkpointKey: null,
  frontierKey: null,
};

function buildSmoothSCurveSegments(points: Array<{ x: number; y: number }>): {
  segments: string[];
  joinRange: (startIdx: number, endIdx: number) => string;
} {
  const segments: string[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const pPrev = points[Math.max(0, i - 1)];
    const p0 = points[i];
    const p1 = points[i + 1];
    const pNext = points[Math.min(points.length - 1, i + 2)];
    const c1x = p0.x + (p1.x - pPrev.x) * 0.16;
    const c1y = p0.y + (p1.y - pPrev.y) * 0.16;
    const c2x = p1.x - (pNext.x - p0.x) * 0.16;
    const c2y = p1.y - (pNext.y - p0.y) * 0.16;
    segments.push(
      `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    );
  }
  const joinRange = (startIdx: number, endIdx: number): string => {
    if (points.length < 2 || endIdx <= startIdx) return '';
    const clampedStart = Math.max(0, Math.min(startIdx, points.length - 2));
    const clampedEnd = Math.max(clampedStart + 1, Math.min(endIdx, points.length - 1));
    return `M ${points[clampedStart].x.toFixed(1)} ${points[clampedStart].y.toFixed(1)} ${segments
      .slice(clampedStart, clampedEnd)
      .join(' ')}`;
  };
  return { segments, joinRange };
}

export const QuestMapScreen: React.FC = () => {
  const {
    profile,
    entries,
    progressMap,
    theme,
    openCaptureForQuest,
    removeEntry,
    toggleSideQuest,
    toggleTooth,
    markQuestAchieved,
  } = useLog();

  const [selectedQuest, setSelectedQuest] = useState<MilestoneDefinition | null>(null);
  const [selectedSubQuest, setSelectedSubQuest] = useState<{
    quest: MilestoneDefinition;
    sideQuest: SideQuest;
  } | null>(null);
  const [showEarlierChapters, setShowEarlierChapters] = useState(false);
  const [expandedMomentGroups, setExpandedMomentGroups] = useState<Record<string, boolean>>({});
  const rawSvgId = useId();
  const svgUid = useMemo(() => rawSvgId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawSvgId]);
  const trackWrapRef = useRef<HTMLDivElement | null>(null);
  const circleRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hasAutoScrolledRef = useRef(false);
  const [hasStartedGoldAnim, setHasStartedGoldAnim] = useState(false);
  const [streakSettled, setStreakSettled] = useState(false);
  const goldMaskPathRef = useRef<SVGPathElement | null>(null);
  const goldTipPathRef = useRef<SVGPathElement | null>(null);
  const streakGlowPathRef = useRef<SVGPathElement | null>(null);
  const streakCorePathRef = useRef<SVGPathElement | null>(null);
  const streakHeadDotRef = useRef<SVGCircleElement | null>(null);

  const [trackGeo, setTrackGeo] = useState<TrackGeometry>(EMPTY_TRACK_GEO);

  const shortLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [id, meta] of Object.entries(NODE_META)) {
      map[id] = meta.shortLabel;
    }
    return map;
  }, []);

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
    const pts: TrackPoint[] = [];

    for (const q of visibleCatalog) {
      const completedSubs = progressMap[q.id]?.completedSideQuestIds ?? [];
      const questCompleted = isMilestoneCompleted(progressMap[q.id]);
      for (const sq of q.sideQuests) {
        const subKey = `sub-${q.id}-${sq.id}`;
        const subEl = circleRefs.current[subKey];
        if (!subEl) continue;
        const r = subEl.getBoundingClientRect();
        const isDone = questCompleted || completedSubs.includes(sq.id);
        pts.push({
          key: subKey,
          reached: isDone,
          isCheckpoint: isDone,
          isMajor: false,
          x: r.left - wrapRect.left + r.width / 2,
          y: r.top - wrapRect.top + r.height / 2,
        });
      }

      const momentsKey = `moments-${q.id}`;
      const momentsEl = circleRefs.current[momentsKey];
      if (momentsEl) {
        const r = momentsEl.getBoundingClientRect();
        const hasMoments = (momentsByQuestId[q.id]?.length ?? 0) > 0;
        const isDone = questCompleted || hasMoments;
        pts.push({
          key: momentsKey,
          reached: isDone,
          isCheckpoint: isDone,
          isMajor: false,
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
        isCheckpoint: questCompleted,
        isMajor: true,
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

    // Find the last completed checkpoint strictly before the frontier so the yellow path visibly
    // sweeps forward from it whenever the page opens or reloads.
    let checkpointIdx = 0;
    if (goldEndIdx > 0) {
      let lastCompletedMajorBefore = -1;
      let lastCheckpointBefore = -1;
      for (let i = 0; i < goldEndIdx; i += 1) {
        if (pts[i].isCheckpoint) {
          lastCheckpointBefore = i;
          if (pts[i].isMajor) lastCompletedMajorBefore = i;
        }
      }
      if (lastCheckpointBefore >= 0) {
        // Prefer the last completed node right before the frontier (or the major milestone if adjacent)
        checkpointIdx = lastCheckpointBefore;
      } else if (lastCompletedMajorBefore >= 0) {
        checkpointIdx = lastCompletedMajorBefore;
      } else {
        checkpointIdx = 0;
      }
    }

    // Stop the shining streak strictly at the nearest upcoming major milestone after the frontier
    let nearestUpcomingMilestoneIdx = -1;
    for (let i = goldEndIdx + 1; i < pts.length; i += 1) {
      if (pts[i].isMajor) {
        nearestUpcomingMilestoneIdx = i;
        break;
      }
    }

    const { joinRange } = buildSmoothSCurveSegments(pts);
    const fullPath = joinRange(0, pts.length - 1);
    const goldBasePath = checkpointIdx > 0 ? joinRange(0, checkpointIdx) : '';
    const goldActivePath = goldEndIdx > checkpointIdx ? joinRange(checkpointIdx, goldEndIdx) : '';
    const streakPath =
      nearestUpcomingMilestoneIdx > goldEndIdx
        ? joinRange(goldEndIdx, nearestUpcomingMilestoneIdx)
        : '';

    setTrackGeo({
      width: Math.max(1, wrapRect.width),
      height: Math.max(1, wrapRect.height),
      fullPath,
      goldBasePath,
      goldActivePath,
      streakPath,
      checkpointPt:
        goldEndIdx > 0 ? { x: pts[checkpointIdx].x, y: pts[checkpointIdx].y } : null,
      streakEndPt:
        nearestUpcomingMilestoneIdx > goldEndIdx
          ? { x: pts[nearestUpcomingMilestoneIdx].x, y: pts[nearestUpcomingMilestoneIdx].y }
          : null,
      checkpointKey: goldEndIdx > 0 ? pts[checkpointIdx].key : pts[0].key,
      frontierKey: pts[goldEndIdx].key,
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

  // On open or reload, gently bring the last checkpoint into view, sweep the yellow path forward
  // from it, then let the shining streak carry the screen slowly downward until it reaches and stops
  // right at the nearest upcoming milestone.
  useEffect(() => {
    if (!trackGeo.fullPath) return;
    if (hasAutoScrolledRef.current) {
      if (streakSettled && goldMaskPathRef.current) {
        goldMaskPathRef.current.removeAttribute('stroke-dasharray');
        goldMaskPathRef.current.removeAttribute('stroke-dashoffset');
      }
      return;
    }
    const targetKey = trackGeo.checkpointKey ?? trackGeo.frontierKey ?? activeQuestId;
    if (!targetKey) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let cancelled = false;
    let allowAutoScroll = true;

    const stopAutoScrollOnly = () => {
      allowAutoScroll = false;
      cleanupListeners();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'PageDown' ||
        e.key === 'PageUp' ||
        e.key === ' ' ||
        e.key === 'Home' ||
        e.key === 'End'
      ) {
        stopAutoScrollOnly();
      }
    };

    const cleanupListeners = () => {
      window.removeEventListener('wheel', stopAutoScrollOnly);
      window.removeEventListener('touchstart', stopAutoScrollOnly);
      window.removeEventListener('pointerdown', stopAutoScrollOnly);
      window.removeEventListener('keydown', onKeyDown);
    };

    const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

    const setLineSegment = (
      el: SVGPathElement | null,
      totalLen: number,
      headDist: number,
      tailLen: number,
      opacity: string,
    ) => {
      if (!el) return;
      const tailDist = Math.max(0, headDist - tailLen);
      const visLen = Math.max(0.01, headDist - tailDist);
      el.setAttribute('stroke-dasharray', `${visLen.toFixed(2)} ${(totalLen + tailLen + 10).toFixed(2)}`);
      el.setAttribute('stroke-dashoffset', `${(-tailDist).toFixed(2)}`);
      el.setAttribute('opacity', opacity);
    };

    const startTimer = window.setTimeout(() => {
      hasAutoScrolledRef.current = true;
      setHasStartedGoldAnim(true);

      const goldMaskEl = goldMaskPathRef.current;
      const goldTipEl = goldTipPathRef.current;
      const streakGlowEl = streakGlowPathRef.current;
      const streakCoreEl = streakCorePathRef.current;
      const streakDotEl = streakHeadDotRef.current;
      const wrapEl = trackWrapRef.current;

      const goldLen = goldMaskEl && trackGeo.goldActivePath ? goldMaskEl.getTotalLength() : 0;
      const streakLen = streakCoreEl && trackGeo.streakPath ? streakCoreEl.getTotalLength() : 0;

      // Reduced motion: reveal everything immediately and jump gently near the checkpoint
      if (prefersReduced) {
        if (goldMaskEl && goldLen > 0) {
          goldMaskEl.setAttribute('stroke-dasharray', `${goldLen.toFixed(2)} ${goldLen.toFixed(2)}`);
          goldMaskEl.setAttribute('stroke-dashoffset', '0');
        }
        if (goldTipEl) goldTipEl.setAttribute('opacity', '0');
        if (streakGlowEl) streakGlowEl.setAttribute('opacity', '0');
        if (streakCoreEl) streakCoreEl.setAttribute('opacity', '0');
        if (streakDotEl) streakDotEl.setAttribute('opacity', '0');
        setStreakSettled(Boolean(trackGeo.streakEndPt));
        const targetEl = circleRefs.current[targetKey] ?? circleRefs.current[activeQuestId];
        if (targetEl) {
          const rect = targetEl.getBoundingClientRect();
          const vh = window.innerHeight || 800;
          if (rect.top < vh * 0.18 || rect.bottom > vh * 0.72) {
            const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
            const targetY = Math.max(0, Math.min(maxScroll, window.scrollY + rect.top - vh * 0.36));
            window.scrollTo({ top: targetY, behavior: 'auto' });
          }
        }
        return;
      }

      // Initialize strokes hidden before playback starts
      if (goldMaskEl && goldLen > 0) {
        goldMaskEl.setAttribute('stroke-dasharray', `${goldLen.toFixed(2)} ${(goldLen + 10).toFixed(2)}`);
        goldMaskEl.setAttribute('stroke-dashoffset', `${goldLen.toFixed(2)}`);
      }
      if (goldTipEl) goldTipEl.setAttribute('opacity', '0');
      if (streakGlowEl) streakGlowEl.setAttribute('opacity', '0');
      if (streakCoreEl) streakCoreEl.setAttribute('opacity', '0');
      if (streakDotEl) streakDotEl.setAttribute('opacity', '0');

      const currentEl =
        circleRefs.current[trackGeo.frontierKey ?? activeQuestId] ??
        circleRefs.current[activeQuestId];
      const targetEl = circleRefs.current[targetKey] ?? currentEl;
      const vh = window.innerHeight || 800;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      const startScrollY = window.scrollY;
      let maxMilestoneScrollY = maxScroll;
      if (currentEl) {
        const curRect = currentEl.getBoundingClientRect();
        maxMilestoneScrollY = Math.max(
          0,
          Math.min(maxScroll, startScrollY + curRect.top - vh * 0.42),
        );
      }
      let approachTargetY = startScrollY;
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        if (rect.top < vh * 0.16 || rect.bottom > vh * 0.62) {
          approachTargetY = Math.max(
            0,
            Math.min(maxMilestoneScrollY, startScrollY + rect.top - vh * 0.34),
          );
        }
      }

      const approachDist = approachTargetY - startScrollY;
      const approachMs =
        Math.abs(approachDist) >= 32
          ? Math.max(1150, Math.min(2600, Math.abs(approachDist) * 2.0))
          : 0;
      const goldMs = goldLen > 1 ? Math.max(2400, Math.min(4600, goldLen * 4.2)) : 0;
      const breathMs = goldMs > 0 && streakLen > 1 ? 260 : 0;
      const streakMs = streakLen > 1 ? Math.max(3200, Math.min(7200, streakLen * 5.8)) : 0;
      const fadeMs = streakLen > 1 ? 750 : 0;

      const tGoldStart = approachMs;
      const tGoldEnd = tGoldStart + goldMs;
      const tStreakStart = tGoldEnd + breathMs;
      const tStreakEnd = tStreakStart + streakMs;
      const tDone = tStreakEnd + fadeMs;

      const goldTipLen = Math.min(34, Math.max(18, goldLen * 0.14));
      const streakTailLen = Math.min(64, Math.max(28, streakLen * 0.22));
      const startTime = performance.now();

      window.addEventListener('wheel', stopAutoScrollOnly, { passive: true });
      window.addEventListener('touchstart', stopAutoScrollOnly, { passive: true });
      window.addEventListener('pointerdown', stopAutoScrollOnly, { passive: true });
      window.addEventListener('keydown', onKeyDown, { passive: true });

      const glideDownwardToPoint = (localY: number, anchorRatio: number) => {
        if (!allowAutoScroll || !wrapEl) return;
        const wrapDocTop = wrapEl.getBoundingClientRect().top + window.scrollY;
        const curVh = window.innerHeight || 800;
        const curMaxScroll = Math.max(0, document.documentElement.scrollHeight - curVh);
        const stopCapY = Math.min(curMaxScroll, maxMilestoneScrollY);
        const desiredY = Math.max(
          0,
          Math.min(stopCapY, wrapDocTop + localY - curVh * anchorRatio),
        );
        // Only follow downward, stopping cleanly near the current milestone checkpoint
        if (desiredY > window.scrollY + 0.5) {
          const nextY = window.scrollY + (desiredY - window.scrollY) * 0.14;
          window.scrollTo({ top: nextY, behavior: 'auto' });
        }
      };

      const step = (now: number) => {
        if (cancelled) return;
        const elapsed = now - startTime;

        // Stage 1: calm approach to the last checkpoint
        if (elapsed < tGoldStart && approachMs > 0) {
          if (allowAutoScroll) {
            const p = easeInOutSine(Math.min(1, elapsed / approachMs));
            window.scrollTo({ top: startScrollY + approachDist * p, behavior: 'auto' });
          }
        }

        // Stage 2: yellow path moves forward from the last checkpoint
        if (goldMs > 0 && elapsed >= tGoldStart) {
          const p = Math.min(1, (elapsed - tGoldStart) / goldMs);
          const eased = easeInOutSine(p);
          const headDist = eased * goldLen;
          if (goldMaskEl) {
            goldMaskEl.setAttribute('stroke-dashoffset', `${(goldLen - headDist).toFixed(2)}`);
          }
          if (goldTipEl) {
            const tipOpacity = p < 0.08 ? p / 0.08 : p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1;
            setLineSegment(goldTipEl, goldLen, headDist, goldTipLen, (tipOpacity * 0.72).toFixed(3));
          }
          if (elapsed < tGoldEnd && goldMaskEl) {
            const pt = goldMaskEl.getPointAtLength(headDist);
            glideDownwardToPoint(pt.y, 0.42);
          }
        }

        // Stage 3: shining little streak travels smoothly to the nearest upcoming milestone and stops
        if (streakLen > 1 && elapsed >= tStreakStart) {
          const p = Math.min(1, (elapsed - tStreakStart) / streakMs);
          const eased = easeInOutSine(p);
          const headDist = eased * streakLen;
          const pt = streakCoreEl!.getPointAtLength(headDist);

          let tailOpacity = 1;
          if (p < 0.06) {
            tailOpacity = p / 0.06;
          } else if (elapsed > tStreakEnd) {
            tailOpacity = Math.max(0, 1 - (elapsed - tStreakEnd) / fadeMs);
          }

          setLineSegment(
            streakGlowEl,
            streakLen,
            headDist,
            streakTailLen,
            (tailOpacity * 0.54).toFixed(3),
          );
          setLineSegment(
            streakCoreEl,
            streakLen,
            headDist,
            streakTailLen * 0.7,
            (tailOpacity * 0.88).toFixed(3),
          );

          if (streakDotEl) {
            streakDotEl.setAttribute('cx', pt.x.toFixed(1));
            streakDotEl.setAttribute('cy', pt.y.toFixed(1));
            const dotFade = elapsed > tStreakEnd ? Math.max(0, 1 - (elapsed - tStreakEnd) / fadeMs) : Math.min(1, p / 0.05);
            streakDotEl.setAttribute('opacity', (dotFade * 0.9).toFixed(3));
          }

          if (elapsed <= tStreakEnd) {
            glideDownwardToPoint(pt.y, 0.44);
          }
        }

        if (elapsed < tDone) {
          rafId = window.requestAnimationFrame(step);
        } else {
          setStreakSettled(Boolean(trackGeo.streakEndPt));
          cleanupListeners();
        }
      };

      rafId = window.requestAnimationFrame(step);
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      cleanupListeners();
    };
  }, [activeQuestId, streakSettled, trackGeo.checkpointKey, trackGeo.frontierKey, trackGeo.fullPath, trackGeo.goldActivePath, trackGeo.streakEndPt, trackGeo.streakPath]);

  // Subtle scroll-linked uncover & fade-out: keeps only the active viewing band crisp so parents are not overwhelmed.
  useEffect(() => {
    const wrap = trackWrapRef.current;
    if (!wrap) return;
    const nodes = Array.from(wrap.querySelectorAll<HTMLElement>('[data-quest-reveal]'));
    if (nodes.length === 0) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      for (const node of nodes) node.dataset.revealed = 'true';
      return;
    }

    // Only the four labels closest to the middle of the screen stay readable at
    // once; everything else fades back so the map never reads as a wall of text.
    const MAX_REVEALED = 4;
    let rafId = 0;

    const applyReveal = () => {
      rafId = 0;
      const vh = window.innerHeight || 800;
      const centre = vh / 2;
      const inView: Array<{ node: HTMLElement; dist: number }> = [];
      for (const node of nodes) {
        const r = node.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= vh) {
          node.dataset.revealed = 'false';
          continue;
        }
        inView.push({ node, dist: Math.abs((r.top + r.bottom) / 2 - centre) });
      }
      inView.sort((a, b) => a.dist - b.dist);
      inView.forEach(({ node }, index) => {
        node.dataset.revealed = index < MAX_REVEALED ? 'true' : 'false';
      });
    };

    const schedule = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(applyReveal);
    };

    applyReveal();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [visibleCatalog, showEarlierChapters, expandedMomentGroups]);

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
        <div className="max-w-4xl mx-auto min-h-20 sm:min-h-28 flex items-start justify-center" />
      </header>

      {/* Transparent S-Curved Em-Dash Track & Tactile Circular Medallions over the Living Backdrop */}
      <main className="flex-1 px-4 md:px-6 lg:px-8 pt-2 pb-36 md:pb-32 lg:pb-36">
        <h1 className="sr-only">Quest Map</h1>
        {startQuestIndex > 0 && (
          <div data-tour-hide className="max-w-4xl mx-auto mb-3 flex justify-center">
            <button
              type="button"
              onClick={() => setShowEarlierChapters((prev) => !prev)}
              className="min-h-[40px] px-4 py-1.5 rounded-2xl bg-[#FAF7F0] dark:bg-[#1E1B4B] border border-[#14746F]/45 dark:border-[#F4CE54]/40 text-[#1E325C] dark:text-[#F8FAFC] font-friendly text-xs font-bold shadow-xs inline-flex items-center gap-2 hover:opacity-95 cursor-pointer transition-opacity"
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

        <div ref={trackWrapRef} data-tour="quest-map" className="max-w-4xl mx-auto relative">
          {/* Dynamic S-Curved Glowing Em-Dash Track SVG with Milestone-Bounded Streak & Checkpoint Reveal */}
          {trackGeo.width > 0 && trackGeo.fullPath && (() => {
            const dashGlowId = `quest-dash-glow-${svgUid}`;
            const streakGlowId = `quest-streak-glow-${svgUid}`;
            const goldMaskId = `quest-gold-mask-${svgUid}`;

            return (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox={`0 0 ${trackGeo.width} ${trackGeo.height}`}
                aria-hidden="true"
              >
                <defs>
                  <filter
                    id={dashGlowId}
                    filterUnits="userSpaceOnUse"
                    x="-24"
                    y="-24"
                    width={trackGeo.width + 48}
                    height={trackGeo.height + 48}
                  >
                    <feGaussianBlur stdDeviation="1.9" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter
                    id={streakGlowId}
                    filterUnits="userSpaceOnUse"
                    x="-28"
                    y="-28"
                    width={trackGeo.width + 56}
                    height={trackGeo.height + 56}
                  >
                    <feGaussianBlur stdDeviation="2.4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  {trackGeo.goldActivePath && (
                    <mask id={goldMaskId} maskUnits="userSpaceOnUse">
                      <path
                        ref={goldMaskPathRef}
                        d={trackGeo.goldActivePath}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="22"
                        strokeLinecap="round"
                      />
                    </mask>
                  )}
                </defs>

                {/* Soft readability halo so dashes stay crisp over clouds, hills, or starry night */}
                <path
                  d={trackGeo.fullPath}
                  fill="none"
                  stroke="rgba(30, 50, 92, 0.22)"
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeDasharray="22 20"
                />
                {/* Ambient warm luminous under-glow along the dashed journey */}
                <path
                  d={trackGeo.fullPath}
                  fill="none"
                  stroke="rgba(254, 240, 138, 0.22)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray="22 20"
                  filter={`url(#${dashGlowId})`}
                  className="quest-dash-flow"
                />
                {/* Upcoming Moving Cream/Slate Rounded Em-Dash Track */}
                <path
                  d={trackGeo.fullPath}
                  fill="none"
                  stroke="#FFFDF5"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray="22 20"
                  opacity="0.94"
                  className="quest-dash-flow"
                />

                {/* Completed history yellow glow & dashes up to the last checkpoint */}
                {trackGeo.goldBasePath && (
                  <>
                    <path
                      d={trackGeo.goldBasePath}
                      fill="none"
                      stroke="rgba(244, 206, 84, 0.24)"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray="22 20"
                      filter={`url(#${dashGlowId})`}
                    />
                    <path
                      d={trackGeo.goldBasePath}
                      fill="none"
                      stroke="#F4CE54"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray="22 20"
                    />
                  </>
                )}

                {/* Active yellow path sweeping forward from the last checkpoint on open/reload */}
                {trackGeo.goldActivePath && (
                  <>
                    <g mask={`url(#${goldMaskId})`}>
                      <path
                        d={trackGeo.goldActivePath}
                        fill="none"
                        stroke="rgba(253, 224, 71, 0.3)"
                        strokeWidth="10.5"
                        strokeLinecap="round"
                        strokeDasharray="22 20"
                        filter={`url(#${dashGlowId})`}
                      />
                      <path
                        d={trackGeo.goldActivePath}
                        fill="none"
                        stroke="#F4CE54"
                        strokeWidth="7.5"
                        strokeLinecap="round"
                        strokeDasharray="22 20"
                      />
                    </g>
                    {/* Soft leading spark riding the tip as the yellow path draws forward */}
                    <path
                      ref={goldTipPathRef}
                      d={trackGeo.goldActivePath}
                      fill="none"
                      stroke="#FEF9C3"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      opacity="0"
                      filter={`url(#${streakGlowId})`}
                    />
                  </>
                )}

                {/* Shining little streak line moving only up to the nearest upcoming milestone, then stopping */}
                {trackGeo.streakPath && (
                  <>
                    <path
                      ref={streakGlowPathRef}
                      d={trackGeo.streakPath}
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth="7"
                      strokeLinecap="round"
                      opacity="0"
                      filter={`url(#${streakGlowId})`}
                    />
                    <path
                      ref={streakCorePathRef}
                      d={trackGeo.streakPath}
                      fill="none"
                      stroke="#FFFBEB"
                      strokeWidth="3"
                      strokeLinecap="round"
                      opacity="0"
                    />
                    <circle
                      ref={streakHeadDotRef}
                      r="5"
                      fill="#FEF9C3"
                      opacity="0"
                      filter={`url(#${streakGlowId})`}
                    />
                  </>
                )}

                {/* Gentle resting ember marking where the streak stopped at the nearest upcoming milestone */}
                {streakSettled && trackGeo.streakEndPt && (
                  <circle
                    cx={trackGeo.streakEndPt.x}
                    cy={trackGeo.streakEndPt.y}
                    r="11"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="2.4"
                    filter={`url(#${dashGlowId})`}
                    className="quest-ember-rest"
                  />
                )}

                {/* Soft ripple at the last checkpoint as the yellow path sets off */}
                {trackGeo.checkpointPt && trackGeo.goldActivePath && (
                  <circle
                    cx={trackGeo.checkpointPt.x}
                    cy={trackGeo.checkpointPt.y}
                    r="26"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="2.5"
                    className={`quest-checkpoint-ripple ${hasStartedGoldAnim ? 'is-playing' : ''}`}
                  />
                )}
              </svg>
            );
          })()}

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
                    {/* Minimal Centered Act Pill Divider — styled like the Quest Map / Passport dock pill */}
                    {topBannerText && (
                      <div
                        data-quest-reveal
                        data-revealed="true"
                        className="quest-reveal-node flex justify-center py-2"
                      >
                        <span
                          className={`quest-reveal-icon px-5 py-2 rounded-full surface-frosted border neu-tint-raised font-friendly text-sm sm:text-base font-bold tracking-tight text-center ${
                            theme === 'starry'
                              ? 'bg-[linear-gradient(180deg,rgba(30,27,75,0.82)_0%,rgba(18,16,52,0.92)_100%)] border-[#FDE68A]/35 text-[#FDE68A] shadow-[0_10px_24px_rgba(10,8,32,0.42)]'
                              : theme === 'dark'
                                ? 'bg-[linear-gradient(180deg,rgba(28,30,38,0.82)_0%,rgba(17,18,24,0.92)_100%)] border-white/14 text-[#A7F3D0] shadow-[0_10px_24px_rgba(0,0,0,0.38)]'
                                : 'bg-[linear-gradient(180deg,rgba(114,152,72,0.86)_0%,rgba(58,92,42,0.94)_100%)] border-[#345C3B]/45 text-[#FFFDF8] drop-shadow-[0_1px_1px_rgba(24,38,16,0.35)] shadow-[0_10px_24px_rgba(32,54,22,0.24)]'
                          }`}
                        >
                          {topBannerText}
                        </span>
                      </div>
                    )}

                    {/* Sub-Milestone Stepping Stones — unified capsules matching Quest Map / Passport tabs */}
                    {quest.sideQuests.map((sq, sqIdx) => {
                      const pos = SUB_WAVE_POSITIONS[waveStep % SUB_WAVE_POSITIONS.length];
                      waveStep += 1;
                      const isSubDone = isPast || completedSubIds.includes(sq.id);
                      const isSubActive = !isSubDone && isCurrent;
                      const subRefKey = `sub-${quest.id}-${sq.id}`;

                      const pillToneClass =
                        theme === 'starry'
                          ? isSubDone
                            ? 'bg-[#6EE7B7]/16 hover:bg-[#6EE7B7]/22 border-[#6EE7B7]/40 text-[#A7F3D0] neu-tint-raised'
                            : isSubActive
                              ? 'bg-[#FDE68A]/20 hover:bg-[#FDE68A]/26 border-[#FDE68A]/45 text-[#FDE68A] neu-tint-raised'
                              : 'bg-[#1E1B4B]/74 hover:bg-[#1E1B4B]/90 border-white/16 text-[#F8FAFC] neu-tint-recessed'
                          : theme === 'dark'
                            ? isSubDone
                              ? 'bg-[#F4CE54]/16 hover:bg-[#F4CE54]/22 border-[#F4CE54]/40 text-[#FDE68A] neu-tint-raised'
                              : isSubActive
                                ? 'bg-[#6EE7B7]/16 hover:bg-[#6EE7B7]/22 border-[#6EE7B7]/35 text-[#A7F3D0] neu-tint-raised'
                                : 'bg-[#1C1E26]/78 hover:bg-[#232630]/90 border-white/14 text-[#F5F1E8] neu-tint-recessed'
                            : isSubDone
                              ? 'bg-[#FBF3DA]/94 hover:bg-[#FAF1D4] border-[#C9B37D]/65 text-[#1D5434] neu-tint-raised'
                              : isSubActive
                                ? 'bg-[#FAF1D4]/94 hover:bg-[#FFF8E4] border-[#486B2F]/40 text-[#23471E] neu-tint-raised'
                                : 'bg-[#FAF1D4]/82 hover:bg-[#FAF1D4]/94 border-[#C9B37D]/50 text-[#23471E] neu-tint-recessed';

                      const iconBadgeClass =
                        theme === 'starry'
                          ? isSubDone
                            ? 'bg-[#6EE7B7]/25 text-[#A7F3D0] border-2 border-[#6EE7B7]/55'
                            : isSubActive
                              ? 'bg-[#FDE68A]/25 text-[#FDE68A] border-2 border-[#FDE68A]/60'
                              : 'bg-white/12 text-[#E2E8F0] border-2 border-white/25'
                          : theme === 'dark'
                            ? isSubDone
                              ? 'bg-[#F4CE54]/22 text-[#FDE68A] border-2 border-[#F4CE54]/50'
                              : isSubActive
                                ? 'bg-[#6EE7B7]/22 text-[#A7F3D0] border-2 border-[#6EE7B7]/55'
                                : 'bg-white/10 text-[#D6D3CB] border-2 border-white/22'
                            : isSubDone
                              ? 'bg-[#3E6644] text-[#FBF3DA] border-2 border-[#FFFDF8]/90 shadow-xs'
                              : isSubActive
                                ? 'bg-[#5C7E38] text-[#FAF6E6] border-2 border-[#FFFDF8]/90 shadow-xs'
                                : 'bg-[#E8DFC0]/90 text-[#23471E] border-2 border-[#C9B37D]/55';

                      return (
                        <div
                          key={sq.id}
                          data-quest-reveal
                          data-revealed="true"
                          className={`quest-reveal-node flex ${pos.rowClass}`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedSubQuest({ quest, sideQuest: sq })}
                            className={`quest-reveal-icon group min-h-[48px] py-1.5 rounded-full border surface-frosted flex items-center gap-2.5 cursor-pointer transition-all duration-150 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2DD4BF]/60 ${pillToneClass} ${
                              pos.labelSide === 'left'
                                ? 'flex-row-reverse text-right pl-4 pr-1.5'
                                : 'flex-row text-left pl-1.5 pr-4'
                            }`}
                          >
                            <div
                              ref={(el) => {
                                circleRefs.current[subRefKey] = el;
                              }}
                              className={`relative w-10 h-10 rounded-full shrink-0 flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${iconBadgeClass}`}
                            >
                              {isSubDone ? (
                                <Check className="w-4 h-4" strokeWidth={3} />
                              ) : (
                                <span className="font-friendly text-sm font-bold tabular-nums leading-none">
                                  {sqIdx + 1}
                                </span>
                              )}
                            </div>

                            <div className="max-w-[170px] sm:max-w-[225px] min-w-0">
                              <p className="font-friendly text-xs sm:text-[13px] font-bold leading-snug">
                                {sq.title}
                              </p>
                              <p className="font-friendly text-xs font-semibold leading-tight mt-0.5 opacity-80">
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
                          <div
                            data-quest-reveal
                            data-revealed="true"
                            className={`quest-reveal-node flex ${momentsPos.rowClass}`}
                          >
                            <button
                              type="button"
                              aria-expanded={isMomentsOpen}
                              onClick={() => {
                                if (questEntries.length === 0) {
                                  openCaptureForQuest(quest.id, quest.title);
                                  return;
                                }
                                setExpandedMomentGroups((prev) => ({
                                  ...prev,
                                  [quest.id]: !prev[quest.id],
                                }));
                              }}
                              className={`medallion-tappable group flex items-center gap-3 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2DD4BF]/60 rounded-2xl ${
                                momentsPos.labelSide === 'left' ? 'flex-row-reverse text-right' : 'flex-row text-left'
                              }`}
                            >
                              <div
                                ref={(el) => {
                                  circleRefs.current[momentsRefKey] = el;
                                }}
                                className={`quest-reveal-icon relative w-12 h-12 rounded-full shrink-0 border-[3px] flex items-center justify-center group-hover:scale-105 ${
                                  questEntries.length > 0
                                    ? 'bg-[#E85D75] border-[#FFFDF8] text-[#FFFDF8] shadow-[2px_4px_0_#BE185D]'
                                    : 'bg-[#FFFDF8] dark:bg-[#1E293B] border-[#E85D75]/70 text-[#E85D75] shadow-[2px_4px_0_#FDA4AF] dark:shadow-[2px_4px_0_rgba(15,23,42,0.85)]'
                                }`}
                              >
                                <Heart className={`w-5 h-5 ${questEntries.length > 0 ? 'fill-current' : ''}`} />
                                {questEntries.length > 0 && (
                                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#1E325C] text-[#FFFDF8] border-2 border-[#FFFDF8] font-friendly text-xs font-bold flex items-center justify-center tabular-nums">
                                    {questEntries.length}
                                  </span>
                                )}
                              </div>

                              <div className="quest-reveal-label max-w-[215px] sm:max-w-[265px] px-3 py-1.5 rounded-xl bg-[#FFFDF8] dark:bg-[#1E1B4B] border border-[#E85D75]/45 dark:border-[#FDA4AF]/30 shadow-xs flex items-center gap-2">
                                <div className="min-w-0 flex-1">
                                  <p className="font-friendly text-xs font-bold text-[#1E325C] dark:text-[#F8FAFC] leading-snug">
                                    Your Moments {questEntries.length > 0 ? `(${questEntries.length})` : ''}
                                  </p>
                                  <p className="font-friendly text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] leading-tight mt-0.5 truncate">
                                    {summaryParts.length > 0
                                      ? summaryParts.join(' · ')
                                      : 'Tap to record or view moments'}
                                  </p>
                                </div>
                                {questEntries.length > 0 && (
                                  <span className="text-[#475569] dark:text-[#CBD5E1] shrink-0">
                                    {isMomentsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  </span>
                                )}
                              </div>
                            </button>
                          </div>

                          {isMomentsOpen && questEntries.length > 0 && (
                            <div className="w-full max-w-xl mx-auto px-2 sm:px-6 animate-pop-in">
                              <div className="rounded-2xl bg-cream-card md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-xl md:backdrop-saturate-150 border border-outline-variant/80 md:border-white/35 dark:md:border-white/15 shadow-[0_16px_40px_rgba(20,30,60,0.14),inset_0_1px_0_rgba(255,255,255,0.45)] p-3.5 flex flex-col gap-2.5">
                                <div className="flex items-center justify-between gap-2 px-0.5">
                                  <span className="font-friendly text-xs font-bold text-ink-black">
                                    Your Moments · {NODE_META[quest.id]?.shortLabel ?? quest.title}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedMomentGroups((prev) => ({ ...prev, [quest.id]: false }))
                                    }
                                    className="font-friendly text-xs font-semibold text-on-surface-variant hover:text-ink-black cursor-pointer"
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
                    <div
                      data-quest-reveal
                      data-revealed="true"
                      className={`quest-reveal-node flex ${rowAlignClass} py-1`}
                    >
                      <button
                        type="button"
                        data-tour={isCurrent ? 'current-milestone' : undefined}
                        onClick={() => setSelectedQuest(quest)}
                        className="medallion-tappable group relative flex flex-col items-center gap-2 text-center cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2DD4BF]/60 medallion-squircle"
                      >
                        {isCurrent && (
                          <div className="quest-reveal-label pin-gentle-float px-3.5 py-1 rounded-2xl bg-[#1E325C] text-[#FFFDF8] font-friendly text-xs font-semibold shadow-sm flex items-center gap-1.5 border border-[#FFFDF8]/30">
                            <MapPin className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" strokeWidth={2.5} aria-hidden="true" />
                            <span>{pinText}</span>
                          </div>
                        )}

                        <div
                          ref={(el) => {
                            circleRefs.current[quest.id] = el;
                          }}
                          data-active-milestone={isCurrent ? 'true' : undefined}
                          className={`quest-reveal-icon relative medallion-squircle flex items-center justify-center hover-scale ${medallionCircleClasses}`}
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
                              className={`absolute -top-1.5 -right-1.5 px-1.5 py-0.5 min-w-[28px] rounded-xl border-2 border-[#FFFDF8] font-friendly text-xs font-bold leading-tight shadow-xs ${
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
                          className={`quest-reveal-label px-3.5 py-1.5 rounded-2xl font-friendly text-xs font-semibold shadow-sm whitespace-nowrap ${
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

      <QuestDetailModals
        selectedQuest={selectedQuest}
        selectedSubQuest={selectedSubQuest}
        onSelectQuest={setSelectedQuest}
        onSelectSubQuest={setSelectedSubQuest}
        profile={profile}
        progressMap={progressMap}
        activeQuestId={activeQuestId}
        momentsByQuestId={momentsByQuestId}
        allLoggedTeethIds={allLoggedTeethIds}
        shortLabels={shortLabels}
        getQuestState={getQuestState}
        removeEntry={removeEntry}
        toggleSideQuest={toggleSideQuest}
        toggleTooth={toggleTooth}
        markQuestAchieved={markQuestAchieved}
        openCaptureForQuest={openCaptureForQuest}
      />
    </div>
  );
};
