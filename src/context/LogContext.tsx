import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getMilestoneById } from '../data/milestones';
import {
  connectGalleryFolder,
  getConnectedGalleryStatus,
  isGalleryFolderSupported,
  type GalleryPermissionState,
} from '../lib/galleryScanner';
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
  loadThemeOverride,
  saveFamilyProfile,
  saveJournalEntry,
  saveMilestoneProgress,
  saveThemeOverride,
} from '../lib/storage';
import type {
  AppScreen,
  EntryFormat,
  FamilyProfile,
  JournalEntry,
  MediaKind,
  MilestoneProgress,
  ThemeOverride,
  ToastMessage,
  VerificationStatus,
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
  triggerPhotoPicker: () => void;
  triggerCamera: (mediaType?: 'photo' | 'video') => void;
  gallerySupported: boolean;
  galleryConnected: boolean;
  galleryPermissionState: GalleryPermissionState;
  galleryFolderName: string | null;
  connectGallery: () => Promise<void>;
  setExternalAudioPlaying: (playing: boolean) => void;
  jayaEngine: JayaVoiceEngineReturn;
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
  const [themeOverride, setThemeOverrideState] = useState<ThemeOverride>(() => loadThemeOverride());
  const [hasSeenIstGreeting, setHasSeenIstGreeting] = useState(false);
  const [jayaListening, setJayaListening] = useState(false);
  const [pendingVoiceTrigger, setPendingVoiceTrigger] = useState(false);
  const [gallerySupported] = useState(() => isGalleryFolderSupported());
  const [galleryConnected, setGalleryConnected] = useState(false);
  const [galleryPermissionState, setGalleryPermissionState] = useState<GalleryPermissionState>('none');
  const [galleryFolderName, setGalleryFolderName] = useState<string | null>(null);
  const theme: AppThemeMode = themeOverride === 'auto' ? istInfo.theme : themeOverride;

  const setThemeOverride = useCallback((mode: ThemeOverride) => {
    setThemeOverrideState(mode);
    saveThemeOverride(mode);
  }, []);

  const commitEntryRef = useRef<any>(null);
  const removeEntryRef = useRef<(id: string) => Promise<void>>(async () => {});
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraPhotoRef = useRef<HTMLInputElement | null>(null);
  const cameraVideoRef = useRef<HTMLInputElement | null>(null);
  const loadedRegionalFontsRef = useRef<Set<string>>(new Set());

  const triggerPhotoPicker = useCallback(() => {
    galleryRef.current?.click();
  }, []);

  const triggerCamera = useCallback((mediaType: 'photo' | 'video' = 'photo') => {
    if (mediaType === 'video') cameraVideoRef.current?.click();
    else cameraPhotoRef.current?.click();
  }, []);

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
  });

  useEffect(() => {
    const onWake = () => {
      setScreen('capture');
    };
    window.addEventListener('log-jaya-wake', onWake);
    return () => window.removeEventListener('log-jaya-wake', onWake);
  }, []);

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

  // Dynamically load regional Noto Sans font only when needed so initial load stays fast
  useEffect(() => {
    const langFontMap: Record<string, string> = {
      'bn-IN': 'Noto+Sans+Bengali:wght@400;500;600;700',
      'ta-IN': 'Noto+Sans+Tamil:wght@400;500;600;700',
      'te-IN': 'Noto+Sans+Telugu:wght@400;500;600;700',
      'kn-IN': 'Noto+Sans+Kannada:wght@400;500;600;700',
      'ml-IN': 'Noto+Sans+Malayalam:wght@400;500;600;700',
      'gu-IN': 'Noto+Sans+Gujarati:wght@400;500;600;700',
      'pa-IN': 'Noto+Sans+Gurmukhi:wght@400;500;600;700',
      'od-IN': 'Noto+Sans+Oriya:wght@400;500;600;700',
    };
    const family = langFontMap[profile.languageCode];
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
    if (gallerySupported) {
      void getConnectedGalleryStatus().then((status) => {
        setGalleryConnected(status.connected);
        setGalleryPermissionState(status.permissionState);
        setGalleryFolderName(status.folderName);
      });
    }
  }, [gallerySupported]);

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
      const wasCompleted = Boolean(existing && existing.isCompleted !== false);
      const achievedAt = atIso ?? (wasCompleted ? existing?.achievedAt : undefined) ?? new Date().toISOString();
      const updated: MilestoneProgress = {
        questId,
        achievedAt,
        ageAtAchievementMonths: calculateAgeMonths(profile.dob, achievedAt),
        linkedEntryId: linkedEntryId ?? existing?.linkedEntryId,
        status,
        verificationReason: reason ?? existing?.verificationReason,
        completedSideQuestIds: existing?.completedSideQuestIds ?? [],
        loggedToothIds: existing?.loggedToothIds ?? [],
        isCompleted: true,
      };
      await saveMilestoneProgress(updated);
      progressMapRef.current = { ...progressMapRef.current, [questId]: updated };
      setProgressMap(progressMapRef.current);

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

  const connectGallery = useCallback(async () => {
    const res = await connectGalleryFolder();
    if (res.connected) {
      setGalleryConnected(true);
      setGalleryPermissionState('granted');
      setGalleryFolderName(res.folderName);
      pushToast({
        title: `Gallery connected: ${res.folderName || 'Photos'}`,
        subtitle: 'You can now ask Jaya to attach photos hands-free.',
        tone: 'meadow',
      });
    } else if (res.blockedInIframe) {
      pushToast({
        title: 'Embedded preview restricts folder access',
        subtitle: 'Opening the standard photo picker instead—or open LOG in its own tab to connect a folder.',
        tone: 'gold',
      });
      triggerPhotoPicker();
    } else if (!res.cancelled) {
      pushToast({
        title: 'Could not connect gallery folder',
        subtitle: 'Try selecting a photos folder or use the Add Photo button.',
        tone: 'coral',
      });
    }
  }, [pushToast, triggerPhotoPicker]);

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
        isCompleted: existing ? (existing.isCompleted ?? true) : false,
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
      connectGallery,
      setExternalAudioPlaying: jayaEngine.setExternalAudioPlaying,
      jayaEngine,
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
      connectGallery,
      jayaEngine,
    ],
  );

  const handleGlobalMediaChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        jayaEngine.attachMediaFiles(e.target.files);
        setScreen('capture');
      }
      e.target.value = '';
    },
    [jayaEngine],
  );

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
