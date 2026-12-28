import { useCallback, useEffect, useRef, useState } from 'react';
import { MILESTONE_CATALOG, getMilestoneById } from '../data/milestones';
import {
  getConnectedGalleryStatus,
  importFilesToGalleryVault,
  scanAndPickGalleryImages,
  type GalleryScanOptions,
} from '../lib/galleryScanner';
import { calculateAgeMonths, evaluateMilestoneVerification, matchMilestoneFromText } from '../lib/guardrails';
import {
  getGoodbyeCaption,
  getHandsFreePausedCaption,
  getHandsFreeReadyCaption,
  getJayaFallbackCopy,
  getListeningCaption,
  getMicMissedCaption,
  getRecordingVoiceCaption,
  getTranscribingCaption,
  getVoiceClipSavedCaption,
} from '../lib/languageCopy';
import {
  decideWithSarvam,
  dictateWithSarvam,
  embedTextsWithSarvam,
  getAllowedToolNames,
  runJayaReasoning,
  translateWithSarvam,
  speakWithJaya,
  stopJayaSpeaking,
  transcribeWithSarvam,
  unlockJayaAudio,
  type VoiceSource,
} from '../lib/sarvam';
import type { SarvamErrorEntry } from '../lib/sarvamError';
import { startAdaptiveVadMonitor, type AdaptiveVadController } from '../lib/voicePipeline';
import { appendActionTrail } from '../lib/actionTrail';
import { hasExplicitSaveIntent } from '../lib/jayaSafety';
import {
  appendJayaActivityLog,
  buildWakeGreeting,
  deleteChatSession,
  enforceMediaCap,
  loadChatSessions,
  saveChatSession,
} from '../lib/storage';
import type {
  AppScreen,
  ChatSession,
  ConversationMode,
  DialogueTurn,
  DraftEntry,
  EntryFormat,
  FamilyProfile,
  JayaChatMessage,
  JayaToolCall,
  JayaToolName,
  JournalEntry,
  MediaKind,
  MilestoneProgress,
  ToolExecutionResult,
  VerificationStatus,
  VoiceState,
} from '../types/log';
import { MAX_MEDIA_ITEMS, WAKE_PHRASES } from '../types/log';

const MAX_TOOL_STEPS = 8;
const CONTINUATION_IDLE_MS = 15 * 60 * 1000;

function computeWakeMode(
  currentTurns: DialogueTurn[],
  currentDraft: DraftEntry | null,
  currentVoiceState: VoiceState,
  preReloadTurnCount: number = 0,
): ConversationMode {
  if (
    currentDraft !== null ||
    currentVoiceState === 'AWAITING_CONFIRM_OR_MEDIA' ||
    currentVoiceState === 'NEEDS_VERIFICATION'
  ) {
    return 'continuation';
  }
  if (currentTurns.length === 0 || currentTurns.length <= preReloadTurnCount) {
    return 'fresh_greeting';
  }
  const lastTurn = currentTurns[currentTurns.length - 1];
  const lastTs = lastTurn ? new Date(lastTurn.timestamp).getTime() : NaN;
  if (!Number.isFinite(lastTs) || Date.now() - lastTs > CONTINUATION_IDLE_MS) {
    return 'fresh_greeting';
  }
  return 'continuation';
}

function joinTranscriptParts(existing: string, addition: string): string {
  const base = existing.trim();
  const extra = addition.trim();
  if (!base) return extra;
  if (!extra) return base;
  if (base.toLowerCase().includes(extra.toLowerCase())) return base;
  if (base.endsWith(':')) return `${base} ${extra}`;
  const cleanBase = base.replace(/[.!?।]+$/, '');
  return `${cleanBase}. ${extra}`;
}

export function mergeTranscriptSafely(
  existingText: string | undefined,
  incomingText: string | undefined,
  mergeMode: 'replace' | 'append' | undefined,
  _userUtterance: string,
): string {
  const existing = existingText?.trim() ?? '';
  const incoming = incomingText?.trim() ?? '';
  if (!incoming) return existing;
  if (mergeMode === 'append' && existing) {
    return joinTranscriptParts(existing, incoming);
  }
  // The model wrote this text on purpose and it already carries merge_mode.
  // Re-deriving "did they mean replace or append?" from the raw utterance used
  // to duplicate short corrections, so that guess is gone.
  return incoming;
}

function canonicalToolSignature(tc: JayaToolCall): string {
  const entries = Object.entries(tc.args ?? {})
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `${tc.name}:${JSON.stringify(Object.fromEntries(entries))}`;
}

/**
 * Deterministic 3-stage cascaded tool execution order:
 *  0: lookup / discard / delete / navigate
 *  1: Tool 1 — text generation & draft (create_entry)
 *  2: Tool 2 — image search, fetch, or media capture
 *  3: Tool 3 — storage commit (save_entry)
 */
function getToolCascadeStage(name: JayaToolName): number {
  if (name === 'create_entry') return 1;
  if (
    name === 'scan_and_attach_gallery_photo' ||
    name === 'request_photo_picker' ||
    name === 'request_camera' ||
    name === 'request_voice_recorder'
  ) {
    return 2;
  }
  if (name === 'save_entry') return 3;
  return 0;
}

function orderToolsForCascade(calls: JayaToolCall[]): JayaToolCall[] {
  if (calls.length <= 1) return calls;
  return calls
    .map((tc, index) => ({ tc, index, stage: getToolCascadeStage(tc.name) }))
    .sort((a, b) => (a.stage !== b.stage ? a.stage - b.stage : a.index - b.index))
    .map((entry) => entry.tc);
}

/**
 * A clear spoken confirmation for an open milestone question. Handled in code so
 * the parent never depends on the model picking the right status argument.
 */
function cosineDot(a: number[], b: number[]): number {
  let sum = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i += 1) sum += a[i] * b[i];
  return sum;
}

/**
 * Sarvam Prism picks one milestone out of the fixed catalog, with a calibrated
 * confidence. Only a decisive answer is used; anything else returns undefined
 * and the deterministic matcher stays the authority.
 */
async function suggestMilestoneWithPrism(
  text: string,
  ageMonths: number | null,
  signal?: AbortSignal,
): Promise<string | undefined> {
  const criteria: Record<string, string> = {};
  for (const m of MILESTONE_CATALOG) {
    criteria[m.id] = `${m.title} (${m.avgWindowLabel})`;
  }
  const ageLine = ageMonths !== null ? `The child is about ${ageMonths} months old. ` : '';
  const answers = await decideWithSarvam(
    `${ageLine}Parent's note: "${text.slice(0, 1200)}"`,
    {
      milestone: {
        type: 'choice',
        instructions:
          'Which developmental milestone does this note describe? Pick the closest one. ' +
          'If the note is not about a developmental milestone, pick the least likely one and let the confidence be low.',
        criteria,
      },
    },
    signal,
  );
  const answer = answers?.milestone;
  if (!answer || typeof answer.choice !== 'string') return undefined;
  const top = answer.probabilities?.[answer.choice] ?? 0;
  const confidence = typeof answer.confidence === 'number' ? answer.confidence : 0;
  if (!getMilestoneById(answer.choice)) return undefined;
  if (confidence < 0.5 || top < 0.45) return undefined;
  return answer.choice;
}

/**
 * Find saved memories by meaning (EmbeddingGemma 2) instead of substring.
 * Returns null on any failure so the caller keeps its literal search.
 */
async function rankEntriesByMeaning(
  query: string,
  entries: JournalEntry[],
  signal?: AbortSignal,
): Promise<string[] | null> {
  if (entries.length === 0 || !query.trim()) return null;
  const candidates = entries.slice(0, 60);
  const inputs = [
    ...candidates.map((e) => `title: none | text: ${e.transcript.replace(/\s+/g, ' ').trim().slice(0, 600)}`),
    `task: search result | query: ${query.slice(0, 400)}`,
  ];
  const vectors = await embedTextsWithSarvam(inputs, signal);
  if (!vectors || vectors.length !== inputs.length) return null;
  const queryVector = vectors[vectors.length - 1];
  const scored = candidates
    .map((e, i) => ({ id: e.id, score: cosineDot(queryVector, vectors[i]) }))
    .sort((a, b) => b.score - a.score)
    .filter((s) => s.score >= 0.3);
  return scored.length > 0 ? scored.map((s) => s.id) : null;
}

/**
 * Keeps the tool exchange from growing without bound (context rot): keeps the
 * opening user turn and the newest tail, never starting on an orphan tool result.
 */
export function trimLoopMessages(messages: JayaChatMessage[], max = 32): JayaChatMessage[] {
  if (messages.length <= max) return messages;
  const head = messages[0]?.role === 'user' ? [messages[0]] : [];
  let tail = messages.slice(messages.length - (max - head.length));
  while (tail.length > 0 && tail[0].role === 'tool') tail = tail.slice(1);
  return [...head, ...tail];
}

export function affirmativeStatusFromUtterance(text: string): VerificationStatus | null {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  // Never treat a negated sentence ("no, that's too early", "don't save as early bloomer") as confirmation.
  if (/^(no|nope|nah|wait|cancel|stop|don't|do not|never|nahi|na)\b/.test(t)) return null;
  if (/\b(don't|do not|not an? early|not really|shouldn't|should not)\b/.test(t)) return null;
  if (/\bfamily note\b|\bunverified\b|\bjust a note\b/.test(t)) return 'unverified_note';
  if (/\bearly bloomer\b/.test(t)) return 'overridden';
  if (/^(yes|yeah|yep|yup|sure|ok|okay|correct|right|go ahead|do it|save it|save|confirm|please do)\b/.test(t)) {
    return 'overridden';
  }
  return null;
}

export function shouldSayGoodbyeUtterance(text: string): boolean {
  const t = text.trim().toLowerCase().replace(/[.!?।]+$/g, '').trim();
  if (!t || t.length > 32) return false;
  return /^(?:ok(?:ay)?[,\s]+)?(stop|bye|bye bye|goodbye|good bye|that's all|thats all|exit|see you|done for now)$/.test(t);
}

export function isAffirmativeUtterance(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t || t.length > 40) return false;
  return /^(yes|yeah|yep|yup|sure|ok|okay|do it|delete it|confirm|go ahead|please do|haan|ha|ji)\b/.test(t);
}

export function isNegativeUtterance(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t || t.length > 40) return false;
  return /^(no|nope|nah|don't|do not|cancel|stop|keep it|leave it|na|nahi)\b/.test(t);
}

function hasAutoSaveAfterHardwareIntent(text: string): boolean {
  return (
    /\b(and\s+save(\s+it)?|then\s+save(\s+it)?|save\s+it(\s+too|\s+after|\s+automatically|\s+as\s+well)?|auto\s*save)\b/i.test(
      text,
    ) || /सेव\s*(कर|करो|करना|कर\s*देना)/.test(text)
  );
}

function playListeningCue(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 220);
  } catch {
    // non-blocking audio cue
  }
}

function playThinkingCue(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(392, now);
    osc.frequency.exponentialRampToValueAtTime(329.6, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.03, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 260);
  } catch {
    // non-blocking audio cue
  }
}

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

function isWakeEligibleState(state: VoiceState): boolean {
  return (
    state === 'IDLE_WAKE_LISTENING' ||
    state === 'AWAITING_CONFIRM_OR_MEDIA' ||
    state === 'NEEDS_VERIFICATION'
  );
}

function extractWakeInfo(text: string): { matched: boolean; command: string } {
  const raw = text.trim();
  const normalized = raw.toLowerCase();
  const sortedPhrases = [...WAKE_PHRASES].sort((a, b) => b.length - a.length);
  for (const phrase of sortedPhrases) {
    const idx = normalized.indexOf(phrase);
    if (idx >= 0) {
      const after = raw
        .slice(idx + phrase.length)
        .replace(/^[\s,.:;!?—-]+/, '')
        .trim();
      return { matched: true, command: after };
    }
  }
  return { matched: false, command: '' };
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

const VOICE_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
};

function createVoiceRecorder(stream: MediaStream): MediaRecorder {
  const mime = pickRecorderMimeType();
  const opts: MediaRecorderOptions = { audioBitsPerSecond: 32000 };
  if (mime) opts.mimeType = mime;
  try {
    return new MediaRecorder(stream, opts);
  } catch {
    return mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  }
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
  onRequestPhotoPicker: () => boolean | void;
  onRequestCamera: (mediaType: 'photo' | 'video') => boolean | void;
  onNotice: (message: string, tone?: 'gold' | 'meadow' | 'coral') => void;
  onVaultImported?: (total: number) => void;
}

export type JayaVoiceEngineReturn = ReturnType<typeof useJayaVoiceEngine>;

let voiceEngineIdSeq = 0;
function makeVoiceId(prefix: string): string {
  voiceEngineIdSeq += 1;
  return `${prefix}-${Date.now()}-${voiceEngineIdSeq}-${Math.random().toString(36).slice(2, 5)}`;
}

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
  onVaultImported,
}: UseJayaVoiceEngineOptions) {
  const [initialTodaySession] = useState<ChatSession | null>(() => {
    const sessions = loadChatSessions();
    const today = new Date().toDateString();
    return sessions.find((s) => new Date(s.createdAt).toDateString() === today) ?? null;
  });

  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE_WAKE_LISTENING');
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(true);
  const [wakeSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [caption, setCaption] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatSession[]>(() => loadChatSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => initialTodaySession?.id ?? makeVoiceId('chat'),
  );
  const [turns, setTurns] = useState<DialogueTurn[]>(() => initialTodaySession?.turns ?? []);
  const [draft, setDraft] = useState<DraftEntry | null>(null);
  const [voiceRecorderOpen, setVoiceRecorderOpen] = useState(false);
  const [isRecordingVoiceMemory, setIsRecordingVoiceMemory] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);
  const [activeInputMode, setActiveInputMode] = useState<'voice' | 'text' | null>(null);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState(0);
  const [photoPickerSuggested, setPhotoPickerSuggested] = useState(false);
  const [galleryFallbackReason, setGalleryFallbackReason] = useState<
    'not_supported' | 'blocked_in_iframe' | 'not_connected' | 'permission_prompt' | 'permission_denied' | 'manual' | null
  >(null);
  const [cameraPickerSuggested, setCameraPickerSuggested] = useState<'photo' | 'video' | null>(null);
  const [lastSavedEntry, setLastSavedEntry] = useState<JournalEntry | null>(null);
  const [voiceSource, setVoiceSource] = useState<VoiceSource>('none');
  const [lastSarvamError, setLastSarvamError] = useState<SarvamErrorEntry | null>(null);

  const wakeRecRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeDebounceTimerRef = useRef<number | null>(null);
  const cmdRecRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceMemStopRecRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const voiceMemRecRef = useRef<MediaRecorder | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const voiceMemStreamRef = useRef<MediaStream | null>(null);
  const cmdVadRef = useRef<AdaptiveVadController | null>(null);
  const voiceMemVadRef = useRef<AdaptiveVadController | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const voiceMemMaxTimerRef = useRef<number | null>(null);
  const voiceMemElapsedTimerRef = useRef<number | null>(null);
  const interimTextRef = useRef('');
  const busyRef = useRef(false);
  const committingDraftRef = useRef(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const captureTokenRef = useRef(0);
  const activeSessionTokenRef = useRef(0);
  const utteranceTokenRef = useRef(0);
  const activeLlmAbortRef = useRef<AbortController | null>(null);
  const activeSttAbortRef = useRef<AbortController | null>(null);
  const externalAudioPlayingRef = useRef(false);
  const lastInputModeRef = useRef<'voice' | 'text'>('voice');
  const sessionIdRef = useRef(activeSessionId);
  const sessionCreatedAtRef = useRef(initialTodaySession?.createdAt ?? new Date().toISOString());
  const lastAssistantActionRef = useRef<string>(
    initialTodaySession && initialTodaySession.turns.length > 0 ? 'reloaded_no_draft' : 'none',
  );
  const preReloadTurnCountRef = useRef<number>(initialTodaySession?.turns.length ?? 0);
  const pendingGoalRef = useRef<{ autoSaveAfterMedia: boolean; autoSaveAfterVoice: boolean } | null>(null);
  const waitingForMediaSourceRef = useRef<'voice_tool' | 'text_tool' | null>(null);
  const pendingGalleryScanRef = useRef<{
    options: GalleryScanOptions;
    mode: 'voice' | 'text';
    autoSave: boolean;
  } | null>(null);
  const pendingVoiceSttRef = useRef<{ blob: Blob; promise: Promise<void> } | null>(null);
  const pendingDeleteRef = useRef<{ id: string; snippet: string } | null>(null);
  const verificationAskedKeyRef = useRef<string | null>(null);
  const sttLanguageRef = useRef<string | null>(null);
  const recentToolEventsRef = useRef<string[]>([]);
  const transcriptEditedSeqRef = useRef(0);

  const handsFreeRef = useRef(handsFreeEnabled);
  const stateRef = useRef(voiceState);
  const profileRef = useRef(profile);
  const progressRef = useRef(progressMap);
  const entriesRef = useRef(entries);
  const draftRef = useRef(draft);
  const turnsRef = useRef(turns);
  const onDeleteEntryRef = useRef(onDeleteEntry);
  const onNavigateRef = useRef(onNavigate);
  const onVaultImportedRef = useRef(onVaultImported);

  useEffect(() => {
    const onSarvamError = (e: Event) => {
      const detail = (e as CustomEvent<SarvamErrorEntry>).detail;
      // Optional helper calls (dictate/decide/embed/translate) have silent local fallbacks.
      if (detail && detail.message && !detail.optional) setLastSarvamError(detail);
    };
    window.addEventListener('log-sarvam-error', onSarvamError);
    return () => window.removeEventListener('log-sarvam-error', onSarvamError);
  }, []);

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
  useEffect(() => { onVaultImportedRef.current = onVaultImported; }, [onVaultImported]);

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
    if (cmdVadRef.current) {
      cmdVadRef.current.stop();
      cmdVadRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    document.documentElement.style.setProperty('--mic', '12%');
  }, []);

  const stopWakeListener = useCallback(() => {
    if (wakeDebounceTimerRef.current !== null) {
      window.clearTimeout(wakeDebounceTimerRef.current);
      wakeDebounceTimerRef.current = null;
    }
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
    if (voiceMemVadRef.current) {
      voiceMemVadRef.current.stop();
      voiceMemVadRef.current = null;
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
    document.documentElement.style.setProperty('--mic', '12%');
    setRecordingElapsedSec(0);
  }, []);

  const startVoiceMemoryRecordingRef = useRef<() => Promise<void>>(() => Promise.resolve());

  const startUtteranceCaptureRef = useRef<(withGreeting: boolean) => Promise<void>>(() => Promise.resolve());

  const speakAndCaption = useCallback(
    async (text: string, autoContinueAfter: boolean = false) => {
      const myUtterance = utteranceTokenRef.current;
      const mySession = activeSessionTokenRef.current;
      setCaption(text);
      setIsSpeaking(true);
      const source = await speakWithJaya(text, profileRef.current.languageCode);
      setVoiceSource(source);
      const stillCurrent =
        utteranceTokenRef.current === myUtterance &&
        activeSessionTokenRef.current === mySession;
      if (stillCurrent) {
        setIsSpeaking(false);
      }

      if (stillCurrent && handsFreeRef.current && autoContinueAfter && stateRef.current !== 'SAVED') {
        window.setTimeout(() => {
          if (
            utteranceTokenRef.current === myUtterance &&
            activeSessionTokenRef.current === mySession &&
            handsFreeRef.current &&
            stateRef.current !== 'SAVED' &&
            !busyRef.current
          ) {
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

    let pendingCommand = '';
    let dispatched = false;
    const clearWakeTimer = () => {
      if (wakeDebounceTimerRef.current !== null) {
        window.clearTimeout(wakeDebounceTimerRef.current);
        wakeDebounceTimerRef.current = null;
      }
    };
    const triggerWake = (command: string) => {
      if (dispatched || busyRef.current || externalAudioPlayingRef.current) return;
      dispatched = true;
      clearWakeTimer();
      stopWakeListener();
      window.dispatchEvent(
        new CustomEvent<{ command?: string }>('log-jaya-wake', {
          detail: command.length >= 3 ? { command } : {},
        }),
      );
    };

    rec.onresult = (event) => {
      if (dispatched || externalAudioPlayingRef.current || !isWakeEligibleState(stateRef.current)) {
        return;
      }
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const chunk = result?.[0]?.transcript ?? '';
        const info = extractWakeInfo(chunk);
        if (!info.matched) continue;

        if (info.command.length >= 3) {
          pendingCommand = info.command;
          if (result.isFinal) {
            triggerWake(pendingCommand);
            return;
          }
          clearWakeTimer();
          wakeDebounceTimerRef.current = window.setTimeout(() => {
            triggerWake(pendingCommand);
          }, 1150);
          return;
        }

        // Bare "Hey Jaya" so far — wait briefly in case the user continues in one breath
        clearWakeTimer();
        wakeDebounceTimerRef.current = window.setTimeout(() => {
          triggerWake(pendingCommand);
        }, 1050);
        return;
      }
    };

    rec.onerror = (ev) => {
      clearWakeTimer();
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setHandsFreeEnabled(false);
        onNotice('Microphone permission was blocked. Use the text bar below anytime.', 'coral');
      }
    };

    rec.onend = () => {
      clearWakeTimer();
      wakeRecRef.current = null;
      if (
        !dispatched &&
        handsFreeRef.current &&
        !busyRef.current &&
        !externalAudioPlayingRef.current &&
        isWakeEligibleState(stateRef.current)
      ) {
        window.setTimeout(() => startWakeListener(), 400);
      }
    };

    try {
      wakeRecRef.current = rec;
      rec.start();
    } catch {
      clearWakeTimer();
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
        isWakeEligibleState(stateRef.current)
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

  const pushToolEvent = useCallback((summary: string) => {
    const clean = summary.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 150);
    if (!clean) return;
    recentToolEventsRef.current = [...recentToolEventsRef.current.slice(-3), clean];
    // The same trail is kept on the device, so "what did Jaya do" survives a reload.
    appendActionTrail(clean);
  }, []);

  const commitDraftDetailed = useCallback(
    async (
      statusOverride?: VerificationStatus,
      reasonOverride?: string,
      options?: { speakVerification?: boolean },
    ): Promise<
      | { ok: true; saved: JournalEntry }
      | { ok: false; reason: 'no_draft' | 'verification_issue' | 'save_failed'; question?: string }
    > => {
      if (committingDraftRef.current) {
        return { ok: false, reason: 'no_draft' };
      }
      committingDraftRef.current = true;
      setIsSavingDraft(true);
      try {
      const initial = draftRef.current;
      const shouldSpeakVerification = options?.speakVerification ?? true;
      const mySessionToken = activeSessionTokenRef.current;

      // Ensure background voice-memory STT resolves before saving so real audio speech isn't dropped
      const pendingStt = pendingVoiceSttRef.current;
      if (
        initial &&
        initial.format === 'voice' &&
        initial.audioBlob &&
        pendingStt &&
        pendingStt.blob === initial.audioBlob
      ) {
        try {
          await pendingStt.promise;
        } catch {
          // proceed with current draft text if STT failed
        }
        if (activeSessionTokenRef.current !== mySessionToken) {
          return { ok: false, reason: 'no_draft' };
        }
      }

      const current = draftRef.current;
      const hasMediaOrAudio = Boolean(current && (current.mediaBlobs.length > 0 || current.audioBlob));
      if (!current || (!current.transcript.trim() && !hasMediaOrAudio)) {
        if (shouldSpeakVerification) {
          onNotice('Add a short note before saving.', 'coral');
        }
        return { ok: false, reason: 'no_draft' };
      }

      const childLabel = profileRef.current.childName.trim() || 'our little one';
      const effectiveTranscript =
        current.transcript.trim() ||
        (current.mediaBlobs.length > 0
          ? current.mediaBlobs.length === 1
            ? `Photo memory with ${childLabel}.`
            : `${current.mediaBlobs.length} photos with ${childLabel}.`
          : `Voice memory with ${childLabel}.`);

      const validMilestoneId =
        current.milestoneId && getMilestoneById(current.milestoneId)
          ? current.milestoneId
          : undefined;

      // If parent clicks normal Save and there's an unresolved verification issue, pause politely!
      if (!statusOverride) {
        const issue = evaluateMilestoneVerification({
          text: effectiveTranscript,
          milestoneId: validMilestoneId,
          dob: profileRef.current.dob,
          atIso: current.createdAt ?? new Date().toISOString(),
          progressMap: progressRef.current,
        });
        if (issue) {
          const updated: DraftEntry = {
            ...current,
            verificationIssue: issue,
            milestoneId: issue.milestoneId ?? validMilestoneId,
          };
          draftRef.current = updated;
          setDraft(updated);
          stateRef.current = 'NEEDS_VERIFICATION';
          setVoiceState('NEEDS_VERIFICATION');
          lastAssistantActionRef.current = 'asked_verification';
          if (shouldSpeakVerification) {
            if (lastInputModeRef.current === 'text') {
              setCaption(issue.question);
            } else {
              await speakAndCaption(issue.question);
            }
          }
          return { ok: false, reason: 'verification_issue', question: issue.question };
        }
      }

      const finalStatus: VerificationStatus = statusOverride ?? current.verificationStatus ?? 'verified';
      const finalReason = reasonOverride ?? current.verificationReason ?? current.verificationIssue?.detail;

      let saved: JournalEntry;
      try {
        saved = await onCommitEntry({
          format: current.format,
          transcript: effectiveTranscript,
          audioBlob: current.format === 'voice' ? current.audioBlob : undefined,
          mediaBlobs: current.mediaBlobs,
          mediaTypes: current.mediaTypes,
          milestoneId: validMilestoneId,
          verificationStatus: finalStatus,
          verificationReason: finalReason,
          createdAt: current.createdAt,
        });
      } catch {
        onNotice('Could not save your memory locally. Please try again.', 'coral');
        stateRef.current = 'AWAITING_CONFIRM_OR_MEDIA';
        setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
        return { ok: false, reason: 'save_failed' };
      }

      setLastSavedEntry(saved);
      verificationAskedKeyRef.current = null;
      pendingDeleteRef.current = null;
      setPhotoPickerSuggested(false);
      setCameraPickerSuggested(null);
      pendingGoalRef.current = null;
      waitingForMediaSourceRef.current = null;
      pendingVoiceSttRef.current = null;
      draftRef.current = null;
      setDraft(null);
      setVoiceRecorderOpen(false);
      stateRef.current = 'SAVED';
      setVoiceState('SAVED');
      lastAssistantActionRef.current = 'saved_entry';
      pushToolEvent(`save_entry("${saved.transcript.slice(0, 40)}") -> saved(${saved.id})`);
      appendJayaActivityLog({
        action: 'Saved memory',
        summary: saved.transcript.trim()
          ? `"${saved.transcript.trim().slice(0, 90)}${saved.transcript.trim().length > 90 ? '…' : ''}"`
          : `Saved ${saved.format === 'voice' ? 'voice' : 'photo'} memory`,
        outcome: 'done',
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('log-jaya-activity-updated'));
      }
      setCaption(
        finalStatus === 'unverified_note'
          ? 'Saved privately as a Family Note in your Yearly Passport.'
          : finalStatus === 'overridden'
            ? 'Saved privately as an Early Bloomer in your Yearly Passport.'
            : 'Saved privately on this device!',
      );

      window.setTimeout(() => {
        if (stateRef.current === 'SAVED') {
          stateRef.current = 'IDLE_WAKE_LISTENING';
          setVoiceState('IDLE_WAKE_LISTENING');
          if (handsFreeRef.current && lastInputModeRef.current === 'voice') startWakeListener();
        }
      }, 2200);
      return { ok: true, saved };
      } finally {
        committingDraftRef.current = false;
        setIsSavingDraft(false);
      }
    },
    [onCommitEntry, onNotice, pushToolEvent, speakAndCaption, startWakeListener],
  );

  const commitDraftWithStatus = useCallback(
    async (statusOverride?: VerificationStatus, reasonOverride?: string): Promise<boolean> => {
      const res = await commitDraftDetailed(statusOverride, reasonOverride, {
        speakVerification: true,
      });
      return res.ok;
    },
    [commitDraftDetailed],
  );

  const applySuggestedCorrection = useCallback(() => {
    const prev = draftRef.current;
    if (!prev || !prev.verificationIssue?.suggestedCorrection) return;
    const updated: DraftEntry = {
      ...prev,
      transcript: prev.verificationIssue.suggestedCorrection,
      verificationIssue: null,
      verificationStatus: 'verified',
      verificationReason: undefined,
    };
    draftRef.current = updated;
    setDraft(updated);
    setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
    setCaption('Updated the wording! Review or tap Save entry.');
  }, []);

  const dismissVerificationToEdit = useCallback(() => {
    const prev = draftRef.current;
    if (prev) {
      const updated: DraftEntry = { ...prev, verificationIssue: null };
      draftRef.current = updated;
      setDraft(updated);
    }
    setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
    setCaption('Edit the details below whenever you are ready.');
  }, []);

  const discardDraft = useCallback(() => {
    captureTokenRef.current += 1;
    utteranceTokenRef.current += 1;
    activeSessionTokenRef.current += 1;
    activeLlmAbortRef.current?.abort();
    activeLlmAbortRef.current = null;
    activeSttAbortRef.current?.abort();
    activeSttAbortRef.current = null;
    stopJayaSpeaking();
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
    setIsSpeaking(false);
    setPhotoPickerSuggested(false);
    setCameraPickerSuggested(null);
    pendingGoalRef.current = null;
    waitingForMediaSourceRef.current = null;
    pendingGalleryScanRef.current = null;
    pendingVoiceSttRef.current = null;
    pendingDeleteRef.current = null;
    verificationAskedKeyRef.current = null;
    lastAssistantActionRef.current = 'discarded_draft';
    pushToolEvent('discard_draft -> ok');
    draftRef.current = null;
    setDraft(null);
    setVoiceRecorderOpen(false);
    setCaption('');
    busyRef.current = false;
    setActiveInputMode(null);
    stateRef.current = 'IDLE_WAKE_LISTENING';
    setVoiceState('IDLE_WAKE_LISTENING');
    if (handsFreeRef.current && lastInputModeRef.current === 'voice') startWakeListener();
  }, [pushToolEvent, startWakeListener, stopVoiceMemoryMonitors]);

  const processUtterance = useCallback(
    async (userText: string, mode: 'voice' | 'text' = 'voice') => {
      const trimmed = userText.trim();
      const mySessionToken = activeSessionTokenRef.current;
      const myUtteranceToken = ++utteranceTokenRef.current;
      const isCancelled = () =>
        activeSessionTokenRef.current !== mySessionToken ||
        utteranceTokenRef.current !== myUtteranceToken;

      lastInputModeRef.current = mode;
      setActiveInputMode(mode);

      if (!trimmed) {
        stateRef.current = draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING';
        setVoiceState(stateRef.current);
        busyRef.current = false;
        setActiveInputMode(null);
        if (mode === 'voice' && handsFreeRef.current) startWakeListener();
        return;
      }

      const appendAssistantTurn = (text: string) => {
        if (isCancelled()) return;
        const assistantTurn: DialogueTurn = {
          id: makeVoiceId('a'),
          role: 'assistant',
          text,
          timestamp: new Date().toISOString(),
        };
        const updatedTurns = [...turnsRef.current, assistantTurn];
        turnsRef.current = updatedTurns;
        setTurns(updatedTurns);
        persistSessionTurns(updatedTurns);
      };

      const abortController = new AbortController();
      activeLlmAbortRef.current?.abort();
      activeLlmAbortRef.current = abortController;

      try {
        stateRef.current = 'THINKING';
        setVoiceState('THINKING');
        if (mode === 'voice') playThinkingCue();
        const initialMode = computeWakeMode(
          turnsRef.current,
          draftRef.current,
          stateRef.current,
          preReloadTurnCountRef.current,
        );
        pendingGoalRef.current = null;
        waitingForMediaSourceRef.current = null;

        const userTurn: DialogueTurn = {
          id: makeVoiceId('u'),
          role: 'user',
          text: trimmed,
          timestamp: new Date().toISOString(),
        };
        const nextTurns = [...turnsRef.current, userTurn];
        turnsRef.current = nextTurns;
        setTurns(nextTurns);
        persistSessionTurns(nextTurns);

        const copy = getJayaFallbackCopy(profileRef.current.languageCode);

        // Two questions the app itself asks (the milestone check and the delete
        // confirmation) are answered here, in code. A plain "yes" must never
        // depend on the model choosing the right tool argument.
        const openDraft = draftRef.current;
        const openGateKey =
          openDraft && openDraft.transcript.trim()
            ? `${openDraft.transcript.trim()}|${openDraft.milestoneId ?? ''}`
            : null;
        if (openDraft && openGateKey && verificationAskedKeyRef.current === openGateKey) {
          const status = affirmativeStatusFromUtterance(trimmed);
          if (status) {
            const commitRes = await commitDraftDetailed(status, openDraft.verificationIssue?.detail, {
              speakVerification: false,
            });
            if (commitRes.ok) {
              const okLine =
                status === 'unverified_note'
                  ? 'Saved privately as a Family Note in your Yearly Passport.'
                  : 'Saved privately as an Early Bloomer in your Yearly Passport.';
              appendAssistantTurn(okLine);
              busyRef.current = false;
              setActiveInputMode(null);
              if (mode === 'voice') {
                await speakAndCaption(okLine, false);
              } else {
                setCaption(okLine);
              }
              return;
            }
          }
        }

        const pendingDelete = pendingDeleteRef.current;
        if (pendingDelete) {
          if (isAffirmativeUtterance(trimmed)) {
            await onDeleteEntryRef.current(pendingDelete.id);
            if (isCancelled()) return;
            entriesRef.current = entriesRef.current.filter((e) => e.id !== pendingDelete.id);
            pendingDeleteRef.current = null;
            const doneLine = `Removed that memory: "${pendingDelete.snippet}".`;
            lastAssistantActionRef.current = 'deleted_entry';
            pushToolEvent('delete_entry -> confirmed');
            appendAssistantTurn(doneLine);
            busyRef.current = false;
            setActiveInputMode(null);
            if (mode === 'voice') {
              await speakAndCaption(doneLine, false);
            } else {
              setCaption(doneLine);
            }
            return;
          }
          if (isNegativeUtterance(trimmed)) {
            pendingDeleteRef.current = null;
            const keepLine = 'Okay, I kept it.';
            appendAssistantTurn(keepLine);
            busyRef.current = false;
            setActiveInputMode(null);
            if (mode === 'voice') {
              await speakAndCaption(keepLine, false);
            } else {
              setCaption(keepLine);
            }
            return;
          }
        }

        const loopMessages: JayaChatMessage[] = nextTurns.slice(-10).map((t) => ({
          role: t.role,
          content: t.text,
        }));

        const seenToolSignatures = new Set<string>();
        let nextDraft = draftRef.current;
        let finalReply = '';
        let fallbackHint = '';
        let shouldAutoStartVoiceRecorder = false;
        let openedHardwareMedia = false;
        let hitVerificationGate = false;
        let verificationQuestion = '';
        let didCommitSave = false;
        let didDiscardOrNavigate = false;
        let deferredSaveFromBatch = false;
        let mustSynthesizeFinalReply = false;
        let lastToolName: JayaToolName | null = null;
        let lastToolResult: ToolExecutionResult | null = null;
        let usedFallback = false;

        let galleryStatusCache: Awaited<ReturnType<typeof getConnectedGalleryStatus>> | null = null;
        const readGalleryStatus = async () => {
          if (!galleryStatusCache) galleryStatusCache = await getConnectedGalleryStatus();
          return galleryStatusCache;
        };

        for (let step = 0; step < MAX_TOOL_STEPS; step += 1) {
          if (isCancelled()) return;

          const liveBeforeLlm = draftRef.current;
          const sessionStateNote =
            !liveBeforeLlm && lastAssistantActionRef.current === 'reloaded_no_draft'
              ? 'App reloaded; no unsaved draft is open.'
              : !liveBeforeLlm && lastAssistantActionRef.current === 'loaded_history_no_draft'
                ? 'Loaded previous chat session; no unsaved draft is open.'
                : undefined;

          const liveGalleryStatus = await readGalleryStatus();
          if (isCancelled()) return;

          const isSynthesisOnly = mustSynthesizeFinalReply || step === MAX_TOOL_STEPS - 1;
          const reasoning = await runJayaReasoning(
            trimLoopMessages(loopMessages),
            profileRef.current,
            liveBeforeLlm,
            entriesRef.current,
            {
              conversationState: {
                conversationMode: step === 0 ? initialMode : 'continuation',
                hasActiveDraft: Boolean(liveBeforeLlm),
                lastAssistantAction: lastAssistantActionRef.current,
                recentToolEvents: recentToolEventsRef.current,
                sessionStateNote,
              },
              galleryStatus: liveGalleryStatus,
              disableTools: isSynthesisOnly,
              signal: abortController.signal,
            },
          );

          if (isCancelled()) return;

          // Refresh local pointer after async LLM wait so mid-flight UI edits are never overwritten
          nextDraft = draftRef.current;

          if (!reasoning.usedFallback) {
            setLastSarvamError(null);
          }

          if (step === 0) {
            usedFallback = reasoning.usedFallback;
            setUsingFallback(reasoning.usedFallback);
          } else if (reasoning.usedFallback) {
            setUsingFallback(true);
          }

          if (reasoning.usedFallback) {
            if (!finalReply) {
              finalReply =
                fallbackHint ||
                'I could not reach my brain just now—please try that again in a moment.';
            }
            break;
          }

          if (reasoning.reply) {
            finalReply = reasoning.reply;
          }

          const rejectedCalls = reasoning.rejectedToolCalls ?? [];

          if (isSynthesisOnly) {
            if (!finalReply && lastToolResult) {
              finalReply = fallbackHint || copy.done;
            }
            break;
          }

          if (reasoning.toolCalls.length === 0 && rejectedCalls.length === 0) {
            if (!finalReply && lastToolResult) {
              finalReply = fallbackHint || copy.done;
            }
            break;
          }

          // Clear pre-tool prose so the user hears the brain's real post-tool answer
          finalReply = '';

          if (reasoning.rawAssistantMessage) {
            loopMessages.push(reasoning.rawAssistantMessage);
          }

          // Tell the model exactly why its call was refused so it can correct it
          // instead of the turn ending in "I could not reach my brain".
          for (const rejectedCall of rejectedCalls) {
            loopMessages.push({
              role: 'tool',
              tool_call_id: rejectedCall.id,
              name: rejectedCall.name,
              content: JSON.stringify({
                ok: false,
                error: rejectedCall.reason,
                valid_tools: getAllowedToolNames(),
                hint:
                  rejectedCall.reason === 'unknown_tool'
                    ? 'That tool does not exist. Call one of valid_tools instead.'
                    : 'Those arguments were not valid JSON. Send the same call again with valid JSON.',
              }),
            });
            pushToolEvent(`rejected ${rejectedCall.name} -> ${rejectedCall.reason}`);
          }

          if (reasoning.toolCalls.length === 0) {
            // Nothing runnable this step; let the model try again with the feedback.
            continue;
          }

          let duplicateBlocked = false;
          let stepRequiresHardwarePause = false;
          const orderedToolCalls = orderToolsForCascade(reasoning.toolCalls);
          const batchHasVoiceRecorder = orderedToolCalls.some(
            (t) => t.name === 'request_voice_recorder',
          );

          for (let idx = 0; idx < orderedToolCalls.length; idx += 1) {
            if (isCancelled()) return;
            const tc = orderedToolCalls[idx];
            const sig = canonicalToolSignature(tc);
            if (seenToolSignatures.has(sig)) {
              duplicateBlocked = true;
              fallbackHint = nextDraft
                ? 'I already have that part ready! Should I save this memory as it is?'
                : 'I already checked that! What would you like to do next?';
              // Append a valid matching tool response for every skipped call so the brain sees it
              loopMessages.push({
                role: 'tool',
                tool_call_id: tc.id || makeVoiceId('tc'),
                name: tc.name,
                content: JSON.stringify({
                  ok: false,
                  reason: 'already_executed_this_turn',
                }),
              });
              continue;
            }
            seenToolSignatures.add(sig);
            lastToolName = tc.name;

            let result: ToolExecutionResult;

            if (tc.name === 'create_entry') {
              const liveDraft = draftRef.current;
              const nextFormat: EntryFormat = tc.args.format === 'voice' ? 'voice' : 'text';
              const nextTranscript = mergeTranscriptSafely(
                liveDraft?.transcript,
                tc.args.transcript,
                tc.args.merge_mode,
                trimmed,
              );

              const rawSuggestedId =
                typeof tc.args.milestone_id === 'string' ? tc.args.milestone_id.trim() : '';
              const validSuggestedId =
                rawSuggestedId && getMilestoneById(rawSuggestedId) ? rawSuggestedId : undefined;
              const rejectedMilestoneId =
                rawSuggestedId && !validSuggestedId ? rawSuggestedId : undefined;
              const existingValidId =
                liveDraft?.milestoneId && getMilestoneById(liveDraft.milestoneId)
                  ? liveDraft.milestoneId
                  : undefined;

              const matchedByText = matchMilestoneFromText(
                nextTranscript,
                calculateAgeMonths(profileRef.current.dob),
              );
              // The model's explicit choice wins, then the id the draft already
              // carries. The keyword matcher is a last resort, never an override.
              let nextMilestoneId = validSuggestedId || existingValidId || matchedByText;
              if (!nextMilestoneId && nextTranscript.trim().length > 12) {
                // Prism only fills a gap; a decisive answer is required.
                const prismPick = await suggestMilestoneWithPrism(
                  nextTranscript,
                  calculateAgeMonths(profileRef.current.dob),
                  abortController.signal,
                );
                if (prismPick) nextMilestoneId = prismPick;
              }

              const looksLikeVoiceLabel =
                nextFormat === 'voice' &&
                !liveDraft?.audioBlob &&
                (batchHasVoiceRecorder ||
                  nextTranscript.split(/\s+/).filter(Boolean).length <= 6);

              nextDraft = {
                format: nextFormat,
                transcript: nextTranscript,
                followUpNeeded: Boolean(tc.args.follow_up_needed),
                // Strict format separation: never keep command audio on text entries
                audioBlob: nextFormat === 'voice' ? liveDraft?.audioBlob : undefined,
                mediaBlobs: liveDraft?.mediaBlobs ?? [],
                mediaTypes: liveDraft?.mediaTypes ?? [],
                milestoneId: nextMilestoneId,
                verificationIssue: null,
                hasPlaceholderLabel: looksLikeVoiceLabel,
                createdAt: liveDraft?.createdAt ?? new Date().toISOString(),
              };
              draftRef.current = nextDraft;
              setDraft(nextDraft);
              lastAssistantActionRef.current = tc.args.follow_up_needed
                ? 'asked_clarification'
                : 'created_draft';
              pushToolEvent(
                `create_entry(${nextFormat}${nextMilestoneId ? `, ${nextMilestoneId}` : ''}) -> ok`,
              );
              fallbackHint = copy.confirmSaveOrPhoto(nextDraft.transcript);
              result = {
                ok: true,
                draft: {
                  format: nextDraft.format,
                  transcript: nextDraft.transcript,
                  milestoneId: nextDraft.milestoneId,
                  mediaCount: nextDraft.mediaBlobs.length,
                  hasAudioClip: Boolean(nextDraft.audioBlob),
                },
                ...(rejectedMilestoneId ? { rejectedMilestoneId } : {}),
                ...(matchedByText && matchedByText !== nextMilestoneId
                  ? { suggestedMilestoneId: matchedByText }
                  : {}),
              };
            } else if (tc.name === 'save_entry') {
              const liveDraft = draftRef.current;
              if (stepRequiresHardwarePause) {
                deferredSaveFromBatch = true;
                result = { ok: false, reason: 'deferred_waiting_for_hardware' };
              } else if (
                liveDraft &&
                (liveDraft.transcript.trim() ||
                  liveDraft.mediaBlobs.length > 0 ||
                  Boolean(liveDraft.audioBlob))
              ) {
                const explicitOverride =
                  tc.args.status === 'overridden' || tc.args.status === 'unverified_note'
                    ? tc.args.status
                    : undefined;
                // Smart save gate (AI-02): auto-save explicit requests, confirm inferred saves.
                const saveAuthorized =
                  Boolean(explicitOverride) ||
                  hasExplicitSaveIntent(trimmed, lastAssistantActionRef.current);
                if (!saveAuthorized) {
                  const preview = (liveDraft.transcript.trim() || 'this photo or voice memory').slice(0, 80);
                  const question = 'Would you like me to save this memory to your book? Say yes to save it, or keep adding details.';
                  lastAssistantActionRef.current = 'asked_save_confirmation';
                  pushToolEvent('save_entry -> needs_confirmation');
                  appendJayaActivityLog({
                    action: 'Asked before saving',
                    summary: `Paused inferred save for "${preview}"`,
                    outcome: 'needs_confirmation',
                  });
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('log-jaya-activity-updated'));
                  }
                  fallbackHint = question;
                  result = {
                    ok: false,
                    reason: 'needs_confirmation',
                    preview,
                    question,
                  };
                } else {
                  const commitRes = await commitDraftDetailed(explicitOverride, undefined, {
                    speakVerification: false,
                  });
                  if (isCancelled()) return;
                  nextDraft = draftRef.current;
                  if (commitRes.ok) {
                    nextDraft = null;
                    didCommitSave = true;
                    fallbackHint = copy.savingMemory(profileRef.current.childName.trim() || 'your little one');
                    result = {
                      ok: true,
                      savedId: commitRes.saved.id,
                      year: commitRes.saved.year,
                    };
                  } else if (commitRes.reason === 'verification_issue') {
                    hitVerificationGate = true;
                    verificationQuestion = commitRes.question ?? '';
                    fallbackHint = verificationQuestion;
                    lastAssistantActionRef.current = 'asked_verification_confirmation';
                    pushToolEvent(`save_entry -> verification_issue`);
                    result = {
                      ok: false,
                      reason: 'verification_issue',
                      question: verificationQuestion,
                    };
                  } else {
                    fallbackHint = 'Could not save your memory right now. Please try again.';
                    result = {
                      ok: false,
                      reason: commitRes.reason === 'no_draft' ? 'no_draft' : 'save_failed',
                    };
                  }
                }
              } else {
                fallbackHint = copy.noDraftToSave;
                result = { ok: false, reason: 'no_draft' };
              }
            } else if (tc.name === 'discard_draft') {
              const liveDraft = draftRef.current;
              if (liveDraft) {
                draftRef.current = null;
                setDraft(null);
                setVoiceRecorderOpen(false);
                setPhotoPickerSuggested(false);
                setCameraPickerSuggested(null);
                pendingGoalRef.current = null;
                waitingForMediaSourceRef.current = null;
                pendingGalleryScanRef.current = null;
                pendingVoiceSttRef.current = null;
                pendingDeleteRef.current = null;
                verificationAskedKeyRef.current = null;
                nextDraft = null;
                didDiscardOrNavigate = true;
                lastAssistantActionRef.current = 'discarded_draft';
                pushToolEvent('discard_draft -> ok');
                appendJayaActivityLog({
                  action: 'Discarded draft',
                  summary: 'Cleared unsaved draft memory',
                  outcome: 'info',
                });
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('log-jaya-activity-updated'));
                }
                fallbackHint = copy.draftDiscarded;
                result = { ok: true, discarded: true };
              } else {
                fallbackHint = copy.noActiveDraft;
                result = { ok: false, reason: 'no_draft' };
              }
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

              if (!match) {
                fallbackHint = kw
                  ? `I couldn't find a saved memory mentioning "${tc.args.keyword}".`
                  : "You haven't saved any memories yet.";
                result = { ok: false, reason: 'not_found' };
              } else {
                const snippet = match.transcript.trim().slice(0, 60);
                const alreadyPending = pendingDeleteRef.current?.id === match.id;
                const confirmed = tc.args.confirm === true && alreadyPending;

                if (!confirmed) {
                  // First call: remember the target and ask once. Nothing is deleted.
                  pendingDeleteRef.current = { id: match.id, snippet };
                  lastAssistantActionRef.current = 'asked_delete_confirmation';
                  fallbackHint = `Delete the memory "${snippet}${
                    match.transcript.length > 60 ? '...' : ''
                  }"? Say yes to remove it, or no to keep it.`;
                  pushToolEvent(`delete_entry -> needs_confirmation("${snippet.slice(0, 30)}")`);
                  appendJayaActivityLog({
                    action: 'Asked before deleting',
                    summary: `Paused delete for "${snippet.slice(0, 80)}"`,
                    outcome: 'needs_confirmation',
                  });
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('log-jaya-activity-updated'));
                  }
                  result = {
                    ok: false,
                    reason: 'needs_confirmation',
                    entryId: match.id,
                    preview: snippet,
                    question: fallbackHint,
                  };
                } else {
                  await onDeleteEntryRef.current(match.id);
                  if (isCancelled()) return;
                  entriesRef.current = entriesRef.current.filter((e) => e.id !== match.id);
                  pendingDeleteRef.current = null;
                  fallbackHint = `Removed that memory: "${snippet}${
                    match.transcript.length > 60 ? '...' : ''
                  }".`;
                  lastAssistantActionRef.current = 'deleted_entry';
                  pushToolEvent(`delete_entry -> ok("${snippet.slice(0, 30)}")`);
                  appendJayaActivityLog({
                    action: 'Deleted memory',
                    summary: `Removed "${snippet.slice(0, 80)}"`,
                    outcome: 'done',
                  });
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('log-jaya-activity-updated'));
                  }
                  result = {
                    ok: true,
                    deletedTranscript: match.transcript.trim().slice(0, 120),
                  };
                }
              }
              didDiscardOrNavigate = true;
            } else if (tc.name === 'list_recent_entries') {
              const limit = Math.min(20, Math.max(1, Math.round(tc.args.limit ?? 5)));
              const q = tc.args.query?.trim().toLowerCase() ?? '';
              const sortedAll = [...entriesRef.current].sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
              );
              const literalMatches = q
                ? sortedAll.filter(
                    (e) =>
                      e.transcript.toLowerCase().includes(q) ||
                      (e.milestoneId?.toLowerCase().includes(q) ?? false),
                  )
                : sortedAll;

              // Meaning-based search first; the literal filter above is the fallback.
              let filtered = literalMatches;
              if (q && literalMatches.length === 0) {
                const rankedIds = await rankEntriesByMeaning(q, sortedAll, abortController.signal);
                if (rankedIds) {
                  const byId = new Map(sortedAll.map((e) => [e.id, e] as const));
                  filtered = rankedIds
                    .map((id) => byId.get(id))
                    .filter((e): e is JournalEntry => Boolean(e));
                }
              }
              const sorted = filtered.slice(0, limit);
              lastAssistantActionRef.current = 'listed_entries';
              pushToolEvent(`list_recent_entries(${q || limit}) -> ${sorted.length}/${entriesRef.current.length}`);
              fallbackHint =
                sorted.length === 0
                  ? q
                    ? `I didn't find any saved memories matching "${tc.args.query}".`
                    : copy.noSavedEntries
                  : `Found ${sorted.length} saved ${sorted.length === 1 ? 'memory' : 'memories'}.`;
              result = {
                ok: true,
                totalSavedEntries: entriesRef.current.length,
                entries: sorted.map((e) => ({
                  id: e.id,
                  createdAt: e.createdAt,
                  format: e.format,
                  transcript: e.transcript.replace(/\s+/g, ' ').trim().slice(0, 200),
                  milestoneId: e.milestoneId,
                  mediaCount: e.mediaBlobs.length,
                })),
              };
            } else if (tc.name === 'navigate_to') {
              const targetScreen = tc.args.screen;
              if (
                targetScreen === 'quests' ||
                targetScreen === 'capture' ||
                targetScreen === 'passport' ||
                targetScreen === 'profile' ||
                targetScreen === 'family'
              ) {
                onNavigateRef.current(targetScreen);
                didDiscardOrNavigate = true;
                lastAssistantActionRef.current = 'navigated';
                pushToolEvent(`navigate_to(${targetScreen}) -> ok`);
                fallbackHint = `Opening ${targetScreen}.`;
                result = { ok: true, screen: targetScreen };
              } else {
                result = { ok: false, reason: 'invalid_screen' };
              }
            } else if (tc.name === 'check_gallery_status') {
              galleryStatusCache = null;
              const status = await readGalleryStatus();
              if (isCancelled()) return;
              lastAssistantActionRef.current = 'checked_gallery_status';
              pushToolEvent(
                `check_gallery_status -> ${status.ready ? 'ready' : 'not_set_up'}(vault=${status.vaultCount}${
                  status.connected ? ',live_folder' : ''
                })`,
              );
              if (status.ready) {
                setPhotoPickerSuggested(false);
                setGalleryFallbackReason(null);
                fallbackHint =
                  status.connected && status.permissionState === 'granted'
                    ? `Your ${status.folderName || 'Photos'} folder and ${status.vaultCount} saved photos are ready.`
                    : `Your ${status.vaultCount} saved ${status.vaultCount === 1 ? 'photo is' : 'photos are'} ready for hands-free picking—no permission needed.`;
              } else {
                const wantsAttachNow =
                  /\b(attach|add|pick|grab|find|scan|use)\b/i.test(trimmed) &&
                  /\b(photo|photos|picture|pictures|image|images|pic|pics)\b/i.test(trimmed);
                if (wantsAttachNow && !pendingGalleryScanRef.current) {
                  const lowerTrim = trimmed.toLowerCase();
                  const index = /\b(first|1st)\b/.test(lowerTrim)
                    ? 1
                    : /\b(second|2nd)\b/.test(lowerTrim)
                      ? 2
                      : /\b(third|3rd)\b/.test(lowerTrim)
                        ? 3
                        : undefined;
                  const order: 'latest' | 'oldest' | undefined = /\boldest\b/.test(lowerTrim)
                    ? 'oldest'
                    : undefined;
                  pendingGalleryScanRef.current = {
                    options: {
                      pickLatest: !order,
                      count: 1,
                      ...(index ? { index } : {}),
                      ...(order ? { order } : {}),
                    },
                    mode,
                    autoSave: hasAutoSaveAfterHardwareIntent(trimmed),
                  };
                }
                if (status.permissionState === 'prompt') {
                  setGalleryFallbackReason('permission_prompt');
                } else if (status.permissionState === 'denied') {
                  setGalleryFallbackReason('permission_denied');
                } else if (!status.supported) {
                  setGalleryFallbackReason('not_supported');
                } else if (status.blockedInIframe) {
                  setGalleryFallbackReason('blocked_in_iframe');
                } else {
                  setGalleryFallbackReason('not_connected');
                }
                setPhotoPickerSuggested(true);
                fallbackHint = 'Tap Allow Photos Once on screen so I can attach photos hands-free anytime.';
              }
              result = {
                ok: true,
                supported: status.supported,
                connected: status.connected,
                permissionState: status.permissionState,
                folderName: status.folderName,
                blockedInIframe: Boolean(status.blockedInIframe),
                vaultCount: status.vaultCount,
                ready: status.ready,
              };
            } else if (tc.name === 'scan_and_attach_gallery_photo') {
              const hasTargetedLookup = Boolean(
                tc.args.query?.trim() ||
                  typeof tc.args.index === 'number' ||
                  (Array.isArray(tc.args.indices) && tc.args.indices.length > 0) ||
                  tc.args.order === 'oldest',
              );
              const scanOpts: GalleryScanOptions = {
                count: tc.args.count ?? 1,
                index: tc.args.index,
                indices: tc.args.indices,
                order: tc.args.order,
                query: tc.args.query,
                pickLatest: tc.args.pick_latest ?? !hasTargetedLookup,
              };
              galleryStatusCache = null;
              const scanResult = await scanAndPickGalleryImages(scanOpts);
              if (isCancelled()) return;

              if (scanResult.status === 'attached' && scanResult.files.length > 0) {
                const liveDraft = draftRef.current;
                const base: DraftEntry = liveDraft ?? {
                  format: 'text',
                  transcript: '',
                  followUpNeeded: false,
                  mediaBlobs: [],
                  mediaTypes: [],
                  createdAt: new Date().toISOString(),
                };
                const remainingSlots = Math.max(0, MAX_MEDIA_ITEMS - base.mediaBlobs.length);
                if (remainingSlots === 0) {
                  onNotice(`Maximum ${MAX_MEDIA_ITEMS} photos or videos per memory.`, 'gold');
                  fallbackHint = `You already have ${MAX_MEDIA_ITEMS} photos attached.`;
                  result = { ok: false, reason: 'media_limit_reached', maxItems: MAX_MEDIA_ITEMS };
                } else {
                  const filesToAdd = scanResult.files.slice(0, remainingSlots);
                  const incomingTypes: MediaKind[] = filesToAdd.map(() => 'image');
                  const capped = enforceMediaCap(
                    [...base.mediaBlobs, ...filesToAdd],
                    [...base.mediaTypes, ...incomingTypes],
                  );
                  if (capped.trimmed || scanResult.files.length > remainingSlots) {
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
                  setGalleryFallbackReason(null);
                  setCameraPickerSuggested(null);
                  lastAssistantActionRef.current = 'attached_photo';
                  pushToolEvent(
                    `scan_and_attach -> ok(${filesToAdd.length}: ${filesToAdd.map((f) => f.name).join(', ')})`,
                  );
                  fallbackHint = `Added ${filesToAdd.length} ${filesToAdd.length === 1 ? 'photo' : 'photos'} from ${scanResult.folderName || 'your saved photos'}.`;
                  result = {
                    ok: true,
                    attachedCount: filesToAdd.length,
                    filenames: filesToAdd.map((f) => f.name),
                    ...(scanResult.source ? { source: scanResult.source } : {}),
                    ...(typeof scanResult.availableCount === 'number'
                      ? { availableCount: scanResult.availableCount }
                      : {}),
                  };
                }
              } else if (scanResult.status === 'empty') {
                // Gallery IS connected and allowed—do NOT hijack the parent into "Choose Photos"!
                setPhotoPickerSuggested(false);
                setGalleryFallbackReason(null);
                setCameraPickerSuggested(null);
                lastAssistantActionRef.current = 'gallery_no_match';
                const folderLabel = scanResult.folderName || 'your folder';
                const avail = scanResult.availableCount ?? 0;
                pushToolEvent(`scan_and_attach -> empty(avail=${avail})`);
                fallbackHint =
                  avail > 0
                    ? `I see ${avail} ${avail === 1 ? 'photo' : 'photos'} in ${folderLabel}. Which number would you like?`
                    : `I checked ${folderLabel}, and no matching photo was found.`;
                result = {
                  ok: false,
                  reason: 'empty',
                  folderName: scanResult.folderName,
                  availableCount: avail,
                };
              } else {
                const exactReason:
                  | 'not_supported'
                  | 'blocked_in_iframe'
                  | 'not_connected'
                  | 'permission_prompt'
                  | 'permission_denied' =
                  scanResult.status === 'permission_prompt'
                    ? 'permission_prompt'
                    : scanResult.status === 'permission_denied'
                      ? 'permission_denied'
                      : scanResult.status === 'not_supported'
                        ? scanResult.blockedInIframe
                          ? 'blocked_in_iframe'
                          : 'not_supported'
                        : scanResult.blockedInIframe
                          ? 'blocked_in_iframe'
                          : 'not_connected';

                setCameraPickerSuggested(null);
                setGalleryFallbackReason(exactReason);
                setPhotoPickerSuggested(true);
                // Always remember the exact photo request so clicking "Allow Photos Once" (on PC,
                // phone, or preview iframe) automatically attaches the requested photo(s).
                pendingGalleryScanRef.current = {
                  options: scanOpts,
                  mode,
                  autoSave: deferredSaveFromBatch || hasAutoSaveAfterHardwareIntent(trimmed),
                };
                openedHardwareMedia = true;
                stepRequiresHardwarePause = true;
                waitingForMediaSourceRef.current = mode === 'voice' ? 'voice_tool' : 'text_tool';
                lastAssistantActionRef.current = 'gallery_needs_one_time_setup';
                pushToolEvent(`scan_and_attach -> needs_one_time_setup(${exactReason})`);
                fallbackHint =
                  'Tap Allow Photos Once on screen so I can attach your photos hands-free from now on.';
                result = {
                  ok: false,
                  reason: exactReason,
                  needsTap: true,
                  needsOneTimeSetup: true,
                  vaultCount: 0,
                  ...(scanResult.folderName ? { folderName: scanResult.folderName } : {}),
                };
              }
            } else if (tc.name === 'request_photo_picker') {
              const pickerGalleryStatus = await readGalleryStatus();
              if (isCancelled()) return;
              if (pickerGalleryStatus.ready) {
                setCameraPickerSuggested(null);
                setGalleryFallbackReason(null);
                setPhotoPickerSuggested(false);
                lastAssistantActionRef.current = 'use_vault_instead_of_picker';
                pushToolEvent(`request_photo_picker -> use_vault(vault=${pickerGalleryStatus.vaultCount})`);
                fallbackHint = 'Your saved photos are ready — attaching from your local vault instead.';
                result = {
                  ok: false,
                  reason: 'use_vault',
                  hint: 'The saved photo vault is ready. Call scan_and_attach_gallery_photo instead — do not open the picker.',
                };
              } else {
                setCameraPickerSuggested(null);
                setGalleryFallbackReason('manual');
                setPhotoPickerSuggested(true);
                const opened = onRequestPhotoPicker() !== false;
                const needsTap = !opened;
                openedHardwareMedia = true;
                stepRequiresHardwarePause = true;
                waitingForMediaSourceRef.current = mode === 'voice' ? 'voice_tool' : 'text_tool';
                lastAssistantActionRef.current = needsTap ? 'needs_tap_photo_picker' : 'opened_photo_picker';
                pushToolEvent(`request_photo_picker -> ${needsTap ? 'needsTap' : 'opened'}`);
                fallbackHint = needsTap
                  ? 'Tap Choose Photos below to pick from your device.'
                  : 'Opening your photo picker—select a photo whenever you are ready.';
                result = {
                  ok: true,
                  status: 'manual_picker_opened_waiting_for_media',
                  ...(needsTap ? { needsTap: true } : {}),
                };
              }
            } else if (tc.name === 'request_camera') {
              const mediaType = tc.args.media_type === 'video' ? 'video' : 'photo';
              setPhotoPickerSuggested(false);
              setCameraPickerSuggested(mediaType);
              const opened = onRequestCamera(mediaType) !== false;
              const needsTap = !opened;
              openedHardwareMedia = true;
              stepRequiresHardwarePause = true;
              waitingForMediaSourceRef.current = mode === 'voice' ? 'voice_tool' : 'text_tool';
              lastAssistantActionRef.current = needsTap ? 'needs_tap_camera' : 'opened_camera';
              pushToolEvent(`request_camera(${mediaType}) -> ${needsTap ? 'needsTap' : 'opened'}`);
              fallbackHint = needsTap
                ? `Tap ${mediaType === 'video' ? 'Record Video' : 'Open Camera'} below.`
                : `Opening your camera for a ${mediaType}.`;
              result = {
                ok: true,
                status: 'camera_opened_waiting_for_media',
                mediaType,
                ...(needsTap ? { needsTap: true } : {}),
              };
            } else if (tc.name === 'request_voice_recorder') {
              setVoiceRecorderOpen(true);
              if (tc.args.auto_start !== false) {
                shouldAutoStartVoiceRecorder = true;
              }
              stepRequiresHardwarePause = true;
              lastAssistantActionRef.current = 'started_voice_recorder';
              pushToolEvent('request_voice_recorder -> started');
              fallbackHint = copy.recordingStarted;
              result = { ok: true, status: 'recording_started_waiting_for_audio' };
            } else {
              result = { ok: false, reason: 'invalid_screen' };
            }

            lastToolResult = result;
            loopMessages.push({
              role: 'tool',
              tool_call_id: tc.id || makeVoiceId('tc'),
              name: tc.name,
              content: JSON.stringify(result),
            });
          }

          // When hardware pause / verification / duplicate guard fired, do NOT break early:
          // let sarvam-105b run one final synthesis pass with disableTools: true so the
          // brain itself reads the real tool results and authors the spoken reply.
          if (duplicateBlocked || hitVerificationGate || stepRequiresHardwarePause) {
            mustSynthesizeFinalReply = true;
          }
        }

        if (isCancelled()) return;

        if (!didCommitSave && (shouldAutoStartVoiceRecorder || openedHardwareMedia)) {
          if (deferredSaveFromBatch || hasAutoSaveAfterHardwareIntent(trimmed)) {
            pendingGoalRef.current = {
              autoSaveAfterMedia: openedHardwareMedia,
              autoSaveAfterVoice: shouldAutoStartVoiceRecorder,
            };
            if (deferredSaveFromBatch && pendingGalleryScanRef.current) {
              pendingGalleryScanRef.current.autoSave = true;
            }
          }
        } else if (didCommitSave) {
          pendingGoalRef.current = null;
        }

        const releaseBusy = () => {
          if (utteranceTokenRef.current === myUtteranceToken) {
            busyRef.current = false;
            setActiveInputMode(null);
          }
        };

        if (hitVerificationGate) {
          const q = finalReply || verificationQuestion || 'Could you double-check the milestone details?';
          appendAssistantTurn(q);
          releaseBusy();
          if (mode === 'voice') {
            await speakAndCaption(q, true);
          } else {
            setCaption(q);
          }
          return;
        }

        if (shouldAutoStartVoiceRecorder) {
          const spokenPrompt = finalReply || copy.recordingStarted;
          appendAssistantTurn(spokenPrompt);
          if (mode === 'voice') {
            await speakAndCaption(spokenPrompt, false);
          } else {
            setCaption(spokenPrompt);
          }
          if (isCancelled()) return;
          releaseBusy();
          await startVoiceMemoryRecordingRef.current();
          return;
        }

        if (openedHardwareMedia) {
          const spokenPrompt =
            finalReply || 'Opening your photos—pick one whenever you are ready!';
          appendAssistantTurn(spokenPrompt);
          stateRef.current = draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING';
          setVoiceState(stateRef.current);
          releaseBusy();
          if (mode === 'voice') {
            await speakAndCaption(spokenPrompt, false);
          } else {
            setCaption(spokenPrompt);
          }
          return;
        }

        if (didCommitSave) {
          const savedReply =
            finalReply || copy.savingMemory(profileRef.current.childName.trim() || 'your little one');
          appendAssistantTurn(savedReply);
          releaseBusy();
          if (mode === 'voice') {
            await speakAndCaption(savedReply, false);
          }
          return;
        }

        if (didDiscardOrNavigate) {
          const actionReply = finalReply || copy.done;
          appendAssistantTurn(actionReply);
          releaseBusy();
          if (mode === 'voice') {
            await speakAndCaption(actionReply, false);
          } else {
            setCaption(actionReply);
          }
          return;
        }

        // Run CDC/AAP/ADA anti-absurdity checks whenever an unsaved draft exists.
        // Asked ONCE per draft state: a parent answering a different question must
        // not have their reply replaced by the same milestone question again.
        const liveDraftAfterLoop = draftRef.current;
        if (liveDraftAfterLoop && liveDraftAfterLoop.transcript.trim()) {
          const validId =
            liveDraftAfterLoop.milestoneId && getMilestoneById(liveDraftAfterLoop.milestoneId)
              ? liveDraftAfterLoop.milestoneId
              : undefined;
          const gateKey = `${liveDraftAfterLoop.transcript.trim()}|${validId ?? ''}`;
          const alreadyAsked = verificationAskedKeyRef.current === gateKey;
          const issue = evaluateMilestoneVerification({
            text: liveDraftAfterLoop.transcript,
            milestoneId: validId,
            dob: profileRef.current.dob,
            atIso: liveDraftAfterLoop.createdAt ?? new Date().toISOString(),
            progressMap: progressRef.current,
          });

          if (!issue) {
            verificationAskedKeyRef.current = null;
          } else if (!alreadyAsked) {
            verificationAskedKeyRef.current = gateKey;
            const updated: DraftEntry = {
              ...liveDraftAfterLoop,
              milestoneId: issue.milestoneId ?? validId,
              verificationIssue: issue,
            };
            draftRef.current = updated;
            setDraft(updated);
            stateRef.current = 'NEEDS_VERIFICATION';
            setVoiceState('NEEDS_VERIFICATION');
            lastAssistantActionRef.current = 'asked_verification';
            appendAssistantTurn(issue.question);
            releaseBusy();
            if (mode === 'text') {
              setCaption('');
            } else {
              await speakAndCaption(issue.question, true);
            }
            return;
          }
          // already asked and still unanswered: deliver the model's reply, keep the
          // draft flagged so the parent can still confirm it on the card.
        }

        const wantsEnd = shouldSayGoodbyeUtterance(trimmed);
        if (wantsEnd && mode === 'voice' && !draftRef.current && !pendingGoalRef.current) {
          const bye = getGoodbyeCaption(profileRef.current.languageCode);
          appendAssistantTurn(bye);
          releaseBusy();
          await speakAndCaption(bye, false);
          if (isCancelled()) return;
          stateRef.current = 'IDLE_WAKE_LISTENING';
          setVoiceState('IDLE_WAKE_LISTENING');
          if (handsFreeRef.current) startWakeListener();
          return;
        }

        const replyToDeliver = finalReply || copy.done;
        if (lastToolName === null) {
          const mentionsGalleryCta =
            /\b(allow photos once|add photos once|choose once|saved photos|resume (?:gallery|folder)|connect(?: your)? gallery|reconnect gallery|choose photos|pick (?:one |a photo )?manually|direct gallery|folder access)\b/i.test(
              replyToDeliver,
            );
          const userAskedGallery =
            /\b(gallery|photos?|picture|image|pic)\b/i.test(trimmed) &&
            /\b(attach|add|pick|choose|select|from|latest|first|second|third|oldest|connect|status|allowed|access|available|ready|connected)\b/i.test(
              trimmed,
            );

          if (mentionsGalleryCta || userAskedGallery) {
            const liveStatus = await getConnectedGalleryStatus();
            if (isCancelled()) return;
            if (liveStatus.ready) {
              setPhotoPickerSuggested(false);
              setGalleryFallbackReason(null);
            } else {
              const exactReason =
                liveStatus.permissionState === 'prompt'
                  ? 'permission_prompt'
                  : liveStatus.permissionState === 'denied'
                    ? 'permission_denied'
                    : !liveStatus.supported
                      ? liveStatus.blockedInIframe
                        ? 'blocked_in_iframe'
                        : 'not_supported'
                      : liveStatus.blockedInIframe
                        ? 'blocked_in_iframe'
                        : 'not_connected';
              setGalleryFallbackReason(exactReason);
              setPhotoPickerSuggested(true);
            }
          }

          lastAssistantActionRef.current = replyToDeliver.includes('?')
            ? 'asked_clarification'
            : 'replied';
        }
        appendAssistantTurn(replyToDeliver);

        stateRef.current = draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING';
        setVoiceState(stateRef.current);
        releaseBusy();
        if (mode === 'text') {
          setCaption('');
        } else {
          await speakAndCaption(replyToDeliver, true);
        }
      } catch {
        if (!isCancelled()) {
          onNotice('Jaya hit a snag processing that note. Please try again.', 'coral');
          stateRef.current = draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING';
          setVoiceState(stateRef.current);
        }
      } finally {
        if (activeLlmAbortRef.current === abortController) {
          activeLlmAbortRef.current = null;
        }
        if (utteranceTokenRef.current === myUtteranceToken) {
          busyRef.current = false;
          setActiveInputMode(null);
        }
      }
    },
    [commitDraftDetailed, onNotice, onRequestCamera, onRequestPhotoPicker, persistSessionTurns, pushToolEvent, speakAndCaption, startWakeListener],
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
    async (allowGreeting: boolean = true) => {
      if (busyRef.current) return;
      unlockJayaAudio();
      const myToken = ++captureTokenRef.current;
      utteranceTokenRef.current += 1;
      const mySessionToken = activeSessionTokenRef.current;
      busyRef.current = true;
      lastInputModeRef.current = 'voice';
      setActiveInputMode('voice');
      activeSttAbortRef.current?.abort();
      activeSttAbortRef.current = null;
      stopWakeListener();
      stopJayaSpeaking();

      const wakeMode = computeWakeMode(
        turnsRef.current,
        draftRef.current,
        stateRef.current,
        preReloadTurnCountRef.current,
      );

      if (allowGreeting && wakeMode === 'fresh_greeting') {
        const greeting = buildWakeGreeting(profileRef.current);
        setVoiceState('GREETED_LISTENING');
        await speakAndCaption(greeting);
      } else {
        setVoiceState('GREETED_LISTENING');
        setCaption(getListeningCaption(profileRef.current.languageCode));
        if (allowGreeting) {
          playListeningCue();
        }
      }

      if (captureTokenRef.current !== myToken || activeSessionTokenRef.current !== mySessionToken) {
        if (captureTokenRef.current === myToken) {
          busyRef.current = false;
          setActiveInputMode(null);
        }
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        onNotice('Microphone unavailable in this browser. Type your moment below.', 'coral');
        setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
        busyRef.current = false;
        setActiveInputMode(null);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: VOICE_AUDIO_CONSTRAINTS });
        if (captureTokenRef.current !== myToken || activeSessionTokenRef.current !== mySessionToken) {
          stream.getTracks().forEach((t) => t.stop());
          if (captureTokenRef.current === myToken) {
            busyRef.current = false;
            setActiveInputMode(null);
          }
          return;
        }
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

        const rec = createVoiceRecorder(stream);
        const chunks: BlobPart[] = [];
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        rec.onstop = async () => {
          stopSilenceMonitor();
          stopCmdRecognizer();
          releaseActiveStream();
          mediaRecRef.current = null;

          if (captureTokenRef.current !== myToken || activeSessionTokenRef.current !== mySessionToken) {
            return;
          }

          try {
            const commandBlob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
            const fallbackTranscript = interimTextRef.current;

            setVoiceState('TRANSCRIBING');
            setCaption(getTranscribingCaption(profileRef.current.languageCode));

            const sttAbort = new AbortController();
            activeSttAbortRef.current?.abort();
            activeSttAbortRef.current = sttAbort;
            const sttKeyterms = [
              profileRef.current.childName,
              profileRef.current.primaryParentName,
              profileRef.current.motherName,
              profileRef.current.fatherName,
            ]
              .map((k) => (k ?? '').trim())
              .filter((k) => k.length > 1);

            // Dictate first: finished text, punctuation, names spelled the family's
            // way. saaras:v4 stays as the fallback, so this can never be a choke point.
            const dictated =
              commandBlob.size >= 400
                ? await dictateWithSarvam(
                    commandBlob,
                    sttLanguageRef.current ?? 'auto',
                    sttKeyterms,
                    sttAbort.signal,
                  )
                : null;

            if (dictated?.ok && dictated.languageCode) {
              sttLanguageRef.current = dictated.languageCode;
            }

            const stt =
              dictated?.ok
                ? {
                    transcript: dictated.text,
                    detectedLanguageCode: dictated.languageCode,
                    usedFallback: false,
                    aborted: false,
                  }
                : commandBlob.size >= 400
                  ? await transcribeWithSarvam(
                      commandBlob,
                      // 'unknown' on the first utterance of a session lets saaras:v4
                      // detect the language actually spoken; after that we pin it.
                      sttLanguageRef.current ?? 'unknown',
                      sttAbort.signal,
                      { mode: 'codemix', keyterms: sttKeyterms },
                    )
                  : { transcript: '', detectedLanguageCode: null, usedFallback: false, aborted: false };

            if (stt.detectedLanguageCode) {
              sttLanguageRef.current = stt.detectedLanguageCode;
            }
            if (activeSttAbortRef.current === sttAbort) {
              activeSttAbortRef.current = null;
            }
            if (
              stt.aborted ||
              captureTokenRef.current !== myToken ||
              activeSessionTokenRef.current !== mySessionToken
            ) {
              return;
            }
            // Strict format separation: command audio blob is discarded immediately here
            let finalText = stt.transcript || fallbackTranscript;
            if (stt.usedFallback) setUsingFallback(true);

            // Mayura: the parent may speak another language than the profile one.
            // The note and the reply follow the profile language; on any failure
            // the spoken text is kept exactly as it came back.
            const spokenLang = stt.detectedLanguageCode;
            const profileLang = profileRef.current.languageCode;
            if (finalText && spokenLang && profileLang && spokenLang !== profileLang) {
              const translated = await translateWithSarvam(finalText, spokenLang, profileLang, sttAbort.signal);
              if (translated) finalText = translated;
            }

            if (!finalText) {
              const sttFailed = Boolean(stt.error);
              if (sttFailed) {
                const msg =
                  'Could not reach the transcriber. Type the moment below and Jaya will pick it up.';
                onNotice(msg, 'coral');
                setCaption(msg);
              } else {
                setCaption(getMicMissedCaption(profileRef.current.languageCode));
              }
              setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
              busyRef.current = false;
              setActiveInputMode(null);
              if (handsFreeRef.current) startWakeListener();
              return;
            }

            await processUtterance(finalText);
          } catch {
            if (captureTokenRef.current === myToken && activeSessionTokenRef.current === mySessionToken) {
              onNotice('Could not finish processing your voice note. Try again or type below.', 'coral');
              setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
              busyRef.current = false;
              setActiveInputMode(null);
              if (handsFreeRef.current) startWakeListener();
            }
          }
        };

        mediaRecRef.current = rec;
        rec.start();

        // Adaptive ambient-noise-calibrated VAD for hands-free parents
        cmdVadRef.current = startAdaptiveVadMonitor(stream, {
          silenceMs: 1850,
          noSpeechTimeoutMs: 9000,
          minSpeechThreshold: 14,
          onLevel: (level) => {
            const pct = `${Math.max(12, Math.round(level * 100))}%`;
            document.documentElement.style.setProperty('--mic', pct);
          },
          onSilenceEnd: () => finishUtteranceRecording(),
          onNoSpeechTimeout: () => finishUtteranceRecording(),
        });

        maxTimerRef.current = window.setTimeout(() => {
          finishUtteranceRecording();
        }, 18000);
      } catch {
        releaseActiveStream();
        onNotice('Microphone access failed. Check browser permissions or use text input.', 'coral');
        setVoiceState(draftRef.current ? 'AWAITING_CONFIRM_OR_MEDIA' : 'IDLE_WAKE_LISTENING');
        busyRef.current = false;
        setActiveInputMode(null);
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
    if (!wakeSupported) return;

    // Zero-click auto-start on returning visits when microphone permission is already granted
    let cancelled = false;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      void navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((status) => {
          if (!cancelled && status.state === 'granted' && handsFreeRef.current) {
            startWakeListener();
          }
        })
        .catch(() => {});
    }

    const tryStart = () => {
      startWakeListener();
      window.removeEventListener('click', tryStart);
      window.removeEventListener('keydown', tryStart);
    };
    const onRecover = () => {
      if (
        document.visibilityState === 'visible' &&
        handsFreeRef.current &&
        !busyRef.current &&
        !externalAudioPlayingRef.current &&
        isWakeEligibleState(stateRef.current)
      ) {
        startWakeListener();
      }
    };
    window.addEventListener('click', tryStart);
    window.addEventListener('keydown', tryStart);
    window.addEventListener('focus', onRecover);
    document.addEventListener('visibilitychange', onRecover);
    return () => {
      cancelled = true;
      window.removeEventListener('click', tryStart);
      window.removeEventListener('keydown', tryStart);
      window.removeEventListener('focus', onRecover);
      document.removeEventListener('visibilitychange', onRecover);
    };
  }, [wakeSupported, startWakeListener]);

  useEffect(() => {
    const onWake = (ev: Event) => {
      const cmd = (ev as CustomEvent<{ command?: string }>).detail?.command?.trim() ?? '';
      if (cmd.length >= 3 && !busyRef.current) {
        busyRef.current = true;
        captureTokenRef.current += 1;
        utteranceTokenRef.current += 1;
        activeSttAbortRef.current?.abort();
        activeSttAbortRef.current = null;
        stopWakeListener();
        stopJayaSpeaking();
        unlockJayaAudio();
        void processUtterance(cmd, 'voice');
        return;
      }
      void startUtteranceCapture(true);
    };
    window.addEventListener('log-jaya-wake', onWake);
    return () => window.removeEventListener('log-jaya-wake', onWake);
  }, [processUtterance, startUtteranceCapture, stopWakeListener]);

  const toggleHandsFree = useCallback(async () => {
    if (handsFreeRef.current) {
      setHandsFreeEnabled(false);
      stopWakeListener();
      stopJayaSpeaking();
      setCaption(getHandsFreePausedCaption(profileRef.current.languageCode));
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onNotice('Microphone not available here. Use the text command bar.', 'coral');
      return;
    }

    try {
      unlockJayaAudio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: VOICE_AUDIO_CONSTRAINTS });
      stream.getTracks().forEach((t) => t.stop());
      setHandsFreeEnabled(true);
      handsFreeRef.current = true;
      setVoiceState('IDLE_WAKE_LISTENING');
      setCaption(getHandsFreeReadyCaption(profileRef.current.languageCode, wakeSupported));
      if (wakeSupported) startWakeListener();
    } catch {
      onNotice('Allow microphone access for hands-free listening.', 'coral');
    }
  }, [onNotice, startWakeListener, stopWakeListener, wakeSupported]);

  const enableVoiceForTour = useCallback(async (): Promise<{ supported: boolean; granted: boolean }> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onNotice('Microphone not available here. Use the text command bar.', 'coral');
      return { supported: wakeSupported, granted: false };
    }
    try {
      unlockJayaAudio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: VOICE_AUDIO_CONSTRAINTS });
      stream.getTracks().forEach((t) => t.stop());
      setHandsFreeEnabled(true);
      handsFreeRef.current = true;
      setVoiceState('IDLE_WAKE_LISTENING');
      setCaption(getHandsFreeReadyCaption(profileRef.current.languageCode, wakeSupported));
      if (wakeSupported) startWakeListener();
      return { supported: wakeSupported, granted: true };
    } catch {
      onNotice('Allow microphone access for hands-free listening.', 'coral');
      return { supported: wakeSupported, granted: false };
    }
  }, [onNotice, startWakeListener, wakeSupported]);

  const stopVoiceMemoryRecording = useCallback(() => {
    stopVoiceMemoryMonitors();
    const rec = voiceMemRecRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  }, [stopVoiceMemoryMonitors]);

  const submitTextCommand = useCallback(
    async (text: string): Promise<boolean> => {
      if (busyRef.current) return false;
      unlockJayaAudio();
      captureTokenRef.current += 1;
      utteranceTokenRef.current += 1;
      busyRef.current = true;
      activeSttAbortRef.current?.abort();
      activeSttAbortRef.current = null;
      stopWakeListener();
      stopJayaSpeaking();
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
      setIsSpeaking(false);
      setVoiceRecorderOpen(false);
      await processUtterance(text, 'text');
      return true;
    },
    [processUtterance, stopVoiceMemoryMonitors, stopWakeListener],
  );

  const cancelInFlightSessionWork = useCallback(() => {
    captureTokenRef.current += 1;
    utteranceTokenRef.current += 1;
    activeSessionTokenRef.current += 1;
    activeLlmAbortRef.current?.abort();
    activeLlmAbortRef.current = null;
    activeSttAbortRef.current?.abort();
    activeSttAbortRef.current = null;
    pendingGoalRef.current = null;
    waitingForMediaSourceRef.current = null;
    pendingGalleryScanRef.current = null;
    pendingVoiceSttRef.current = null;
    pendingDeleteRef.current = null;
    verificationAskedKeyRef.current = null;
    recentToolEventsRef.current = [];
    busyRef.current = false;
    setActiveInputMode(null);
    stopWakeListener();
    stopCmdRecognizer();
    stopSilenceMonitor();
    releaseActiveStream();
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
    setVoiceRecorderOpen(false);
    stopJayaSpeaking();
    setIsSpeaking(false);
  }, [releaseActiveStream, stopCmdRecognizer, stopSilenceMonitor, stopVoiceMemoryMonitors, stopWakeListener]);

  const loadChatSession = useCallback(
    (session: ChatSession) => {
      cancelInFlightSessionWork();
      sessionIdRef.current = session.id;
      sessionCreatedAtRef.current = session.createdAt;
      preReloadTurnCountRef.current = session.turns.length;
      lastAssistantActionRef.current = session.turns.length > 0 ? 'loaded_history_no_draft' : 'none';
      setActiveSessionId(session.id);
      turnsRef.current = session.turns;
      setTurns(session.turns);
      draftRef.current = null;
      setDraft(null);
      setPhotoPickerSuggested(false);
      setCameraPickerSuggested(null);
      setCaption('');
      stateRef.current = 'IDLE_WAKE_LISTENING';
      setVoiceState('IDLE_WAKE_LISTENING');
    },
    [cancelInFlightSessionWork],
  );

  const startNewChat = useCallback(() => {
    cancelInFlightSessionWork();
    const nextId = makeVoiceId('chat');
    sessionIdRef.current = nextId;
    sessionCreatedAtRef.current = new Date().toISOString();
    preReloadTurnCountRef.current = 0;
    lastAssistantActionRef.current = 'none';
    setActiveSessionId(nextId);
    turnsRef.current = [];
    setTurns([]);
    draftRef.current = null;
    setDraft(null);
    setPhotoPickerSuggested(false);
    setCameraPickerSuggested(null);
    setLastSavedEntry(null);
    setCaption('');
    stateRef.current = 'IDLE_WAKE_LISTENING';
    setVoiceState('IDLE_WAKE_LISTENING');
  }, [cancelInFlightSessionWork]);

  const removeChatSession = useCallback(
    (sessionId: string) => {
      const updated = deleteChatSession(sessionId);
      setChatHistory(updated);
      if (sessionIdRef.current === sessionId) {
        cancelInFlightSessionWork();
        const nextId = makeVoiceId('chat');
        sessionIdRef.current = nextId;
        sessionCreatedAtRef.current = new Date().toISOString();
        preReloadTurnCountRef.current = 0;
        lastAssistantActionRef.current = 'none';
        setActiveSessionId(nextId);
        turnsRef.current = [];
        setTurns([]);
        draftRef.current = null;
        setDraft(null);
        setPhotoPickerSuggested(false);
        setCameraPickerSuggested(null);
        setCaption('');
        stateRef.current = 'IDLE_WAKE_LISTENING';
        setVoiceState('IDLE_WAKE_LISTENING');
      }
    },
    [cancelInFlightSessionWork],
  );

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
    pendingGoalRef.current = null;
    waitingForMediaSourceRef.current = null;
    lastAssistantActionRef.current = 'primed_milestone_draft';
    stateRef.current = 'AWAITING_CONFIRM_OR_MEDIA';
    setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
    setCaption(`Draft started for "${title}". Speak or finish your note below.`);
  }, []);

  const handlePostMediaAttach = useCallback(
    async (nextDraft: DraftEntry, addedCount: number) => {
      const mySessionToken = activeSessionTokenRef.current;
      const goal = pendingGoalRef.current;
      const source = waitingForMediaSourceRef.current;
      pendingGoalRef.current = null;
      waitingForMediaSourceRef.current = null;
      setPhotoPickerSuggested(false);
      setCameraPickerSuggested(null);
      lastAssistantActionRef.current = 'attached_media';
      pushToolEvent(`attach_media -> ok(${addedCount})`);

      const appendAssistantTurn = (text: string) => {
        if (activeSessionTokenRef.current !== mySessionToken) return;
        const turn: DialogueTurn = {
          id: makeVoiceId('a'),
          role: 'assistant',
          text,
          timestamp: new Date().toISOString(),
        };
        const updatedTurns = [...turnsRef.current, turn];
        turnsRef.current = updatedTurns;
        setTurns(updatedTurns);
        persistSessionTurns(updatedTurns);
      };

      const synthesizeEventReply = async (eventPrompt: string, fallback: string): Promise<string> => {
        try {
          const liveGalleryStatus = await getConnectedGalleryStatus();
          const res = await runJayaReasoning(
            [
              ...turnsRef.current.slice(-6).map((t) => ({ role: t.role, content: t.text }) as JayaChatMessage),
              { role: 'user', content: `[App event] ${eventPrompt}` },
            ],
            profileRef.current,
            draftRef.current,
            entriesRef.current,
            {
              conversationState: {
                conversationMode: 'continuation',
                hasActiveDraft: Boolean(draftRef.current),
                lastAssistantAction: lastAssistantActionRef.current,
                recentToolEvents: recentToolEventsRef.current,
              },
              galleryStatus: liveGalleryStatus,
              disableTools: true,
            },
          );
          if (res.reply) return res.reply;
        } catch {
          // fall through to minimal fallback
        }
        return fallback;
      };

      const isVoiceContext = source === 'voice_tool' || (goal?.autoSaveAfterMedia && lastInputModeRef.current === 'voice');

      if (goal?.autoSaveAfterMedia) {
        if (nextDraft.transcript.trim() || nextDraft.mediaBlobs.length > 0 || nextDraft.audioBlob) {
          const commitRes = await commitDraftDetailed(undefined, undefined, {
            speakVerification: false,
          });
          if (activeSessionTokenRef.current !== mySessionToken) return;
          if (commitRes.ok) {
            const msg = await synthesizeEventReply(
              `The parent selected ${addedCount} ${addedCount === 1 ? 'photo' : 'photos'} and the memory has now been saved.`,
              `Added ${addedCount === 1 ? 'your photo' : `${addedCount} photos`} and saved your memory.`,
            );
            if (activeSessionTokenRef.current !== mySessionToken) return;
            appendAssistantTurn(msg);
            if (isVoiceContext) {
              await speakAndCaption(msg, false);
            } else {
              setCaption(msg);
            }
            return;
          }
          if (commitRes.reason === 'verification_issue') {
            const q = await synthesizeEventReply(
              `The parent attached ${addedCount} ${addedCount === 1 ? 'photo' : 'photos'}, but saving paused for verification: "${commitRes.question ?? 'Could you double-check this milestone detail?'}". Ask gently.`,
              commitRes.question ?? 'Could you double-check this milestone detail?',
            );
            if (activeSessionTokenRef.current !== mySessionToken) return;
            appendAssistantTurn(q);
            if (isVoiceContext) {
              await speakAndCaption(q, true);
            } else {
              setCaption(q);
            }
            return;
          }
        }
      }

      if (source === 'voice_tool') {
        const msg = await synthesizeEventReply(
          nextDraft.transcript.trim()
            ? `The parent selected ${addedCount} ${addedCount === 1 ? 'photo' : 'photos'}. Their draft note is "${nextDraft.transcript.trim()}". Acknowledge warmly and ask if they want to save or add anything.`
            : `The parent selected ${addedCount} ${addedCount === 1 ? 'photo' : 'photos'}, with no caption yet. Ask warmly what happened in this moment.`,
          nextDraft.transcript.trim()
            ? `Added ${addedCount === 1 ? 'your photo' : `${addedCount} photos`}! Say "save it" whenever you're ready.`
            : `Added ${addedCount === 1 ? 'your photo' : `${addedCount} photos`}! Tell me what happened in this moment.`,
        );
        if (activeSessionTokenRef.current !== mySessionToken) return;
        appendAssistantTurn(msg);
        await speakAndCaption(msg, true);
      } else if (source === 'text_tool') {
        const msg = await synthesizeEventReply(
          nextDraft.transcript.trim()
            ? `The parent selected ${addedCount} ${addedCount === 1 ? 'photo' : 'photos'}. Their draft note is "${nextDraft.transcript.trim()}". Acknowledge warmly and invite them to save or add more.`
            : `The parent selected ${addedCount} ${addedCount === 1 ? 'photo' : 'photos'}, with no caption yet. Ask warmly for a quick note to go with it.`,
          nextDraft.transcript.trim()
            ? `Added ${addedCount === 1 ? 'your photo' : `${addedCount} photos`}! Say "save it" or tap Save when ready.`
            : `Added ${addedCount === 1 ? 'your photo' : `${addedCount} photos`}! Add a quick note to save with it.`,
        );
        if (activeSessionTokenRef.current !== mySessionToken) return;
        appendAssistantTurn(msg);
        setCaption(msg);
      } else {
        setCaption(
          nextDraft.transcript.trim()
            ? `Added ${addedCount === 1 ? 'your photo' : `${addedCount} photos`}. Tap Save when ready.`
            : `Added ${addedCount === 1 ? 'your photo' : `${addedCount} photos`}. Add a quick note below.`,
        );
      }
    },
    [commitDraftDetailed, persistSessionTurns, pushToolEvent, speakAndCaption],
  );

  const attachMediaFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const blobs: Blob[] = [];
      const types: MediaKind[] = [];
      for (const file of Array.from(files)) {
        const lowerName = file.name.toLowerCase();
        const isVideoByExt = /\.(mp4|mov|m4v|webm|ogv|3gp)$/.test(lowerName);
        const isImageByExt = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/.test(lowerName);
        if (file.type.startsWith('video/') || (!file.type && isVideoByExt)) {
          blobs.push(file);
          types.push('video');
        } else if (file.type.startsWith('image/') || (!file.type && isImageByExt)) {
          blobs.push(file);
          types.push('image');
        }
      }
      if (blobs.length === 0) {
        onNotice('Please choose photo or video files.', 'coral');
        return;
      }

      // A browser cannot read the gallery silently - the system picker is the only
      // way in. So whatever the parent picks once is remembered in memory and copied
      // into the local vault, and the next "add the latest photo" is hands-free.
      const attachSessionToken = activeSessionTokenRef.current;
      const imageFiles = blobs.filter((_, idx) => types[idx] === 'image') as File[];
      const importPromise =
        imageFiles.length > 0
          ? importFilesToGalleryVault(imageFiles)
              .then((res) => {
                if (res && typeof res.total === 'number') {
                  onVaultImportedRef.current?.(res.total);
                }
              })
              .catch(() => {})
          : Promise.resolve();

      const prev = draftRef.current;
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
      const actualAdded = Math.max(0, capped.mediaBlobs.length - base.mediaBlobs.length);
      const next: DraftEntry = {
        ...base,
        mediaBlobs: capped.mediaBlobs,
        mediaTypes: capped.mediaTypes,
      };
      draftRef.current = next;
      setDraft(next);
      setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
      if (actualAdded > 0 || pendingGoalRef.current?.autoSaveAfterMedia) {
        void importPromise.then(() => {
          if (activeSessionTokenRef.current !== attachSessionToken) return;
          void handlePostMediaAttach(next, actualAdded);
        });
      }
    },
    [handlePostMediaAttach, onNotice],
  );

  const removeMediaAt = useCallback((index: number) => {
    const prev = draftRef.current;
    if (!prev) return;
    const next: DraftEntry = {
      ...prev,
      mediaBlobs: prev.mediaBlobs.filter((_, i) => i !== index),
      mediaTypes: prev.mediaTypes.filter((_, i) => i !== index),
    };
    draftRef.current = next;
    setDraft(next);
    lastAssistantActionRef.current = 'user_removed_media_in_ui';
  }, []);

  const updateDraftTranscript = useCallback((text: string) => {
    const prev = draftRef.current;
    if (!prev) return;
    transcriptEditedSeqRef.current += 1;
    const next: DraftEntry = {
      ...prev,
      transcript: text,
      verificationIssue: null,
      hasPlaceholderLabel: false,
    };
    draftRef.current = next;
    setDraft(next);
    lastAssistantActionRef.current = 'user_edited_draft_in_ui';
    if (pendingGoalRef.current && !pendingGoalRef.current.autoSaveAfterVoice) {
      pendingGoalRef.current = null;
    }
  }, []);

  const updateDraftMilestone = useCallback((milestoneId: string | undefined) => {
    const prev = draftRef.current;
    if (!prev) return;
    const validId = milestoneId && getMilestoneById(milestoneId) ? milestoneId : undefined;
    const next: DraftEntry = { ...prev, milestoneId: validId, verificationIssue: null };
    draftRef.current = next;
    setDraft(next);
    lastAssistantActionRef.current = 'user_changed_milestone_in_ui';
  }, []);

  const toggleDraftFormat = useCallback((format: EntryFormat) => {
    const prev = draftRef.current;
    if (format !== 'voice') {
      pendingVoiceSttRef.current = null;
    }
    if (prev) {
      const next: DraftEntry = {
        ...prev,
        format,
        audioBlob: format === 'voice' ? prev.audioBlob : undefined,
      };
      draftRef.current = next;
      setDraft(next);
    }
    lastAssistantActionRef.current = 'user_changed_format_in_ui';
    setVoiceRecorderOpen(format === 'voice');
  }, []);

  const notifyMediaPickerCancelled = useCallback(() => {
    // Files can land a moment after the window regains focus on Android.
    if (draftRef.current && draftRef.current.mediaBlobs.length > 0) {
      return;
    }
    waitingForMediaSourceRef.current = null;
    if (pendingGoalRef.current) {
      if (pendingGoalRef.current.autoSaveAfterVoice) {
        pendingGoalRef.current = { ...pendingGoalRef.current, autoSaveAfterMedia: false };
      } else {
        pendingGoalRef.current = null;
      }
    }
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
      const startSessionToken = activeSessionTokenRef.current;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: VOICE_AUDIO_CONSTRAINTS });
      if (activeSessionTokenRef.current !== startSessionToken) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      voiceMemStreamRef.current = stream;
      const rec = createVoiceRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        void (async () => {
          const mySessionToken = activeSessionTokenRef.current;
          stopVoiceMemoryMonitors();
          if (voiceMemStreamRef.current) {
            voiceMemStreamRef.current.getTracks().forEach((t) => t.stop());
            voiceMemStreamRef.current = null;
          }
          voiceMemRecRef.current = null;

          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const fallbackLabel = `Voice memory with ${profileRef.current.childName || 'our little one'}.`;
          const prevDraft = draftRef.current;
          const currentTranscript = prevDraft?.transcript?.trim() ?? '';
          const shouldAutoTranscribe = blob.size > 800;
          const seqAtStop = transcriptEditedSeqRef.current;

          const nextDraft: DraftEntry = {
            format: 'voice',
            transcript: currentTranscript || fallbackLabel,
            followUpNeeded: false,
            audioBlob: blob,
            mediaBlobs: prevDraft?.mediaBlobs ?? [],
            mediaTypes: prevDraft?.mediaTypes ?? [],
            milestoneId: prevDraft?.milestoneId,
            hasPlaceholderLabel: prevDraft?.hasPlaceholderLabel,
            createdAt: prevDraft?.createdAt ?? new Date().toISOString(),
          };
          draftRef.current = nextDraft;
          setDraft(nextDraft);
          setIsRecordingVoiceMemory(false);
          setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
          lastAssistantActionRef.current = 'recorded_voice_memory';

          const runSttAndApply = async () => {
            const sttRes = await transcribeWithSarvam(
              blob,
              sttLanguageRef.current ?? 'unknown',
              undefined,
              {
                mode: 'codemix',
                keyterms: [
                  profileRef.current.childName,
                  profileRef.current.primaryParentName,
                  profileRef.current.motherName,
                  profileRef.current.fatherName,
                ]
                  .map((k) => (k ?? '').trim())
                  .filter((k) => k.length > 1),
              },
            );
            if (sttRes.detectedLanguageCode) {
              sttLanguageRef.current = sttRes.detectedLanguageCode;
            }
            if (activeSessionTokenRef.current !== mySessionToken) return;
            const spoken = sttRes.transcript.trim();
            if (!spoken) return;

            const live = draftRef.current;
            if (!live || live.audioBlob !== blob) return;

            const liveText = live.transcript.trim();
            const userEditedDuringStt = transcriptEditedSeqRef.current !== seqAtStop;
            let mergedText = spoken;

            if (userEditedDuringStt && liveText) {
              mergedText = liveText.toLowerCase().includes(spoken.toLowerCase())
                ? liveText
                : `${liveText} — ${spoken}`;
            } else if (liveText && liveText !== fallbackLabel) {
              const cleanLabel = liveText.replace(/[.!?।]+$/, '').trim();
              if (live.hasPlaceholderLabel) {
                mergedText = spoken.toLowerCase().includes(cleanLabel.toLowerCase())
                  ? spoken
                  : liveText.endsWith(':')
                    ? `${liveText} ${spoken}`
                    : `${cleanLabel} — ${spoken}`;
              } else if (!liveText.toLowerCase().includes(spoken.toLowerCase())) {
                mergedText = liveText.endsWith(':')
                  ? `${liveText} ${spoken}`
                  : `${cleanLabel}. ${spoken}`;
              } else {
                mergedText = liveText;
              }
            }

            const existingValidId =
              live.milestoneId && getMilestoneById(live.milestoneId)
                ? live.milestoneId
                : undefined;
            const matched =
              matchMilestoneFromText(mergedText, calculateAgeMonths(profileRef.current.dob)) ??
              existingValidId;

            const updated: DraftEntry = {
              ...live,
              transcript: mergedText,
              hasPlaceholderLabel: false,
              milestoneId: matched,
              verificationIssue: null,
            };
            draftRef.current = updated;
            setDraft(updated);
          };

          let sttPromise: Promise<void> | null = null;
          if (shouldAutoTranscribe) {
            const promise = runSttAndApply().finally(() => {
              if (pendingVoiceSttRef.current?.blob === blob) {
                pendingVoiceSttRef.current = null;
              }
            });
            pendingVoiceSttRef.current = { blob, promise };
            sttPromise = promise;
          }

          const goal = pendingGoalRef.current;
          pendingGoalRef.current = null;

          if (goal?.autoSaveAfterVoice && blob.size > 800) {
            if (sttPromise) {
              await sttPromise.catch(() => {});
            }
            if (activeSessionTokenRef.current !== mySessionToken) return;

            const commitRes = await commitDraftDetailed(undefined, undefined, {
              speakVerification: false,
            });
            if (activeSessionTokenRef.current !== mySessionToken) return;

            const appendTurn = (text: string) => {
              const t: DialogueTurn = {
                id: makeVoiceId('a'),
                role: 'assistant',
                text,
                timestamp: new Date().toISOString(),
              };
              const updatedTurns = [...turnsRef.current, t];
              turnsRef.current = updatedTurns;
              setTurns(updatedTurns);
              persistSessionTurns(updatedTurns);
            };

            if (commitRes.ok) {
              let msg = 'Got your voice memory—saved safely into your journal!';
              try {
                const liveGalleryStatus = await getConnectedGalleryStatus();
                const res = await runJayaReasoning(
                  [
                    ...turnsRef.current.slice(-6).map((t) => ({ role: t.role, content: t.text }) as JayaChatMessage),
                    {
                      role: 'user',
                      content: '[App event] The parent finished recording their voice memory and it has been saved.',
                    },
                  ],
                  profileRef.current,
                  null,
                  entriesRef.current,
                  {
                    conversationState: {
                      conversationMode: 'continuation',
                      hasActiveDraft: false,
                      lastAssistantAction: 'saved_entry',
                      recentToolEvents: recentToolEventsRef.current,
                    },
                    galleryStatus: liveGalleryStatus,
                    disableTools: true,
                  },
                );
                if (res.reply) msg = res.reply;
              } catch {
                // use brief fallback
              }
              if (activeSessionTokenRef.current !== mySessionToken) return;
              appendTurn(msg);
              if (lastInputModeRef.current === 'voice') {
                await speakAndCaption(msg, false);
              } else {
                setCaption(msg);
              }
              return;
            }

            if (commitRes.reason === 'verification_issue') {
              const q = commitRes.question ?? 'Could you confirm this milestone detail?';
              appendTurn(q);
              if (lastInputModeRef.current === 'voice') {
                await speakAndCaption(q, true);
              } else {
                setCaption(q);
              }
              return;
            }
          }

          const savedClipCaption = getVoiceClipSavedCaption(profileRef.current.languageCode);
          setCaption(savedClipCaption);

          if (lastInputModeRef.current === 'voice' && handsFreeRef.current) {
            await speakAndCaption(savedClipCaption, true);
          } else if (handsFreeRef.current) {
            window.setTimeout(() => startWakeListener(), 350);
          }
        })();
      };

      voiceMemRecRef.current = rec;
      rec.start();
      setIsRecordingVoiceMemory(true);
      setRecordingElapsedSec(0);
      setCaption(getRecordingVoiceCaption(profileRef.current.languageCode));

      voiceMemElapsedTimerRef.current = window.setInterval(() => {
        setRecordingElapsedSec((s) => s + 1);
      }, 1000);

      // 1) Adaptive ambient-noise-calibrated silence detector (2400ms silence after speech ends)
      voiceMemVadRef.current = startAdaptiveVadMonitor(stream, {
        silenceMs: 2400,
        noSpeechTimeoutMs: 12000,
        minSpeechThreshold: 14,
        onLevel: (level) => {
          const pct = `${Math.max(12, Math.round(level * 100))}%`;
          document.documentElement.style.setProperty('--mic', pct);
        },
        onSilenceEnd: () => stopVoiceMemoryRecording(),
        onNoSpeechTimeout: () => stopVoiceMemoryRecording(),
      });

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
  }, [commitDraftDetailed, onNotice, persistSessionTurns, speakAndCaption, startWakeListener, stopVoiceMemoryMonitors, stopVoiceMemoryRecording, stopWakeListener]);

  useEffect(() => {
    startVoiceMemoryRecordingRef.current = startVoiceMemoryRecording;
  }, [startVoiceMemoryRecording]);

  useEffect(() => {
    return () => {
      activeLlmAbortRef.current?.abort();
      activeSttAbortRef.current?.abort();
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
    setGalleryFallbackReason(null);
  }, []);

  const resumePendingGalleryScan = useCallback(
    async (fallbackOptions?: GalleryScanOptions): Promise<boolean> => {
      const mySessionToken = activeSessionTokenRef.current;
      setPhotoPickerSuggested(false);
      setGalleryFallbackReason(null);
      const pending = pendingGalleryScanRef.current;
      pendingGalleryScanRef.current = null;
      if (!pending && !fallbackOptions) return false;
      const pendingMode = pending?.mode ?? lastInputModeRef.current;
      const pendingAutoSave = pending?.autoSave ?? false;

      const scanResult = await scanAndPickGalleryImages(pending?.options ?? fallbackOptions!);
      if (activeSessionTokenRef.current !== mySessionToken) return false;

      if (scanResult.status === 'attached' && scanResult.files.length > 0) {
        const prev = draftRef.current;
        const base: DraftEntry = prev ?? {
          format: 'text',
          transcript: '',
          followUpNeeded: false,
          mediaBlobs: [],
          mediaTypes: [],
          createdAt: new Date().toISOString(),
        };
        const remainingSlots = Math.max(0, MAX_MEDIA_ITEMS - base.mediaBlobs.length);
        if (remainingSlots === 0) {
          onNotice(`Maximum ${MAX_MEDIA_ITEMS} photos or videos per memory.`, 'gold');
          return false;
        }
        const filesToAdd = scanResult.files.slice(0, remainingSlots);
        const capped = enforceMediaCap(
          [...base.mediaBlobs, ...filesToAdd],
          [...base.mediaTypes, ...filesToAdd.map(() => 'image' as MediaKind)],
        );
        const nextDraft: DraftEntry = {
          ...base,
          mediaBlobs: capped.mediaBlobs,
          mediaTypes: capped.mediaTypes,
        };
        draftRef.current = nextDraft;
        setDraft(nextDraft);
        setVoiceState('AWAITING_CONFIRM_OR_MEDIA');
        waitingForMediaSourceRef.current = pendingMode === 'voice' ? 'voice_tool' : 'text_tool';
        if (pendingAutoSave) {
          pendingGoalRef.current = { autoSaveAfterMedia: true, autoSaveAfterVoice: false };
        }
        await handlePostMediaAttach(nextDraft, filesToAdd.length);
        return true;
      }

      if (scanResult.status === 'empty') {
        const avail = scanResult.availableCount ?? 0;
        const label = scanResult.folderName || 'Saved Photos';
        const fallbackMsg =
          avail > 0
            ? `Your ${label} (${avail} ${avail === 1 ? 'photo' : 'photos'}) are ready, but that exact photo wasn't found. Which number would you like?`
            : `No matching image files were found in ${label}.`;
        const turn: DialogueTurn = {
          id: makeVoiceId('a'),
          role: 'assistant',
          text: fallbackMsg,
          timestamp: new Date().toISOString(),
        };
        const updatedTurns = [...turnsRef.current, turn];
        turnsRef.current = updatedTurns;
        setTurns(updatedTurns);
        persistSessionTurns(updatedTurns);
        if (pendingMode === 'voice') {
          await speakAndCaption(fallbackMsg, true);
        } else {
          setCaption(fallbackMsg);
        }
        return true;
      }

      return false;
    },
    [handlePostMediaAttach, onNotice, persistSessionTurns, speakAndCaption],
  );

  const clearCameraPickerSuggestion = useCallback(() => {
    setCameraPickerSuggested(null);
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
    usingFallback,
    voiceSource,
    lastSarvamError,
    clearLastSarvamError: () => setLastSarvamError(null),
    interruptSpeaking: () => {
      stopJayaSpeaking();
      setIsSpeaking(false);
      setCaption('');
    },
    photoPickerSuggested,
    galleryFallbackReason,
    cameraPickerSuggested,
    clearPhotoPickerSuggestion,
    resumePendingGalleryScan,
    clearCameraPickerSuggestion,
    notifyMediaPickerCancelled,
    lastSavedEntry,
    chatHistory,
    activeSessionId,
    loadChatSession,
    startNewChat,
    removeChatSession,
    toggleHandsFree,
    enableVoiceForTour,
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
    isSavingDraft,
    applySuggestedCorrection,
    dismissVerificationToEdit,
    discardDraft,
    startVoiceMemoryRecording,
    stopVoiceMemoryRecording,
    setExternalAudioPlaying,
  };
}
