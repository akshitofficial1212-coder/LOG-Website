import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  History,
  ImagePlus,
  Mic,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG } from '../data/milestones';
import type { MediaKind, MilestoneProgress } from '../types/log';
import { MAX_MEDIA_ITEMS } from '../types/log';

const REC_CACHE_KEY = 'log_capture_recommendations_cache_v1';
const REC_INTERVAL_MS = 2500;

interface CachedRecommendations {
  childKey: string;
  items: string[];
  updatedAt: number;
}

function buildDefaultRecommendations(
  childName: string,
  progressMap: Record<string, MilestoneProgress>,
): string[] {
  const name = childName.trim() || 'Raju';
  const childLabel = childName.trim() || 'your little one';
  const base = [
    `Record in text format: ${name} smiled at me today!`,
    `अरे जया, ${name} ने आज पहली बार अम्मा बोला!`,
    `Save a voice memory of ${childLabel} laughing`,
    `${name} rolled over from tummy to back`,
    `Log a peek-a-boo moment with ${childLabel}`,
    `${name} took their first solo steps today`,
  ];

  const unachievedHints = MILESTONE_CATALOG.filter((m) => !progressMap[m.id])
    .slice(0, 3)
    .map((m) => `${name}: ${m.title}`);

  const merged = Array.from(new Set([...base, ...unachievedHints]));
  return merged.slice(0, 10);
}

function loadCachedRecommendations(
  childName: string,
  progressMap: Record<string, MilestoneProgress>,
): string[] {
  const childKey = childName.trim().toLowerCase();
  const defaults = buildDefaultRecommendations(childName, progressMap);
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

function cacheUsedRecommendation(childName: string, prompt: string, current: string[]): string[] {
  const trimmed = prompt.trim();
  if (!trimmed) return current;
  const next = Array.from(new Set([trimmed, ...current])).slice(0, 12);
  try {
    const payload: CachedRecommendations = {
      childKey: childName.trim().toLowerCase(),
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
    jayaEngine: engine,
  } = useLog();

  const [textInput, setTextInput] = useState('');
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraPhotoRef = useRef<HTMLInputElement | null>(null);
  const cameraVideoRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onPhoto = () => galleryRef.current?.click();
    const onCamera = (e: Event) => {
      const type = (e as CustomEvent).detail;
      if (type === 'video') cameraVideoRef.current?.click();
      else cameraPhotoRef.current?.click();
    };
    window.addEventListener('log-request-photo-picker', onPhoto);
    window.addEventListener('log-request-camera', onCamera);
    return () => {
      window.removeEventListener('log-request-photo-picker', onPhoto);
      window.removeEventListener('log-request-camera', onCamera);
    };
  }, []);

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

  const [recommendations, setRecommendations] = useState<string[]>(() =>
    loadCachedRecommendations(profile.childName, progressMap),
  );

  useEffect(() => {
    setRecommendations(loadCachedRecommendations(profile.childName, progressMap));
  }, [profile.childName, progressMap]);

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
      setRecommendations((prev) => cacheUsedRecommendation(profile.childName, cleaned, prev));
      void engine.submitTextCommand(cleaned);
    },
    [engine, isBusy, profile.childName],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    engine.attachMediaFiles(e.target.files);
    e.target.value = '';
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isBusy) return;
    runCachedCommand(textInput);
    setTextInput('');
  };

  return (
    <div className="flex-1 flex flex-col min-h-[100dvh]">
      {/* Hidden native consent-based file/camera pickers */}
      <input
        ref={galleryRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={handleFileChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={cameraPhotoRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={cameraVideoRef}
        type="file"
        accept="video/*"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Open space showcasing the full-screen animated cartoon scene + History trigger */}
      <header className="px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-1">
        <div className="max-w-5xl mx-auto flex items-center justify-between min-h-[3.5rem] sm:min-h-[5rem]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void engine.toggleHandsFree()}
              className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center gap-2 font-playful text-xs font-bold cursor-pointer transition-colors ${
                engine.handsFreeEnabled
                  ? 'bg-meadow-light border-meadow-green text-meadow-green shadow-xs'
                  : 'bg-cream-card/86 surface-frosted border-outline-variant/80 text-ink-black/80 hover:text-ink-black'
              }`}
              title={
                engine.handsFreeEnabled
                  ? 'Hands-free wake-up ("Hey Jaya") is ON'
                  : 'Turn on automatic voice wake-up ("Hey Jaya")'
              }
            >
              <Mic className={`w-4 h-4 ${engine.handsFreeEnabled ? 'animate-pulse text-meadow-green' : ''}`} />
              <span>{engine.handsFreeEnabled ? 'Jaya · Voice Ready' : 'Enable Voice Wake'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            aria-label="Open chat history"
            className="min-w-[44px] min-h-[44px] px-3 rounded-2xl bg-cream-card/86 surface-frosted border border-outline-variant/80 text-ink-black shadow-sm inline-flex items-center justify-center gap-1.5 hover:opacity-95 cursor-pointer"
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

      <main className="flex-1 flex flex-col justify-end px-4 sm:px-8 py-4 pb-[calc(17.5rem+env(safe-area-inset-bottom))] lg:pb-10">
        <div className="w-full max-w-5xl mx-auto flex-1 flex flex-col justify-end gap-5">

          {/* 1-Tap Quick Demo Prompts (Regional Hindi, Voice Memory, Teething) */}
          {engine.turns.length === 0 && !engine.draft && (
            <section
              aria-label="Quick memory prompts"
              className="animate-pop-in flex flex-wrap items-center gap-2"
            >
              {[
                `अरे जया, ${profile.childName.trim() || 'राजू'} ने आज पहली बार अम्मा बोला!`,
                `Save a voice memory of ${profile.childName.trim() || 'Raju'} laughing`,
                'First tooth appeared this morning',
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isBusy}
                  onClick={() => runCachedCommand(chip)}
                  className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-cream-card/88 surface-frosted border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black hover:bg-meadow-light/70 hover:border-meadow-green/50 transition-colors cursor-pointer text-left shadow-xs disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </section>
          )}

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
              className="animate-pop-in rounded-2xl bg-sun-gold-light border-2 border-sun-gold p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-on-sun-gold shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-playful text-base font-bold text-on-sun-gold">
                    {engine.draft.verificationIssue.headline}
                  </h2>
                  <p className="font-friendly text-sm text-on-sun-gold mt-1 leading-relaxed">
                    {engine.draft.verificationIssue.question}
                  </p>
                  <p className="font-friendly text-xs text-on-sun-gold/80 mt-1">
                    {engine.draft.verificationIssue.detail}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {engine.draft.verificationIssue.suggestedCorrection && (
                  <button
                    type="button"
                    onClick={engine.applySuggestedCorrection}
                    className="min-h-[44px] px-4 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs font-bold cursor-pointer"
                  >
                    Use suggested fix
                  </button>
                )}
                <button
                  type="button"
                  onClick={engine.dismissVerificationToEdit}
                  className="min-h-[44px] px-4 rounded-xl bg-cream-card border border-outline-variant font-playful text-xs font-bold text-ink-black cursor-pointer"
                >
                  Edit details
                </button>
                <button
                  type="button"
                  onClick={() => void engine.commitDraftWithStatus('overridden')}
                  className="min-h-[44px] px-4 rounded-xl bg-coral-joy text-[#FFFDF8] font-friendly text-xs font-bold cursor-pointer"
                >
                  Save as Early Bloomer
                </button>
                <button
                  type="button"
                  onClick={() => void engine.commitDraftWithStatus('unverified_note')}
                  className="min-h-[44px] px-4 rounded-xl bg-surface-low border border-outline-variant font-friendly text-xs font-bold text-ink-black cursor-pointer"
                >
                  Save as Family Note
                </button>
              </div>
            </section>
          )}

          {/* Active Draft Card */}
          {engine.draft && (
            <section className="animate-pop-in rounded-3xl bg-cream-card/86 backdrop-blur-md border border-outline-variant/80 p-5 flex flex-col gap-4 shadow-md">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                  <span className="font-playful text-sm font-bold text-ink-black">Draft Entry</span>
                  <span className="tabular-nums">
                    ({engine.draft.mediaBlobs.length}/{MAX_MEDIA_ITEMS} media)
                  </span>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-2xl bg-surface-low">
                  <button
                    type="button"
                    onClick={() => engine.toggleDraftFormat('text')}
                    className={`min-h-[44px] px-3.5 rounded-xl font-friendly text-xs font-bold transition-colors duration-150 cursor-pointer ${
                      engine.draft.format === 'text'
                        ? 'bg-cream-card text-ink-black shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Text entry
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.toggleDraftFormat('voice')}
                    className={`min-h-[44px] px-3.5 rounded-xl font-friendly text-xs font-bold transition-colors duration-150 cursor-pointer ${
                      engine.draft.format === 'voice'
                        ? 'bg-cream-card text-ink-black shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Voice memory
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                value={engine.draft.transcript}
                onChange={(e) => engine.updateDraftTranscript(e.target.value)}
                placeholder="Write or adjust what happened..."
                className="ruled-paper w-full rounded-2xl border border-outline-variant bg-surface-lowest px-4 py-2 font-friendly text-base text-ink-black focus:outline-none focus:border-meadow-green resize-none"
              />

              {/* Optional Milestone Link */}
              <div className="flex items-center gap-2 flex-wrap">
                <label htmlFor="draft-milestone-select" className="font-playful text-xs font-bold text-on-surface-variant">
                  Linked quest:
                </label>
                <select
                  id="draft-milestone-select"
                  value={engine.draft.milestoneId ?? ''}
                  onChange={(e) => engine.updateDraftMilestone(e.target.value || undefined)}
                  className="flex-1 min-w-[200px] min-h-[44px] rounded-xl border border-outline-variant bg-surface-lowest px-3 font-friendly text-base sm:text-xs font-semibold text-ink-black focus:outline-none focus:border-meadow-green"
                >
                  <option value="">General daily moment (no quest)</option>
                  {MILESTONE_CATALOG.map((q) => (
                    <option key={q.id} value={q.id}>
                      Quest {q.code}: {q.title} ({q.avgWindowLabel})
                    </option>
                  ))}
                </select>
              </div>

              {/* Audio Clip Preview (ONLY when format === 'voice') */}
              {engine.draft.format === 'voice' && engine.draft.audioBlob && (
                <VoiceClipPreview blob={engine.draft.audioBlob} />
              )}

              {/* Dedicated Voice Memory Recorder */}
              {engine.voiceRecorderOpen && (
                <div className="rounded-xl bg-meadow-light/70 border border-meadow-green/30 p-3 flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-friendly text-xs font-semibold text-ink-black">
                    {engine.isRecordingVoiceMemory
                      ? 'Recording voice memory… tap Stop when finished.'
                      : 'Capture a voice clip to play later in your Passport pocket radio.'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={engine.isRecordingVoiceMemory ? engine.stopVoiceMemoryRecording : () => void engine.startVoiceMemoryRecording()}
                      className={`min-h-[44px] px-4 rounded-xl font-playful text-xs font-bold text-[#FFFDF8] inline-flex items-center gap-1.5 cursor-pointer ${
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
                      className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-on-surface-variant cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Attached Media Thumbnails (0–3 enforced) */}
              {engine.draft.mediaBlobs.length > 0 && (
                <div className="flex items-center gap-2.5 overflow-x-auto touch-pan-y pb-1">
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

              <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-outline-variant">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => galleryRef.current?.click()}
                    disabled={engine.draft.mediaBlobs.length >= MAX_MEDIA_ITEMS}
                    className="min-h-[44px] px-3.5 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraPhotoRef.current?.click()}
                    disabled={engine.draft.mediaBlobs.length >= MAX_MEDIA_ITEMS}
                    className="min-h-[44px] px-3.5 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Camera</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={engine.discardDraft}
                    className="min-h-[44px] px-3.5 rounded-xl font-playful text-xs font-semibold text-on-surface-variant hover:text-coral-joy inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Discard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void engine.commitDraftWithStatus()}
                    className="min-h-[44px] px-5 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Entry</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Enlarged Chat Column Merged Seamlessly with Bottom Navigation */}
          <section className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-0 right-0 z-30 lg:static lg:z-auto rounded-t-3xl rounded-b-none lg:rounded-3xl bg-cream-card/92 surface-frosted border border-b-0 lg:border-b border-outline-variant/80 px-4 pt-4 pb-3 sm:p-6 flex flex-col gap-3 shadow-[0_-10px_28px_rgba(28,27,25,0.12)] lg:shadow-lg">
            {(engine.caption || isListening || (isBusy && engine.activeInputMode === 'voice')) && (
              <div className="flex items-center justify-between gap-3 text-xs font-friendly font-bold text-meadow-green px-1">
                <span className="min-w-0 truncate">
                  {engine.caption ||
                    (isListening
                      ? 'Listening… tap Stop when finished.'
                      : 'Thinking…')}
                </span>
                {isListening && (
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-16 h-2 rounded-full bg-surface-container overflow-hidden" aria-label="Microphone level">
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
              </div>
            )}

            {/* Quick 1-Tap Demo Chips */}
            {!engine.draft && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {[
                  {
                    label: `${profile.childName.trim() || 'Raju'} smiled today!`,
                    prompt: `Record in text format: ${profile.childName.trim() || 'Raju'} smiled at me today!`,
                  },
                  {
                    label: 'हिन्दी: अम्मा बोला!',
                    prompt: `अरे जया, ${profile.childName.trim() || 'राजू'} ने आज पहली बार अम्मा बोला!`,
                  },
                  {
                    label: 'Test early-milestone check',
                    prompt: 'First tooth appeared at 2 months',
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={isBusy}
                    onClick={() => runCachedCommand(chip.prompt)}
                    className="shrink-0 min-h-[34px] px-3 rounded-xl bg-surface-low/90 border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black hover:bg-meadow-light/60 hover:border-meadow-green/40 transition-colors duration-150 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleTextSubmit} className="flex flex-col gap-3">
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
                    className="block w-full min-w-0 h-16 sm:h-[68px] rounded-lg border border-outline-variant bg-surface-lowest px-3 py-2 font-friendly text-sm sm:text-base text-ink-black focus:outline-none focus:border-meadow-green resize-none leading-snug"
                  />

                  {!textInput && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 px-3 py-2 flex flex-col justify-between overflow-hidden rounded-lg"
                    >
                      <div className="relative h-9 overflow-hidden">
                        {recTicker.tick > 0 && previousRecommendation && (
                          <span
                            key={`rec-out-${recTicker.tick}`}
                            className="rec-slide-out absolute inset-0 font-friendly text-xs sm:text-sm text-on-surface-variant/75 leading-tight line-clamp-2"
                          >
                            Try: &ldquo;{previousRecommendation}&rdquo;
                          </span>
                        )}
                        <span
                          key={`rec-in-${recTicker.tick}`}
                          className={`${
                            recTicker.tick > 0 ? 'rec-slide-in ' : ''
                          }absolute inset-0 font-friendly text-xs sm:text-sm text-on-surface-variant/75 leading-tight line-clamp-2`}
                        >
                          Try: &ldquo;{activeRecommendation}&rdquo;
                        </span>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => runCachedCommand(activeRecommendation)}
                          className="pointer-events-auto text-[10px] leading-none font-playful font-semibold text-meadow-green hover:underline cursor-pointer"
                        >
                          Try this
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isBusy || !textInput.trim()}
                  aria-label="Send message"
                  className="w-11 h-11 rounded-lg bg-ink-black text-on-ink-black inline-flex items-center justify-center disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>

              {/* Desktop centered middle voice button (on mobile this sits in the middle of the merged nav bar directly below) */}
              <div className="hidden lg:flex items-center justify-between gap-3 pt-1">
                <span className="font-friendly text-[11px] font-semibold text-on-surface-variant/75">
                  Powered by Sarvam AI
                </span>
                <button
                  type="button"
                  onClick={() =>
                    isListening ? finishUtteranceRecording() : void startUtteranceCapture(true)
                  }
                  disabled={isBusy}
                  aria-label={isListening ? 'Finish speaking with Jaya' : 'Speak with Jaya'}
                  className={`w-13 h-13 rounded-full overflow-hidden bg-white shadow-md flex items-center justify-center shrink-0 cursor-pointer transition-transform duration-150 disabled:opacity-60 ${
                    isListening
                      ? 'ring-4 ring-coral-joy scale-105'
                      : 'ring-2 ring-outline-variant hover:scale-105'
                  }`}
                >
                  <img
                    src="/assets/aistudio/image_7a45b465.png"
                    alt="Voice mode"
                    className="w-full h-full object-cover scale-[1.38] pointer-events-none select-none"
                  />
                </button>
                <span className="font-friendly text-[11px] font-semibold text-on-surface-variant/75">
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
