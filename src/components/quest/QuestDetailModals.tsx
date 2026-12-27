import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Heart, Mic, X } from 'lucide-react';
import { PERMANENT_DENTAL_PHASES } from '../../data/milestones';
import { triggerHaptic } from '../../lib/haptics';
import { APP_IMAGES } from '../../lib/images';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import {
  isMilestoneCompleted,
  type FamilyProfile,
  type JournalEntry,
  type MilestoneDefinition,
  type MilestoneProgress,
  type SideQuest,
  type VerificationStatus,
} from '../../types/log';
import { CollapsibleMomentsList } from '../CollapsibleMomentsList';
import { MilestoneMedallionIcon } from '../MilestoneMedallionIcon';

const TeethArchTracker = lazy(() =>
  import('../TeethArchTracker').then((m) => ({ default: m.TeethArchTracker })),
);

type QuestState = 'past' | 'current' | 'upcoming';

interface QuestDetailModalsProps {
  selectedQuest: MilestoneDefinition | null;
  selectedSubQuest: { quest: MilestoneDefinition; sideQuest: SideQuest } | null;
  onSelectQuest: (quest: MilestoneDefinition | null) => void;
  onSelectSubQuest: (sub: { quest: MilestoneDefinition; sideQuest: SideQuest } | null) => void;
  profile: FamilyProfile;
  progressMap: Record<string, MilestoneProgress>;
  activeQuestId: string;
  momentsByQuestId: Record<string, JournalEntry[]>;
  allLoggedTeethIds: string[];
  shortLabels: Record<string, string>;
  getQuestState: (quest: MilestoneDefinition) => QuestState;
  removeEntry: (id: string) => Promise<void>;
  toggleSideQuest: (questId: string, sideQuestId: string) => Promise<void>;
  toggleTooth: (questId: string, toothId: string, status?: VerificationStatus) => Promise<void>;
  markQuestAchieved: (questId: string, status?: VerificationStatus, reason?: string) => Promise<void>;
  openCaptureForQuest: (questId: string, title: string) => void;
}

export const QuestDetailModals: React.FC<QuestDetailModalsProps> = ({
  selectedQuest,
  selectedSubQuest,
  onSelectQuest,
  onSelectSubQuest,
  profile,
  progressMap,
  activeQuestId,
  momentsByQuestId,
  allLoggedTeethIds,
  shortLabels,
  getQuestState,
  removeEntry,
  toggleSideQuest,
  toggleTooth,
  markQuestAchieved,
  openCaptureForQuest,
}) => {
  const [sheetSections, setSheetSections] = useState<{
    moments: boolean;
    sideQuests: boolean;
    dental: boolean;
  }>({ moments: true, sideQuests: true, dental: false });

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
      onSelectQuest(null);
      setDragY(0);
      setIsDraggingSheet(false);
      setIsDismissingSheet(false);
      setSheetEntered(false);
    }, 220);
  }, [onSelectQuest]);

  const questDialogRef = useDialogFocus<HTMLDivElement>(Boolean(selectedQuest), dismissSheet);
  const subQuestDialogRef = useDialogFocus<HTMLDivElement>(
    Boolean(selectedSubQuest),
    () => onSelectSubQuest(null),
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
        if (selectedSubQuest) onSelectSubQuest(null);
        else dismissSheet();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissSheet, onSelectSubQuest, selectedQuest, selectedSubQuest]);

  return (
    <>
      {/* Quest Detail Sheet / Interruptible 1:1 Drag-to-Dismiss Modal */}
      {selectedQuest && (
        <div
          role="presentation"
          className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 md:bg-ink-black/[0.02] md:backdrop-blur-md p-0 sm:p-4 transition-opacity duration-200 focus:outline-none ${
            isDismissingSheet ? 'opacity-0' : 'opacity-100'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) dismissSheet();
          }}
        >
          <div
            ref={(el) => {
              sheetRef.current = el;
              questDialogRef.current = el;
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="quest-detail-title"
            onAnimationEnd={() => setSheetEntered(true)}
            className={`${
              !sheetEntered && !isDraggingSheet && dragY === 0 && !isDismissingSheet
                ? 'animate-sheet-enter '
                : ''
            }w-full max-w-2xl max-h-[88dvh] overscroll-contain overflow-y-auto rounded-t-[28px] sm:rounded-3xl bg-cream-card md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-xl md:backdrop-saturate-150 border border-outline-variant/80 md:border-white/35 dark:md:border-white/15 shadow-[0_24px_60px_rgba(20,30,60,0.14),inset_0_1px_0_rgba(255,255,255,0.45)] p-5 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-5`}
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
                        <span className="px-1.5 py-0.5 rounded-md bg-sun-gold-light/90 border border-sun-gold/50 text-on-sun-gold text-xs font-bold">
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
                  className="min-w-[44px] min-h-[44px] rounded-full bg-surface-low md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-md border border-outline-variant/70 md:border-white/35 dark:md:border-white/15 text-ink-black flex items-center justify-center hover:bg-surface-container md:hover:bg-white/20 dark:hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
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
              <div className="rounded-2xl bg-sun-gold-light/90 md:bg-sun-gold-light/[0.02] dark:bg-[#1E1B4B] dark:md:bg-sun-gold/[0.02] md:backdrop-blur-md border border-sun-gold/35 p-4">
                <p className="font-friendly text-xs font-extrabold text-ink-black">
                  Upcoming Quest Teaser
                </p>
                <p className="font-friendly text-xs text-ink-black mt-1 leading-relaxed">
                  {selectedQuest.upcomingTeaser}
                </p>
              </div>
              <div
                className={`rounded-2xl border md:backdrop-blur-md p-4 flex items-center gap-3 ${
                  isMilestoneCompleted(progressMap[selectedQuest.id])
                    ? 'bg-meadow-light/80 md:bg-meadow-light/[0.02] dark:bg-meadow-green/20 dark:md:bg-meadow-green/[0.02] border-meadow-green/35'
                    : 'bg-surface-low md:bg-white/[0.02] dark:md:bg-white/[0.02] border-outline-variant/70 md:border-white/35 dark:md:border-white/15'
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
                  <p className="font-friendly text-xs font-extrabold text-ink-black">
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
                <div className="rounded-2xl border border-outline-variant/70 md:border-white/35 dark:md:border-white/15 bg-surface-low md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-md overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setSheetSections((prev) => ({ ...prev, moments: !prev.moments }))
                    }
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/15 dark:hover:bg-white/8 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Heart className={`w-4 h-4 shrink-0 text-coral-joy ${questEntries.length > 0 ? 'fill-current' : ''}`} />
                      <span className="font-friendly text-sm font-bold text-ink-black">
                        Your Moments ({questEntries.length})
                      </span>
                    </div>
                    <span className="text-on-surface-variant shrink-0">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && questEntries.length > 0 && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-white/25 dark:border-white/12">
                      <CollapsibleMomentsList
                        entries={questEntries}
                        onRemoveEntry={removeEntry}
                        onRecordMoment={() => {
                          const q = selectedQuest;
                          onSelectQuest(null);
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
                <div className="rounded-2xl border border-outline-variant/70 md:border-white/35 dark:md:border-white/15 bg-surface-low md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-md overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setSheetSections((prev) => ({ ...prev, sideQuests: !prev.sideQuests }))
                    }
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/15 dark:hover:bg-white/8 transition-colors cursor-pointer"
                  >
                    <span className="font-friendly text-sm font-bold text-ink-black">
                      Side Quests ({doneCount}/{selectedQuest.sideQuests.length})
                    </span>
                    <span className="text-on-surface-variant shrink-0">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-white/25 dark:border-white/12 flex flex-col gap-2">
                      {selectedQuest.sideQuests.map((sq) => {
                        const done = completedSubIds.includes(sq.id);
                        return (
                          <button
                            key={sq.id}
                            type="button"
                            onClick={() => void toggleSideQuest(selectedQuest.id, sq.id)}
                            className={`w-full text-left rounded-xl border md:backdrop-blur-sm p-3 flex items-start gap-3 transition-colors cursor-pointer ${
                              done
                                ? 'bg-meadow-light/80 md:bg-meadow-light/[0.02] dark:bg-meadow-green/20 dark:md:bg-meadow-green/[0.02] border-meadow-green/40'
                                : 'bg-cream-card md:bg-white/[0.02] dark:md:bg-white/[0.02] border-outline-variant/70 md:border-white/30 dark:md:border-white/15 hover:bg-surface-container md:hover:bg-white/18 dark:hover:bg-white/10'
                            }`}
                          >
                            <CheckCircle2
                              className={`w-5 h-5 shrink-0 mt-0.5 ${
                                done ? 'text-meadow-green' : 'text-outline-variant'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                                <span className="font-friendly text-sm font-semibold text-ink-black">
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
              <div className="rounded-2xl bg-surface-low md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-md border border-outline-variant/70 md:border-white/35 dark:md:border-white/15 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={sheetSections.dental}
                  onClick={() =>
                    setSheetSections((prev) => ({ ...prev, dental: !prev.dental }))
                  }
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/15 dark:hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-friendly text-sm font-bold text-ink-black">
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
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-white/25 dark:border-white/12 flex flex-col gap-2">
                    {PERMANENT_DENTAL_PHASES.map((phase) => (
                      <div
                        key={phase.ageLabel}
                        className="rounded-xl bg-cream-card md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-sm border border-outline-variant/70 md:border-white/30 dark:md:border-white/15 px-3.5 py-2.5 flex flex-col gap-0.5"
                      >
                        <div className="flex items-baseline justify-between gap-2 flex-wrap">
                          <span className="font-friendly text-xs font-bold text-ink-black">
                            {phase.ageLabel} · {phase.title}
                          </span>
                          <span className="font-friendly text-xs font-semibold text-on-surface-variant tabular-nums">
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
                  onSelectQuest(null);
                  openCaptureForQuest(q.id, q.title);
                }}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-coral-joy text-on-coral-joy font-friendly text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                <Mic className="w-4 h-4" />
                <span>Log with Jaya</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Milestone Quick Detail Modal */}
      {selectedSubQuest && (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 md:bg-ink-black/[0.02] md:backdrop-blur-md p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onSelectSubQuest(null);
          }}
        >
          <div
            ref={subQuestDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sub-quest-title"
            className="animate-sheet-enter w-full max-w-md rounded-t-[28px] sm:rounded-3xl bg-cream-card md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-xl md:backdrop-saturate-150 border border-outline-variant/80 md:border-white/35 dark:md:border-white/15 shadow-[0_24px_60px_rgba(20,30,60,0.14),inset_0_1px_0_rgba(255,255,255,0.45)] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-4 focus:outline-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-friendly text-xs font-semibold text-on-surface-variant">
                  Act {selectedSubQuest.quest.actNumber} · Step toward {shortLabels[selectedSubQuest.quest.id] ?? selectedSubQuest.quest.title}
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
                onClick={() => onSelectSubQuest(null)}
                aria-label="Close sub-milestone details"
                className="min-w-[44px] min-h-[44px] rounded-full bg-surface-low md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-md border border-outline-variant/70 md:border-white/35 dark:md:border-white/15 text-ink-black flex items-center justify-center hover:bg-surface-container md:hover:bg-white/20 dark:hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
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
                      className={`flex-1 min-h-[48px] px-4 rounded-xl font-friendly text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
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
                        onSelectSubQuest(null);
                        openCaptureForQuest(quest.id, `${quest.title}: ${sideQuest.title}`);
                      }}
                      className="flex-1 min-h-[48px] px-4 rounded-xl bg-coral-joy text-on-coral-joy font-friendly text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer whitespace-nowrap"
                    >
                      <Mic className="w-4 h-4 shrink-0" />
                      <span>Log with Jaya</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const q = selectedSubQuest.quest;
                      onSelectSubQuest(null);
                      onSelectQuest(q);
                    }}
                    className="min-h-[44px] w-full px-4 rounded-xl bg-surface-low md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-md border border-outline-variant/70 md:border-white/35 dark:md:border-white/15 font-friendly text-xs font-semibold text-ink-black hover:bg-surface-container md:hover:bg-white/20 dark:hover:bg-white/10 cursor-pointer transition-colors"
                  >
                    Open Full Milestone ({shortLabels[selectedSubQuest.quest.id] ?? selectedSubQuest.quest.title})
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
};
