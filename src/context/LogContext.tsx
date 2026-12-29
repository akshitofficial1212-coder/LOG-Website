import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getMilestoneById } from '../data/milestones';
import {
  autoSyncGalleryVault,
  clearGalleryHandle,
  clearGalleryVault,
  connectGalleryFolder,
  getConnectedGalleryStatus,
  getGalleryVaultCount,
  importFilesToGalleryVault,
  isGalleryFolderSupported,
  PICKER_CANCEL_MIN_WAIT_MS,
  resumeGalleryPermissionOnGesture,
  shouldCancelPendingPicker,
  type GalleryPermissionState,
} from '../lib/galleryScanner';
import { getWeekKey } from '../lib/familyCircle';
import { REGIONAL_FONT_MAP } from '../lib/languageFonts';
import {
  clearSampleFamilyData,
  hasSampleFamilyData,
  seedSampleFamilyData,
} from '../lib/familyCircleStore';
import { calculateAgeMonths, hasOnboardingDetails } from '../lib/guardrails';
import { checkSarvamStatus, checkVoiceAgentStatus } from '../lib/sarvam';
import { getIstThemeInfo, type AppThemeMode, type IstThemeInfo } from '../lib/istTheme';
import { triggerHaptic } from '../lib/haptics';
import { clearLocalFunnelState, recordLocalFunnelEvent } from '../lib/localFunnel';
import {
  clearAllLogData,
  deleteJournalEntry,
  deleteMilestoneProgress,
  exportLogSummaryJson,
  getAllEntries,
  getAllMilestoneProgress,
  getAvailableYears,
  loadFamilyProfile,
  loadThemeOverride,
  saveFamilyProfile,
  saveJournalEntry,
  saveLastScreen,
  saveMilestoneProgress,
  saveThemeOverride,
} from '../lib/storage';
import {
  advanceTourState,
  clampTourStep,
  INITIAL_TOUR_STATE,
  parseStoredTourState,
  TOUR_KEY,
  TOUR_STEPS,
  type TourState,
} from '../lib/tourSteps';
import {
  CURRENT_CONSENT_POLICY_VERSION,
  type AppScreen,
  type EntryFormat,
  type FamilyProfile,
  type JournalEntry,
  type MediaKind,
  type MilestoneProgress,
  type ThemeOverride,
  type ToastMessage,
  type VerificationStatus,
} from '../types/log';
import { useJayaVoiceEngine, type JayaVoiceEngineReturn } from '../hooks/useJayaVoiceEngine';

interface LogContextValue {
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  profile: FamilyProfile;
  entries: JournalEntry[];
  progressMap: Record<string, MilestoneProgress>;
  availableYears: number[];
  sarvamConfigured: boolean;
  sarvamStatusChecked: boolean;
  voiceAgentConfigured: boolean;
  hasSampleData: boolean;
  sampleRevision: number;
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
    isSample?: boolean;
    dobOverride?: string;
  }) => Promise<JournalEntry>;
  removeEntry: (id: string) => Promise<void>;
  seedSampleData: (options?: { enterDemo?: boolean }) => Promise<void>;
  clearSampleData: () => Promise<void>;
  toggleSideQuest: (questId: string, sideQuestId: string) => Promise<void>;
  toggleTooth: (questId: string, toothId: string, status?: VerificationStatus) => Promise<void>;
  markQuestAchieved: (questId: string, status?: VerificationStatus, reason?: string) => Promise<void>;
  exportSummaryJson: () => string;
  resetAllLocalData: () => Promise<void>;
  theme: AppThemeMode;
  themeOverride: ThemeOverride;
  setThemeOverride: (mode: ThemeOverride) => void;
  istInfo: IstThemeInfo;
  hasSeenIstGreeting: boolean;
  markIstGreetingSeen: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  jayaListening: boolean;
  setJayaListening: (listening: boolean) => void;
  pendingVoiceTrigger: boolean;
  triggerJayaVoice: () => void;
  consumeVoiceTrigger: () => void;
  triggerPhotoPicker: () => boolean;
  triggerCamera: (mediaType?: 'photo' | 'video') => boolean;
  gallerySupported: boolean;
  galleryConnected: boolean;
  galleryPermissionState: GalleryPermissionState;
  galleryFolderName: string | null;
  galleryBlockedInIframe: boolean;
  galleryVaultCount: number;
  connectGallery: () => Promise<void>;
  resumeGalleryPrompt: () => void;
  approvePhotosOnce: (options?: { attachIfReady?: boolean }) => Promise<void>;
  triggerVaultImport: () => void;
  clearVault: () => Promise<void>;
  setExternalAudioPlaying: (playing: boolean) => void;
  jayaEngine: JayaVoiceEngineReturn;
  tour: TourState;
  startTour: () => void;
  advanceTour: () => void;
  goToTourStep: (step: number) => void;
  skipTour: () => void;
  completeTour: () => void;
  demoOpen: boolean;
  setDemoOpen: (open: boolean) => void;
  onboardingPreview: boolean;
  onboardingPreviewStep: number;
  startDemoFromBeginning: (options?: { startStep?: number; withSplash?: boolean }) => void;
  endOnboardingPreview: () => void;
}

const LogContext = createContext<LogContextValue | null>(null);

let entryIdSeq = 0;
function makeUniqueEntryId(): string {
  entryIdSeq += 1;
  return `entry-${Date.now()}-${entryIdSeq}-${Math.random().toString(36).slice(2, 6)}`;
}

export const LogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<AppScreen>('splash');
  const [profile, setProfile] = useState<FamilyProfile>(() => loadFamilyProfile());
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, MilestoneProgress>>({});
  const progressMapRef = useRef<Record<string, MilestoneProgress>>({});
  const questWriteQueueRef = useRef<Record<string, Promise<void>>>({});
  const [sarvamConfigured, setSarvamConfigured] = useState(false);
  const [sarvamStatusChecked, setSarvamStatusChecked] = useState(false);
  const [voiceAgentConfigured, setVoiceAgentConfigured] = useState(false);
  const [sampleRevision, setSampleRevision] = useState(0);
  const seedingSampleRef = useRef(false);
  const [pendingQuestLog, setPendingQuestLog] = useState<{ questId: string; title: string } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [istInfo, setIstInfo] = useState<IstThemeInfo>(() => getIstThemeInfo());
  const [themeOverride, setThemeOverrideState] = useState<ThemeOverride>(() => loadThemeOverride());
  const [hasSeenIstGreeting, setHasSeenIstGreeting] = useState(false);
  const [jayaListening, setJayaListening] = useState(false);
  const [pendingVoiceTrigger, setPendingVoiceTrigger] = useState(false);
  const [tour, setTour] = useState<TourState>(() => {
    try {
      return parseStoredTourState(window.localStorage.getItem(TOUR_KEY));
    } catch {
      return INITIAL_TOUR_STATE;
    }
  });
  const [demoOpen, setDemoOpen] = useState(false);
  const [onboardingPreview, setOnboardingPreview] = useState(false);
  const [onboardingPreviewStep, setOnboardingPreviewStep] = useState(0);
  const [gallerySupported] = useState(() => isGalleryFolderSupported());
  const [galleryConnected, setGalleryConnected] = useState(false);
  const [galleryPermissionState, setGalleryPermissionState] = useState<GalleryPermissionState>('none');
  const [galleryFolderName, setGalleryFolderName] = useState<string | null>(null);
  const [galleryBlockedInIframe, setGalleryBlockedInIframe] = useState(false);
  const [galleryVaultCount, setGalleryVaultCount] = useState(0);
  const galleryPermissionStateRef = useRef<GalleryPermissionState>('none');
  const galleryBlockedInIframeRef = useRef(false);
  const galleryHydratedRef = useRef(false);
  const syncingGalleryRef = useRef(false);
  const gesturePromptedRef = useRef(false);
  const theme: AppThemeMode = themeOverride === 'auto' ? istInfo.theme : themeOverride;

  const setThemeOverride = useCallback((mode: ThemeOverride) => {
    setThemeOverrideState(mode);
    saveThemeOverride(mode);
  }, []);

  const commitEntryRef = useRef<LogContextValue['commitEntry'] | null>(null);
  const removeEntryRef = useRef<(id: string) => Promise<void>>(async () => {});
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const vaultImportRef = useRef<HTMLInputElement | null>(null);
  const cameraPhotoRef = useRef<HTMLInputElement | null>(null);
  const cameraVideoRef = useRef<HTMLInputElement | null>(null);
  const pickerAwaitingRef = useRef(false);
  const pickerFocusTimerRef = useRef<number | null>(null);
  const loadedRegionalFontsRef = useRef<Set<string>>(new Set());

  const canAutoOpenFilePicker = useCallback((): boolean => {
    if (typeof navigator === 'undefined') return true;
    const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
    if (ua && typeof ua.isActive === 'boolean') {
      return ua.isActive;
    }
    return true;
  }, []);

  const triggerPhotoPicker = useCallback((): boolean => {
    if (!canAutoOpenFilePicker()) {
      pickerAwaitingRef.current = false;
      return false;
    }
    pickerAwaitingRef.current = true;
    galleryRef.current?.click();
    return true;
  }, [canAutoOpenFilePicker]);

  const triggerCamera = useCallback((mediaType: 'photo' | 'video' = 'photo'): boolean => {
    if (!canAutoOpenFilePicker()) {
      pickerAwaitingRef.current = false;
      return false;
    }
    pickerAwaitingRef.current = true;
    if (mediaType === 'video') cameraVideoRef.current?.click();
    else cameraPhotoRef.current?.click();
    return true;
  }, [canAutoOpenFilePicker]);

  const jayaEngine = useJayaVoiceEngine({
    profile,
    progressMap,
    entries,
    onCommitEntry: (input) => (commitEntryRef.current ? commitEntryRef.current(input) : Promise.reject(new Error('Not initialized'))),
    onDeleteEntry: (id) => removeEntryRef.current(id),
    onNavigate: setScreen,
    onRequestPhotoPicker: triggerPhotoPicker,
    onRequestCamera: (type) => triggerCamera(type),
    onNotice: (message, tone = 'meadow') => pushToast({ title: message, tone }),
    onVaultImported: (total) => setGalleryVaultCount(total),
  });

  useEffect(() => {
    const onWake = () => {
      setScreen('capture');
    };
    window.addEventListener('log-jaya-wake', onWake);
    return () => window.removeEventListener('log-jaya-wake', onWake);
  }, []);

  useEffect(() => {
    saveLastScreen(screen);
  }, [screen]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TOUR_KEY, JSON.stringify(tour));
    } catch {
      // ignore storage quota errors
    }
  }, [tour]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (tour.active) {
      document.documentElement.dataset.tourActive = 'true';
    } else {
      delete document.documentElement.dataset.tourActive;
    }
    return () => {
      delete document.documentElement.dataset.tourActive;
    };
  }, [tour.active]);

  useEffect(() => {
    progressMapRef.current = progressMap;
  }, [progressMap]);

  useEffect(() => {
    recordLocalFunnelEvent('app_open');
  }, []);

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

  // Dynamically set document lang (WCAG 3.1.1) and load regional Noto Sans font only when needed
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = profile.languageCode || 'en-IN';
    }
    const family = REGIONAL_FONT_MAP[profile.languageCode];
    if (!family || loadedRegionalFontsRef.current.has(profile.languageCode)) return;
    loadedRegionalFontsRef.current.add(profile.languageCode);
    const linkId = `log-regional-font-${profile.languageCode}`;
    if (document.getElementById(linkId)) return;
    try {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${family}&display=swap`;
      link.onerror = () => {
        // Offline fallback: gracefully stay on system sans
      };
      document.head.appendChild(link);
    } catch {
      // Ignore DOM/offline errors
    }
  }, [profile.languageCode]);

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

  useEffect(() => {
    void Promise.all([getAllEntries(), getAllMilestoneProgress()])
      .then(([loadedEntries, loadedProgress]) => {
        setEntries(loadedEntries);
        progressMapRef.current = loadedProgress;
        setProgressMap(loadedProgress);
      })
      .catch(() => {
        // IndexedDB unavailable or blocked: say so instead of showing an empty book.
        pushToast({
          title: 'Could not open your saved memories',
          subtitle: 'Private browsing or blocked storage can stop the journal loading. Nothing was deleted.',
          tone: 'coral',
        });
      });
    void checkSarvamStatus()
      .then((configured) => {
        setSarvamConfigured(configured);
      })
      .finally(() => {
        setSarvamStatusChecked(true);
      });
    void checkVoiceAgentStatus().then((configured) => {
      setVoiceAgentConfigured(configured);
    });
    let cancelled = false;
    const applyGalleryStatus = (status: Awaited<ReturnType<typeof getConnectedGalleryStatus>>) => {
      galleryHydratedRef.current = true;
      galleryPermissionStateRef.current = status.permissionState;
      galleryBlockedInIframeRef.current = Boolean(status.blockedInIframe);
      if (cancelled) return;
      setGalleryConnected(status.connected);
      setGalleryPermissionState(status.permissionState);
      setGalleryFolderName(status.folderName);
      setGalleryBlockedInIframe(Boolean(status.blockedInIframe));
      setGalleryVaultCount(status.vaultCount);
    };
    const refreshGalleryStatus = () => {
      void getConnectedGalleryStatus().then(applyGalleryStatus).catch(() => {});
    };
    const syncGallery = () => {
      if (syncingGalleryRef.current) return;
      syncingGalleryRef.current = true;
      // Silent first: when the browser still grants the folder ("Allow on every
      // visit"), newer photos are copied into the vault with no prompt (gated by
      // a metadata-only lastModified cursor and 60s cooldown).
      void autoSyncGalleryVault()
        .catch(() => null)
        .then(() => getConnectedGalleryStatus())
        .then(applyGalleryStatus)
        .catch(() => {})
        .finally(() => {
          syncingGalleryRef.current = false;
        });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncGallery();
    };
    if (!gallerySupported) {
      refreshGalleryStatus();
      return () => {
        cancelled = true;
      };
    }
    // While the tab stays open on supported desktop browsers, walk the folder every ten minutes
    // (focus/visibility events stay gated by the 60s cooldown and metadata-only lastModified cursor).
    const syncTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') syncGallery();
    }, 600_000);
    syncGallery();
    window.addEventListener('focus', syncGallery);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', syncGallery);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(syncTimer);
    };
  }, [gallerySupported, pushToast]);

  const markIstGreetingSeen = useCallback(() => {
    setHasSeenIstGreeting(true);
  }, []);

  const updateProfile = useCallback(
    (next: Partial<FamilyProfile> & { completeSetup?: boolean }) => {
      const merged: FamilyProfile = {
        ...profile,
        ...next,
        primaryParentName:
          next.primaryParentName ??
          next.motherName ??
          next.fatherName ??
          profile.primaryParentName,
      };
      const canComplete = Boolean(next.completeSetup) && hasOnboardingDetails(merged);
      setProfile((prev) => {
        const nextMerged: FamilyProfile = {
          ...prev,
          ...next,
          primaryParentName:
            next.primaryParentName ??
            next.motherName ??
            next.fatherName ??
            prev.primaryParentName,
        };
        const updated: FamilyProfile = {
          ...nextMerged,
          hasCompletedProfileSetup:
            Boolean(next.completeSetup) && hasOnboardingDetails(nextMerged)
              ? true
              : prev.hasCompletedProfileSetup,
        };
        saveFamilyProfile(updated);
        return updated;
      });
      if (canComplete) {
        recordLocalFunnelEvent('profile_completed');
        setScreen('quests');
        const label = next.childName?.trim() || 'your family';
        pushToast({
          title: `Welcome, ${label}!`,
          subtitle: 'Quest Map, Jaya voice, and Yearly Passport are ready locally.',
          tone: 'meadow',
        });
      }
    },
    [profile, pushToast],
  );

  const startTour = useCallback(() => {
    setTour({ active: true, step: 0 });
    setScreen('quests');
  }, []);

  const advanceTour = useCallback(() => {
    setTour((prev) => {
      const next = advanceTourState(prev);
      if (next.active) {
        const targetScreen = TOUR_STEPS[next.step]?.screen;
        if (targetScreen) setScreen(targetScreen);
      }
      return next;
    });
  }, []);

  const goToTourStep = useCallback((step: number) => {
    const clamped = clampTourStep(step);
    setTour({ active: true, step: clamped });
    const targetScreen = TOUR_STEPS[clamped]?.screen;
    if (targetScreen) setScreen(targetScreen);
  }, []);

  const finishTour = useCallback(() => {
    setTour(INITIAL_TOUR_STATE);
    updateProfile({ tourDoneAt: new Date().toISOString() });
    setScreen('quests');
  }, [updateProfile]);

  const skipTour = finishTour;
  const completeTour = finishTour;

  const startDemoFromBeginning = useCallback(
    (options?: { startStep?: number; withSplash?: boolean }) => {
      const startStep = Math.max(0, Math.min(2, options?.startStep ?? 0));
      const withSplash = options?.withSplash ?? startStep === 0;
      setTour(INITIAL_TOUR_STATE);
      setOnboardingPreview(true);
      setOnboardingPreviewStep(startStep);
      setDemoOpen(false);
      setScreen(withSplash ? 'splash' : 'profile');
    },
    [],
  );

  const endOnboardingPreview = useCallback(() => {
    setOnboardingPreview(false);
    setOnboardingPreviewStep(0);
  }, []);

  const openCaptureForQuest = useCallback((questId: string, title: string) => {
    setPendingQuestLog({ questId, title });
    setScreen('capture');
  }, []);

  const clearPendingQuestLog = useCallback(() => {
    setPendingQuestLog(null);
  }, []);

  const enqueueQuestWrite = useCallback((questId: string, progress: MilestoneProgress): Promise<void> => {
    const prev = questWriteQueueRef.current[questId] ?? Promise.resolve();
    const next = prev
      .catch(() => {})
      .then(async () => {
        await saveMilestoneProgress(progress);
      });
    questWriteQueueRef.current[questId] = next;
    return next;
  }, []);

  const markQuestAchieved = useCallback(
    async (
      questId: string,
      status: VerificationStatus = 'verified',
      reason?: string,
      linkedEntryId?: string,
      atIso?: string,
      isSample?: boolean,
      dobOverride?: string,
    ) => {
      const milestone = getMilestoneById(questId);
      if (!milestone) return;
      const existing = progressMapRef.current[questId];
      const wasCompleted = Boolean(existing && existing.isCompleted !== false);
      const achievedAt = atIso ?? (wasCompleted ? existing?.achievedAt : undefined) ?? new Date().toISOString();
      const updated: MilestoneProgress = {
        questId,
        achievedAt,
        ageAtAchievementMonths: calculateAgeMonths(dobOverride ?? profile.dob, achievedAt),
        linkedEntryId: linkedEntryId ?? existing?.linkedEntryId,
        status,
        verificationReason: reason ?? existing?.verificationReason,
        completedSideQuestIds: existing?.completedSideQuestIds ?? [],
        loggedToothIds: existing?.loggedToothIds ?? [],
        isCompleted: true,
        ...(isSample && !wasCompleted ? { isSample: true } : {}),
        ...(existing?.isSample && isSample ? { isSample: true } : {}),
      };
      progressMapRef.current = { ...progressMapRef.current, [questId]: updated };
      setProgressMap(progressMapRef.current);
      await enqueueQuestWrite(questId, updated);

      if (!wasCompleted) {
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
    [enqueueQuestWrite, profile.dob, pushToast],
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
      isSample?: boolean;
      dobOverride?: string;
    }) => {
      const saved = await saveJournalEntry({
        id: makeUniqueEntryId(),
        format: input.format,
        transcript: input.transcript,
        audioBlob: input.format === 'voice' ? input.audioBlob : undefined,
        mediaBlobs: input.mediaBlobs,
        mediaTypes: input.mediaTypes,
        createdAt: input.createdAt ?? new Date().toISOString(),
        milestoneId: input.milestoneId,
        verificationStatus: input.verificationStatus,
        verificationReason: input.verificationReason,
        isSample: input.isSample,
      });

      setEntries((prev) => [saved, ...prev.filter((e) => e.id !== saved.id)]);

      if (!input.isSample) {
        recordLocalFunnelEvent('memory_saved');
        if (saved.mediaBlobs.length > 0) {
          recordLocalFunnelEvent('photo_attached');
        }
      }

      if (saved.milestoneId) {
        await markQuestAchieved(
          saved.milestoneId,
          input.verificationStatus,
          input.verificationReason,
          saved.id,
          saved.createdAt,
          input.isSample,
          input.dobOverride,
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

  useEffect(() => {
    commitEntryRef.current = commitEntry;
  }, [commitEntry]);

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

  useEffect(() => {
    removeEntryRef.current = removeEntry;
  }, [removeEntry]);

  const hasSampleData = useMemo(
    () =>
      entries.some((e) => Boolean(e.isSample)) ||
      Object.values(progressMap).some((p) => Boolean(p.isSample)) ||
      hasSampleFamilyData(),
    // sampleRevision is a cache-buster: the Family Circle lists live in localStorage,
    // not React state, so this memo must re-run when sample data is seeded or cleared.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, progressMap, sampleRevision],
  );

  const seedSampleData = useCallback(async (options?: { enterDemo?: boolean }) => {
    const enterDemo = Boolean(options?.enterDemo);
    if (seedingSampleRef.current) return;
    if (hasSampleData) {
      if (enterDemo) {
        setOnboardingPreview(false);
        setScreen('quests');
      }
      return;
    }
    if (!enterDemo && !profile.consentAt) {
      pushToast({
        title: 'Parental consent required first',
        subtitle: 'Confirm consent in Family Profile before loading sample memories.',
        tone: 'gold',
      });
      return;
    }
    seedingSampleRef.current = true;
    try {
      const fourteenMonthsAgo = new Date();
      fourteenMonthsAgo.setMonth(fourteenMonthsAgo.getMonth() - 14);
      const yyyy = fourteenMonthsAgo.getFullYear();
      const mm = String(fourteenMonthsAgo.getMonth() + 1).padStart(2, '0');
      const dd = String(fourteenMonthsAgo.getDate()).padStart(2, '0');
      const defaultDob = `${yyyy}-${mm}-${dd}`;
      const nowIso = new Date().toISOString();

      const nextProfile: FamilyProfile = {
        ...profile,
        childName: profile.childName.trim() || 'Aarav',
        dob: profile.dob || defaultDob,
        motherName: profile.motherName.trim() || 'Priya',
        fatherName: profile.fatherName.trim() || 'Rohan',
        primaryParentName:
          profile.primaryParentName.trim() || profile.motherName.trim() || 'Priya',
        languageCode: profile.languageCode || 'en-IN',
        secondParentLanguageCode: profile.secondParentLanguageCode || 'hi-IN',
        ...(enterDemo
          ? {
              consentAt: profile.consentAt || nowIso,
              consentPolicyVersion: profile.consentPolicyVersion || CURRENT_CONSENT_POLICY_VERSION,
              hasCompletedProfileSetup: true,
            }
          : {}),
      };
      saveFamilyProfile(nextProfile);
      setProfile(nextProfile);

      const daysAgoIso = (days: number) => {
        const d = new Date();
        d.setDate(d.getDate() - days);
        return d.toISOString();
      };
      const child = nextProfile.childName || 'Aarav';

      await commitEntry({
        format: 'text',
        transcript: `${child} lifted his head steadily during tummy time on the living room mat.`,
        mediaBlobs: [],
        mediaTypes: [],
        milestoneId: 'q-2-1',
        verificationStatus: 'verified',
        createdAt: daysAgoIso(210),
        isSample: true,
        dobOverride: nextProfile.dob,
      });
      await commitEntry({
        format: 'text',
        transcript: `${child} pointed at the window and said "baba" clearly for the first time.`,
        mediaBlobs: [],
        mediaTypes: [],
        milestoneId: 'q-3-2',
        verificationStatus: 'verified',
        createdAt: daysAgoIso(60),
        isSample: true,
        dobOverride: nextProfile.dob,
      });
      await commitEntry({
        format: 'text',
        transcript: `${child} took his first independent step across the park grass!`,
        mediaBlobs: [],
        mediaTypes: [],
        milestoneId: 'q-3-3',
        verificationStatus: 'verified',
        createdAt: nowIso,
        isSample: true,
        dobOverride: nextProfile.dob,
      });

      const ageMonths = calculateAgeMonths(nextProfile.dob);
      seedSampleFamilyData(nextProfile, ageMonths, getWeekKey());
      recordLocalFunnelEvent('sample_seeded');
      setSampleRevision((r) => r + 1);
      if (enterDemo) {
        setOnboardingPreview(false);
        setScreen('quests');
      }
      triggerHaptic('success');
      pushToast({
        title: `Loaded ${child}’s sample journey`,
        subtitle: 'Explore quests, voices, Then & Now, and this week’s letter — clear anytime.',
        tone: 'meadow',
      });
    } finally {
      seedingSampleRef.current = false;
    }
  }, [commitEntry, hasSampleData, profile, pushToast]);

  const clearSampleData = useCallback(async () => {
    const sampleEntries = entries.filter((e) => e.isSample);
    const sampleEntryIds = new Set(sampleEntries.map((e) => e.id));
    const remainingEntries = entries.filter((e) => !e.isSample);
    const realQuestIds = new Set(
      remainingEntries.map((e) => e.milestoneId).filter((id): id is string => Boolean(id)),
    );

    await Promise.all(sampleEntries.map((e) => deleteJournalEntry(e.id)));

    const nextProgress = { ...progressMapRef.current };
    const progressOps: Promise<unknown>[] = [];
    for (const [questId, prog] of Object.entries(nextProgress)) {
      if (!prog.isSample && !(prog.linkedEntryId && sampleEntryIds.has(prog.linkedEntryId))) {
        continue;
      }
      if (realQuestIds.has(questId) || prog.completedSideQuestIds.length > 0 || prog.loggedToothIds.length > 0) {
        const cleaned: MilestoneProgress = { ...prog };
        delete cleaned.isSample;
        if (cleaned.linkedEntryId && sampleEntryIds.has(cleaned.linkedEntryId)) {
          cleaned.linkedEntryId = remainingEntries.find((e) => e.milestoneId === questId)?.id;
        }
        nextProgress[questId] = cleaned;
        progressOps.push(enqueueQuestWrite(questId, cleaned));
      } else {
        delete nextProgress[questId];
        progressOps.push(deleteMilestoneProgress(questId));
      }
    }
    await Promise.all(progressOps);

    clearSampleFamilyData();
    progressMapRef.current = nextProgress;
    setProgressMap(nextProgress);
    setEntries(remainingEntries);
    setSampleRevision((r) => r + 1);
    triggerHaptic('commit');
    pushToast({
      title: 'Sample data cleared',
      subtitle: 'Removed demo memories, quest progress, and sample family pages.',
      tone: 'meadow',
    });
  }, [enqueueQuestWrite, entries, pushToast]);

  const triggerVaultImport = useCallback(() => {
    vaultImportRef.current?.click();
  }, []);

  const handleVaultImportChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) {
        e.target.value = '';
        return;
      }
      const res = await importFilesToGalleryVault(files);
      e.target.value = '';
      setGalleryVaultCount(res.total);
      if (res.total > 0) {
        window.dispatchEvent(new CustomEvent('log-tour-folder-approved'));
        const attachedPending = await jayaEngine.resumePendingGalleryScan();
        if (!attachedPending) {
          pushToast({
            title: `Saved ${res.total} ${res.total === 1 ? 'photo' : 'photos'} locally`,
            subtitle:
              res.quotaExceeded
                ? 'Device storage is nearly full—some extra photos were skipped.'
                : res.skippedOversize > 0
                  ? `Skipped ${res.skippedOversize} photo${res.skippedOversize === 1 ? '' : 's'} larger than 12 MB.`
                  : 'Jaya can now attach them hands-free anytime—no permission needed again.',
            tone: res.quotaExceeded || res.skippedOversize > 0 ? 'gold' : 'meadow',
          });
        }
      } else if (res.quotaExceeded) {
        pushToast({
          title: 'Device storage is full',
          subtitle: 'Clear unused photos or memories to save new photos locally.',
          tone: 'coral',
        });
      } else if (res.skippedOversize > 0) {
        pushToast({
          title: `${res.skippedOversize === 1 ? 'Photo is' : 'Photos are'} larger than 12 MB`,
          subtitle: 'Choose smaller JPG, PNG, or WEBP copies for local saving.',
          tone: 'gold',
        });
      } else {
        pushToast({
          title: 'Please select image files',
          subtitle: 'JPG, PNG, WEBP, or HEIC photos work best.',
          tone: 'coral',
        });
      }
    },
    [jayaEngine, pushToast],
  );

  const clearVault = useCallback(async () => {
    await clearGalleryVault();
    await clearGalleryHandle();
    galleryPermissionStateRef.current = 'none';
    setGalleryVaultCount(0);
    setGalleryConnected(false);
    setGalleryPermissionState('none');
    setGalleryFolderName(null);
    pushToast({
      title: 'Saved photos cleared',
      subtitle: 'Auto-sync paused and journal entries were not affected.',
      tone: 'meadow',
    });
  }, [pushToast]);

  const connectGallery = useCallback(async () => {
    const res = await connectGalleryFolder();
    if (res.connected) {
      galleryPermissionStateRef.current = 'granted';
      galleryBlockedInIframeRef.current = false;
      setGalleryConnected(true);
      setGalleryPermissionState('granted');
      setGalleryFolderName(res.folderName);
      setGalleryBlockedInIframe(false);
      if (typeof res.vaultCount === 'number') {
        setGalleryVaultCount(res.vaultCount);
      }
      window.dispatchEvent(new CustomEvent('log-tour-folder-approved'));
      const attachedPending = await jayaEngine.resumePendingGalleryScan();
      if (!attachedPending) {
        pushToast({
          title:
            typeof res.vaultCount === 'number' && res.vaultCount > 0
              ? `Photos approved: ${res.folderName || 'Saved Photos'}`
              : `No images found in ${res.folderName || 'that folder'}`,
          subtitle:
            typeof res.vaultCount === 'number' && res.vaultCount > 0
              ? `Synced ${res.vaultCount} photos locally so Jaya won't need to re-ask.`
              : 'Pick a folder containing photos, or click Allow Photos Once to pick photos.',
          tone: typeof res.vaultCount === 'number' && res.vaultCount > 0 ? 'meadow' : 'gold',
        });
      }
    } else if (res.blockedInIframe) {
      galleryBlockedInIframeRef.current = true;
      setGalleryBlockedInIframe(true);
      pushToast({
        title: 'Preview restricts folder picker',
        subtitle: 'Click Allow Photos Once to pick photos directly—works right here with zero re-prompts.',
        tone: 'gold',
      });
    } else if (res.denied) {
      galleryPermissionStateRef.current = 'denied';
      setGalleryConnected(false);
      setGalleryPermissionState('denied');
      pushToast({
        title: 'Folder permission was denied',
        subtitle: 'Click Allow Photos Once anytime—no ongoing folder permission needed.',
        tone: 'coral',
      });
    } else if (!res.cancelled) {
      void getConnectedGalleryStatus().then((status) => {
        setGalleryConnected(status.connected);
        setGalleryPermissionState(status.permissionState);
        setGalleryFolderName(status.folderName);
        setGalleryBlockedInIframe(Boolean(status.blockedInIframe));
        setGalleryVaultCount(status.vaultCount);
      });
      pushToast({
        title: 'Could not connect gallery folder',
        subtitle: 'Try Allow Photos Once for reliable hands-free picking.',
        tone: 'coral',
      });
    }
  }, [jayaEngine, pushToast]);

  // Runs only from an intentional gesture (opening the history drawer), once per
  // app open, and only when a previously connected folder lapsed to 'prompt'.
  const resumeGalleryPrompt = useCallback(() => {
    if (!gallerySupported || gesturePromptedRef.current || !galleryHydratedRef.current) return;
    if (galleryBlockedInIframeRef.current || galleryPermissionStateRef.current !== 'prompt') return;
    gesturePromptedRef.current = true;
    void resumeGalleryPermissionOnGesture()
      .then(() => getConnectedGalleryStatus())
      .then((status) => {
        galleryPermissionStateRef.current = status.permissionState;
        galleryBlockedInIframeRef.current = Boolean(status.blockedInIframe);
        setGalleryConnected(status.connected);
        setGalleryPermissionState(status.permissionState);
        setGalleryFolderName(status.folderName);
        setGalleryBlockedInIframe(Boolean(status.blockedInIframe));
        setGalleryVaultCount(status.vaultCount);
      })
      .catch(() => {});
  }, [gallerySupported]);

  const approvePhotosOnce = useCallback(async (options?: { attachIfReady?: boolean }) => {
    const isDesktop =
      typeof navigator !== 'undefined' &&
      !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');

    // Read the real vault count: the React value can lag one turn behind an import
    let liveCount = galleryVaultCount;
    try {
      liveCount = await getGalleryVaultCount();
    } catch {
      // keep fallback state count
    }
    if (liveCount !== galleryVaultCount) {
      setGalleryVaultCount(liveCount);
    }

    if (liveCount > 0) {
      const attached = options?.attachIfReady
        ? await jayaEngine.resumePendingGalleryScan({ pickLatest: true, count: 1 })
        : await jayaEngine.resumePendingGalleryScan();
      if (!attached) triggerVaultImport();
      return;
    }

    // Even when IndexedDB reports 0, check if a pending request can be answered
    // from the in-memory session cache before opening the OS picker.
    const resumed = await jayaEngine.resumePendingGalleryScan();
    if (resumed) return;

    // On supported desktop/PC browsers outside an embedded iframe (and not previously denied),
    // ask for one-time folder approval and auto-sync photos into the permanent local Vault.
    if (isDesktop && gallerySupported && !galleryBlockedInIframe && galleryPermissionState !== 'denied') {
      const res = await connectGalleryFolder();
      if (res.connected) {
        setGalleryConnected(true);
        setGalleryPermissionState('granted');
        setGalleryFolderName(res.folderName);
        setGalleryBlockedInIframe(false);
        if (typeof res.vaultCount === 'number') {
          setGalleryVaultCount(res.vaultCount);
        }
        window.dispatchEvent(new CustomEvent('log-tour-folder-approved'));
        const attachedPending = await jayaEngine.resumePendingGalleryScan();
        if (!attachedPending) {
          pushToast({
            title:
              typeof res.vaultCount === 'number' && res.vaultCount > 0
                ? `Photos approved: ${res.folderName || 'Saved Photos'}`
                : `No images found in ${res.folderName || 'that folder'}`,
            subtitle:
              typeof res.vaultCount === 'number' && res.vaultCount > 0
                ? `Synced ${res.vaultCount} photos locally for hands-free picking—no re-prompts on reload.`
                : 'Select a folder with photos, or click Allow Photos Once again to pick photos.',
            tone: typeof res.vaultCount === 'number' && res.vaultCount > 0 ? 'meadow' : 'gold',
          });
        }
        return;
      }

      if (res.cancelled) {
        return;
      }

      if (res.blockedInIframe) {
        setGalleryBlockedInIframe(true);
        if (canAutoOpenFilePicker()) {
          triggerVaultImport();
          return;
        }
        pushToast({
          title: 'Use photo selection here',
          subtitle: 'Click Allow Photos Once again to pick your photos once—works with zero re-prompts.',
          tone: 'gold',
        });
        return;
      }

      if (res.denied) {
        setGalleryConnected(false);
        setGalleryPermissionState('denied');
        if (canAutoOpenFilePicker()) {
          triggerVaultImport();
          return;
        }
        pushToast({
          title: 'Folder access was blocked',
          subtitle: 'Click Allow Photos Once again to pick photos directly with zero ongoing permission.',
          tone: 'gold',
        });
        return;
      }

      if (canAutoOpenFilePicker()) {
        triggerVaultImport();
        return;
      }
      pushToast({
        title: 'Pick photos directly instead',
        subtitle: 'Click Allow Photos Once to save your photos privately on this PC.',
        tone: 'gold',
      });
      return;
    }

    // Mobile, Safari/Firefox, preview iframe, or after folder denial: open one-time photo picker directly.
    triggerVaultImport();
  }, [
    canAutoOpenFilePicker,
    galleryBlockedInIframe,
    galleryPermissionState,
    gallerySupported,
    galleryVaultCount,
    jayaEngine,
    pushToast,
    triggerVaultImport,
  ]);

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
        isCompleted: existing ? (existing.isCompleted ?? true) : false,
      };
      progressMapRef.current = { ...progressMapRef.current, [questId]: updated };
      setProgressMap(progressMapRef.current);
      triggerHaptic('tap');
      await enqueueQuestWrite(questId, updated);
    },
    [enqueueQuestWrite, profile.dob],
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
        isCompleted: existing ? (existing.isCompleted ?? true) : false,
      };
      progressMapRef.current = { ...progressMapRef.current, [questId]: updated };
      setProgressMap(progressMapRef.current);
      triggerHaptic('commit');
      await enqueueQuestWrite(questId, updated);
    },
    [enqueueQuestWrite, profile.dob],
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
    clearSampleFamilyData();
    clearLocalFunnelState();
    await clearGalleryVault();
    await clearGalleryHandle();
    galleryPermissionStateRef.current = 'none';
    galleryBlockedInIframeRef.current = false;
    setGalleryVaultCount(0);
    setGalleryConnected(false);
    setGalleryPermissionState('none');
    setGalleryFolderName(null);
    questWriteQueueRef.current = {};
    progressMapRef.current = {};
    setEntries([]);
    setProgressMap({});
    setSampleRevision((r) => r + 1);
    setTour(INITIAL_TOUR_STATE);
    jayaEngine.startNewChat();
    pushToast({
      title: 'Local journal cleared',
      subtitle: 'All entries and milestone records were removed from this device.',
      tone: 'meadow',
    });
  }, [jayaEngine, pushToast]);

  const triggerJayaVoice = useCallback(() => {
    setScreen('capture');
    void jayaEngine.startUtteranceCapture(true);
  }, [jayaEngine]);

  const consumeVoiceTrigger = useCallback(() => {
    setPendingVoiceTrigger(false);
  }, []);

  const value = useMemo<LogContextValue>(
    () => ({
      screen,
      setScreen,
      profile,
      entries,
      progressMap,
      availableYears,
      sarvamConfigured,
      sarvamStatusChecked,
      voiceAgentConfigured,
      hasSampleData,
      sampleRevision,
      pendingQuestLog,
      clearPendingQuestLog,
      openCaptureForQuest,
      updateProfile,
      commitEntry,
      removeEntry,
      seedSampleData,
      clearSampleData,
      toggleSideQuest,
      toggleTooth,
      markQuestAchieved: (questId, status, reason) => markQuestAchieved(questId, status, reason),
      exportSummaryJson,
      resetAllLocalData,
      theme,
      themeOverride,
      setThemeOverride,
      istInfo,
      hasSeenIstGreeting,
      markIstGreetingSeen,
      toasts,
      pushToast,
      dismissToast,
      jayaListening,
      setJayaListening,
      pendingVoiceTrigger,
      triggerJayaVoice,
      consumeVoiceTrigger,
      triggerPhotoPicker,
      triggerCamera,
      gallerySupported,
      galleryConnected,
      galleryPermissionState,
      galleryFolderName,
      galleryBlockedInIframe,
      galleryVaultCount,
      connectGallery,
      resumeGalleryPrompt,
      approvePhotosOnce,
      triggerVaultImport,
      clearVault,
      setExternalAudioPlaying: jayaEngine.setExternalAudioPlaying,
      jayaEngine,
      tour,
      startTour,
      advanceTour,
      goToTourStep,
      skipTour,
      completeTour,
      demoOpen,
      setDemoOpen,
      onboardingPreview,
      onboardingPreviewStep,
      startDemoFromBeginning,
      endOnboardingPreview,
    }),
    [
      screen,
      profile,
      entries,
      progressMap,
      availableYears,
      sarvamConfigured,
      sarvamStatusChecked,
      voiceAgentConfigured,
      hasSampleData,
      sampleRevision,
      pendingQuestLog,
      clearPendingQuestLog,
      openCaptureForQuest,
      updateProfile,
      commitEntry,
      removeEntry,
      seedSampleData,
      clearSampleData,
      toggleSideQuest,
      toggleTooth,
      markQuestAchieved,
      exportSummaryJson,
      resetAllLocalData,
      theme,
      themeOverride,
      setThemeOverride,
      istInfo,
      hasSeenIstGreeting,
      markIstGreetingSeen,
      toasts,
      pushToast,
      dismissToast,
      jayaListening,
      pendingVoiceTrigger,
      triggerJayaVoice,
      consumeVoiceTrigger,
      triggerPhotoPicker,
      triggerCamera,
      gallerySupported,
      galleryConnected,
      galleryPermissionState,
      galleryFolderName,
      galleryBlockedInIframe,
      galleryVaultCount,
      connectGallery,
      resumeGalleryPrompt,
      approvePhotosOnce,
      triggerVaultImport,
      clearVault,
      jayaEngine,
      tour,
      startTour,
      advanceTour,
      goToTourStep,
      skipTour,
      completeTour,
      demoOpen,
      onboardingPreview,
      onboardingPreviewStep,
      startDemoFromBeginning,
      endOnboardingPreview,
    ],
  );

  const handleGlobalMediaChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      pickerAwaitingRef.current = false;
      if (pickerFocusTimerRef.current !== null) {
        window.clearTimeout(pickerFocusTimerRef.current);
        pickerFocusTimerRef.current = null;
      }
      if (e.target.files && e.target.files.length > 0) {
        jayaEngine.attachMediaFiles(e.target.files);
        setScreen('capture');
      } else {
        jayaEngine.notifyMediaPickerCancelled();
      }
      e.target.value = '';
    },
    [jayaEngine],
  );

  useEffect(() => {
    const getPendingFileCount = (): number => {
      const inputs = [galleryRef.current, cameraPhotoRef.current, cameraVideoRef.current];
      return inputs.reduce((sum, el) => sum + (el?.files?.length ?? 0), 0);
    };

    const onNativeCancel = () => {
      if (getPendingFileCount() > 0) return;
      pickerAwaitingRef.current = false;
      if (pickerFocusTimerRef.current !== null) {
        window.clearTimeout(pickerFocusTimerRef.current);
        pickerFocusTimerRef.current = null;
      }
      jayaEngine.notifyMediaPickerCancelled();
    };

    const scheduleCancelCheck = () => {
      if (!pickerAwaitingRef.current) return;
      const focusSeenAt = Date.now();
      if (pickerFocusTimerRef.current !== null) {
        window.clearTimeout(pickerFocusTimerRef.current);
      }
      pickerFocusTimerRef.current = window.setTimeout(() => {
        pickerFocusTimerRef.current = null;
        if (!pickerAwaitingRef.current) return;
        const shouldCancel = shouldCancelPendingPicker({
          elapsedMs: Date.now() - focusSeenAt,
          fileCount: getPendingFileCount(),
          minWaitMs: PICKER_CANCEL_MIN_WAIT_MS,
        });
        if (shouldCancel) {
          pickerAwaitingRef.current = false;
          jayaEngine.notifyMediaPickerCancelled();
        }
      }, PICKER_CANCEL_MIN_WAIT_MS);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        scheduleCancelCheck();
      }
    };

    const inputs = [galleryRef.current, cameraPhotoRef.current, cameraVideoRef.current].filter(
      (el): el is HTMLInputElement => Boolean(el),
    );
    inputs.forEach((el) => el.addEventListener('cancel', onNativeCancel));
    window.addEventListener('focus', scheduleCancelCheck);
    window.addEventListener('pageshow', scheduleCancelCheck);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      inputs.forEach((el) => el.removeEventListener('cancel', onNativeCancel));
      window.removeEventListener('focus', scheduleCancelCheck);
      window.removeEventListener('pageshow', scheduleCancelCheck);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (pickerFocusTimerRef.current !== null) {
        window.clearTimeout(pickerFocusTimerRef.current);
        pickerFocusTimerRef.current = null;
      }
    };
  }, [jayaEngine]);

  return (
    <LogContext.Provider value={value}>
      {/* Global hidden photo/camera pickers so "Hey Jaya, add a photo" works from any screen */}
      <input
        ref={galleryRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={handleGlobalMediaChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={vaultImportRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => void handleVaultImportChange(e)}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={cameraPhotoRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleGlobalMediaChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={cameraVideoRef}
        type="file"
        accept="video/*"
        capture="environment"
        onChange={handleGlobalMediaChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      {children}
    </LogContext.Provider>
  );
};

export function useLog(): LogContextValue {
  const ctx = useContext(LogContext);
  if (!ctx) throw new Error('useLog must be used within LogProvider');
  return ctx;
}
