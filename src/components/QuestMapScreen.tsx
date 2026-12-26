import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  const trackWrapRef = useRef<HTMLDivElement | null>(null);
  const circleRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [trackGeo, setTrackGeo] = useState<TrackGeometry>({
    width: 0,
    height: 0,
    fullPath: '',
    goldPath: '',
  });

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
      <header className="px-4 sm:px-8 pt-6 pb-2" aria-hidden={!hasSampleData}>
        <div className="max-w-4xl mx-auto min-h-20 sm:min-h-28 flex items-start justify-center">
          {hasSampleData && (
            <div className="px-4 py-2 rounded-2xl bg-sun-gold-light/95 dark:bg-[#1E1B4B]/92 backdrop-blur-md border border-sun-gold/55 text-on-sun-gold dark:text-[#FDE68A] font-friendly text-xs font-semibold shadow-xs flex items-center gap-3 flex-wrap justify-center">
              <span>Showing demo sample memories and quests.</span>
              <button
                type="button"
                onClick={() => void clearSampleData()}
                className="font-friendly text-xs font-bold underline hover:opacity-80 cursor-pointer"
              >
                Clear sample data
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Transparent S-Curved Em-Dash Track & Tactile Circular Medallions over the Living Backdrop */}
      <main className="flex-1 px-4 sm:px-8 pt-2 pb-40 lg:pb-16">
        {startQuestIndex > 0 && (
          <div className="max-w-4xl mx-auto mb-3 flex justify-center">
            <button
              type="button"
              onClick={() => setShowEarlierChapters((prev) => !prev)}
              className="min-h-[40px] px-4 py-1.5 rounded-2xl bg-[#FAF7F0]/90 dark:bg-[#1E1B4B]/88 backdrop-blur-md border border-[#14746F]/45 dark:border-[#F4CE54]/40 text-[#1E325C] dark:text-[#F8FAFC] font-friendly text-xs font-bold shadow-xs inline-flex items-center gap-2 hover:opacity-95 cursor-pointer transition-opacity"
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
                        <span className="px-4 py-1.5 rounded-2xl bg-[#FAF7F0]/92 dark:bg-[#1E1B4B]/90 backdrop-blur-md border border-[#14746F]/60 dark:border-[#F4CE54]/50 text-[#1E325C] dark:text-[#F8FAFC] font-friendly text-xs font-bold shadow-sm text-center">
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
                                <span className="font-friendly text-sm font-bold tabular-nums leading-none">
                                  {sqIdx + 1}
                                </span>
                              )}
                            </div>

                            <div className="max-w-[185px] sm:max-w-[235px] px-3 py-1.5 rounded-xl bg-[#FFFDF8]/92 dark:bg-[#1E1B4B]/88 backdrop-blur-sm border border-[#CBD5E1]/85 dark:border-white/15 shadow-xs">
                              <p className="font-friendly text-xs font-bold text-[#1E325C] dark:text-[#F8FAFC] leading-snug">
                                {sq.title}
                              </p>
                              <p className="font-friendly text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] leading-tight mt-0.5">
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
                                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#1E325C] text-[#FFFDF8] border-2 border-[#FFFDF8] font-friendly text-xs font-bold flex items-center justify-center tabular-nums">
                                    {questEntries.length}
                                  </span>
                                )}
                              </div>

                              <div className="max-w-[215px] sm:max-w-[265px] px-3 py-1.5 rounded-xl bg-[#FFFDF8]/94 dark:bg-[#1E1B4B]/90 backdrop-blur-sm border border-[#E85D75]/45 dark:border-[#FDA4AF]/30 shadow-xs flex items-center gap-2">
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
                    <div className={`flex ${rowAlignClass} py-1`}>
                      <button
                        type="button"
                        onClick={() => setSelectedQuest(quest)}
                        className="medallion-tappable group relative flex flex-col items-center gap-2 text-center cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2DD4BF]/60 medallion-squircle"
                      >
                        {isCurrent && (
                          <div className="pin-gentle-float px-3.5 py-1 rounded-2xl bg-[#1E325C] text-[#FFFDF8] font-friendly text-xs font-semibold shadow-sm flex items-center gap-1.5 border border-[#FFFDF8]/30">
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
                          className={`px-3.5 py-1.5 rounded-2xl font-friendly text-xs font-semibold shadow-sm whitespace-nowrap backdrop-blur-sm ${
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
