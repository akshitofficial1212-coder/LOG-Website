import { useCallback, useEffect, useRef, useState } from 'react';
import { dictateWithSarvam, transcribeWithSarvam } from '../lib/sarvam';

export type VoiceClipState = 'idle' | 'recording' | 'transcribing';

export interface VoiceClipRecorder {
  state: VoiceClipState;
  error: string | null;
  /** Begin recording. Resolves false when the microphone is unavailable. */
  start: () => Promise<boolean>;
  /** Stop, transcribe with Sarvam Dictate and return the finished text. */
  stop: (languageCode: string, names?: string[]) => Promise<string | null>;
  /** Throw the clip away without transcribing. */
  cancel: () => void;
  clearError: () => void;
}

function pickClipMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

const CLIP_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
};

/**
 * A single short voice clip (one family member's answer), separate from Jaya's
 * conversation loop. Hold the button, speak, let go: the clip is transcribed by
 * Sarvam Dictate in the speaker's own language.
 */
export function useVoiceClipRecorder(): VoiceClipRecorder {
  const [state, setState] = useState<VoiceClipState>('idle');
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopResolveRef = useRef<((blob: Blob | null) => void) | null>(null);

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }, []);

  const start = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('This browser cannot record. Type the answer instead.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: CLIP_CONSTRAINTS });
      streamRef.current = stream;
      const mime = pickClipMimeType();
      const options: MediaRecorderOptions = { audioBitsPerSecond: 32000 };
      if (mime) options.mimeType = mime;
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      }
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const resolve = stopResolveRef.current;
        stopResolveRef.current = null;
        resolve?.(blob.size > 400 ? blob : null);
        releaseStream();
      };
      recorderRef.current = recorder;
      recorder.start();
      setState('recording');
      return true;
    } catch {
      releaseStream();
      setError('The microphone was not allowed. Type the answer instead.');
      return false;
    }
  }, [releaseStream]);

  const stop = useCallback(async (languageCode: string, names: string[] = []): Promise<string | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      setState('idle');
      return null;
    }
    setState('transcribing');
    const blob = await new Promise<Blob | null>((resolve) => {
      stopResolveRef.current = resolve;
      recorder.stop();
    });
    if (!blob) {
      setState('idle');
      setError('That clip was too short. Hold the button while you speak.');
      return null;
    }
    const result = await dictateWithSarvam(blob, languageCode || 'auto', names);
    let text = (result.text || result.transcript || '').trim();
    if (!result.ok || !text) {
      // Saaras (saaras:v4) is the speech-to-text fallback when Dictate is unavailable.
      const fallback = await transcribeWithSarvam(blob, languageCode || 'auto', undefined, {
        mode: 'codemix',
        keyterms: names.filter(Boolean).slice(0, 20),
      });
      text = (fallback.transcript || '').trim();
    }
    setState('idle');
    if (!text) {
      setError('Could not hear that clip clearly. Type the answer instead.');
      return null;
    }
    return text;
  }, []);

  const cancel = useCallback(() => {
    const recorder = recorderRef.current;
    stopResolveRef.current?.(null);
    stopResolveRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // already stopped
      }
    }
    releaseStream();
    setState('idle');
  }, [releaseStream]);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    return () => {
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return { state, error, start, stop, cancel, clearError };
}
