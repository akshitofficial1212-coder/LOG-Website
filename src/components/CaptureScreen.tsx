import { BUILD_STAMP } from '../lib/buildInfo';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  History,
  ImagePlus,
  Mic,
  Plus,
  Send,
  Share2,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG } from '../data/milestones';
import { calculateAgeMonths, getStartingQuestIndex } from '../lib/guardrails';
import { getCaptureRecommendations, normalizeLanguageCode } from '../lib/languageCopy';
import { shareMemoryWithFamily } from '../lib/shareMoment';
import type { MediaKind, MilestoneProgress } from '../types/log';
import { isMilestoneCompleted, MAX_MEDIA_ITEMS } from '../types/log';

const REC_CACHE_KEY = 'log_capture_recommendations_cache_v3';
const REC_INTERVAL_MS = 2500;

type AgeStage = 'infant' | 'toddler' | 'preschool' | 'school' | 'tween' | 'teen' | 'young_adult';

function getAgeStage(ageMonths: number | null): AgeStage {
  if (ageMonths === null || ageMonths < 18) return 'infant';
  if (ageMonths < 36) return 'toddler';
  if (ageMonths < 72) return 'preschool';
  if (ageMonths < 108) return 'school';
  if (ageMonths < 156) return 'tween';
  if (ageMonths < 216) return 'teen';
  return 'young_adult';
}

interface CachedRecommendations {
  childKey: string;
  items: string[];
  updatedAt: number;
}

function buildDefaultRecommendations(
  childName: string,
  ageMonths: number | null,
  progressMap: Record<string, MilestoneProgress>,
  languageCode: string,
): string[] {
  const lang = normalizeLanguageCode(languageCode);
  const name = childName.trim() || 'Baby';
  const stage = getAgeStage(ageMonths);
  const base = getCaptureRecommendations(lang, childName, stage);

  if (lang !== 'en-IN') {
    return base.slice(0, 10);
  }

  const startIdx = getStartingQuestIndex(ageMonths);
  const unachievedHints = MILESTONE_CATALOG.slice(startIdx)
    .filter((m) => !isMilestoneCompleted(progressMap[m.id]))
    .slice(0, 3)
    .map((m) => `${name}: ${m.title}`);

  const merged = Array.from(new Set([...base, ...unachievedHints]));
  return merged.slice(0, 10);
}

function loadCachedRecommendations(
  childName: string,
  ageMonths: number | null,
  progressMap: Record<string, MilestoneProgress>,
  languageCode: string,
): string[] {
  const lang = normalizeLanguageCode(languageCode);
  const stage = getAgeStage(ageMonths);
  const childKey = `${childName.trim().toLowerCase()}::${stage}::${lang}`;
  const defaults = buildDefaultRecommendations(childName, ageMonths, progressMap, lang);
  try {
    const raw = localStorage.getItem(REC_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachedRecommendations;
      if (
        parsed &&
        parsed.childKey === childKey &&
        Array.isArray(parsed.items) &&
        parsed.items.length > 0
      ) {
        const merged = Array.from(new Set([...parsed.items, ...defaults])).slice(0, 12);
        return merged;
      }
    }
    const payload: CachedRecommendations = {
      childKey,
      items: defaults,
      updatedAt: Date.now(),
    };
    localStorage.setItem(REC_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // localStorage unavailable; fall back to in-memory recommendations
  }
  return defaults;
}

function cacheUsedRecommendation(
  childName: string,
  ageMonths: number | null,
  prompt: string,
  current: string[],
  languageCode: string,
): string[] {
  const trimmed = prompt.trim();
  if (!trimmed) return current;
  const lang = normalizeLanguageCode(languageCode);
  const stage = getAgeStage(ageMonths);
  const childKey = `${childName.trim().toLowerCase()}::${stage}::${lang}`;
  const next = Array.from(new Set([trimmed, ...current])).slice(0, 12);
  try {
    const payload: CachedRecommendations = {
      childKey,
      items: next,
      updatedAt: Date.now(),
    };
    localStorage.setItem(REC_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
  return next;
}

function MediaThumb({ blob, kind, onRemove }: { blob: Blob; kind: MediaKind; onRemove: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  return (
    <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-surface-container shrink-0 border-2 border-dashed border-outline-variant p-0.5">
      {url && (kind === 'video' ? (
        <video src={url} className="w-full h-full object-cover rounded-lg" muted playsInline />
      ) : (
        <img src={url} alt="Draft attachment" className="w-full h-full object-cover rounded-lg" />
      ))}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove attachment"
        className="absolute top-0.5 right-0.5 w-7 h-7 rounded-full bg-ink-black/80 text-on-ink-black flex items-center justify-center cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function VoiceClipPreview({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return (
    <div className="rounded-xl bg-surface-low p-3 flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5 font-playful text-xs font-bold text-meadow-green">
        <Volume2 className="w-3.5 h-3.5" />
        <span>Saved voice memory clip</span>
      </div>
      {url && <audio src={url} controls className="w-full h-8" />}
    </div>
  );
}

export const CaptureScreen: React.FC = () => {
  const {
    profile,
    progressMap,
    pendingQuestLog,
    clearPendingQuestLog,
    setScreen,
    setJayaListening,
    pendingVoiceTrigger,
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
    approvePhotosOnce,
    clearVault,
    pushToast,
    jayaEngine: engine,
  } = useLog();

  const [textInput, setTextInput] = useState('');
  const [draftDetailsOpen, setDraftDetailsOpen] = useState(false);

  const {
    primeDraftForMilestone,
    voiceState,
    startUtteranceCapture,
    finishUtteranceRecording,
  } = engine;

  useEffect(() => {
    if (pendingQuestLog) {
      primeDraftForMilestone(pendingQuestLog.questId, pendingQuestLog.title);
      clearPendingQuestLog();
    }
  }, [clearPendingQuestLog, pendingQuestLog, primeDraftForMilestone]);

  const [historyOpen, setHistoryOpen] = useState(false);

  const isListening = voiceState === 'GREETED_LISTENING';
  const isBusy = voiceState === 'TRANSCRIBING' || voiceState === 'THINKING';
  const isJayaAwake =
    isListening ||
    voiceState === 'TRANSCRIBING' ||
    (voiceState === 'THINKING' && engine.activeInputMode === 'voice') ||
    engine.isSpeaking;

  useEffect(() => {
    setJayaListening(isJayaAwake);
    return () => setJayaListening(false);
  }, [isJayaAwake, setJayaListening]);

  useEffect(() => {
    if (!historyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHistoryOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyOpen]);

  useEffect(() => {
    if (!pendingVoiceTrigger) return;
    consumeVoiceTrigger();
    if (voiceState === 'GREETED_LISTENING') {
      finishUtteranceRecording();
    } else if (voiceState !== 'TRANSCRIBING' && voiceState !== 'THINKING') {
      void startUtteranceCapture(true);
    }
  }, [
    pendingVoiceTrigger,
    consumeVoiceTrigger,
    voiceState,
    finishUtteranceRecording,
    startUtteranceCapture,
  ]);

  const childAgeMonths = useMemo(() => calculateAgeMonths(profile.dob), [profile.dob]);

  const [recommendations, setRecommendations] = useState<string[]>(() =>
    loadCachedRecommendations(profile.childName, childAgeMonths, progressMap, profile.languageCode),
  );

  useEffect(() => {
    setRecommendations(
      loadCachedRecommendations(profile.childName, childAgeMonths, progressMap, profile.languageCode),
    );
  }, [profile.childName, childAgeMonths, progressMap, profile.languageCode]);

  const [recTicker, setRecTicker] = useState<{ index: number; prevIndex: number; tick: number }>({
    index: 0,
    prevIndex: 0,
    tick: 0,
  });

  const recCount = recommendations.length;

  useEffect(() => {
    if (textInput.length > 0 || recCount <= 1) return;
    const timer = window.setInterval(() => {
      setRecTicker((prev) => ({
        prevIndex: prev.index % recCount,
        index: (prev.index + 1) % recCount,
        tick: prev.tick + 1,
      }));
    }, REC_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [recCount, textInput.length]);

  const activeRecommendation = useMemo(
    () => recommendations[recTicker.index % Math.max(1, recCount)] ?? '',
    [recommendations, recTicker.index, recCount],
  );
  const previousRecommendation = useMemo(
    () => recommendations[recTicker.prevIndex % Math.max(1, recCount)] ?? '',
    [recommendations, recTicker.prevIndex, recCount],
  );

  const runCachedCommand = useCallback(
    (cmd: string) => {
      const cleaned = cmd.trim();
      if (!cleaned || isBusy) return;
      setRecommendations((prev) =>
        cacheUsedRecommendation(profile.childName, childAgeMonths, cleaned, prev, profile.languageCode),
      );
      void engine.submitTextCommand(cleaned);
    },
    [childAgeMonths, engine, isBusy, profile.childName, profile.languageCode],
  );

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isBusy) return;
    runCachedCommand(textInput);
    setTextInput('');
  };

  return (
    <div className="flex-1 flex flex-col min-h-[100dvh]">

      {/* Open space showcasing the full-screen animated cartoon scene + History trigger */}
      <header className="px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-1">
        <div className="max-w-5xl mx-auto flex items-center justify-end gap-2 min-h-[3.5rem] sm:min-h-[4rem]">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            aria-label="Open chat history"
            className="min-w-[44px] min-h-[44px] px-3 rounded-2xl bg-cream-card/86 surface-frosted border border-outline-variant/80 text-ink-black shadow-sm inline-flex items-center justify-center gap-1.5 hover:opacity-95 cursor-pointer shrink-0"
          >
            <History className="w-5 h-5" />
            {engine.chatHistory.length > 0 && (
              <span className="font-playful text-xs font-bold tabular-nums text-meadow-green">
                {engine.chatHistory.length}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-end px-4 sm:px-8 py-4 pb-[calc(14.5rem+env(safe-area-inset-bottom))] lg:pb-10">
        <div className="w-full max-w-5xl mx-auto flex-1 flex flex-col justify-end gap-4">

          {/* Conversation Turns */}
          {engine.turns.length > 0 && (
            <section className="flex flex-col gap-3" aria-label="Conversation with Jaya">
              {engine.turns.slice(-6).map((t) => (
                <div
                  key={t.id}
                  className={`animate-pop-in rounded-2xl px-5 py-3.5 text-base shadow-xs ${
                    t.role === 'user'
                      ? 'ml-6 sm:ml-14 bg-surface-low/95 text-ink-black'
                      : 'mr-6 sm:mr-14 bg-meadow-light/85 text-ink-black'
                  }`}
                >
                  <p className="font-playful text-xs font-bold text-on-surface-variant mb-1">
                    {t.role === 'user' ? profile.primaryParentName || 'You' : 'Jaya'}
                  </p>
                  <p className="font-friendly leading-relaxed">{t.text}</p>
                </div>
              ))}
            </section>
          )}

          {/* Anti-Absurdity Verification Gate */}
          {engine.draft?.verificationIssue && (
            <section
              aria-label="Milestone verification check"
              className="animate-pop-in rounded-2xl bg-cream-card/94 surface-frosted border border-sun-gold/55 border-l-4 border-l-sun-gold p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-sm"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-on-sun-gold shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h2 className="font-playful text-sm font-bold text-ink-black">
                    {engine.draft.verificationIssue.headline}
                  </h2>
                  <p className="font-friendly text-xs sm:text-sm text-on-surface-variant mt-0.5 leading-relaxed">
                    {engine.draft.verificationIssue.question}
                  </p>
                  <p className="font-friendly text-[11px] text-on-surface-variant/80 mt-0.5">
                    {engine.draft.verificationIssue.detail}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {engine.draft.verificationIssue.suggestedCorrection && (
                  <button
                    type="button"
                    onClick={engine.applySuggestedCorrection}
                    className="min-h-[36px] px-3 rounded-lg bg-meadow-green/90 text-on-meadow-green font-playful text-xs font-semibold hover:opacity-95 cursor-pointer"
                  >
                    Use suggested fix
                  </button>
                )}
                <button
                  type="button"
                  onClick={engine.dismissVerificationToEdit}
                  className="min-h-[36px] px-3 rounded-lg bg-surface-low border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black hover:bg-surface-container cursor-pointer"
                >
                  Edit details
                </button>
                <button
                  type="button"
                  onClick={() => void engine.commitDraftWithStatus('overridden')}
                  className="min-h-[36px] px-3 rounded-lg bg-surface-low border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black hover:bg-surface-container cursor-pointer"
                >
                  Save as Early Bloomer
                </button>
                <button
                  type="button"
                  onClick={() => void engine.commitDraftWithStatus('unverified_note')}
                  className="min-h-[36px] px-3 rounded-lg bg-surface-low border border-outline-variant/80 font-friendly text-xs font-semibold text-on-surface-variant hover:text-ink-black hover:bg-surface-container cursor-pointer"
                >
                  Save as Family Note
                </button>
              </div>
            </section>
          )}

          {/* Progressive-Disclosure Draft Memory Card */}
          {engine.draft && (
            <section className="animate-pop-in rounded-2xl bg-cream-card/90 backdrop-blur-md border border-outline-variant/75 p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                  <span className="font-playful text-sm font-bold text-ink-black">Draft Memory</span>
                  <span className="px-2 py-0.5 rounded-md bg-surface-low border border-outline-variant/70 font-friendly text-[11px] font-semibold text-ink-black">
                    {engine.draft.format === 'voice' ? 'Voice' : 'Text'}
                  </span>
                  <span className="tabular-nums text-[11px]">
                    ({engine.draft.mediaBlobs.length}/{MAX_MEDIA_ITEMS} media)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setDraftDetailsOpen((prev) => !prev)}
                  aria-expanded={draftDetailsOpen}
                  className="min-h-[30px] px-2.5 rounded-lg bg-surface-low/90 border border-outline-variant/70 font-friendly text-xs font-semibold text-on-surface-variant hover:text-ink-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{draftDetailsOpen ? 'Less' : 'Details'}</span>
                  {draftDetailsOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <textarea
                rows={2}
                value={engine.draft.transcript}
                onChange={(e) => engine.updateDraftTranscript(e.target.value)}
                placeholder="Write or adjust what happened..."
                className="ruled-paper w-full rounded-xl border border-outline-variant/85 bg-surface-lowest px-3.5 py-2 font-friendly text-sm sm:text-base text-ink-black focus:outline-none focus:border-meadow-green resize-none"
              />

              {/* Audio Clip Preview (ONLY when format === 'voice') */}
              {engine.draft.format === 'voice' && engine.draft.audioBlob && (
                <VoiceClipPreview blob={engine.draft.audioBlob} />
              )}

              {/* Dedicated Voice Memory Recorder */}
              {engine.voiceRecorderOpen && (
                <div className="rounded-xl bg-meadow-light/55 border border-meadow-green/25 px-3 py-2.5 flex items-center justify-between gap-2.5 flex-wrap">
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      {engine.isRecordingVoiceMemory && (
                        <span
                          className="w-2 h-2 rounded-full bg-coral-joy animate-pulse shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-friendly text-xs font-semibold text-ink-black">
                        {engine.isRecordingVoiceMemory
                          ? `Recording (${Math.floor(engine.recordingElapsedSec / 60)}:${String(
                              engine.recordingElapsedSec % 60,
                            ).padStart(2, '0')} / 0:45)… pause or say "stop recording"`
                          : 'Capture a voice clip to keep with this moment.'}
                      </span>
                    </div>
                    {engine.isRecordingVoiceMemory && (
                      <div className="w-full max-w-[180px] h-1.5 rounded-full bg-cream-card/80 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-meadow-green transition-[width] duration-75"
                          style={{ width: `${Math.max(10, Math.round(engine.micLevel * 100))}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={engine.isRecordingVoiceMemory ? engine.stopVoiceMemoryRecording : () => void engine.startVoiceMemoryRecording()}
                      className={`min-h-[36px] px-3 rounded-lg font-playful text-xs font-semibold text-[#FFFDF8] inline-flex items-center gap-1.5 cursor-pointer ${
                        engine.isRecordingVoiceMemory ? 'bg-coral-joy' : 'bg-meadow-green'
                      }`}
                    >
                      {engine.isRecordingVoiceMemory ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-3.5 h-3.5" />}
                      <span>{engine.isRecordingVoiceMemory ? 'Stop' : 'Record'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => engine.setVoiceRecorderOpen(false)}
                      aria-label="Close voice recorder"
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-on-surface-variant cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Attached Media Thumbnails (0–3 enforced) */}
              {engine.draft.mediaBlobs.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto touch-pan-y pb-1">
                  {engine.draft.mediaBlobs.map((blob, idx) => (
                    <MediaThumb
                      key={`${idx}-${blob.size}-${blob.type}`}
                      blob={blob}
                      kind={engine.draft!.mediaTypes[idx] ?? 'image'}
                      onRemove={() => engine.removeMediaAt(idx)}
                    />
                  ))}
                </div>
              )}

              {/* Collapsible Secondary Controls (Format toggle, Camera, Quest selector) */}
              {draftDetailsOpen && (
                <div className="rounded-xl bg-surface-low/65 border border-outline-variant/60 p-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface-low border border-outline-variant/60">
                      <button
                        type="button"
                        onClick={() => engine.toggleDraftFormat('text')}
                        className={`min-h-[30px] px-2.5 rounded-md font-friendly text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                          engine.draft.format === 'text'
                            ? 'bg-cream-card text-ink-black shadow-xs'
                            : 'text-on-surface-variant hover:text-ink-black'
                        }`}
                      >
                        Text entry
                      </button>
                      <button
                        type="button"
                        onClick={() => engine.toggleDraftFormat('voice')}
                        className={`min-h-[30px] px-2.5 rounded-md font-friendly text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                          engine.draft.format === 'voice'
                            ? 'bg-cream-card text-ink-black shadow-xs'
                            : 'text-on-surface-variant hover:text-ink-black'
                        }`}
                      >
                        Voice memory
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        engine.notifyMediaPickerCancelled();
                        triggerCamera('photo');
                      }}
                      disabled={engine.draft.mediaBlobs.length >= MAX_MEDIA_ITEMS}
                      className="min-h-[32px] px-3 rounded-lg bg-cream-card border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 hover:bg-surface-container disabled:opacity-45 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Camera</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <label htmlFor="draft-milestone-select" className="font-playful text-xs font-semibold text-on-surface-variant">
                      Quest:
                    </label>
                    <select
                      id="draft-milestone-select"
                      value={engine.draft.milestoneId ?? ''}
                      onChange={(e) => engine.updateDraftMilestone(e.target.value || undefined)}
                      className="flex-1 min-w-[180px] min-h-[34px] rounded-lg border border-outline-variant/85 bg-surface-lowest px-2.5 font-friendly text-xs font-semibold text-ink-black focus:outline-none focus:border-meadow-green"
                    >
                      <option value="">General daily moment (no quest)</option>
                      {MILESTONE_CATALOG.map((q) => (
                        <option key={q.id} value={q.id}>
                          Quest {q.code}: {q.title} ({q.avgWindowLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-outline-variant/60">
                <button
                  type="button"
                  onClick={() => {
                    engine.notifyMediaPickerCancelled();
                    triggerPhotoPicker();
                  }}
                  disabled={engine.draft.mediaBlobs.length >= MAX_MEDIA_ITEMS}
                  className="min-h-[36px] px-3 rounded-lg bg-surface-low/90 border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 hover:bg-surface-container disabled:opacity-45 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Add Photo</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={engine.discardDraft}
                    className="min-h-[36px] px-2.5 rounded-lg font-friendly text-xs font-semibold text-on-surface-variant hover:text-coral-joy inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Discard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void engine.commitDraftWithStatus()}
                    className="min-h-[36px] px-4 rounded-lg bg-meadow-green text-on-meadow-green font-playful text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Direct 1-tap photo/camera picker bar (visible with or without an active draft) */}
          {(engine.photoPickerSuggested || engine.cameraPickerSuggested) &&
            (engine.draft?.mediaBlobs.length ?? 0) < MAX_MEDIA_ITEMS && (
              <section
                aria-label="Device media picker"
                className="animate-pop-in rounded-2xl bg-cream-card/94 surface-frosted border border-meadow-green/40 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap shadow-sm"
              >
                <span className="font-friendly text-xs sm:text-sm font-medium text-ink-black">
                  {engine.cameraPickerSuggested
                    ? `Tap to open your camera for a ${engine.cameraPickerSuggested}:`
                    : engine.galleryFallbackReason === 'manual'
                      ? `Pick up to ${MAX_MEDIA_ITEMS - (engine.draft?.mediaBlobs.length ?? 0)} photo${
                          MAX_MEDIA_ITEMS - (engine.draft?.mediaBlobs.length ?? 0) === 1 ? '' : 's'
                        } from your device:`
                      : 'Approve your photos once on PC or phone so Jaya can attach them hands-free with zero repeat prompts:'}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {engine.cameraPickerSuggested ? (
                    <button
                      type="button"
                      onClick={() => {
                        const kind = engine.cameraPickerSuggested ?? 'photo';
                        engine.clearCameraPickerSuggestion();
                        triggerCamera(kind);
                      }}
                      className="min-h-[36px] px-3.5 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{engine.cameraPickerSuggested === 'video' ? 'Record Video' : 'Open Camera'}</span>
                    </button>
                  ) : (
                    <>
                      {engine.galleryFallbackReason !== 'manual' && (
                        <button
                          type="button"
                          onClick={() => void approvePhotosOnce()}
                          className="min-h-[36px] px-3.5 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Allow Photos Once</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          engine.clearPhotoPickerSuggestion();
                          triggerPhotoPicker();
                        }}
                        className={`min-h-[36px] px-3.5 rounded-xl font-playful text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                          engine.galleryFallbackReason === 'manual'
                            ? 'bg-meadow-green text-on-meadow-green'
                            : 'bg-surface-low border border-outline-variant text-ink-black hover:bg-surface-container'
                        }`}
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Choose Once</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      engine.clearPhotoPickerSuggestion();
                      engine.clearCameraPickerSuggestion();
                      engine.notifyMediaPickerCancelled();
                    }}
                    aria-label="Dismiss media picker hint"
                    className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-on-surface-variant hover:text-ink-black cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

          {/* Compact Chat Input Column */}
          <section className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-0 right-0 z-30 lg:static lg:z-auto rounded-t-2xl rounded-b-none lg:rounded-2xl bg-cream-card/92 surface-frosted border border-b-0 lg:border-b border-outline-variant/75 px-3.5 pt-3 pb-2.5 sm:px-4 sm:py-3.5 flex flex-col gap-2 shadow-[0_-8px_22px_rgba(28,27,25,0.09)] lg:shadow-md">
            {(engine.caption || isListening || (isBusy && engine.activeInputMode === 'voice')) && (
              <div className="flex items-center justify-between gap-3 text-xs font-friendly font-semibold text-meadow-green px-0.5">
                <span className="min-w-0 truncate">
                  {engine.caption ||
                    (isListening
                      ? 'Listening… tap Stop when finished.'
                      : 'Thinking…')}
                </span>
                {isListening && (
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-16 h-1.5 rounded-full bg-surface-container overflow-hidden" aria-label="Microphone level">
                      <div
                        className="h-full rounded-full bg-coral-joy transition-[width] duration-75"
                        style={{ width: `${Math.max(12, Math.round(engine.micLevel * 100))}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={finishUtteranceRecording}
                      className="px-2.5 py-1 rounded-lg bg-coral-joy text-[#FFFDF8] font-friendly text-[11px] font-bold cursor-pointer"
                    >
                      Stop
                    </button>
                  </div>
                )}
                {engine.isSpeaking && !isListening && (
                  <button
                    type="button"
                    onClick={engine.interruptSpeaking}
                    className="px-2.5 py-1 rounded-lg bg-meadow-green text-[#FFFDF8] font-friendly text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    Interrupt
                  </button>
                )}
              </div>
            )}

            {/* Why the last call failed, which voice spoke, and which build this is. */}
            <div className="flex items-center justify-between gap-2 text-[10.5px] leading-tight font-friendly text-ink-black/55 px-0.5">
              <span className="min-w-0 truncate">
                {engine.lastSarvamError ? (
                  <span className="text-coral-joy font-semibold">{engine.lastSarvamError.message}</span>
                ) : engine.voiceSource === 'sarvam' ? (
                  'Sarvam voice'
                ) : engine.voiceSource === 'device' ? (
                  'Device voice (Sarvam voice unavailable)'
                ) : (
                  ''
                )}
              </span>
              <span className="flex items-center gap-2 shrink-0">
                {engine.lastSarvamError && (
                  <button
                    type="button"
                    onClick={engine.clearLastSarvamError}
                    className="underline cursor-pointer"
                  >
                    dismiss
                  </button>
                )}
                <span aria-label="Saved photos">
                  {galleryVaultCount > 0 ? `${galleryVaultCount} saved` : 'no saved photos'}
                </span>
                <span aria-label="Build">{BUILD_STAMP}</span>
              </span>
            </div>

            <form onSubmit={handleTextSubmit} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <textarea
                    rows={2}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && !textInput && activeRecommendation) {
                        e.preventDefault();
                        setTextInput(activeRecommendation);
                        return;
                      }
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (textInput.trim() && !isBusy) {
                          runCachedCommand(textInput);
                          setTextInput('');
                        }
                      }
                    }}
                    aria-label="Command or memory input"
                    className="block w-full min-w-0 h-12 sm:h-[54px] rounded-xl border border-outline-variant/85 bg-surface-lowest px-3 py-2 font-friendly text-sm text-ink-black focus:outline-none focus:border-meadow-green resize-none leading-snug"
                  />

                  {!textInput && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 px-3 py-1.5 flex items-center justify-between gap-2 overflow-hidden rounded-xl"
                    >
                      <div className="relative flex-1 h-8 overflow-hidden">
                        {recTicker.tick > 0 && previousRecommendation && (
                          <span
                            key={`rec-out-${recTicker.tick}`}
                            className="rec-slide-out absolute inset-0 font-friendly text-xs text-on-surface-variant/65 leading-tight line-clamp-2"
                          >
                            {previousRecommendation}
                          </span>
                        )}
                        <span
                          key={`rec-in-${recTicker.tick}`}
                          className={`${
                            recTicker.tick > 0 ? 'rec-slide-in ' : ''
                          }absolute inset-0 font-friendly text-xs text-on-surface-variant/65 leading-tight line-clamp-2`}
                        >
                          {activeRecommendation}
                        </span>
                      </div>

                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => runCachedCommand(activeRecommendation)}
                        className="pointer-events-auto shrink-0 text-[11px] font-friendly font-semibold text-meadow-green/90 hover:text-meadow-green hover:underline cursor-pointer"
                      >
                        Use
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isBusy || !textInput.trim()}
                  aria-label="Send message"
                  className="w-10 h-10 rounded-xl bg-ink-black text-on-ink-black inline-flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>

              {/* Desktop centered middle voice button (on mobile this sits in the middle of the merged nav bar directly below) */}
              <div className="hidden lg:flex items-center justify-between gap-3 pt-0.5">
                <span className="font-friendly text-[11px] font-medium text-on-surface-variant/70">
                  Powered by Sarvam AI
                </span>
                <button
                  type="button"
                  onClick={() =>
                    isListening ? finishUtteranceRecording() : void startUtteranceCapture(true)
                  }
                  disabled={isBusy}
                  aria-label={isListening ? 'Finish speaking with Jaya' : 'Speak with Jaya'}
                  className={`w-11 h-11 rounded-full overflow-hidden bg-white shadow-sm flex items-center justify-center shrink-0 cursor-pointer transition-transform duration-150 disabled:opacity-60 ${
                    isListening
                      ? 'ring-2 ring-coral-joy scale-105'
                      : 'ring-1 ring-outline-variant hover:scale-105'
                  }`}
                >
                  <img
                    src="/assets/icons/voice-capture.png"
                    alt="Voice mode"
                    className="w-full h-full object-cover scale-[1.38] pointer-events-none select-none"
                  />
                </button>
                <span className="font-friendly text-[11px] font-medium text-on-surface-variant/70">
                  Saved on this device
                </span>
              </div>
            </form>
          </section>

          {engine.voiceState === 'SAVED' && (
            <div className="animate-pop-in rounded-2xl bg-cream-card border border-meadow-green/40 p-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <img
                  src="/src/assets/images/celebration_fox_trophy_1798099824615.jpg"
                  alt="Celebration illustration"
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-outline-variant"
                />
                <p className="font-playful text-sm font-bold text-ink-black">
                  Memory tucked into your passport!
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {engine.lastSavedEntry && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!engine.lastSavedEntry) return;
                      void shareMemoryWithFamily(engine.lastSavedEntry, profile).then((res) => {
                        if (res.method === 'copied') {
                          pushToast({
                            title: 'Copied keepsake note',
                            subtitle: 'Ready to paste in WhatsApp or Messages.',
                            tone: 'meadow',
                          });
                        } else if (res.method === 'shared') {
                          pushToast({
                            title: 'Shared with family',
                            tone: 'meadow',
                          });
                        }
                      });
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-meadow-light border border-meadow-green/40 font-playful text-xs font-bold text-meadow-green inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share with Family</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setScreen('passport')}
                  className="min-h-[44px] px-4 rounded-xl bg-sun-gold-light border border-sun-gold font-playful text-xs font-bold text-on-sun-gold cursor-pointer"
                >
                  Open Yearly Passport
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('quests')}
                  className="min-h-[44px] px-4 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-bold text-ink-black cursor-pointer"
                >
                  View Quest Map
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Saved Chat History Side Pane */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-ink-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Chat history"
          onClick={() => setHistoryOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-enter w-80 sm:w-96 max-w-[88vw] h-full bg-cream-card/96 surface-frosted border-l border-outline-variant shadow-2xl flex flex-col"
          >
            <div className="px-4 py-4 pt-[max(1rem,env(safe-area-inset-top))] border-b border-outline-variant flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <History className="w-5 h-5 text-meadow-green shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-storybook text-lg font-bold text-ink-black leading-tight">
                    Chat History
                  </h2>
                  <p className="font-friendly text-xs text-on-surface-variant">
                    Saved privately on this device
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    engine.startNewChat();
                    setHistoryOpen(false);
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close chat history"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-surface-low text-ink-black flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Hands-Free Controls (Voice Wake & Gallery Folder) */}
            <div className="px-3 py-3 border-b border-outline-variant bg-surface-low/50 flex flex-col gap-2">
              <p className="px-1 font-playful text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                Hands-Free Controls
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void engine.toggleHandsFree()}
                  className={`w-full min-h-[42px] px-3.5 rounded-xl border flex items-center gap-2.5 font-playful text-xs font-bold cursor-pointer transition-colors ${
                    engine.handsFreeEnabled
                      ? 'bg-meadow-light border-meadow-green text-meadow-green shadow-xs'
                      : 'bg-cream-card border-outline-variant text-ink-black hover:bg-surface-lowest'
                  }`}
                  title={
                    engine.handsFreeEnabled
                      ? 'Hands-free wake-up ("Hey Jaya") is ON'
                      : 'Turn on automatic voice wake-up ("Hey Jaya")'
                  }
                >
                  <Mic className={`w-4 h-4 shrink-0 ${engine.handsFreeEnabled ? 'animate-pulse text-meadow-green' : ''}`} />
                  <span className="flex-1 text-left">
                    {engine.handsFreeEnabled ? 'Jaya · Listening' : 'Enable Voice Wake'}
                  </span>
                  <span className="font-friendly text-[11px] font-semibold opacity-75">
                    {engine.handsFreeEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void approvePhotosOnce()}
                    className={`flex-1 min-h-[42px] px-3.5 rounded-xl border flex items-center gap-2.5 font-playful text-xs font-bold cursor-pointer transition-colors ${
                      galleryVaultCount > 0
                        ? 'bg-cream-card border-meadow-green/50 text-meadow-green shadow-xs'
                        : 'bg-sun-gold-light/85 border-sun-gold/60 text-on-sun-gold shadow-xs'
                    }`}
                    title="One-time photo approval for PC and phone—saves copies privately on this device with no repeat prompts"
                  >
                    {galleryVaultCount > 0 ? (
                      <Check className="w-4 h-4 shrink-0" />
                    ) : (
                      <ImagePlus className="w-4 h-4 shrink-0" />
                    )}
                    <span className="flex-1 text-left truncate">
                      {galleryVaultCount > 0
                        ? `Photos Approved (${galleryVaultCount})`
                        : 'Allow Photos Once'}
                    </span>
                    <span className="font-friendly text-[11px] font-semibold opacity-75 shrink-0">
                      {galleryVaultCount > 0 ? 'Add' : 'Approve'}
                    </span>
                  </button>
                  {galleryVaultCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void clearVault()}
                      aria-label="Clear saved photos vault"
                      title="Clear saved photos vault (keeps your journal entries)"
                      className="min-w-[42px] min-h-[42px] rounded-xl border border-outline-variant bg-cream-card text-on-surface-variant hover:text-coral-joy hover:bg-coral-light/60 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {gallerySupported && !galleryBlockedInIframe && galleryVaultCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void connectGallery()}
                    className={`w-full min-h-[40px] px-3.5 rounded-xl border flex items-center gap-2.5 font-playful text-xs font-bold cursor-pointer transition-colors ${
                      galleryConnected
                        ? 'bg-cream-card border-meadow-green/40 text-meadow-green'
                        : 'bg-cream-card border-outline-variant text-ink-black hover:bg-surface-lowest'
                    }`}
                    title="Refresh newly added photos from a folder on this PC into your local vault"
                  >
                    <FolderOpen className="w-4 h-4 shrink-0" />
                    <span className="flex-1 text-left truncate">
                      {galleryConnected
                        ? `Refresh PC Folder: ${galleryFolderName || 'Photos'}`
                        : galleryPermissionState === 'prompt'
                          ? `Refresh PC Folder: ${galleryFolderName || 'Photos'}`
                          : 'Refresh from PC Folder'}
                    </span>
                    <span className="font-friendly text-[11px] font-semibold opacity-75 shrink-0">
                      Sync
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-3 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-2">
              {engine.chatHistory.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12 gap-2">
                  <History className="w-8 h-8 text-outline-variant" />
                  <p className="font-playful text-sm font-bold text-ink-black">
                    No saved chats yet
                  </p>
                  <p className="font-friendly text-xs text-on-surface-variant leading-relaxed">
                    Every text or voice conversation with Jaya is saved automatically on this device so you can revisit it anytime.
                  </p>
                </div>
              ) : (
                engine.chatHistory.map((session) => {
                  const isCurrent = session.id === engine.activeSessionId && engine.turns.length > 0;
                  const lastReply = [...session.turns].reverse().find((t) => t.role === 'assistant')?.text;
                  const stamp = new Date(session.updatedAt);
                  const dateLabel = Number.isNaN(stamp.getTime())
                    ? ''
                    : stamp.toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      });

                  return (
                    <div
                      key={session.id}
                      className={`rounded-2xl border p-3 flex items-start gap-2 transition-colors ${
                        isCurrent
                          ? 'bg-meadow-light/70 border-meadow-green/45'
                          : 'bg-surface-lowest border-outline-variant hover:bg-surface-low'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          engine.loadChatSession(session);
                          setHistoryOpen(false);
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="font-playful text-sm font-bold text-ink-black truncate">
                          {session.title}
                        </p>
                        {lastReply && (
                          <p className="font-friendly text-xs text-on-surface-variant line-clamp-2 mt-0.5 leading-snug">
                            {lastReply}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1.5 text-[11px] font-friendly text-on-surface-variant/80">
                          <span>{dateLabel}</span>
                          <span>•</span>
                          <span>
                            {session.turns.length} {session.turns.length === 1 ? 'message' : 'messages'}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => engine.removeChatSession(session.id)}
                        aria-label="Delete saved chat"
                        className="min-w-[36px] min-h-[36px] rounded-xl text-on-surface-variant hover:text-coral-joy hover:bg-coral-light/60 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
