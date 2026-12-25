import { useCallback, useEffect, useRef, useState } from 'react';
import { scanAndPickGalleryImages } from '../lib/galleryScanner';
import { evaluateMilestoneVerification, matchMilestoneFromText } from '../lib/guardrails';
import { runJayaReasoning, speakWithJaya, stopJayaSpeaking, transcribeWithSarvam } from '../lib/sarvam';
import {
  buildWakeGreeting,
  deleteChatSession,
  enforceMediaCap,
  loadChatSessions,
  saveChatSession,
} from '../lib/storage';
import type {
  AppScreen,
  ChatSession,
  DialogueTurn,
  DraftEntry,
  EntryFormat,
  FamilyProfile,
  JournalEntry,
  MediaKind,
  MilestoneProgress,
  VerificationStatus,
  VoiceState,
} from '../types/log';
import { MAX_MEDIA_ITEMS, WAKE_PHRASES } from '../types/log';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function hasWakePhrase(text: string): boolean {
  const normalized = text.toLowerCase().trim();
  return WAKE_PHRASES.some((phrase) => normalized.includes(phrase));
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

interface UseJayaVoiceEngineOptions {
  profile: FamilyProfile;
  progressMap: Record<string, MilestoneProgress>;
  entries: JournalEntry[];
  onCommitEntry: (input: {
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
  onDeleteEntry: (id: string) => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
  onRequestPhotoPicker: () => void;
  onRequestCamera: (mediaType: 'photo' | 'video') => void;
  onNotice: (message: string, tone?: 'gold' | 'meadow' | 'coral') => void;
}

export type JayaVoiceEngineReturn = ReturnType<typeof useJayaVoiceEngine>;

export function useJayaVoiceEngine({
  profile,
  progressMap,
  entries,
  onCommitEntry,
  onDeleteEntry,
  onNavigate,
  onRequestPhotoPicker,
  onRequestCamera,
  onNotice,
}: UseJayaVoiceEngineOptions) {
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE_WAKE_LISTENING');
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(true);
  const [wakeSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [caption, setCaption] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatSession[]>(() => loadChatSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const sessions = loadChatSessions();
    const today = new Date().toDateString();
    const todaySession = sessions.find((s) => new Date(s.createdAt).toDateString() === today);
    return todaySession ? todaySession.id : `chat-${Date.now()}`;
  });
  const [turns, setTurns] = useState<DialogueTurn[]>(() => {
    const sessions = loadChatSessions();
    const today = new Date().toDateString();
    const todaySession = sessions.find((s) => new Date(s.createdAt).toDateString() === today);
    return todaySession ? todaySession.turns : [];
  });
  const [draft, setDraft] = useState<DraftEntry | null>(null);
  const [voiceRecorderOpen, setVoiceRecorderOpen] = useState(false);
  const [isRecordingVoiceMemory, setIsRecordingVoiceMemory] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);
  const [activeInputMode, setActiveInputMode] = useState<'voice' | 'text' | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState(0);
  const [photoPickerSuggested, setPhotoPickerSuggested] = useState(false);
  const [lastSavedEntry, setLastSavedEntry] = useState<JournalEntry | null>(null);

  const wakeRecRef = useRef<SpeechRecognitionLike | null>(null);
  const cmdRecRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceMemStopRecRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const voiceMemRecRef = useRef<MediaRecorder | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const voiceMemStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const voiceMemAudioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const voiceMemRafRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const voiceMemMaxTimerRef = useRef<number | null>(null);
  const voiceMemElapsedTimerRef = useRef<number | null>(null);
  const interimTextRef = useRef('');
  const busyRef = useRef(false);
  const externalAudioPlayingRef = useRef(false);
  const lastInputModeRef = useRef<'voice' | 'text'>('voice');
  const sessionIdRef = useRef(activeSessionId);
  const sessionCreatedAtRef = useRef(new Date().toISOString());

  const handsFreeRef = useRef(handsFreeEnabled);
  const stateRef = useRef(voiceState);
  const profileRef = useRef(profile);
  const progressRef = useRef(progressMap);
  const entriesRef = useRef(entries);
  const draftRef = useRef(draft);
  const turnsRef = useRef(turns);
  const onDeleteEntryRef = useRef(onDeleteEntry);
  const onNavigateRef = useRef(onNavigate);

  useEffect(() => { handsFreeRef.current = handsFreeEnabled; }, [handsFreeEnabled]);
  useEffect(() => { stateRef.current = voiceState; }, [voiceState]);
  useEffect(() => { profileRef.current = profile; }, [profile]);
  useEffect(() => { progressRef.current = progressMap; }, [progressMap]);
  useEffect(() => { entriesRef.current = entries; }, [entries]);
  useEffect(() => { draftRef.current = draft; }, [draft]);
  useEffect(() => { turnsRef.current = turns; }, [turns]);
  useEffect(() => { sessionIdRef.current = activeSessionId; }, [activeSessionId]);
  useEffect(() => { onDeleteEntryRef.current = onDeleteEntry; }, [onDeleteEntry]);
  useEffect(() => { onNavigateRef.current = onNavigate; }, [onNavigate]);

  const persistSessionTurns = useCallback((nextTurns: DialogueTurn[]) => {
    if (nextTurns.length === 0) return;
    const firstUser = nextTurns.find((t) => t.role === 'user')?.text ?? nextTurns[0].text;
    const title = firstUser.length > 52 ? `${firstUser.slice(0, 52)}…` : firstUser;
    const updated = saveChatSession({
      id: sessionIdRef.current,
      title,
      turns: nextTurns,
      createdAt: sessionCreatedAtRef.current,
      updatedAt: new Date().toISOString(),
    });
    setChatHistory(updated);
  }, []);

  const stopSilenceMonitor = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const stopWakeListener = useCallback(() => {
    if (wakeRecRef.current) {
      try {
        wakeRecRef.current.onend = null;
        wakeRecRef.current.stop();
      } catch {
        // ignore
      }
      wakeRecRef.current = null;
    }
  }, []);

  const stopCmdRecognizer = useCallback(() => {
    if (cmdRecRef.current) {
      try {
        cmdRecRef.current.onend = null;
        cmdRecRef.current.stop();
      } catch {
        // ignore
      }
      cmdRecRef.current = null;
    }
  }, []);

  const releaseActiveStream = useCallback(() => {
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((t) => t.stop());
      activeStreamRef.current = null;
    }
  }, []);

  const stopVoiceMemoryMonitors = useCallback(() => {
    if (voiceMemRafRef.current !== null) {
      cancelAnimationFrame(voiceMemRafRef.current);
      voiceMemRafRef.current = null;
    }
    if (voiceMemMaxTimerRef.current !== null) {
      window.clearTimeout(voiceMemMaxTimerRef.current);
      voiceMemMaxTimerRef.current = null;
    }
    if (voiceMemElapsedTimerRef.current !== null) {
      window.clearInterval(voiceMemElapsedTimerRef.current);
      voiceMemElapsedTimerRef.current = null;
    }
    if (voiceMemStopRecRef.current) {
      try {
        voiceMemStopRecRef.current.onend = null;
        voiceMemStopRecRef.current.stop();
      } catch {
        // ignore
      }
      voiceMemStopRecRef.current = null;
    }
    if (voiceMemAudioCtxRef.current) {
      void voiceMemAudioCtxRef.current.close().catch(() => {});
      voiceMemAudioCtxRef.current = null;
    }
    setMicLevel(0);
    setRecordingElapsedSec(0);
  }, []);

  const startVoiceMemoryRecordingRef = useRef<() => Promise<void>>(() => Promise.resolve());

  const startUtteranceCaptureRef = useRef<(withGreeting: boolean) => Promise<void>>(() => Promise.resolve());

  const speakAndCaption = useCallback(
    async (text: string, autoContinueAfter: boolean = false) => {
      setCaption(text);
      setIsSpeaking(true);
      await speakWithJaya(text, profileRef.current.languageCode);
      setIsSpeaking(false);

      if (handsFreeRef.current && autoContinueAfter && stateRef.current !== 'SAVED') {
        window.setTimeout(() => {
          if (handsFreeRef.current && stateRef.current !== 'SAVED' && !busyRef.current) {
            void startUtteranceCaptureRef.current(false);
          }
        }, 350);
      }
    },
    [],
  );

  const startWakeListener = useCallback(() => {
    if (!handsFreeRef.current || busyRef.current || externalAudioPlayingRef.current || wakeRecRef.current) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = profileRef.current.languageCode || 'en-IN';

    rec.onresult = (event) => {
      if (
        externalAudioPlayingRef.current ||
        (stateRef.current !== 'IDLE_WAKE_LISTENING' && stateRef.current !== 'AWAITING_CONFIRM_OR_MEDIA')
      ) {
        return;
      }
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i]?.[0]?.transcript ?? '';
        if (hasWakePhrase(chunk)) {
          stopWakeListener();
          window.dispatchEvent(new CustomEvent('log-jaya-wake'));
          return;
        }
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setHandsFreeEnabled(false);
        onNotice('Microphone permission was blocked. Use the text bar below anytime.', 'coral');
      }
    };

    rec.onend = () => {
      wakeRecRef.current = null;
      if (
        handsFreeRef.current &&
        !busyRef.current &&
        !externalAudioPlayingRef.current &&
        (stateRef.current === 'IDLE_WAKE_LISTENING' || stateRef.current === 'AWAITING_CONFIRM_OR_MEDIA')
      ) {
        window.setTimeout(() => startWakeListener(), 400);
      }
    };

    try {
      wakeRecRef.current = rec;
      rec.start();
    } catch {
      wakeRecRef.current = null;
    }
  }, [onNotice, stopWakeListener]);

  const setExternalAudioPlaying = useCallback(
    (playing: boolean) => {
      externalAudioPlayingRef.current = playing;
      if (playing) {
        stopWakeListener();
      } else if (
        handsFreeRef.current &&
        !busyRef.current &&
        (stateRef.current === 'IDLE_WAKE_LISTENING' || stateRef.current === 'AWAITING_CONFIRM_OR_MEDIA')
      ) {
        window.setTimeout(() => startWakeListener(), 350);
      }
    },
    [startWakeListener, stopWakeListener],
  );

  useEffect(() => {
    const onPlayback = (e: Event) => {
      const playing = Boolean((e as CustomEvent<boolean>).detail);
      setExternalAudioPlaying(playing);
    };
    window.addEventListener('log-audio-playback', onPlayback);
    return () => window.removeEventListener('log-audio-playback', onPlayback);
  }, [setExternalAudioPlaying]);

  const commitDraftWithStatus = useCallback(
    async (statusOverride?: VerificationStatus, reasonOverride?: string): Promise<boolean> => {
      const current = draftRef.current;
      if (!current || !current.transcript.trim()) {
        onNotice('Add a short note before saving.', 'coral');
        return false;
      }

      // If parent clicks normal Save and there's an unresolved verification issue, pause politely!
      if (!statusOverride) {
        const issue = evaluateMilestoneVerification({
          text: current.transcript,
          milestoneId: current.milestoneId,
          dob: profileRef.current.dob,
          atIso: current.createdAt ?? new Date().toISOString(),
          progressMap: progressRef.current,
        });
        if (issue) {
          setDraft((prev) =>
            prev
              ? { ...prev, verificationIssue: issue, milestoneId: issue.milestoneId ?? prev.milestoneId }
              : prev,
          );
          setVoiceState('NEEDS_VERIFICATION');
          if (lastInputModeRef.current === 'text') {
            setCaption(issue.question);
          } else {
            await speakAndCaption(issue.question);
          }
          return false;
        }
      }

      const finalStatus: VerificationStatus = statusOverride ?? current.verificationStatus ?? 'verified';
      const finalReason = reasonOverride ?? current.verificationReason ?? current.verificationIssue?.detail;

      const saved = await onCommitEntry({
        format: current.format,
        transcript: current.transcript,
        audioBlob: current.format === 'voice' ? current.audioBlob : undefined,
        mediaBlobs: current.mediaBlobs,
        mediaTypes: current.mediaTypes,
        milestoneId: current.milestoneId,
        verificationStatus: finalStatus,
        verificationReason: finalReason,
        createdAt: current.createdAt,
      });

      setLastSavedEntry(saved);
      setPhotoPickerSuggested(false);
      draftRef.current = null;
      setDraft(null);
      setVoiceRecorderOpen(false);
      setVoiceState('SAVED');
      setCaption(
        finalStatus === 'unverified_note'
          ? 'Saved privately as a Family Note in your Yearly Passport.'
          : finalStatus === 'overridden'
            ? 'Saved privately as an Early Bloomer in your Yearly Passport.'
            : 'Saved privately on this device!',
      );

      window.setTimeout(() => {
        if (stateRef.current === 'SAVED') {
          setVoiceState('IDLE_WAKE_LISTENING');
          if (handsFreeRef.current && lastInputModeRef.current === 'voice') startWakeListener();
        }
      }, 2200);
      return true;
    },
    [onCommitEntry, onNotice, speakAndCaption, startWakeListener],
  );

  const applySuggestedCorrection = useCallback(() => {
    setDraft((prev) => {
      if (!prev || !prev.verificationIssue?.suggestedCorrection) return prev;
      return {
        ...prev,
        transcript: prev.verificationIssue.suggestedCorrection,
        verificationIssue: null,
        verificationStatus: 'verified',
        verificationReason: undefined,
      };
    });
    setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
    setCaption('Updated the wording! Review or tap Save entry.');
  }, []);

  const dismissVerificationToEdit = useCallback(() => {
    setDraft((prev) => (prev ? { ...prev, verificationIssue: null } : prev));
    setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
    setCaption('Edit the details below whenever you are ready.');
  }, []);

  const discardDraft = useCallback(() => {
    stopVoiceMemoryMonitors();
    const activeRec = voiceMemRecRef.current;
    if (activeRec && activeRec.state !== 'inactive') {
      try {
        activeRec.onstop = null;
        activeRec.stop();
      } catch {
        // ignore
      }
      voiceMemRecRef.current = null;
    }
    if (voiceMemStreamRef.current) {
      voiceMemStreamRef.current.getTracks().forEach((t) => t.stop());
      voiceMemStreamRef.current = null;
    }
    setIsRecordingVoiceMemory(false);
    setPhotoPickerSuggested(false);
    draftRef.current = null;
    setDraft(null);
    setVoiceRecorderOpen(false);
    setCaption('');
    setVoiceState('IDLE_WAKE_LISTENING');
    if (handsFreeRef.current && lastInputModeRef.current === 'voice') startWakeListener();
  }, [startWakeListener, stopVoiceMemoryMonitors]);

  const processUtterance = useCallback(
    async (userText: string, mode: 'voice' | 'text' = 'voice') => {
      const trimmed = userText.trim();
      lastInputModeRef.current = mode;
      setActiveInputMode(mode);

      if (!trimmed) {
        setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
        busyRef.current = false;
        setActiveInputMode(null);
        if (mode === 'voice' && handsFreeRef.current) startWakeListener();
        return;
      }

      try {
        setVoiceState('THINKING');
        const userTurn: DialogueTurn = {
          id: `u-${Date.now()}`,
          role: 'user',
          text: trimmed,
          timestamp: new Date().toISOString(),
        };
        const nextTurns = [...turnsRef.current, userTurn];
        turnsRef.current = nextTurns;
        setTurns(nextTurns);
        persistSessionTurns(nextTurns);

        const reasoning = await runJayaReasoning(
          nextTurns,
          profileRef.current,
          draftRef.current,
          entriesRef.current,
        );
        setUsingFallback(reasoning.usedFallback);

        let replyTextToSpeak = reasoning.reply;
        let shouldAutoStartVoiceRecorder = false;
        let didCommitSave = false;
        let didDiscardOrNavigate = false;

        let nextDraft = draftRef.current;

        for (const tc of reasoning.toolCalls) {
          if (tc.name === 'create_entry') {
            const nextFormat: EntryFormat = tc.args.format === 'voice' ? 'voice' : 'text';
            const nextTranscript =
              typeof tc.args.transcript === 'string' && tc.args.transcript.trim()
                ? tc.args.transcript.trim()
                : nextDraft?.transcript || trimmed;
            const nextMilestoneId =
              tc.args.milestone_id ||
              matchMilestoneFromText(nextTranscript) ||
              nextDraft?.milestoneId;

            nextDraft = {
              format: nextFormat,
              transcript: nextTranscript,
              followUpNeeded: Boolean(tc.args.follow_up_needed),
              // Strict format separation: never keep command audio on text entries
              audioBlob: nextFormat === 'voice' ? nextDraft?.audioBlob : undefined,
              mediaBlobs: nextDraft?.mediaBlobs ?? [],
              mediaTypes: nextDraft?.mediaTypes ?? [],
              milestoneId: nextMilestoneId,
              verificationIssue: null,
              createdAt: nextDraft?.createdAt ?? new Date().toISOString(),
            };
            draftRef.current = nextDraft;
            setDraft(nextDraft);
          } else if (tc.name === 'save_entry') {
            if (nextDraft && nextDraft.transcript.trim()) {
              const explicitOverride =
                tc.args.status === 'overridden' || tc.args.status === 'unverified_note'
                  ? tc.args.status
                  : undefined;
              const saved = await commitDraftWithStatus(explicitOverride);
              if (saved) {
                nextDraft = null;
                didCommitSave = true;
              } else {
                // Guardrail triggered NEEDS_VERIFICATION; let verification prompt take over cleanly
                return;
              }
            } else {
              replyTextToSpeak = 'There is no active draft to save yet. Tell me a moment first.';
            }
          } else if (tc.name === 'discard_draft') {
            discardDraft();
            nextDraft = null;
            didDiscardOrNavigate = true;
          } else if (tc.name === 'delete_entry') {
            const sorted = [...entriesRef.current].sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            );
            const kw = tc.args.keyword?.trim().toLowerCase() ?? '';
            const match =
              tc.args.target === 'by_keyword' && kw
                ? sorted.find(
                    (e) =>
                      e.transcript.toLowerCase().includes(kw) ||
                      (e.milestoneId?.toLowerCase().includes(kw) ?? false),
                  )
                : sorted[0];

            if (match) {
              await onDeleteEntryRef.current(match.id);
              const snippet = match.transcript.trim().slice(0, 60);
              replyTextToSpeak = `Deleted the entry: "${snippet}${match.transcript.length > 60 ? '...' : ''}".`;
            } else {
              replyTextToSpeak = kw
                ? `I couldn't find a saved entry matching "${tc.args.keyword}".`
                : 'There are no saved entries to delete.';
            }
            didDiscardOrNavigate = true;
          } else if (tc.name === 'list_recent_entries') {
            const limit = Math.min(5, Math.max(1, Math.round(tc.args.limit ?? 3)));
            const sorted = [...entriesRef.current]
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .slice(0, limit);
            if (sorted.length === 0) {
              replyTextToSpeak = 'You have not saved any memories yet.';
            } else {
              const summaryList = sorted
                .map((e, i) => {
                  const dateStr = new Date(e.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  });
                  const cleanText = e.transcript.replace(/\s+/g, ' ').trim().slice(0, 70);
                  return `${i + 1}. ${dateStr}: ${cleanText}`;
                })
                .join(' ');
              replyTextToSpeak = `Here are your latest ${sorted.length} ${sorted.length === 1 ? 'entry' : 'entries'}: ${summaryList}`;
            }
          } else if (tc.name === 'navigate_to') {
            const targetScreen = tc.args.screen;
            if (
              targetScreen === 'quests' ||
              targetScreen === 'capture' ||
              targetScreen === 'passport' ||
              targetScreen === 'profile'
            ) {
              onNavigateRef.current(targetScreen);
              didDiscardOrNavigate = true;
            }
          } else if (tc.name === 'scan_and_attach_gallery_photo') {
            const scanResult = await scanAndPickGalleryImages({
              count: tc.args.count ?? 1,
              query: tc.args.query,
              pickLatest: tc.args.pick_latest ?? true,
            });

            if (scanResult.status === 'attached' && scanResult.files.length > 0) {
              const base: DraftEntry = nextDraft ?? {
                format: 'text',
                transcript: '',
                followUpNeeded: false,
                mediaBlobs: [],
                mediaTypes: [],
                createdAt: new Date().toISOString(),
              };
              const incomingTypes: MediaKind[] = scanResult.files.map(() => 'image');
              const capped = enforceMediaCap(
                [...base.mediaBlobs, ...scanResult.files],
                [...base.mediaTypes, ...incomingTypes],
              );
              if (capped.trimmed) {
                onNotice(`Maximum ${MAX_MEDIA_ITEMS} photos or videos per memory.`, 'gold');
              }
              nextDraft = {
                ...base,
                mediaBlobs: capped.mediaBlobs,
                mediaTypes: capped.mediaTypes,
              };
              draftRef.current = nextDraft;
              setDraft(nextDraft);
              setPhotoPickerSuggested(false);
              const folderLabel = scanResult.folderName || 'your gallery';
              replyTextToSpeak = `Attached ${scanResult.files.length} ${
                scanResult.files.length === 1 ? 'photo' : 'photos'
              } from ${folderLabel}. Say "save it" when you're ready.`;
            } else {
              setPhotoPickerSuggested(true);
              onRequestPhotoPicker();
              replyTextToSpeak =
                scanResult.status === 'permission_denied'
                  ? 'Open History and tap Gallery to re-authorize your folder, or pick a photo below.'
                  : scanResult.status === 'empty'
                    ? 'No matching photos were found in that folder. Opening the photo picker instead.'
                    : 'Opening your photo picker. Open History and tap Connect Gallery once for hands-free photo scanning.';
            }
          } else if (tc.name === 'request_photo_picker') {
            setPhotoPickerSuggested(true);
            onRequestPhotoPicker();
          } else if (tc.name === 'request_camera') {
            onRequestCamera(tc.args.media_type === 'video' ? 'video' : 'photo');
          } else if (tc.name === 'request_voice_recorder') {
            setVoiceRecorderOpen(true);
            if (tc.args.auto_start !== false) {
              shouldAutoStartVoiceRecorder = true;
            }
          }
        }

        const assistantTurn: DialogueTurn = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: replyTextToSpeak,
          timestamp: new Date().toISOString(),
        };
        const updatedTurns = [...turnsRef.current, assistantTurn];
        turnsRef.current = updatedTurns;
        setTurns(updatedTurns);
        persistSessionTurns(updatedTurns);

        if (shouldAutoStartVoiceRecorder) {
          if (mode === 'voice') {
            await speakAndCaption(replyTextToSpeak, false);
          } else {
            setCaption(replyTextToSpeak);
          }
          await startVoiceMemoryRecordingRef.current();
          return;
        }

        if (didCommitSave) {
          if (mode === 'voice') {
            await speakAndCaption(replyTextToSpeak, false);
          }
          return;
        }

        if (didDiscardOrNavigate) {
          if (mode === 'voice') {
            await speakAndCaption(replyTextToSpeak, false);
          } else {
            setCaption(replyTextToSpeak);
          }
          return;
        }

        // Run CDC/AAP/ADA anti-absurdity checks whenever a draft exists
        if (nextDraft && nextDraft.transcript.trim()) {
          const issue = evaluateMilestoneVerification({
            text: nextDraft.transcript,
            milestoneId: nextDraft.milestoneId,
            dob: profileRef.current.dob,
            atIso: nextDraft.createdAt ?? new Date().toISOString(),
            progressMap: progressRef.current,
          });

          if (issue) {
            const updated: DraftEntry = {
              ...nextDraft,
              milestoneId: issue.milestoneId ?? nextDraft.milestoneId,
              verificationIssue: issue,
            };
            draftRef.current = updated;
            setDraft(updated);
            setVoiceState('NEEDS_VERIFICATION');
            if (mode === 'text') {
              setCaption('');
            } else {
              await speakAndCaption(issue.question, true);
            }
            return;
          }
        }

        const wantsEnd = /\b(stop|bye|goodbye|that's all|thank you|thanks|done|exit)\b/i.test(trimmed);
        if (wantsEnd && mode === 'voice') {
          await speakAndCaption("You're very welcome! Say Hey Jaya whenever you want to chat again.", false);
          setVoiceState('IDLE_WAKE_LISTENING');
          if (handsFreeRef.current) startWakeListener();
          return;
        }

        const wantsSaveNow = /\b(save\s+it\s+as\s+is|save\s+as\s+is|just\s+save|save\s+now)\b/i.test(trimmed);
        if (wantsSaveNow && nextDraft) {
          await commitDraftWithStatus('verified');
          if (mode === 'voice') {
            await speakAndCaption(replyTextToSpeak, false);
          }
          return;
        }

        setVoiceState(nextDraft ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
        if (mode === 'text') {
          setCaption('');
        } else {
          await speakAndCaption(replyTextToSpeak, true);
        }
      } catch {
        onNotice('Jaya hit a snag processing that note. Please try again.', 'coral');
        setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
      } finally {
        busyRef.current = false;
        setActiveInputMode(null);
      }
    },
    [commitDraftWithStatus, discardDraft, onNotice, onRequestCamera, onRequestPhotoPicker, persistSessionTurns, speakAndCaption, startWakeListener],
  );

  const finishUtteranceRecording = useCallback(() => {
    stopSilenceMonitor();
    stopCmdRecognizer();
    const rec = mediaRecRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  }, [stopCmdRecognizer, stopSilenceMonitor]);

  const startUtteranceCapture = useCallback(
    async (withGreeting: boolean) => {
      if (busyRef.current) return;
      busyRef.current = true;
      lastInputModeRef.current = 'voice';
      setActiveInputMode('voice');
      stopWakeListener();
      stopJayaSpeaking();

      if (withGreeting) {
        const greeting = buildWakeGreeting(profileRef.current);
        setVoiceState('GREETED_LISTENING');
        await speakAndCaption(greeting);
      } else {
        setVoiceState('GREETED_LISTENING');
        setCaption('Listening...');
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        onNotice('Microphone unavailable in this browser. Type your moment below.', 'coral');
        setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
        busyRef.current = false;
        setActiveInputMode(null);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        activeStreamRef.current = stream;

        interimTextRef.current = '';
        const Ctor = getSpeechRecognitionCtor();
        if (Ctor) {
          try {
            const cmdRec = new Ctor();
            cmdRec.continuous = true;
            cmdRec.interimResults = true;
            cmdRec.lang = profileRef.current.languageCode || 'en-IN';
            cmdRec.onresult = (ev) => {
              let full = '';
              for (let i = 0; i < ev.results.length; i++) {
                full += ev.results[i]?.[0]?.transcript ?? '';
              }
              interimTextRef.current = full.trim();
            };
            cmdRec.start();
            cmdRecRef.current = cmdRec;
          } catch {
            // optional parallel transcript
          }
        }

        const mime = pickRecorderMimeType();
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        const chunks: BlobPart[] = [];
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        rec.onstop = async () => {
          stopSilenceMonitor();
          stopCmdRecognizer();
          releaseActiveStream();
          mediaRecRef.current = null;

          try {
            const commandBlob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
            const fallbackTranscript = interimTextRef.current;

            setVoiceState('TRANSCRIBING');
            setCaption('Transcribing your note...');

            const stt = await transcribeWithSarvam(commandBlob, profileRef.current.languageCode);
            // Strict format separation: command audio blob is discarded immediately here
            const finalText = stt.transcript || fallbackTranscript;
            if (stt.usedFallback) setUsingFallback(true);

            if (!finalText) {
              setCaption('I didn’t hear a note clearly. Tap the mic or type below.');
              setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
              busyRef.current = false;
              if (handsFreeRef.current) startWakeListener();
              return;
            }

            await processUtterance(finalText);
          } catch {
            onNotice('Could not finish processing your voice note. Try again or type below.', 'coral');
            setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
            busyRef.current = false;
            if (handsFreeRef.current) startWakeListener();
          }
        };

        mediaRecRef.current = rec;
        rec.start();

        // Silence auto-stop for hands-free parents
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          ctx.createMediaStreamSource(stream).connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          let spokeOnce = false;
          let silentSince = Date.now();

          let lastLevelUpdate = 0;
          const tick = () => {
            if (!mediaRecRef.current || mediaRecRef.current.state === 'inactive') return;
            analyser.getByteFrequencyData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) sum += buf[i];
            const avg = sum / buf.length;
            const now = performance.now();
            if (now - lastLevelUpdate > 65) {
              lastLevelUpdate = now;
              setMicLevel(Math.min(1, avg / 55));
            }
            if (avg > 18) {
              spokeOnce = true;
              silentSince = Date.now();
            } else if (spokeOnce && Date.now() - silentSince > 1900) {
              finishUtteranceRecording();
              return;
            }
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        } catch {
          // rely on manual tap / safety timer
        }

        maxTimerRef.current = window.setTimeout(() => {
          finishUtteranceRecording();
        }, 18000);
      } catch {
        releaseActiveStream();
        onNotice('Microphone access failed. Check browser permissions or use text input.', 'coral');
        setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
        busyRef.current = false;
      }
    },
    [
      finishUtteranceRecording,
      onNotice,
      processUtterance,
      releaseActiveStream,
      speakAndCaption,
      startWakeListener,
      stopCmdRecognizer,
      stopSilenceMonitor,
      stopWakeListener,
    ],
  );

  useEffect(() => {
    startUtteranceCaptureRef.current = (withGreeting: boolean) => startUtteranceCapture(withGreeting);
  }, [startUtteranceCapture]);

  useEffect(() => {
    if (wakeSupported) {
      const tryStart = () => {
        startWakeListener();
        window.removeEventListener('click', tryStart);
        window.removeEventListener('keydown', tryStart);
      };
      window.addEventListener('click', tryStart);
      window.addEventListener('keydown', tryStart);
      return () => {
        window.removeEventListener('click', tryStart);
        window.removeEventListener('keydown', tryStart);
      };
    }
  }, [wakeSupported, startWakeListener]);

  useEffect(() => {
    const onWake = () => {
      void startUtteranceCapture(true);
    };
    window.addEventListener('log-jaya-wake', onWake);
    return () => window.removeEventListener('log-jaya-wake', onWake);
  }, [startUtteranceCapture]);

  const toggleHandsFree = useCallback(async () => {
    if (handsFreeRef.current) {
      setHandsFreeEnabled(false);
      stopWakeListener();
      stopJayaSpeaking();
      setCaption('Hands-free listening paused.');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onNotice('Microphone not available here. Use the text command bar.', 'coral');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setHandsFreeEnabled(true);
      handsFreeRef.current = true;
      setVoiceState('IDLE_WAKE_LISTENING');
      setCaption(
        wakeSupported
          ? 'Say "Hey Jaya" or "ज्या" anytime to capture a moment.'
          : 'Mic ready! Tap Talk to Jaya whenever your hands are free.',
      );
      if (wakeSupported) startWakeListener();
    } catch {
      onNotice('Allow microphone access for hands-free listening.', 'coral');
    }
  }, [onNotice, startWakeListener, stopWakeListener, wakeSupported]);

  const stopVoiceMemoryRecording = useCallback(() => {
    stopVoiceMemoryMonitors();
    const rec = voiceMemRecRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  }, [stopVoiceMemoryMonitors]);

  const submitTextCommand = useCallback(
    async (text: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      stopWakeListener();
      stopJayaSpeaking();
      stopVoiceMemoryRecording();
      setIsSpeaking(false);
      setVoiceRecorderOpen(false);
      await processUtterance(text, 'text');
    },
    [processUtterance, stopVoiceMemoryRecording, stopWakeListener],
  );

  const loadChatSession = useCallback((session: ChatSession) => {
    stopWakeListener();
    stopJayaSpeaking();
    setIsSpeaking(false);
    sessionIdRef.current = session.id;
    sessionCreatedAtRef.current = session.createdAt;
    setActiveSessionId(session.id);
    turnsRef.current = session.turns;
    setTurns(session.turns);
    draftRef.current = null;
    setDraft(null);
    setPhotoPickerSuggested(false);
    setCaption('');
    setVoiceState('IDLE_WAKE_LISTENING');
  }, [stopWakeListener]);

  const startNewChat = useCallback(() => {
    const nextId = `chat-${Date.now()}`;
    sessionIdRef.current = nextId;
    sessionCreatedAtRef.current = new Date().toISOString();
    setActiveSessionId(nextId);
    turnsRef.current = [];
    setTurns([]);
    draftRef.current = null;
    setDraft(null);
    setPhotoPickerSuggested(false);
    setLastSavedEntry(null);
    setCaption('');
    setVoiceState('IDLE_WAKE_LISTENING');
  }, []);

  const removeChatSession = useCallback((sessionId: string) => {
    const updated = deleteChatSession(sessionId);
    setChatHistory(updated);
    if (sessionIdRef.current === sessionId) {
      const nextId = `chat-${Date.now()}`;
      sessionIdRef.current = nextId;
      sessionCreatedAtRef.current = new Date().toISOString();
      setActiveSessionId(nextId);
      turnsRef.current = [];
      setTurns([]);
    }
  }, []);

  const primeDraftForMilestone = useCallback((milestoneId: string, title: string) => {
    const next: DraftEntry = {
      format: 'text',
      transcript: `${title}: `,
      followUpNeeded: false,
      mediaBlobs: [],
      mediaTypes: [],
      milestoneId,
      verificationIssue: null,
      createdAt: new Date().toISOString(),
    };
    draftRef.current = next;
    setDraft(next);
    setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
    setCaption(`Draft started for "${title}". Speak or finish your note below.`);
  }, []);

  const attachMediaFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const blobs: Blob[] = [];
      const types: MediaKind[] = [];
      for (const file of Array.from(files)) {
        if (file.type.startsWith('video/')) {
          blobs.push(file);
          types.push('video');
        } else if (file.type.startsWith('image/')) {
          blobs.push(file);
          types.push('image');
        }
      }
      if (blobs.length === 0) {
        onNotice('Please choose photo or video files.', 'coral');
        return;
      }

      setDraft((prev) => {
        const base: DraftEntry = prev ?? {
          format: 'text',
          transcript: '',
          followUpNeeded: false,
          mediaBlobs: [],
          mediaTypes: [],
          createdAt: new Date().toISOString(),
        };
        const capped = enforceMediaCap([...base.mediaBlobs, ...blobs], [...base.mediaTypes, ...types]);
        if (capped.trimmed) {
          onNotice(`Maximum ${MAX_MEDIA_ITEMS} photos or videos per memory.`, 'gold');
        }
        return {
          ...base,
          mediaBlobs: capped.mediaBlobs,
          mediaTypes: capped.mediaTypes,
        };
      });
      setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
    },
    [onNotice],
  );

  const removeMediaAt = useCallback((index: number) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            mediaBlobs: prev.mediaBlobs.filter((_, i) => i !== index),
            mediaTypes: prev.mediaTypes.filter((_, i) => i !== index),
          }
        : prev,
    );
  }, []);

  const updateDraftTranscript = useCallback((text: string) => {
    setDraft((prev) =>
      prev ? { ...prev, transcript: text, verificationIssue: null } : prev,
    );
  }, []);

  const updateDraftMilestone = useCallback((milestoneId: string | undefined) => {
    setDraft((prev) => (prev ? { ...prev, milestoneId, verificationIssue: null } : prev));
  }, []);

  const toggleDraftFormat = useCallback((format: EntryFormat) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            format,
            audioBlob: format === 'voice' ? prev.audioBlob : undefined,
          }
        : prev,
    );
    setVoiceRecorderOpen(format === 'voice');
  }, []);

  const startVoiceMemoryRecording = useCallback(async () => {
    if (voiceMemRecRef.current && voiceMemRecRef.current.state !== 'inactive') {
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      onNotice('Microphone unavailable for recording a voice memory.', 'coral');
      setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
      return;
    }
    stopWakeListener();
    stopJayaSpeaking();
    stopVoiceMemoryMonitors();
    setVoiceRecorderOpen(true);
    setVoiceState('AWAITING_CONFIRM_OR_MEDIA');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceMemStreamRef.current = stream;
      const mime = pickRecorderMimeType();
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        stopVoiceMemoryMonitors();
        if (voiceMemStreamRef.current) {
          voiceMemStreamRef.current.getTracks().forEach((t) => t.stop());
          voiceMemStreamRef.current = null;
        }
        voiceMemRecRef.current = null;
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        const fallbackLabel = `Voice memory with ${profileRef.current.childName || 'our little one'}.`;
        const currentTranscript = draftRef.current?.transcript?.trim() ?? '';
        const shouldAutoTranscribe =
          blob.size > 800 && (!currentTranscript || currentTranscript === fallbackLabel);

        const nextDraft: DraftEntry = {
          format: 'voice',
          transcript: currentTranscript || fallbackLabel,
          followUpNeeded: false,
          audioBlob: blob,
          mediaBlobs: draftRef.current?.mediaBlobs ?? [],
          mediaTypes: draftRef.current?.mediaTypes ?? [],
          milestoneId: draftRef.current?.milestoneId,
          createdAt: draftRef.current?.createdAt ?? new Date().toISOString(),
        };
        draftRef.current = nextDraft;
        setDraft(nextDraft);
        setIsRecordingVoiceMemory(false);
        setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
        setCaption('Voice clip recorded! Say "save it" or tap Save.');
        if (handsFreeRef.current) {
          window.setTimeout(() => startWakeListener(), 350);
        }

        if (shouldAutoTranscribe) {
          void transcribeWithSarvam(blob, profileRef.current.languageCode).then((res) => {
            const spoken = res.transcript.trim();
            if (!spoken) return;
            setDraft((prev) => {
              if (!prev || prev.audioBlob !== blob) return prev;
              const prevText = prev.transcript.trim();
              if (prevText && prevText !== fallbackLabel) return prev;
              const matched = matchMilestoneFromText(spoken) ?? prev.milestoneId;
              const updated = { ...prev, transcript: spoken, milestoneId: matched };
              draftRef.current = updated;
              return updated;
            });
          });
        }
      };

      voiceMemRecRef.current = rec;
      rec.start();
      setIsRecordingVoiceMemory(true);
      setRecordingElapsedSec(0);
      setCaption('Recording voice memory… pause or say "stop recording" when done.');

      voiceMemElapsedTimerRef.current = window.setInterval(() => {
        setRecordingElapsedSec((s) => s + 1);
      }, 1000);

      // 1) AudioContext silence detector (2400ms silence after speech detected) + live mic meter
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        voiceMemAudioCtxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        let spokeOnce = false;
        let silentSince = Date.now();
        let lastLevelUpdate = 0;

        const tick = () => {
          if (!voiceMemRecRef.current || voiceMemRecRef.current.state === 'inactive') return;
          analyser.getByteFrequencyData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i];
          const avg = sum / buf.length;
          const now = performance.now();
          if (now - lastLevelUpdate > 65) {
            lastLevelUpdate = now;
            setMicLevel(Math.min(1, avg / 55));
          }
          if (avg > 18) {
            spokeOnce = true;
            silentSince = Date.now();
          } else if (spokeOnce && Date.now() - silentSince > 2400) {
            stopVoiceMemoryRecording();
            return;
          }
          voiceMemRafRef.current = requestAnimationFrame(tick);
        };
        voiceMemRafRef.current = requestAnimationFrame(tick);
      } catch {
        // Silence detector optional; voice-stop recognition + 45s safety timer still active
      }

      // 2) Parallel SpeechRecognition listener for hands-free stop phrases (auto-restarts while recording)
      const Ctor = getSpeechRecognitionCtor();
      if (Ctor) {
        const attachStopRecognizer = () => {
          if (!voiceMemRecRef.current || voiceMemRecRef.current.state !== 'recording') return;
          try {
            const stopRec = new Ctor();
            stopRec.continuous = true;
            stopRec.interimResults = true;
            stopRec.lang = profileRef.current.languageCode || 'en-IN';
            stopRec.onresult = (ev) => {
              for (let i = ev.resultIndex; i < ev.results.length; i++) {
                const text = (ev.results[i]?.[0]?.transcript ?? '').toLowerCase();
                if (
                  /\b(stop|finish|done|save)\s+(recording|now)\b/.test(text) ||
                  /रिकॉर्डिंग\s*बंद|बंद\s*करो/.test(text)
                ) {
                  stopVoiceMemoryRecording();
                  return;
                }
              }
            };
            stopRec.onend = () => {
              voiceMemStopRecRef.current = null;
              if (voiceMemRecRef.current && voiceMemRecRef.current.state === 'recording') {
                window.setTimeout(attachStopRecognizer, 250);
              }
            };
            voiceMemStopRecRef.current = stopRec;
            stopRec.start();
          } catch {
            // ignore speech recognition errors
          }
        };
        attachStopRecognizer();
      }

      // 3) 45s safety timeout
      voiceMemMaxTimerRef.current = window.setTimeout(() => {
        stopVoiceMemoryRecording();
      }, 45000);
    } catch {
      stopVoiceMemoryMonitors();
      if (voiceMemStreamRef.current) {
        voiceMemStreamRef.current.getTracks().forEach((t) => t.stop());
        voiceMemStreamRef.current = null;
      }
      setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
      onNotice('Could not start voice memory recorder.', 'coral');
    }
  }, [onNotice, startWakeListener, stopVoiceMemoryMonitors, stopVoiceMemoryRecording, stopWakeListener]);

  useEffect(() => {
    startVoiceMemoryRecordingRef.current = startVoiceMemoryRecording;
  }, [startVoiceMemoryRecording]);

  useEffect(() => {
    return () => {
      stopWakeListener();
      stopCmdRecognizer();
      stopSilenceMonitor();
      stopVoiceMemoryMonitors();
      releaseActiveStream();
      stopJayaSpeaking();
      if (voiceMemStreamRef.current) {
        voiceMemStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [
    releaseActiveStream,
    stopCmdRecognizer,
    stopSilenceMonitor,
    stopVoiceMemoryMonitors,
    stopWakeListener,
  ]);

  const clearPhotoPickerSuggestion = useCallback(() => {
    setPhotoPickerSuggested(false);
  }, []);

  return {
    voiceState,
    handsFreeEnabled,
    wakeSupported,
    caption,
    turns,
    draft,
    voiceRecorderOpen,
    setVoiceRecorderOpen,
    isRecordingVoiceMemory,
    recordingElapsedSec,
    isSpeaking,
    activeInputMode,
    micLevel,
    usingFallback,
    photoPickerSuggested,
    clearPhotoPickerSuggestion,
    lastSavedEntry,
    chatHistory,
    activeSessionId,
    loadChatSession,
    startNewChat,
    removeChatSession,
    toggleHandsFree,
    startUtteranceCapture,
    finishUtteranceRecording,
    submitTextCommand,
    primeDraftForMilestone,
    attachMediaFiles,
    removeMediaAt,
    updateDraftTranscript,
    updateDraftMilestone,
    toggleDraftFormat,
    commitDraftWithStatus,
    applySuggestedCorrection,
    dismissVerificationToEdit,
    discardDraft,
    startVoiceMemoryRecording,
    stopVoiceMemoryRecording,
    setExternalAudioPlaying,
  };
}
