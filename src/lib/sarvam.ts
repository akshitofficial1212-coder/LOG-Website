import { calculateAgeMonths } from './guardrails';
import { sanitizeUntrustedSnippet } from './jayaSafety';
import { getJayaFallbackCopy } from './languageCopy';
import { reportSarvamError, type SarvamErrorEntry } from './sarvamError';
import { fetchWithRetry, splitIntoSpeechChunks, stripSpeechMarkdown } from './voicePipeline';
import type {
  DraftEntry,
  FamilyProfile,
  GalleryStatusSnapshot,
  JayaChatMessage,
  JayaConversationState,
  JayaReasoningResult,
  JayaRejectedToolCall,
  JayaToolCall,
  JayaToolCallWire,
  JayaToolName,
  JournalEntry,
} from '../types/log';

const ALLOWED_JAYA_TOOLS = new Set<JayaToolName>([
  'create_entry',
  'save_entry',
  'discard_draft',
  'delete_entry',
  'list_recent_entries',
  'navigate_to',
  'check_gallery_status',
  'scan_and_attach_gallery_photo',
  'request_photo_picker',
  'request_camera',
  'request_voice_recorder',
]);

// Routine chat turns no longer send saved journal entries automatically (privacy minimization).
// Past entries are fetched on demand via the list_recent_entries tool when the parent asks.

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not encode audio clip.'));
    reader.readAsDataURL(blob);
  });
}

export interface SarvamStatus {
  configured: boolean;
  jayaPhoneNumber: string | null;
  coworkConfigured: boolean;
  voiceAgentConfigured: boolean;
}

const EMPTY_STATUS: SarvamStatus = {
  configured: false,
  jayaPhoneNumber: null,
  coworkConfigured: false,
  voiceAgentConfigured: false,
};

let statusPromise: Promise<SarvamStatus> | null = null;

/**
 * One request for the whole /api/sarvam/status payload. Every caller in the page
 * shares it, so boot makes one call instead of four.
 */
export function fetchSarvamStatus(): Promise<SarvamStatus> {
  if (!statusPromise) {
    statusPromise = fetch('/api/sarvam/status', { method: 'GET' })
      .then(async (res) => {
        if (!res.ok) return EMPTY_STATUS;
        const data = (await res.json()) as Partial<SarvamStatus>;
        return {
          configured: Boolean(data.configured),
          jayaPhoneNumber:
            typeof data.jayaPhoneNumber === 'string' && data.jayaPhoneNumber.trim()
              ? data.jayaPhoneNumber.trim()
              : null,
          coworkConfigured: Boolean(data.coworkConfigured),
          voiceAgentConfigured: Boolean(data.voiceAgentConfigured),
        };
      })
      .catch(() => EMPTY_STATUS);
  }
  return statusPromise;
}

export async function checkSarvamStatus(): Promise<boolean> {
  return (await fetchSarvamStatus()).configured;
}

export async function getJayaPhoneNumber(): Promise<string | null> {
  return (await fetchSarvamStatus()).jayaPhoneNumber;
}

export interface TranscribeOptions {
  /** 'codemix' keeps English words in Latin script and Indic words in their own script. */
  mode?: 'transcribe' | 'codemix' | 'verbatim';
  /** Names and place words the recogniser should expect (saaras:v4 only). */
  keyterms?: string[];
}

export async function transcribeWithSarvam(
  audioBlob: Blob,
  languageCode: string,
  signal?: AbortSignal,
  options?: TranscribeOptions,
): Promise<{
  transcript: string;
  detectedLanguageCode: string | null;
  usedFallback: boolean;
  aborted?: boolean;
  error?: SarvamErrorEntry;
}> {
  if (signal?.aborted) {
    return { transcript: '', detectedLanguageCode: null, usedFallback: false, aborted: true };
  }
  if (!audioBlob || audioBlob.size < 400) {
    return { transcript: '', detectedLanguageCode: null, usedFallback: false };
  }
  try {
    const audioBase64 = await blobToBase64(audioBlob);
    if (signal?.aborted) {
      return { transcript: '', detectedLanguageCode: null, usedFallback: false, aborted: true };
    }
    const res = await fetchWithRetry(
      '/api/sarvam/speech-to-text',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: audioBlob.type || 'audio/webm',
          languageCode,
          ...(options?.mode ? { mode: options.mode } : {}),
          ...(options?.keyterms && options.keyterms.length > 0
            ? { keyterms: options.keyterms.slice(0, 50) }
            : {}),
        }),
      },
      { retries: 1, baseDelayMs: 350, signal },
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const error = reportSarvamError('stt', res.status, 'SARVAM_STT_ERROR', detail);
      return { transcript: '', detectedLanguageCode: null, usedFallback: true, error };
    }

    const data = (await res.json()) as { transcript?: string; language_code?: string | null };
    return {
      transcript: typeof data.transcript === 'string' ? data.transcript.trim() : '',
      detectedLanguageCode: typeof data.language_code === 'string' ? data.language_code : null,
      usedFallback: false,
    };
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      return { transcript: '', detectedLanguageCode: null, usedFallback: false, aborted: true };
    }
    const error = reportSarvamError('stt', null, 'SARVAM_STT_UNREACHABLE');
    return { transcript: '', detectedLanguageCode: null, usedFallback: true, error };
  }
}

function buildBrainUnavailableResult(error?: SarvamErrorEntry): JayaReasoningResult {
  return {
    reply: '',
    toolCalls: [],
    rejectedToolCalls: [],
    usedFallback: true,
    ...(error ? { error } : {}),
  };
}

/**
 * Models occasionally emit arguments that are valid JSON except for a fence or a
 * missing closing brace. Try one cheap repair before rejecting the call, so a
 * truncated tool call does not end the whole turn.
 */
export function repairJsonArguments(raw: string): Record<string, unknown> | null {
  if (typeof raw !== 'string') return null;
  let text = raw.trim();
  if (!text) return null;
  text = text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  text = text.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  if (!text.startsWith('{')) {
    const first = text.indexOf('{');
    if (first < 0) return null;
    text = text.slice(first);
  }
  const open = (text.match(/\{/g) ?? []).length;
  const close = (text.match(/\}/g) ?? []).length;
  if (open > close) {
    text = `${text.replace(/,\s*$/, '')}${"}".repeat(Math.min(open - close, 4))}`;
  }
  text = text.replace(/,\s*([}\]])/g, '$1');
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

const ALLOWED_TOOL_NAMES_FOR_ERROR: JayaToolName[] = [
  'create_entry',
  'save_entry',
  'discard_draft',
  'delete_entry',
  'list_recent_entries',
  'navigate_to',
  'check_gallery_status',
  'scan_and_attach_gallery_photo',
  'request_photo_picker',
  'request_camera',
  'request_voice_recorder',
];

export function getAllowedToolNames(): JayaToolName[] {
  return ALLOWED_TOOL_NAMES_FOR_ERROR;
}

export async function runJayaReasoning(
  messages: JayaChatMessage[],
  profile: FamilyProfile,
  currentDraft: DraftEntry | null,
  recentEntries: JournalEntry[] = [],
  options?: {
    conversationState?: JayaConversationState;
    galleryStatus?: GalleryStatusSnapshot;
    disableTools?: boolean;
    allowFallback?: boolean;
    signal?: AbortSignal;
  },
): Promise<JayaReasoningResult> {
  const copy = getJayaFallbackCopy(profile.languageCode);
  const signal = options?.signal;
  const latestUserText =
    [...messages].reverse().find((m): m is Extract<JayaChatMessage, { role: 'user' }> => m.role === 'user')?.content ??
    '';

  if (signal?.aborted) {
    return { reply: '', toolCalls: [], rejectedToolCalls: [], usedFallback: false };
  }

  if (!latestUserText.trim()) {
    return {
      reply: copy.didNotCatch(profile.childName || 'your little one'),
      toolCalls: [],
      rejectedToolCalls: [],
      usedFallback: true,
    };
  }

  try {
    const ageMonths = calculateAgeMonths(profile.dob);
    const conversationState: JayaConversationState = options?.conversationState ?? {
      conversationMode: currentDraft ? 'continuation' : 'fresh_greeting',
      hasActiveDraft: Boolean(currentDraft),
      lastAssistantAction: 'none',
    };

    const slicedMessages = messages.slice(-28);
    while (slicedMessages.length > 0 && slicedMessages[0]?.role === 'tool') {
      slicedMessages.shift();
    }

    const res = await fetchWithRetry(
      '/api/sarvam/chat/completions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: slicedMessages,
          parentName: sanitizeUntrustedSnippet(
            profile.primaryParentName || profile.motherName || profile.fatherName || '',
            60,
          ),
          childName: sanitizeUntrustedSnippet(profile.childName || '', 60),
          childAgeMonths: ageMonths,
          currentDraftText: sanitizeUntrustedSnippet(currentDraft?.transcript ?? '', 4000),
          currentDraftFormat: currentDraft?.format ?? 'text',
          currentDraftMediaCount: currentDraft?.mediaBlobs.length ?? 0,
          currentDraftHasAudio: Boolean(currentDraft?.audioBlob),
          currentDraftMilestoneId: currentDraft?.milestoneId ?? '',
          savedEntriesCount: recentEntries.length,
          languageCode: profile.languageCode || 'en-IN',
          conversationState,
          ...(options?.disableTools ? { disableTools: true } : {}),
          ...(options?.galleryStatus ? { galleryStatus: options.galleryStatus } : {}),
        }),
      },
      { retries: 1, baseDelayMs: 350, signal },
    );

    if (!res.ok) {
      if (signal?.aborted) return { reply: '', toolCalls: [], rejectedToolCalls: [], usedFallback: false };
      const detail = await res.text().catch(() => '');
      return buildBrainUnavailableResult(reportSarvamError('chat', res.status, 'SARVAM_LLM_ERROR', detail));
    }

    const data = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id?: string;
            type?: string;
            function?: { name?: string; arguments?: string };
          }>;
        };
      }>;
    };

    const choice = data.choices?.[0];
    const message = choice?.message;
    const rawToolCalls = options?.disableTools
      ? []
      : Array.isArray(message?.tool_calls)
        ? message.tool_calls
        : [];
    const parsedToolCalls: JayaToolCall[] = [];
    const wireToolCalls: JayaToolCallWire[] = [];
    const rejectedToolCalls: JayaRejectedToolCall[] = [];

    for (let i = 0; i < rawToolCalls.length; i += 1) {
      const tc = rawToolCalls[i];
      const fnName = tc.function?.name as JayaToolName | undefined;
      const callId =
        typeof tc.id === 'string' && tc.id.trim().length > 0
          ? tc.id.trim()
          : `call_${Date.now()}_${i}`;
      const rawArgsStr =
        typeof tc.function?.arguments === 'string' ? tc.function.arguments : '{}';

      if (!fnName || !ALLOWED_JAYA_TOOLS.has(fnName)) {
        // Keep the call in the transcript and answer it with an error result so the
        // model can correct itself instead of the turn ending in silence.
        const bogusName = (fnName || 'unknown_tool').slice(0, 60);
        rejectedToolCalls.push({ id: callId, name: bogusName, reason: 'unknown_tool' });
        wireToolCalls.push({
          id: callId,
          type: 'function',
          function: { name: bogusName, arguments: rawArgsStr },
        });
        continue;
      }

      let args: JayaToolCall['args'] = {};
      if (typeof tc.function?.arguments === 'string') {
        try {
          args = JSON.parse(tc.function.arguments) as JayaToolCall['args'];
        } catch {
          const repaired = repairJsonArguments(tc.function.arguments);
          if (!repaired) {
            rejectedToolCalls.push({ id: callId, name: fnName, reason: 'bad_arguments' });
            wireToolCalls.push({
              id: callId,
              type: 'function',
              function: { name: fnName, arguments: rawArgsStr },
            });
            continue;
          }
          args = repaired as JayaToolCall['args'];
        }
      }
      parsedToolCalls.push({ id: callId, name: fnName, args });
      wireToolCalls.push({
        id: callId,
        type: 'function',
        function: {
          name: fnName,
          arguments: rawArgsStr,
        },
      });
    }

    const rawContent = typeof message?.content === 'string' ? message.content.trim() : '';
    if (!rawContent && parsedToolCalls.length === 0 && rejectedToolCalls.length === 0) {
      return buildBrainUnavailableResult(
        reportSarvamError('chat', 200, 'empty_reply', 'model returned no content and no tool call'),
      );
    }

    const cleanContent = stripSpeechMarkdown(rawContent);

    return {
      // Never inject generic filler ("Done!" / "Got it!") on tool_call turns;
      // let sarvam-105b generate the real reply after seeing tool results.
      reply: cleanContent,
      toolCalls: parsedToolCalls,
      rejectedToolCalls,
      usedFallback: false,
      rawAssistantMessage: {
        role: 'assistant',
        content: cleanContent || (typeof message?.content === 'string' ? message.content : null),
        ...(wireToolCalls.length > 0 ? { tool_calls: wireToolCalls } : {}),
      },
    };
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      return { reply: '', toolCalls: [], rejectedToolCalls: [], usedFallback: false };
    }
    return buildBrainUnavailableResult(reportSarvamError('chat', null, 'SARVAM_LLM_UNREACHABLE'));
  }
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudioEl: HTMLAudioElement | null = null;
let audioUnlocked = false;
let activeAudioEl: HTMLAudioElement | null = null;
let activeTtsAbort: AbortController | null = null;
let activeSpeechResolve: (() => void) | null = null;
let activeSpeechToken = 0;

function getSharedAudioEl(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
  }
  return sharedAudioEl;
}

/**
 * Unlocks HTMLAudio playback inside a direct user gesture so async Sarvam
 * bulbul:v3 WAV responses play reliably on mobile Safari/Chrome without falling
 * back to browser TTS due to expired autoplay activation.
 */
export function unlockJayaAudio(): void {
  if (audioUnlocked || typeof window === 'undefined') return;
  const el = getSharedAudioEl();
  if (!el) return;
  audioUnlocked = true;
  try {
    el.muted = true;
    el.src = SILENT_WAV_DATA_URI;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      void playPromise
        .then(() => {
          if (activeAudioEl !== el && el.src === SILENT_WAV_DATA_URI) {
            el.pause();
            el.currentTime = 0;
            el.muted = false;
          }
        })
        .catch(() => {
          el.muted = false;
          audioUnlocked = false;
        });
    } else {
      el.muted = false;
    }
  } catch {
    el.muted = false;
    audioUnlocked = false;
  }
}

function emitAudioPlayback(playing: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('log-audio-playback', { detail: playing }));
}

function settleActiveSpeech(): void {
  const resolve = activeSpeechResolve;
  activeSpeechResolve = null;
  if (resolve) resolve();
}

export function stopJayaSpeaking(): void {
  activeSpeechToken += 1;
  if (activeTtsAbort) {
    activeTtsAbort.abort();
    activeTtsAbort = null;
  }
  if (activeAudioEl) {
    const el = activeAudioEl;
    activeAudioEl = null;
    el.onended = null;
    el.onerror = null;
    try {
      el.pause();
      if (el === sharedAudioEl) {
        el.removeAttribute('src');
        el.load();
      } else {
        el.src = '';
      }
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  settleActiveSpeech();
  emitAudioPlayback(false);
}

function scoreBrowserVoice(voice: SpeechSynthesisVoice, targetLang: string): number {
  const lang = (voice.lang || '').toLowerCase();
  const target = (targetLang || 'en-IN').toLowerCase();
  const baseLang = target.split('-')[0] || 'en';
  const name = (voice.name || '').toLowerCase();

  let score = 0;
  if (lang === target) score += 50;
  else if (lang.startsWith(`${baseLang}-`) || lang === baseLang) score += 25;
  else return -100;

  if (/natural|neural|online|wavenet|studio/.test(name)) score += 35;
  if (/google/.test(name)) score += 20;
  if (/veena|neerja|heera|lekha|raveena|aditi|kajal|ananya|swara|samantha|karen|aria|jenny|ava|sara|emma|priya|riya/.test(name)) {
    score += 25;
  }
  if (/female|woman/.test(name)) score += 10;
  if (/espeak|robot|compact|david|mark|george|ravi|prabhat/.test(name)) score -= 18;
  return score;
}

function pickPreferredBrowserVoice(languageCode: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;
  for (const v of voices) {
    const s = scoreBrowserVoice(v, languageCode);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return bestScore > 0 ? best : null;
}

function browserTtsFallback(text: string, languageCode: string, token: number): Promise<void> {
  return new Promise((resolve) => {
    if (token !== activeSpeechToken || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (activeSpeechResolve === finish) activeSpeechResolve = null;
      window.clearTimeout(safetyTimer);
      resolve();
    };
    const safetyTimer = window.setTimeout(finish, Math.max(4000, text.length * 140));
    activeSpeechResolve = finish;

    try {
      window.speechSynthesis.cancel();
      const speakNow = () => {
        if (settled || token !== activeSpeechToken) {
          finish();
          return;
        }
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = languageCode || 'en-IN';
        const preferred = pickPreferredBrowserVoice(utter.lang);
        if (preferred) {
          utter.voice = preferred;
        }
        utter.rate = 0.96;
        utter.pitch = 1.04;
        utter.onend = finish;
        utter.onerror = finish;
        window.speechSynthesis.speak(utter);
      };

      if (window.speechSynthesis.getVoices().length > 0) {
        speakNow();
      } else {
        let spoken = false;
        const done = () => {
          if (spoken) return;
          spoken = true;
          speakNow();
        };
        window.speechSynthesis.addEventListener('voiceschanged', done, { once: true });
        window.setTimeout(done, 160);
      }
    } catch {
      finish();
    }
  });
}

async function fetchTtsChunkWav(
  chunkText: string,
  languageCode: string,
  signal: AbortSignal,
): Promise<{ wav: string | null; error?: SarvamErrorEntry }> {
  try {
    const res = await fetchWithRetry(
      '/api/sarvam/text-to-speech',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: chunkText,
          language_code: languageCode || 'en-IN',
        }),
      },
      { retries: 1, baseDelayMs: 250, signal },
    );
    if (signal.aborted) return { wav: null };
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return { wav: null, error: reportSarvamError('tts', res.status, 'SARVAM_TTS_ERROR', detail) };
    }
    const data = (await res.json()) as { audios?: string[] };
    if (signal.aborted) return { wav: null };
    const wavBase64 = data.audios?.[0];
    if (typeof wavBase64 !== 'string' || wavBase64.length === 0) {
      return { wav: null, error: reportSarvamError('tts', 200, 'empty_audio', 'no audios[] entry') };
    }
    return { wav: wavBase64 };
  } catch {
    if (signal.aborted) return { wav: null };
    return { wav: null, error: reportSarvamError('tts', null, 'SARVAM_TTS_UNREACHABLE') };
  }
}

function playWavChunk(
  wavBase64: string,
  fallbackText: string,
  languageCode: string,
  myToken: number,
): Promise<void> {
  const audio = getSharedAudioEl() ?? new Audio();
  audio.muted = false;
  audio.src = `data:audio/wav;base64,${wavBase64}`;
  activeAudioEl = audio;

  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      audio.onended = null;
      audio.onerror = null;
      if (activeAudioEl === audio) activeAudioEl = null;
      if (activeSpeechResolve === finish) activeSpeechResolve = null;
      resolve();
    };
    activeSpeechResolve = finish;
    audio.onended = finish;
    audio.onerror = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (myToken !== activeSpeechToken) {
        finish();
        return;
      }
      void browserTtsFallback(fallbackText, languageCode, myToken).then(finish);
    };
    void audio.play().catch(() => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (myToken !== activeSpeechToken) {
        finish();
        return;
      }
      void browserTtsFallback(fallbackText, languageCode, myToken).then(finish);
    });
  });
}

/**
 * Cascaded sentence-chunked TTS playback with lookahead prefetching.
 * Starts speaking the first sentence right away while prefetching the next
 * sentence from Sarvam bulbul:v3, and cancels cleanly on barge-in.
 */
export type VoiceSource = 'sarvam' | 'device' | 'none';

export async function speakWithJaya(text: string, languageCode: string): Promise<VoiceSource> {
  const chunks = splitIntoSpeechChunks(text, 220);
  if (chunks.length === 0) return 'none';
  stopJayaSpeaking();
  const myToken = activeSpeechToken;
  const controller = new AbortController();
  activeTtsAbort = controller;
  emitAudioPlayback(true);
  let spokeWithSarvam = false;
  let spokeWithDevice = false;

  try {
    let nextChunkPromise: Promise<{ wav: string | null; error?: SarvamErrorEntry }> | null =
      fetchTtsChunkWav(chunks[0], languageCode, controller.signal);

    for (let i = 0; i < chunks.length; i += 1) {
      if (myToken !== activeSpeechToken || controller.signal.aborted) break;
      const chunkText = chunks[i];
      const wavPromise = nextChunkPromise;
      nextChunkPromise =
        i + 1 < chunks.length
          ? fetchTtsChunkWav(chunks[i + 1], languageCode, controller.signal)
          : null;

      const chunkResult = wavPromise ? await wavPromise : null;
      if (myToken !== activeSpeechToken || controller.signal.aborted) break;

      const wavBase64 = chunkResult?.wav ?? null;
      if (wavBase64) {
        spokeWithSarvam = true;
        await playWavChunk(wavBase64, chunkText, languageCode, myToken);
      } else {
        spokeWithDevice = true;
        await browserTtsFallback(chunkText, languageCode, myToken);
      }
    }
  } catch {
    if (myToken === activeSpeechToken) {
      spokeWithDevice = true;
      await browserTtsFallback(chunks.join(' '), languageCode, myToken);
    }
  } finally {
    if (activeTtsAbort === controller) {
      activeTtsAbort = null;
    }
    if (myToken === activeSpeechToken) {
      emitAudioPlayback(false);
    }
  }

  if (spokeWithSarvam && !spokeWithDevice) return 'sarvam';
  if (spokeWithDevice) return 'device';
  return 'none';
}

// ---------------------------------------------------------------------------
// Optional Sarvam helpers. Each one is time-boxed, never throws, and returns
// null / ok:false on any problem. Callers keep their existing local path as a
// fallback, so none of these can become a choke point.
// ---------------------------------------------------------------------------

function linkAbort(signal: AbortSignal | undefined, ms: number): { signal: AbortSignal; done: () => void } {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), ms);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    done: () => {
      globalThis.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

export interface DictateResult {
  ok: boolean;
  /** Finished text: punctuation, names spelled the way the family spells them. */
  text: string;
  /** What speech recognition heard, unchanged. */
  transcript: string;
  languageCode: string | null;
  degraded: boolean;
  error?: SarvamErrorEntry;
}

/**
 * Dictate a short clip (<=30 s). Returns the finished text; the caller falls
 * back to saaras:v4 when ok is false.
 */
export interface DocumentParseResult {
  ok: boolean;
  text: string;
  jobId: string | null;
  error?: SarvamErrorEntry;
}

export const MAX_DOCUMENT_BYTES = 8 * 1024 * 1024;

function extractServerErrorCode(detail: string | undefined): string {
  if (!detail) return '';
  try {
    const parsed = JSON.parse(detail) as { error?: unknown };
    return typeof parsed.error === 'string' ? parsed.error : '';
  } catch {
    return detail;
  }
}

export function getDocumentScanErrorCopy(error?: SarvamErrorEntry): { title: string; subtitle: string } {
  const serverCode = extractServerErrorCode(error?.detail);
  const combined = `${error?.code ?? ''} ${serverCode}`;
  if (combined.includes('DOCUMENT_SIZE_OUT_OF_BOUNDS')) {
    return {
      title: 'File is too large',
      subtitle: 'Pick a photo or PDF under 8 MB.',
    };
  }
  if (combined.includes('INVALID_BASE64_DOCUMENT') || combined.includes('UNSUPPORTED_DOCUMENT_TYPE')) {
    return {
      title: 'Unsupported or damaged file',
      subtitle: 'Choose a valid image (JPG, PNG, WebP) or PDF.',
    };
  }
  if (combined.includes('SARVAM_API_KEY_NOT_CONFIGURED')) {
    return {
      title: 'Document scan unavailable',
      subtitle: 'Sarvam AI is not configured on this server yet.',
    };
  }
  if (error?.status === 429) {
    return {
      title: 'Too many scans right now',
      subtitle: 'Wait a moment and try scanning again.',
    };
  }
  if (error?.code === 'SARVAM_DOC_AI_TIMEOUT') {
    return {
      title: 'Scan timed out',
      subtitle: 'Try a smaller photo, or type the details in.',
    };
  }
  if (error && error.status === null) {
    return {
      title: 'Could not reach Sarvam',
      subtitle: 'Check your connection, or type the details in.',
    };
  }
  return {
    title: 'Could not read that document',
    subtitle: 'Try a sharper photo, or type the details in.',
  };
}

export function getDubErrorCopy(error?: SarvamErrorEntry, reason?: 'empty' | 'aborted' | 'failed'): string {
  if (reason === 'empty') {
    return 'This recording is empty, so there is nothing to dub.';
  }
  const serverCode = extractServerErrorCode(error?.detail);
  const combined = `${error?.code ?? ''} ${serverCode}`;
  if (combined.includes('SARVAM_API_KEY_NOT_CONFIGURED')) {
    return 'Sarvam AI is not configured on this server, so dubbing is unavailable.';
  }
  if (error?.code === 'SARVAM_DUB_TIMEOUT') {
    return 'Dubbing timed out. Try again with a shorter clip.';
  }
  if (error?.status === 429) {
    return 'Dubbing hit the rate limit (429). Try again in a moment.';
  }
  if (error?.status === 400 || error?.status === 422) {
    return 'Sarvam could not process this audio clip. Try another recording.';
  }
  if (error?.message) {
    return error.message;
  }
  return 'Could not dub this clip. Please try again.';
}

/**
 * Document AI (Sarvam Vision): a photo of a vaccination card, a growth chart or a
 * discharge slip becomes text for the draft. The server submits a parse job and
 * polls it; this call just waits for the finished text.
 */
export async function parseDocumentWithSarvam(
  file: File,
  languageCode: string,
  signal?: AbortSignal,
): Promise<DocumentParseResult> {
  const empty: DocumentParseResult = { ok: false, text: '', jobId: null };
  if (!file || file.size === 0) {
    return {
      ...empty,
      error: reportSarvamError('doc', 400, 'INVALID_BASE64_DOCUMENT', JSON.stringify({ error: 'INVALID_BASE64_DOCUMENT' }), { optional: true }),
    };
  }
  const mime = (file.type || '').toLowerCase();
  if (mime && !mime.startsWith('image/') && mime !== 'application/pdf') {
    return {
      ...empty,
      error: reportSarvamError('doc', 400, 'UNSUPPORTED_DOCUMENT_TYPE', JSON.stringify({ error: 'UNSUPPORTED_DOCUMENT_TYPE' }), { optional: true }),
    };
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return {
      ...empty,
      error: reportSarvamError('doc', 400, 'DOCUMENT_SIZE_OUT_OF_BOUNDS', JSON.stringify({ error: 'DOCUMENT_SIZE_OUT_OF_BOUNDS' }), { optional: true }),
    };
  }
  const linked = linkAbort(signal, 60000);
  try {
    const fileBase64 = await blobToBase64(file);
    if (linked.signal.aborted) return empty;
    const res = await fetch('/api/sarvam/document-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileBase64,
        mimeType: file.type || 'image/jpeg',
        languageCode: languageCode || 'en-IN',
      }),
      signal: linked.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const error = reportSarvamError('doc', res.status, 'SARVAM_DOC_AI_ERROR', detail, { optional: true });
      return { ...empty, error };
    }
    const data = (await res.json()) as { text?: string; jobId?: string };
    const text = typeof data.text === 'string' ? data.text.trim() : '';
    return { ok: text.length > 0, text, jobId: typeof data.jobId === 'string' ? data.jobId : null };
  } catch {
    if (linked.signal.aborted && !signal?.aborted) {
      return { ...empty, error: reportSarvamError('doc', null, 'SARVAM_DOC_AI_TIMEOUT', '', { optional: true }) };
    }
    return { ...empty, error: reportSarvamError('doc', null, 'SARVAM_DOC_AI_UNREACHABLE', '', { optional: true }) };
  } finally {
    linked.done();
  }
}

export async function dictateWithSarvam(
  audioBlob: Blob,
  languageCode: string,
  names: string[] = [],
  signal?: AbortSignal,
): Promise<DictateResult> {
  const empty: DictateResult = { ok: false, text: '', transcript: '', languageCode: null, degraded: false };
  if (!audioBlob || audioBlob.size < 400) return empty;
  const linked = linkAbort(signal, 22000);
  try {
    const audioBase64 = await blobToBase64(audioBlob);
    if (linked.signal.aborted) return empty;
    const res = await fetch('/api/sarvam/dictate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType: audioBlob.type || 'audio/webm',
        languageCode: languageCode || 'auto',
        mode: 'codemix',
        names: names.slice(0, 20),
      }),
      signal: linked.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const error = reportSarvamError('dictate', res.status, 'SARVAM_DICTATE_ERROR', detail, {
        optional: true,
      });
      return { ...empty, error };
    }
    const data = (await res.json()) as {
      text?: string;
      transcript?: string;
      language_code?: string | null;
      degraded?: string | null;
    };
    const text = typeof data.text === 'string' ? data.text.trim() : '';
    const transcript = typeof data.transcript === 'string' ? data.transcript.trim() : '';
    return {
      ok: Boolean(text || transcript),
      text: text || transcript,
      transcript: transcript || text,
      languageCode: data.language_code ?? null,
      degraded: Boolean(data.degraded),
    };
  } catch {
    if (linked.signal.aborted && !signal?.aborted) {
      const error = reportSarvamError('dictate', null, 'SARVAM_DICTATE_TIMEOUT', '', { optional: true });
      return { ...empty, error };
    }
    if (!signal?.aborted) {
      const error = reportSarvamError('dictate', null, 'SARVAM_DICTATE_UNREACHABLE', '', { optional: true });
      return { ...empty, error };
    }
    return empty;
  } finally {
    linked.done();
  }
}

export interface DecisionQuestion {
  type: 'noul' | 'choice' | 'score';
  instructions?: string;
  criteria?: Record<string, string> | string[];
}

/**
 * Sarvam Prism: pick from a fixed set of options and return calibrated
 * probabilities. Returns null on any failure - the caller keeps its own rules.
 */
export async function decideWithSarvam(
  state: string,
  questions: Record<string, DecisionQuestion>,
  signal?: AbortSignal,
): Promise<Record<string, { choice?: string; confidence?: number; probabilities?: Record<string, number>; noul?: number }> | null> {
  const linked = linkAbort(signal, 6000);
  try {
    const res = await fetch('/api/sarvam/decide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: state.slice(0, 4000), questions }),
      signal: linked.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      reportSarvamError('decide', res.status, 'SARVAM_DECIDE_ERROR', detail, { optional: true });
      return null;
    }
    const data = (await res.json()) as { answers?: Record<string, never> };
    return data.answers && typeof data.answers === 'object' ? data.answers : null;
  } catch {
    return null;
  } finally {
    linked.done();
  }
}

// ------------------------------------------------------------- Family Circle

export interface FamilyPageVoiceWire {
  speaker: string;
  relation: string;
  languageCode: string;
  text: string;
}

export interface FamilyWeaveRequest {
  kind: 'weave';
  languageCode: string;
  childName: string;
  question: string;
  voices: FamilyPageVoiceWire[];
  /** Token Factory: which model weaves the page. Defaults to Sarvam 105B. */
  model?: string;
}

export interface FamilyThreadRequest {
  kind: 'thread';
  languageCode: string;
  childName: string;
  question: string;
  childText: string;
  childAgeLabel: string;
  elderName: string;
  elderRelation: string;
  elderText: string;
  elderAgeLabel: string;
}

export type FamilyWeaveResult =
  | { ok: true; title: string; page: string }
  | { ok: false; error?: SarvamErrorEntry };

export type FamilyThreadResult = { ok: true; thread: string } | { ok: false; error?: SarvamErrorEntry };

async function postFamilyPage<T>(
  body: FamilyWeaveRequest | FamilyThreadRequest,
  signal?: AbortSignal,
): Promise<{ ok: true; data: T } | { ok: false; error?: SarvamErrorEntry }> {
  const linked = linkAbort(signal, 25000);
  try {
    const res = await fetch('/api/sarvam/family-page', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: linked.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const error = reportSarvamError('family', res.status, 'SARVAM_FAMILY_PAGE_ERROR', detail, {
        optional: true,
      });
      return { ok: false, error };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    if (!signal?.aborted) {
      const error = reportSarvamError('family', null, 'SARVAM_FAMILY_PAGE_UNREACHABLE', '', { optional: true });
      return { ok: false, error };
    }
    return { ok: false };
  } finally {
    linked.done();
  }
}

/** Family Page: one question, every voice, one page woven by Sarvam. */
export async function weaveFamilyPageWithSarvam(
  request: FamilyWeaveRequest,
  signal?: AbortSignal,
): Promise<FamilyWeaveResult> {
  const result = await postFamilyPage<{ title?: string; page?: string }>(request, signal);
  if (!result.ok) return { ok: false, error: result.error };
  const page = typeof result.data.page === 'string' ? result.data.page.trim() : '';
  if (!page) return { ok: false };
  const title = typeof result.data.title === 'string' ? result.data.title.trim() : '';
  return { ok: true, title, page };
}

/** Then & Now: one sentence that joins the child's moment and the elder's memory. */
export async function writeFamilyThreadWithSarvam(
  request: FamilyThreadRequest,
  signal?: AbortSignal,
): Promise<FamilyThreadResult> {
  const result = await postFamilyPage<{ thread?: string }>(request, signal);
  if (!result.ok) return { ok: false, error: result.error };
  const thread = typeof result.data.thread === 'string' ? result.data.thread.trim() : '';
  if (!thread) return { ok: false };
  return { ok: true, thread };
}

// ------------------------------------------------------ Jaya's nudge + letter

async function postSarvamJson<T>(
  path: string,
  body: unknown,
  scope: 'family' | 'nudge' | 'letter' | 'voice',
  errorCode: string,
  signal?: AbortSignal,
  timeoutMs = 25000,
): Promise<{ ok: true; data: T } | { ok: false; error?: SarvamErrorEntry }> {
  const linked = linkAbort(signal, timeoutMs);
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: linked.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const error = reportSarvamError(scope, res.status, errorCode, detail, { optional: true });
      return { ok: false, error };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    if (!signal?.aborted) {
      const error = reportSarvamError(scope, null, `${errorCode}_UNREACHABLE`, '', { optional: true });
      return { ok: false, error };
    }
    return { ok: false };
  } finally {
    linked.done();
  }
}

export interface NudgeRequest {
  reason: string;
  context: string;
  childName: string;
  languageCode: string;
}

export type NudgeResult = { ok: true; title: string; body: string } | { ok: false; error?: SarvamErrorEntry };

/** Token Factory writes the one-line nudge; the caller keeps the local copy as fallback. */
export async function writeNudgeWithSarvam(request: NudgeRequest, signal?: AbortSignal): Promise<NudgeResult> {
  const result = await postSarvamJson<{ title?: string; body?: string }>(
    '/api/sarvam/nudge',
    request,
    'nudge',
    'SARVAM_NUDGE_ERROR',
    signal,
    15000,
  );
  if (!result.ok) return { ok: false, error: result.error };
  const title = typeof result.data.title === 'string' ? result.data.title.trim() : '';
  const body = typeof result.data.body === 'string' ? result.data.body.trim() : '';
  if (!title || !body) return { ok: false };
  return { ok: true, title, body };
}

export interface WeeklyLetterRequest {
  childName: string;
  ageLabel: string;
  weekRange: string;
  entries: Array<{ date: string; text: string }>;
  languageCode: string;
}

export type WeeklyLetterResult =
  | { ok: true; subject: string; letter: string }
  | { ok: false; error?: SarvamErrorEntry };

/** The Sunday letter, written by Sarvam 105B from this week's memories. */
export async function writeWeeklyLetterWithSarvam(
  request: WeeklyLetterRequest,
  signal?: AbortSignal,
): Promise<WeeklyLetterResult> {
  const result = await postSarvamJson<{ subject?: string; letter?: string }>(
    '/api/sarvam/weekly-letter',
    request,
    'letter',
    'SARVAM_LETTER_ERROR',
    signal,
  );
  if (!result.ok) return { ok: false, error: result.error };
  const letter = typeof result.data.letter === 'string' ? result.data.letter.trim() : '';
  if (!letter) return { ok: false };
  const subject = typeof result.data.subject === 'string' ? result.data.subject.trim() : '';
  return { ok: true, subject, letter };
}

export type CoworkLetterResult =
  | { ok: true; subject: string; letter: string }
  | { ok: false; code?: string; error?: SarvamErrorEntry };

/**
 * The Sunday letter, written by the family's Sarvam Cowork (Indus) agent.
 * The server holds the key and the agent id; the browser sends only this week's
 * moments. `code` is 'COWORK_NOT_CONFIGURED' when the server has no
 * COWORK_AGENT_ID, so the caller can fall back to Sarvam 105B.
 */
export async function writeCoworkLetterWithSarvam(
  request: WeeklyLetterRequest,
  signal?: AbortSignal,
): Promise<CoworkLetterResult> {
  const linked = linkAbort(signal, 70000);
  try {
    const res = await fetch('/api/sarvam/cowork-letter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: linked.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      subject?: string;
      letter?: string;
      error?: string;
    };
    if (!res.ok) {
      const code = typeof data.error === 'string' ? data.error : 'COWORK_LETTER_ERROR';
      const error = reportSarvamError('letter', res.status, code, '', { optional: true });
      return { ok: false, code, error };
    }
    const letter = typeof data.letter === 'string' ? data.letter.trim() : '';
    if (!letter) return { ok: false, code: 'COWORK_LETTER_EMPTY' };
    const subject = typeof data.subject === 'string' ? data.subject.trim() : '';
    return { ok: true, subject, letter };
  } catch {
    if (!signal?.aborted) {
      const error = reportSarvamError('letter', null, 'COWORK_LETTER_UNREACHABLE', '', { optional: true });
      return { ok: false, code: 'COWORK_LETTER_UNREACHABLE', error };
    }
    return { ok: false };
  } finally {
    linked.done();
  }
}

export type CoworkScheduleResult =
  | { ok: true; scheduleId: string; nextFireAt: string | null }
  | { ok: false; code?: string; error?: SarvamErrorEntry };

/** Create (or find again) the Sunday 19:00 IST Cowork reminder task for the letter agent. */
export async function createCoworkScheduleWithSarvam(
  request: { childName: string },
  signal?: AbortSignal,
): Promise<CoworkScheduleResult> {
  const linked = linkAbort(signal, 25000);
  try {
    const res = await fetch('/api/sarvam/cowork-schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: linked.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      scheduleId?: string;
      nextFireAt?: string | null;
      error?: string;
    };
    if (!res.ok) {
      const code = typeof data.error === 'string' ? data.error : 'COWORK_SCHEDULE_ERROR';
      const error = reportSarvamError('letter', res.status, code, '', { optional: true });
      return { ok: false, code, error };
    }
    if (!data.scheduleId) return { ok: false, code: 'COWORK_SCHEDULE_NO_ID' };
    return { ok: true, scheduleId: data.scheduleId, nextFireAt: data.nextFireAt ?? null };
  } catch {
    if (!signal?.aborted) {
      const error = reportSarvamError('letter', null, 'COWORK_SCHEDULE_UNREACHABLE', '', { optional: true });
      return { ok: false, code: 'COWORK_SCHEDULE_UNREACHABLE', error };
    }
    return { ok: false };
  } finally {
    linked.done();
  }
}

/** True when the server has a Cowork letter agent (COWORK_AGENT_ID). */
export async function checkCoworkStatus(): Promise<boolean> {
  return (await fetchSarvamStatus()).coworkConfigured;
}

/** True when the server has Voice Agents configured for outbound elder calls. */
export async function checkVoiceAgentStatus(): Promise<boolean> {
  return (await fetchSarvamStatus()).voiceAgentConfigured;
}

export interface VoiceCallRequest {
  phoneNumber: string;
  contextNote?: string;
}

export type VoiceCallResult =
  | { ok: true; attemptId: string }
  | { ok: false; code: string; error?: SarvamErrorEntry };

/**
 * Voice Agents: Jaya rings a family member with this week's question.
 * The server holds the org / workspace / agent ids; the browser only sends a number.
 */
export async function startVoiceCallWithSarvam(
  request: VoiceCallRequest,
  signal?: AbortSignal,
): Promise<VoiceCallResult> {
  const linked = linkAbort(signal, 15000);
  try {
    const res = await fetch('/api/sarvam/voice-call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: linked.signal,
    });
    const data = (await res.json().catch(() => ({}))) as { attemptId?: string; error?: string };
    if (!res.ok) {
      const code = typeof data.error === 'string' ? data.error : 'SARVAM_VOICE_CALL_ERROR';
      const error = reportSarvamError('voice', res.status, code, '', { optional: true });
      return { ok: false, code, error };
    }
    if (!data.attemptId) return { ok: false, code: 'VOICE_CALL_NO_ATTEMPT' };
    return { ok: true, attemptId: data.attemptId };
  } catch {
    if (!signal?.aborted) {
      const error = reportSarvamError('voice', null, 'SARVAM_VOICE_CALL_UNREACHABLE', '', { optional: true });
      return { ok: false, code: 'SARVAM_VOICE_CALL_UNREACHABLE', error };
    }
    return { ok: false, code: 'aborted' };
  } finally {
    linked.done();
  }
}

export interface TokenFactoryModel {
  id: string;
  name: string;
}

/** GET /api/sarvam/models — the Token Factory model list (id + name), or null. */
export async function listTokenFactoryModels(signal?: AbortSignal): Promise<TokenFactoryModel[] | null> {
  const linked = linkAbort(signal, 8000);
  try {
    const res = await fetch('/api/sarvam/models', { signal: linked.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { models?: unknown };
    if (!Array.isArray(data.models)) return null;
    return data.models
      .filter((m): m is { id: string; name?: string } => Boolean(m) && typeof (m as { id?: unknown }).id === 'string')
      .map((m) => ({ id: m.id, name: typeof m.name === 'string' && m.name ? m.name : m.id }));
  } catch {
    return null;
  } finally {
    linked.done();
  }
}

/** EmbeddingGemma 2 vectors, or null when unavailable. */
export async function embedTextsWithSarvam(
  texts: string[],
  signal?: AbortSignal,
): Promise<number[][] | null> {
  if (texts.length === 0) return null;
  const linked = linkAbort(signal, 8000);
  try {
    const res = await fetch('/api/sarvam/embeddings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: texts.slice(0, 64) }),
      signal: linked.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      reportSarvamError('embed', res.status, 'SARVAM_EMBED_ERROR', detail, { optional: true });
      return null;
    }
    const data = (await res.json()) as { vectors?: number[][] };
    return Array.isArray(data.vectors) && data.vectors.length === texts.length ? data.vectors : null;
  } catch {
    return null;
  } finally {
    linked.done();
  }
}

/** Mayura translation, or null when unavailable (the caller keeps the original). */
export async function translateWithSarvam(
  text: string,
  sourceLanguageCode: string,
  targetLanguageCode: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const input = text.trim().slice(0, 1000);
  if (!input || sourceLanguageCode === targetLanguageCode) return null;
  const linked = linkAbort(signal, 6000);
  try {
    const res = await fetch('/api/sarvam/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input,
        source_language_code: sourceLanguageCode || 'auto',
        target_language_code: targetLanguageCode,
        mode: 'modern-colloquial',
      }),
      signal: linked.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      reportSarvamError('translate', res.status, 'SARVAM_TRANSLATE_ERROR', detail, { optional: true });
      return null;
    }
    const data = (await res.json()) as { translated_text?: string };
    const out = typeof data.translated_text === 'string' ? data.translated_text.trim() : '';
    return out || null;
  } catch {
    return null;
  } finally {
    linked.done();
  }
}

export type DubClipResult =
  | { ok: true; blob: Blob }
  | { ok: false; reason: 'empty' | 'aborted' | 'failed'; error?: SarvamErrorEntry };

/** Content Studio: dub a saved voice clip into the target language with structured error info. */
export async function dubClipWithSarvamDetailed(
  audioBlob: Blob,
  targetLang: string,
  signal?: AbortSignal,
): Promise<DubClipResult> {
  if (!audioBlob || audioBlob.size === 0) {
    return { ok: false, reason: 'empty' };
  }
  const linked = linkAbort(signal, 145000);
  try {
    const audioBase64 = await blobToBase64(audioBlob);
    if (linked.signal.aborted) {
      return {
        ok: false,
        reason: signal?.aborted ? 'aborted' : 'failed',
        error: signal?.aborted
          ? undefined
          : reportSarvamError('dub', null, 'SARVAM_DUB_TIMEOUT', '', { optional: true }),
      };
    }
    const res = await fetch('/api/sarvam/dub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType: audioBlob.type || 'audio/webm',
        targetLang: targetLang || 'en-IN',
      }),
      signal: linked.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const error = reportSarvamError('dub', res.status, 'SARVAM_DUB_ERROR', detail, { optional: true });
      return { ok: false, reason: 'failed', error };
    }
    const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
    if (!data.audioBase64) {
      const error = reportSarvamError('dub', 502, 'SARVAM_DUB_EMPTY', '', { optional: true });
      return { ok: false, reason: 'failed', error };
    }
    const bin = atob(data.audioBase64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return { ok: true, blob: new Blob([bytes], { type: data.mimeType || 'audio/wav' }) };
  } catch {
    if (signal?.aborted) return { ok: false, reason: 'aborted' };
    if (linked.signal.aborted) {
      return {
        ok: false,
        reason: 'failed',
        error: reportSarvamError('dub', null, 'SARVAM_DUB_TIMEOUT', '', { optional: true }),
      };
    }
    return {
      ok: false,
      reason: 'failed',
      error: reportSarvamError('dub', null, 'SARVAM_DUB_UNREACHABLE', '', { optional: true }),
    };
  } finally {
    linked.done();
  }
}

/** Content Studio: dub a saved voice clip into the target language, or null on failure. */
export async function dubClipWithSarvam(
  audioBlob: Blob,
  targetLang: string,
  signal?: AbortSignal,
): Promise<Blob | null> {
  const result = await dubClipWithSarvamDetailed(audioBlob, targetLang, signal);
  return result.ok ? result.blob : null;
}
