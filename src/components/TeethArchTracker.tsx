import React, { useState } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { TEETH_CATALOG } from '../data/milestones';
import { evaluateToothToggle } from '../lib/guardrails';
import type { ToothDefinition, VerificationIssue, VerificationStatus } from '../types/log';

interface TeethArchTrackerProps {
  dob: string;
  loggedToothIds: string[];
  onToggleTooth: (questId: string, toothId: string, status?: VerificationStatus) => void;
}

export const TeethArchTracker: React.FC<TeethArchTrackerProps> = ({
  dob,
  loggedToothIds,
  onToggleTooth,
}) => {
  const [pendingTooth, setPendingTooth] = useState<{
    tooth: ToothDefinition;
    issue: VerificationIssue;
  } | null>(null);

  const loggedSet = new Set(loggedToothIds);
  const upperTeeth = TEETH_CATALOG.filter((t) => t.arch === 'upper').sort((a, b) => a.slotIndex - b.slotIndex);
  const lowerTeeth = TEETH_CATALOG.filter((t) => t.arch === 'lower').sort((a, b) => a.slotIndex - b.slotIndex);

  const handlePressTooth = (tooth: ToothDefinition) => {
    if (loggedSet.has(tooth.id)) {
      onToggleTooth(tooth.questId, tooth.id);
      setPendingTooth(null);
      return;
    }
    const issue = evaluateToothToggle(tooth, dob, loggedSet);
    if (issue) {
      setPendingTooth({ tooth, issue });
      return;
    }
    onToggleTooth(tooth.questId, tooth.id, 'verified');
  };

  const renderArchRow = (teeth: ToothDefinition[], label: string) => (
    <div className="flex flex-col gap-1.5">
      <span className="font-friendly text-xs font-bold text-on-surface-variant">{label}</span>
      <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
        {teeth.map((tooth) => {
          const logged = loggedSet.has(tooth.id);
          return (
            <button
              key={tooth.id}
              type="button"
              onClick={() => handlePressTooth(tooth)}
              title={`${tooth.label} (Avg ${tooth.avgMonths[0]}–${tooth.avgMonths[1]}m)`}
              aria-label={`${tooth.label}${logged ? ' logged' : ''}`}
              className={`min-h-[44px] sm:min-h-[46px] flex flex-col items-center justify-center border text-xs font-friendly font-bold tabular-nums transition-colors duration-150 cursor-pointer ${
                tooth.arch === 'upper' ? 'rounded-t-md rounded-b-xl' : 'rounded-t-xl rounded-b-md'
              } ${
                logged
                  ? 'bg-meadow-green border-meadow-green text-on-meadow-green shadow-xs'
                  : 'bg-cream-card border-outline-variant text-ink-black'
              }`}
            >
              <span>{tooth.number}</span>
              {logged && <Check className="w-3 h-3 -mt-0.5" strokeWidth={2.8} />}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="rounded-2xl bg-cream-card md:bg-white/[0.02] dark:md:bg-white/[0.02] md:backdrop-blur-md border border-outline-variant/70 md:border-white/35 dark:md:border-white/15 p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-friendly text-base font-bold text-ink-black">
          Baby Teeth Tracker (#1–#20)
        </span>
        <span className="font-friendly text-xs font-semibold text-on-surface-variant tabular-nums">
          {loggedToothIds.length} of 20 logged
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {renderArchRow(upperTeeth, 'Upper arch (tap a tooth number to log)')}
        {renderArchRow(lowerTeeth, 'Lower arch (Teeth #1–#2 usually arrive first)')}
      </div>

      {pendingTooth && (
        <div className="animate-pop-in rounded-xl bg-sun-gold-light border border-sun-gold p-3.5 flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-on-sun-gold shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-friendly text-xs font-bold text-on-sun-gold">
                {pendingTooth.issue.headline}
              </p>
              <p className="font-friendly text-xs text-on-sun-gold/90 leading-relaxed">
                {pendingTooth.issue.question}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 justify-end flex-wrap">
            <button
              type="button"
              onClick={() => setPendingTooth(null)}
              className="min-h-[44px] px-3.5 rounded-xl bg-cream-card border border-outline-variant font-friendly text-xs font-semibold text-ink-black cursor-pointer"
            >
              Keep Unchecked
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleTooth(pendingTooth.tooth.questId, pendingTooth.tooth.id, 'overridden');
                setPendingTooth(null);
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-coral-joy text-on-coral-joy font-friendly text-xs font-semibold cursor-pointer"
            >
              Log as Early Bloomer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
