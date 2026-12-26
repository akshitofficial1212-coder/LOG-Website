export interface RetryFetchOptions {
  retries?: number;
  baseDelayMs?: number;
  retryStatuses?: number[];
  signal?: AbortSignal;
}

const DEFAULT_RETRY_STATUSES = [429, 502, 503, 504];

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const timer = globalThis.setTimeout(() => {
      cleanup();
      resolve(true);
    }, ms);
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      cleanup();
      resolve(false);
    };
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  options: RetryFetchOptions = {},
): Promise<Response> {
  const maxRetries = Math.max(0, Math.min(2, options.retries ?? 1));
  const baseDelayMs = Math.max(100, options.baseDelayMs ?? 350);
  const retryStatuses = options.retryStatuses ?? DEFAULT_RETRY_STATUSES;
  const signal = options.signal ?? init.signal ?? undefined;

  let attempt = 0;
  while (true) {
    try {
      const res = await fetch(url, { ...init, signal });
      if (res.ok || attempt >= maxRetries || !retryStatuses.includes(res.status)) {
        return res;
      }
      const jitter = Math.floor(Math.random() * 120);
      const shouldContinue = await sleepAbortable(baseDelayMs * (attempt + 1) + jitter, signal);
      if (!shouldContinue) {
        throw new DOMException('Request aborted', 'AbortError');
      }
      attempt += 1;
    } catch (err) {
      if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        throw err;
      }
      if (attempt >= maxRetries) {
        throw err;
      }
      const shouldContinue = await sleepAbortable(baseDelayMs * (attempt + 1), signal);
      if (!shouldContinue) {
        throw new DOMException('Request aborted', 'AbortError');
      }
      attempt += 1;
    }
  }
}

export function stripSpeechMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitIntoSpeechChunks(rawText: string, maxChars = 220): string[] {
  const clean = stripSpeechMarkdown(rawText);
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  // Split on English and Indic sentence terminators while keeping punctuation attached
  const sentences = clean
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    // Soft split on commas/semicolons or whitespace boundaries for single long sentences
    const parts: string[] = [];
    let current = '';
    for (const word of clean.split(/\s+/)) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        parts.push(current);
        current = word;
      }
    }
    if (current) parts.push(current);
    return parts;
  }

  const chunks: string[] = [];
  let buffer = '';
  for (const sentence of sentences) {
    // First chunk stays concise for faster time-to-first-audio
    const targetLimit = chunks.length === 0 ? Math.min(maxChars, 140) : maxChars;
    if (!buffer) {
      buffer = sentence;
    } else if (buffer.length + 1 + sentence.length <= targetLimit) {
      buffer = `${buffer} ${sentence}`;
    } else {
      chunks.push(buffer);
      buffer = sentence;
    }
  }
  if (buffer) chunks.push(buffer);

  return chunks;
}

export interface AdaptiveVadOptions {
  /** Silence duration after speech ends before triggering onSilenceEnd */
  silenceMs: number;
  /** Optional timeout if no speech is detected at all */
  noSpeechTimeoutMs?: number;
  /** Minimum RMS/avg threshold for speech detection */
  minSpeechThreshold?: number;
  /** Callback for normalized mic level (0..1) */
  onLevel?: (level: number) => void;
  /** Fired once when voice activity first crosses the adaptive threshold */
  onSpeechStart?: () => void;
  /** Fired after speech has ended and remained silent for silenceMs */
  onSilenceEnd?: () => void;
  /** Fired when noSpeechTimeoutMs elapses before any speech started */
  onNoSpeechTimeout?: () => void;
}

export interface AdaptiveVadController {
  stop: () => void;
  hasDetectedSpeech: () => boolean;
}

export interface AdaptiveVadStepState {
  noiseFloor: number;
  spokeOnce: boolean;
  consecutiveSpeechFrames: number;
  silentSince: number;
}

export type AdaptiveVadEvent = 'none' | 'speech_start' | 'silence_end' | 'no_speech_timeout';

export interface AdaptiveVadStepInput {
  state: AdaptiveVadStepState;
  avg: number;
  nowMs: number;
  startedAtMs: number;
  minThreshold: number;
  silenceMs: number;
  noSpeechTimeoutMs?: number;
}

export interface AdaptiveVadStepResult {
  state: AdaptiveVadStepState;
  event: AdaptiveVadEvent;
  speechStartThreshold: number;
  speechSustainThreshold: number;
}

export function computeVoiceBandBins(
  sampleRate: number,
  fftSize: number,
  binCount: number,
): { loBin: number; hiBin: number; bandCount: number } {
  const maxBin = Math.max(0, binCount - 1);
  const binHz = sampleRate > 0 && fftSize > 0 ? sampleRate / fftSize : 0;
  const loBin = binHz > 0 ? Math.max(0, Math.floor(300 / binHz)) : 0;
  const hiBin = binHz > 0 ? Math.min(maxBin, Math.ceil(3400 / binHz)) : maxBin;
  const clampedLo = Math.min(loBin, hiBin);
  return { loBin: clampedLo, hiBin, bandCount: Math.max(1, hiBin - clampedLo + 1) };
}

/**
 * Pure per-frame step for the adaptive voice-band VAD:
 * - updates the ambient noise floor on quiet frames (fast down, slow up, [2, 60])
 * - requires 2 consecutive frames above start threshold to begin speech
 * - emits silence_end once silence lasts longer than silenceMs after speech
 */
export function stepAdaptiveVad(input: AdaptiveVadStepInput): AdaptiveVadStepResult {
  const { state, avg, nowMs, startedAtMs, minThreshold, silenceMs, noSpeechTimeoutMs } = input;
  const speechStartThreshold = Math.max(minThreshold, state.noiseFloor + 10);
  const speechSustainThreshold = Math.max(minThreshold - 4, state.noiseFloor + 5);

  let noiseFloor = state.noiseFloor;
  if (avg < speechStartThreshold) {
    const nextFloor =
      avg < noiseFloor ? noiseFloor * 0.85 + avg * 0.15 : noiseFloor * 0.992 + avg * 0.008;
    noiseFloor = Math.min(60, Math.max(2, nextFloor));
  }

  let spokeOnce = state.spokeOnce;
  let consecutiveSpeechFrames = state.consecutiveSpeechFrames;
  let silentSince = state.silentSince;
  let event: AdaptiveVadEvent = 'none';

  if (!spokeOnce) {
    if (avg > speechStartThreshold) {
      consecutiveSpeechFrames += 1;
      if (consecutiveSpeechFrames >= 2) {
        spokeOnce = true;
        silentSince = nowMs;
        event = 'speech_start';
      }
    } else {
      consecutiveSpeechFrames = 0;
      if (noSpeechTimeoutMs && nowMs - startedAtMs > noSpeechTimeoutMs) {
        event = 'no_speech_timeout';
      }
    }
  } else if (avg > speechSustainThreshold) {
    silentSince = nowMs;
  } else if (nowMs - silentSince > silenceMs) {
    event = 'silence_end';
  }

  return {
    state: { noiseFloor, spokeOnce, consecutiveSpeechFrames, silentSince },
    event,
    speechStartThreshold,
    speechSustainThreshold,
  };
}

/**
 * Ambient-noise-calibrated Voice Activity Detector (VAD).
 * Samples the initial ~260ms of mic input in the 300–3400 Hz voice band to seed
 * the room noise floor, then tracks ambient changes continuously so quiet rooms
 * and steady fan/AC noise auto-stop reliably.
 */
export function startAdaptiveVadMonitor(
  stream: MediaStream,
  options: AdaptiveVadOptions,
): AdaptiveVadController {
  let stopped = false;
  let state: AdaptiveVadStepState = {
    noiseFloor: 8,
    spokeOnce: false,
    consecutiveSpeechFrames: 0,
    silentSince: Date.now(),
  };
  let rafId: number | null = null;
  let audioCtx: AudioContext | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (audioCtx) {
      const ctx = audioCtx;
      audioCtx = null;
      void ctx.close().catch(() => {});
    }
    options.onLevel?.(0);
  };

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      return { stop, hasDetectedSpeech: () => state.spokeOnce };
    }

    const ctx = new AudioCtx();
    audioCtx = ctx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.6;
    ctx.createMediaStreamSource(stream).connect(analyser);

    const buf = new Uint8Array(analyser.frequencyBinCount);
    const { loBin, hiBin, bandCount } = computeVoiceBandBins(
      ctx.sampleRate,
      analyser.fftSize,
      buf.length,
    );
    const startedAt = Date.now();
    const calibrationEndAt = startedAt + 260;
    const minThreshold = options.minSpeechThreshold ?? 14;
    let noiseSamples: number[] = [];
    state.silentSince = startedAt;
    let lastLevelUpdate = 0;

    const tick = () => {
      if (stopped) return;
      analyser.getByteFrequencyData(buf);
      let sum = 0;
      for (let i = loBin; i <= hiBin; i++) sum += buf[i];
      const avg = sum / bandCount;
      const now = Date.now();
      const perfNow = performance.now();

      if (perfNow - lastLevelUpdate > 65) {
        lastLevelUpdate = perfNow;
        options.onLevel?.(Math.min(1, Math.max(0, (avg - state.noiseFloor * 0.6) / 50)));
      }

      if (now < calibrationEndAt) {
        noiseSamples.push(avg);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (noiseSamples.length > 0) {
        noiseSamples.sort((a, b) => a - b);
        // Use median noise sample so a cough/bump during calibration won't skew the floor
        state = {
          ...state,
          noiseFloor: Math.min(60, noiseSamples[Math.floor(noiseSamples.length / 2)] ?? 8),
        };
        noiseSamples = [];
      }

      const step = stepAdaptiveVad({
        state,
        avg,
        nowMs: now,
        startedAtMs: startedAt,
        minThreshold,
        silenceMs: options.silenceMs,
        noSpeechTimeoutMs: options.noSpeechTimeoutMs,
      });
      state = step.state;

      if (step.event === 'speech_start') {
        options.onSpeechStart?.();
      } else if (step.event === 'no_speech_timeout') {
        stop();
        options.onNoSpeechTimeout?.();
        return;
      } else if (step.event === 'silence_end') {
        stop();
        options.onSilenceEnd?.();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  } catch {
    stop();
  }

  return {
    stop,
    hasDetectedSpeech: () => state.spokeOnce,
  };
}
