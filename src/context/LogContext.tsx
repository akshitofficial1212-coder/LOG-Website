import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getMilestoneById } from '../data/milestones';
import { calculateAgeMonths } from '../lib/guardrails';
import { checkSarvamStatus } from '../lib/sarvam';
import { getIstThemeInfo, type AppThemeMode, type IstThemeInfo } from '../lib/istTheme';
import { triggerHaptic } from '../lib/haptics';
import {
  clearAllLogData,
  deleteJournalEntry,
  exportLogSummaryJson,
  getAllEntries,
  getAllMilestoneProgress,
  getAvailableYears,
  loadFamilyProfile,
  saveFamilyProfile,
  saveJournalEntry,
  saveMilestoneProgress,
} from '../lib/storage';
import type {
  AppScreen,
  EntryFormat,
  FamilyProfile,
  JournalEntry,
  MediaKind,
  MilestoneProgress,
  ToastMessage,
  VerificationStatus,
} from '../types/log';

interface LogContextValue {
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  profile: FamilyProfile;
  entries: JournalEntry[];
  progressMap: Record<string, MilestoneProgress>;
  availableYears: number[];
  sarvamConfigured: boolean;
  pendingQuestLog: { questId: string; title: string } | null;
  clearPendingQuestLog: () => void;
  openCaptureForQuest: (questId: string, title: string) => void;
  updateProfile: (next: Partial<FamilyProfile> & { completeSetup?: boolean }) => void;
  commitEntry: (input: {
    format: EntryFormat;
    transcript: string;
    audioBlob?: Blob;
    mediaBlobs: Blob[];
    mediaTypes: MediaKind[];
    milestoneId?: string;
    verificationStatus: VerificationStatus;
    verificationReason?: string;
    createdAt?: string;
  }) => Promise<JournalEntry>;
  removeEntry: (id: string) => Promise<void>;
  toggleSideQuest: (questId: string, sideQuestId: string) => Promise<void>;
  toggleTooth: (questId: string, toothId: string, status?: VerificationStatus) => Promise<void>;
  markQuestAchieved: (questId: string, status?: VerificationStatus, reason?: string) => Promise<void>;
  exportSummaryJson: () => string;
  resetAllLocalData: () => Promise<void>;
  theme: AppThemeMode;
  istInfo: IstThemeInfo;
  hasSeenIstGreeting: boolean;
  markIstGreetingSeen: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const LogContext = createContext<LogContextValue | null>(null);

export const LogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<AppScreen>('splash');
  const [profile, setProfile] = useState<FamilyProfile>(() => loadFamilyProfile());
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, MilestoneProgress>>({});
  const progressMapRef = useRef<Record<string, MilestoneProgress>>({});
  const [sarvamConfigured, setSarvamConfigured] = useState(false);
  const [pendingQuestLog, setPendingQuestLog] = useState<{ questId: string; title: string } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [istInfo, setIstInfo] = useState<IstThemeInfo>(() => getIstThemeInfo());
  const [hasSeenIstGreeting, setHasSeenIstGreeting] = useState(false);
  const theme = istInfo.theme;

  useEffect(() => {
    progressMapRef.current = progressMap;
  }, [progressMap]);

  // Automatically sync theme with IST every minute (and whenever tab regains focus)
  useEffect(() => {
    const syncIst = () => {
      const next = getIstThemeInfo();
      setIstInfo((prev) =>
        prev.period === next.period && prev.timeLabel === next.timeLabel ? prev : next
      );
    };
    const interval = window.setInterval(syncIst, 60_000);
    window.addEventListener('visibilitychange', syncIst);
    window.addEventListener('focus', syncIst);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('visibilitychange', syncIst);
      window.removeEventListener('focus', syncIst);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark' || theme === 'starry');
    document.documentElement.classList.toggle('starry-mode', theme === 'starry');
  }, [theme]);

  useEffect(() => {
    void Promise.all([getAllEntries(), getAllMilestoneProgress()])
      .then(([loadedEntries, loadedProgress]) => {
        setEntries(loadedEntries);
        progressMapRef.current = loadedProgress;
        setProgressMap(loadedProgress);
      })
      .catch(() => {
        // IndexedDB unavailable or empty
      });
    void checkSarvamStatus().then(setSarvamConfigured);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const markIstGreetingSeen = useCallback(() => {
    setHasSeenIstGreeting(true);
  }, []);

  const updateProfile = useCallback(
    (next: Partial<FamilyProfile> & { completeSetup?: boolean }) => {
      setProfile((prev) => {
        const updated: FamilyProfile = {
          ...prev,
          ...next,
          primaryParentName:
            next.primaryParentName ??
            next.motherName ??
            next.fatherName ??
            prev.primaryParentName,
          hasCompletedProfileSetup: next.completeSetup ? true : prev.hasCompletedProfileSetup,
        };
        saveFamilyProfile(updated);
        return updated;
      });
      if (next.completeSetup) {
        setScreen('quests');
        const label = next.childName?.trim() || 'your family';
        pushToast({
          title: `Welcome, ${label}!`,
          subtitle: 'Quest Map, Jaya Capture, and Yearly Passport are ready locally.',
          tone: 'meadow',
        });
      }
    },
    [pushToast],
  );

  const openCaptureForQuest = useCallback((questId: string, title: string) => {
    setPendingQuestLog({ questId, title });
    setScreen('capture');
  }, []);

  const clearPendingQuestLog = useCallback(() => {
    setPendingQuestLog(null);
  }, []);

  const markQuestAchieved = useCallback(
    async (
      questId: string,
      status: VerificationStatus = 'verified',
      reason?: string,
      linkedEntryId?: string,
      atIso?: string,
    ) => {
      const milestone = getMilestoneById(questId);
      if (!milestone) return;
      const existing = progressMapRef.current[questId];
      const achievedAt = atIso ?? existing?.achievedAt ?? new Date().toISOString();
      const updated: MilestoneProgress = {
        questId,
        achievedAt,
        ageAtAchievementMonths: calculateAgeMonths(profile.dob, achievedAt),
        linkedEntryId: linkedEntryId ?? existing?.linkedEntryId,
        status,
        verificationReason: reason ?? existing?.verificationReason,
        completedSideQuestIds: existing?.completedSideQuestIds ?? [],
        loggedToothIds: existing?.loggedToothIds ?? [],
      };
      await saveMilestoneProgress(updated);
      progressMapRef.current = { ...progressMapRef.current, [questId]: updated };
      setProgressMap(progressMapRef.current);

      if (!existing) {
        triggerHaptic('success');
        pushToast({
          title: `Unlocked: ${milestone.title}`,
          subtitle: milestone.unlockedRewardFact.slice(0, 90) + (milestone.unlockedRewardFact.length > 90 ? '…' : ''),
          tone: 'gold',
        });
      } else {
        triggerHaptic('commit');
      }
    },
    [profile.dob, pushToast],
  );

  const commitEntry = useCallback(
    async (input: {
      format: EntryFormat;
      transcript: string;
      audioBlob?: Blob;
      mediaBlobs: Blob[];
      mediaTypes: MediaKind[];
      milestoneId?: string;
      verificationStatus: VerificationStatus;
      verificationReason?: string;
      createdAt?: string;
    }) => {
      const saved = await saveJournalEntry({
        id: `entry-${Date.now()}`,
        format: input.format,
        transcript: input.transcript,
        audioBlob: input.format === 'voice' ? input.audioBlob : undefined,
        mediaBlobs: input.mediaBlobs,
        mediaTypes: input.mediaTypes,
        createdAt: input.createdAt ?? new Date().toISOString(),
        milestoneId: input.milestoneId,
        verificationStatus: input.verificationStatus,
        verificationReason: input.verificationReason,
      });

      setEntries((prev) => [saved, ...prev.filter((e) => e.id !== saved.id)]);

      if (saved.milestoneId) {
        await markQuestAchieved(
          saved.milestoneId,
          input.verificationStatus,
          input.verificationReason,
          saved.id,
          saved.createdAt,
        );
      } else {
        triggerHaptic('commit');
        pushToast({
          title: saved.format === 'voice' ? 'Voice memory saved!' : 'Moment saved!',
          subtitle: `Tucked safely into your ${saved.year} Passport.`,
          tone: 'meadow',
        });
      }
      return saved;
    },
    [markQuestAchieved, pushToast],
  );

  const removeEntry = useCallback(
    async (id: string) => {
      await deleteJournalEntry(id);
      triggerHaptic('warning');
      setEntries((prev) => prev.filter((e) => e.id !== id));
      pushToast({
        title: 'Entry removed',
        subtitle: 'Deleted from this device.',
        tone: 'coral',
      });
    },
    [pushToast],
  );

  const toggleSideQuest = useCallback(
    async (questId: string, sideQuestId: string) => {
      const existing = progressMapRef.current[questId];
      const currentList = existing?.completedSideQuestIds ?? [];
      const has = currentList.includes(sideQuestId);
      const nextList = has
        ? currentList.filter((id) => id !== sideQuestId)
        : [...currentList, sideQuestId];
      const nowIso = new Date().toISOString();
      const updated: MilestoneProgress = {
        questId,
        achievedAt: existing?.achievedAt ?? nowIso,
        ageAtAchievementMonths: existing?.ageAtAchievementMonths ?? calculateAgeMonths(profile.dob, nowIso),
        linkedEntryId: existing?.linkedEntryId,
        status: existing?.status ?? 'verified',
        verificationReason: existing?.verificationReason,
        completedSideQuestIds: nextList,
        loggedToothIds: existing?.loggedToothIds ?? [],
      };
      await saveMilestoneProgress(updated);
      triggerHaptic('tap');
      progressMapRef.current = { ...progressMapRef.current, [questId]: updated };
      setProgressMap(progressMapRef.current);
    },
    [profile.dob],
  );

  const toggleTooth = useCallback(
    async (questId: string, toothId: string, status: VerificationStatus = 'verified') => {
      const existing = progressMapRef.current[questId];
      const currentTeeth = existing?.loggedToothIds ?? [];
      const has = currentTeeth.includes(toothId);
      const nextTeeth = has
        ? currentTeeth.filter((id) => id !== toothId)
        : [...currentTeeth, toothId];
      const nowIso = new Date().toISOString();
      const updated: MilestoneProgress = {
        questId,
        achievedAt: existing?.achievedAt ?? nowIso,
        ageAtAchievementMonths: existing?.ageAtAchievementMonths ?? calculateAgeMonths(profile.dob, nowIso),
        linkedEntryId: existing?.linkedEntryId,
        status: has ? (existing?.status ?? 'verified') : status,
        verificationReason: existing?.verificationReason,
        completedSideQuestIds: existing?.completedSideQuestIds ?? [],
        loggedToothIds: nextTeeth,
      };
      await saveMilestoneProgress(updated);
      triggerHaptic('commit');
      progressMapRef.current = { ...progressMapRef.current, [questId]: updated };
      setProgressMap(progressMapRef.current);
    },
    [profile.dob],
  );

  const availableYears = useMemo(
    () => getAvailableYears(profile, entries),
    [profile, entries],
  );

  const exportSummaryJson = useCallback(
    () => exportLogSummaryJson(profile, entries, progressMap),
    [profile, entries, progressMap],
  );

  const resetAllLocalData = useCallback(async () => {
    await clearAllLogData();
    setEntries([]);
    setProgressMap({});
    pushToast({
      title: 'Local journal cleared',
      subtitle: 'All entries and milestone records were removed from this device.',
      tone: 'meadow',
    });
  }, [pushToast]);

  const value = useMemo<LogContextValue>(
    () => ({
      screen,
      setScreen,
      profile,
      entries,
      progressMap,
      availableYears,
      sarvamConfigured,
      pendingQuestLog,
      clearPendingQuestLog,
      openCaptureForQuest,
      updateProfile,
      commitEntry,
      removeEntry,
      toggleSideQuest,
      toggleTooth,
      markQuestAchieved: (questId, status, reason) => markQuestAchieved(questId, status, reason),
      exportSummaryJson,
      resetAllLocalData,
      theme,
      istInfo,
      hasSeenIstGreeting,
      markIstGreetingSeen,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      screen,
      profile,
      entries,
      progressMap,
      availableYears,
      sarvamConfigured,
      pendingQuestLog,
      clearPendingQuestLog,
      openCaptureForQuest,
      updateProfile,
      commitEntry,
      removeEntry,
      toggleSideQuest,
      toggleTooth,
      markQuestAchieved,
      exportSummaryJson,
      resetAllLocalData,
      theme,
      istInfo,
      hasSeenIstGreeting,
      markIstGreetingSeen,
      toasts,
      pushToast,
      dismissToast,
    ],
  );

  return <LogContext.Provider value={value}>{children}</LogContext.Provider>;
};

export function useLog(): LogContextValue {
  const ctx = useContext(LogContext);
  if (!ctx) throw new Error('useLog must be used within LogProvider');
  return ctx;
}
