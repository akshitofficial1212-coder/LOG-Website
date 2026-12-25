import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, Clock, MapPin, Mic, Star, X } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG } from '../data/milestones';
import { calculateAgeMonths, formatChildAge } from '../lib/guardrails';
import { triggerHaptic } from '../lib/haptics';
import type { MilestoneDefinition } from '../types/log';
import { MilestoneMedallionIcon } from './MilestoneMedallionIcon';
import { TeethArchTracker } from './TeethArchTracker';

type QuestState = 'past' | 'current' | 'upcoming';

interface ShortMeta {
  shortLabel: string;
  ageChip: string;
  align: 'left' | 'right' | 'center';
  isBoss?: boolean;
  bannerBefore?: string;
}

const NODE_META: Record<string, ShortMeta> = {
  'q-1-1': { shortLabel: 'Social Smile', ageChip: '6–8w', align: 'right' },
  'q-2-1': { shortLabel: 'Cooing & Belly Laughs', ageChip: '3–4m', align: 'left' },
  'q-2-2': { shortLabel: 'Rolling & Mirror Buddy', ageChip: '5–6m', align: 'right' },
  'q-3-1': {
    shortLabel: 'Teething Chain',
    ageChip: '6–16m',
    align: 'left',
    bannerBefore: 'Act 3: Teething, Babbling & First Steps (6–16m)',
  },
  'q-3-2': { shortLabel: 'First Word Milestone', ageChip: '9–12m', align: 'right', isBoss: true },
  'q-3-3': { shortLabel: 'First Solo Steps', ageChip: '10–14m', align: 'left' },
  'q-4-1': {
    shortLabel: 'Molars, Canines & Words',
    ageChip: '13–23m',
    align: 'right',
    bannerBefore: 'Acts 4 & 5: Sense of Self (13–36m)',
  },
  'q-4-2': { shortLabel: 'Mirror Moment', ageChip: '18–24m', align: 'left', isBoss: true },
  'q-5-1': { shortLabel: 'Full 20 Teeth & Identity', ageChip: '24–36m', align: 'center', isBoss: true },
};

const TEETHING_PILLS = [
  { label: 'Tooth #1', ids: ['t-1'] },
  { label: 'Tooth #2', ids: ['t-2'] },
  { label: 'Teeth #3–4', ids: ['t-3', 't-4'] },
  { label: 'Teeth #5–8', ids: ['t-5', 't-6', 't-7', 't-8'] },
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
    const p0 = points[i];
    const p1 = points[i + 1];
    const dy = p1.y - p0.y;
    const c1y = p0.y + dy * 0.52;
    const c2y = p1.y - dy * 0.52;
    // Slight outward bow creates an organic storybook S-curve between medallions
    const bow = i % 2 === 0 ? 46 : -46;
    const c1x = p0.x + (p1.x - p0.x) * 0.12 + bow * 0.35;
    const c2x = p1.x - (p1.x - p0.x) * 0.12 - bow * 0.15;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export const QuestMapScreen: React.FC = () => {
  const {
    profile,
    progressMap,
    openCaptureForQuest,
    toggleSideQuest,
    toggleTooth,
    markQuestAchieved,
  } = useLog();

  const [selectedQuest, setSelectedQuest] = useState<MilestoneDefinition | null>(null);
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

  const [trackGeo, setTrackGeo] = useState<TrackGeometry>({
    width: 0,
    height: 0,
    fullPath: '',
    goldPath: '',
  });

  useEffect(() => {
    setSheetEntered(false);
    setDragY(0);
    setIsDraggingSheet(false);
    setIsDismissingSheet(false);
  }, [selectedQuest?.id]);

  const dismissSheet = useCallback(() => {
    setIsDismissingSheet(true);
    window.setTimeout(() => {
      setSelectedQuest(null);
      setDragY(0);
      setIsDraggingSheet(false);
      setIsDismissingSheet(false);
      setSheetEntered(false);
    }, 220);
  }, []);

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
    if (!selectedQuest) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissSheet();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissSheet, selectedQuest]);

  const babyAgeMonths = useMemo(() => calculateAgeMonths(profile.dob), [profile.dob]);
  const babyAgeLabel = useMemo(() => formatChildAge(profile.dob), [profile.dob]);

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

  // Single clear active milestone medallion so butterflies know where to perch
  const activeQuestId = useMemo(() => {
    const unachieved = MILESTONE_CATALOG.filter((q) => !progressMap[q.id]);
    if (unachieved.length === 0) return MILESTONE_CATALOG[MILESTONE_CATALOG.length - 1].id;
    if (babyAgeMonths !== null) {
      const windowMatch = unachieved.find((q) => babyAgeMonths <= q.plausibleWindowMonths[1] + 1);
      if (windowMatch) return windowMatch.id;
    }
    return unachieved[0].id;
  }, [babyAgeMonths, progressMap]);

  const getQuestState = useCallback(
    (quest: MilestoneDefinition): QuestState => {
      if (progressMap[quest.id]) return 'past';
      if (quest.id === activeQuestId) return 'current';
      return 'upcoming';
    },
    [activeQuestId, progressMap]
  );

  // Measure actual medallion circle centers to keep the em-dash SVG track pixel-aligned at every viewport
  const recomputeTrack = useCallback(() => {
    const wrap = trackWrapRef.current;
    if (!wrap) return;
    const wrapRect = wrap.getBoundingClientRect();
    const pts: Array<{ id: string; x: number; y: number }> = [];

    for (const q of MILESTONE_CATALOG) {
      const el = circleRefs.current[q.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      pts.push({
        id: q.id,
        x: r.left - wrapRect.left + r.width / 2,
        y: r.top - wrapRect.top + r.height / 2,
      });
    }

    if (pts.length < 2) return;

    // Gold path extends through the active node (or furthest completed node)
    let goldEndIdx = 0;
    pts.forEach((pt, idx) => {
      if (progressMap[pt.id] || pt.id === activeQuestId) {
        goldEndIdx = Math.max(goldEndIdx, idx);
      }
    });

    setTrackGeo({
      width: Math.max(1, wrapRect.width),
      height: Math.max(1, wrapRect.height),
      fullPath: buildSmoothSCurve(pts),
      goldPath: goldEndIdx > 0 ? buildSmoothSCurve(pts.slice(0, goldEndIdx + 1)) : '',
    });
  }, [activeQuestId, progressMap]);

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
      ? `Baby, ${babyAgeLabel}`
      : 'You are here';

  return (
    <div className="flex-1 flex flex-col min-h-[100dvh]">
      {/* Open top sky showcase matching user layout preference */}
      <header className="px-4 sm:px-8 pt-6 pb-2" aria-hidden="true">
        <div className="max-w-4xl mx-auto h-20 sm:h-28" />
      </header>

      {/* Transparent S-Curved Em-Dash Track & Tactile Circular Medallions over the Living Backdrop */}
      <main className="flex-1 px-4 sm:px-8 pt-2 pb-28 lg:pb-16">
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

          {/* Alternating Tactile Circular Medallions */}
          <div className="relative z-10 flex flex-col gap-10 sm:gap-12 py-4">
            {MILESTONE_CATALOG.map((quest) => {
              const meta = NODE_META[quest.id] ?? {
                shortLabel: quest.title,
                ageChip: quest.avgWindowLabel,
                align: 'center',
              };
              const state = getQuestState(quest);
              const isPast = state === 'past';
              const isCurrent = state === 'current';
              const isBoss = Boolean(meta.isBoss);
              const isTeethingMain = quest.id === 'q-3-1';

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
                  : isBoss
                    ? 'w-20 h-20 sm:w-[86px] sm:h-[86px] bg-[#FAF7F0] border-4 border-[#F4CE54] medallion-boss-upcoming'
                    : 'w-20 h-20 sm:w-[84px] sm:h-[84px] bg-[#FAF7F0] border-4 border-[#FFFDF8] medallion-locked';

              return (
                <React.Fragment key={quest.id}>
                  {/* Minimal Centered Act Pill Divider (matching HTML reference) */}
                  {meta.bannerBefore && (
                    <div className="flex justify-center py-2">
                      <span className="px-4 py-1.5 rounded-2xl bg-[#FAF7F0]/92 dark:bg-[#1E1B4B]/90 backdrop-blur-md border border-[#14746F]/60 dark:border-[#F4CE54]/50 text-[#1E325C] dark:text-[#F8FAFC] font-playful text-xs font-bold shadow-sm text-center">
                        {meta.bannerBefore}
                      </span>
                    </div>
                  )}

                  {isTeethingMain ? (
                    <div className="flex flex-col md:flex-row items-center justify-start pl-4 sm:pl-10 md:pl-16 gap-4 sm:gap-5">
                      <button
                        type="button"
                        onClick={() => setSelectedQuest(quest)}
                        className="medallion-tappable group relative flex flex-col items-center gap-2 text-center shrink-0 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2DD4BF]/60 medallion-squircle"
                      >
                        {isCurrent && (
                          <div className="pin-gentle-float px-3 py-1 rounded-2xl bg-[#1E325C] text-[#FFFDF8] font-playful text-xs font-semibold shadow-sm flex items-center gap-1.5 border border-[#FFFDF8]/30">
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
                          <span
                            className={`absolute -top-1.5 -right-1.5 px-1.5 py-0.5 min-w-[28px] rounded-xl border-2 border-[#FFFDF8] font-playful text-xs font-bold leading-tight shadow-xs ${
                              isPast || frontTeethLoggedCount > 0
                                ? 'bg-[#14746F] text-[#FFFDF8]'
                                : 'bg-[#1E325C] text-[#FFFDF8]'
                            }`}
                          >
                            {frontTeethLoggedCount}/8
                          </span>
                        </div>
                        <span
                          className={`px-3.5 py-1.5 rounded-2xl font-playful text-xs font-semibold shadow-sm whitespace-nowrap backdrop-blur-sm ${
                            isCurrent
                              ? 'bg-[#14746F] text-[#FFFDF8] border border-[#FFFDF8]/40'
                              : isPast
                                ? 'bg-[#FAF7F0]/95 text-[#1E325C] border border-[#D99B26]'
                                : 'bg-[#FFFDF8]/92 text-[#334155] border border-[#CBD5E1]'
                          }`}
                        >
                          {meta.shortLabel} ({meta.ageChip})
                        </span>
                      </button>

                      {/* Branching Teething Side-Quest Chips */}
                      <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 bg-[#FAF7F0]/86 dark:bg-[#1F1E2A]/84 backdrop-blur-md border border-[#CBD5E1]/90 dark:border-[#FFFDF8]/20 rounded-2xl p-2.5 shadow-sm max-w-xs sm:max-w-sm">
                        {TEETHING_PILLS.map((pill) => {
                          const unlocked = pill.ids.some((id) => allLoggedTeethIds.includes(id));
                          return (
                            <button
                              key={pill.label}
                              type="button"
                              onClick={() => setSelectedQuest(quest)}
                              className={`chip-tactile px-3.5 py-2 rounded-2xl border-2 font-friendly text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                unlocked
                                  ? 'bg-[#F4CE54] border-[#D99B26] text-[#1E325C] shadow-xs'
                                  : 'bg-[#FFFDF8]/92 dark:bg-surface-low text-[#475569] dark:text-on-surface-variant border-dashed border-[#94A3B8]/80'
                              }`}
                            >
                              {unlocked ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#14746F]" strokeWidth={2.5} />
                              ) : (
                                <Clock className="w-3.5 h-3.5 opacity-75" />
                              )}
                              <span>{pill.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className={`flex ${rowAlignClass}`}>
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
                          {isPast ? (
                            <span className="absolute -top-1.5 -right-1.5 w-7 h-7 rounded-xl bg-[#14746F] text-[#FFFDF8] border-2 border-[#FFFDF8] flex items-center justify-center shadow-xs">
                              <Check className="w-4 h-4" strokeWidth={3} />
                            </span>
                          ) : !isCurrent ? (
                            <span
                              className={`absolute -top-1.5 -right-1.5 w-7 h-7 rounded-xl border-2 border-[#FFFDF8] flex items-center justify-center shadow-xs ${
                                isBoss
                                  ? 'bg-[#F4CE54] text-[#1E325C]'
                                  : 'bg-[#FFFDF8] text-[#475569]'
                              }`}
                              aria-label={isBoss ? 'Big leap milestone' : 'Upcoming milestone'}
                            >
                              {isBoss ? (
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
                                : isBoss
                                  ? 'bg-[#FFFDF8]/95 text-[#1E325C] border border-[#D99B26]'
                                  : 'bg-[#FFFDF8]/92 text-[#334155] border border-[#CBD5E1]'
                          }`}
                        >
                          {meta.shortLabel} ({meta.ageChip})
                        </span>
                      </button>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </main>

      {/* Quest Detail Sheet / Interruptible 1:1 Drag-to-Dismiss Modal */}
      {selectedQuest && (
        <div
          className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/45 backdrop-blur-[2px] p-0 sm:p-4 transition-opacity duration-200 ${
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
                      progressMap[selectedQuest.id]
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
                    <p className="font-friendly text-xs font-semibold text-on-surface-variant">
                      Act {selectedQuest.actNumber}, Quest {selectedQuest.code} (Avg {selectedQuest.avgWindowLabel})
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
                  progressMap[selectedQuest.id]
                    ? 'bg-meadow-light border-meadow-green/40'
                    : 'bg-surface-low border-outline-variant opacity-80'
                }`}
              >
                {progressMap[selectedQuest.id] && (
                  <img
                    src="/src/assets/images/celebration_fox_trophy_1798099824615.jpg"
                    alt="Milestone unlocked illustration"
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border border-meadow-green/30"
                  />
                )}
                <div className="min-w-0">
                  <p
                    className={`font-playful text-xs font-bold ${
                      progressMap[selectedQuest.id] ? 'text-meadow-green' : 'text-on-surface-variant'
                    }`}
                  >
                    {progressMap[selectedQuest.id] ? 'Unlocked Reward Fact' : 'Reward Fact (Log to unlock)'}
                  </p>
                  <p className="font-friendly text-xs text-ink-black mt-1 leading-relaxed">
                    {progressMap[selectedQuest.id]
                      ? selectedQuest.unlockedRewardFact
                      : 'Record this milestone with Jaya or mark it complete to reveal the science reward fact.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Side Quests Checklist */}
            <div className="flex flex-col gap-2">
              <h3 className="font-playful text-sm font-bold text-ink-black">Side Quests</h3>
              {selectedQuest.sideQuests.map((sq) => {
                const done = Boolean(progressMap[selectedQuest.id]?.completedSideQuestIds?.includes(sq.id));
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

            {/* ADA Teeth Progression Arch on Dental Quests */}
            {selectedQuest.isDentalQuest && (
              <TeethArchTracker
                dob={profile.dob}
                loggedToothIds={allLoggedTeethIds}
                onToggleTooth={(qId, toothId, status) => void toggleTooth(qId, toothId, status)}
              />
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

              {!progressMap[selectedQuest.id] && (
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
    </div>
  );
};
