import { calculateAgeMonths, matchMilestoneFromText } from './guardrails';
import type {
  DialogueTurn,
  DraftEntry,
  EntryFormat,
  FamilyProfile,
  JayaReasoningResult,
  JayaToolCall,
} from '../types/log';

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

export async function checkSarvamStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/sarvam/status', { method: 'GET' });
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function transcribeWithSarvam(
  audioBlob: Blob,
  languageCode: string,
): Promise<{ transcript: string; usedFallback: boolean }> {
  try {
    const audioBase64 = await blobToBase64(audioBlob);
    const res = await fetch('/api/sarvam/speech-to-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType: audioBlob.type || 'audio/webm',
        languageCode,
      }),
    });

    if (!res.ok) {
      return { transcript: '', usedFallback: true };
    }

    const data = (await res.json()) as { transcript?: string };
    return {
      transcript: typeof data.transcript === 'string' ? data.transcript.trim() : '',
      usedFallback: false,
    };
  } catch {
    return { transcript: '', usedFallback: true };
  }
}

function cleanCommandPrefix(input: string): string {
  return input
    .replace(/^(hey|hi)\s+(jaya|jy[aā]|jya|jiya|ज्या|जिया)[,.\s]*/i, '')
    .replace(
      /^(record|save|log|write|capture|note)(\s+this|\s+the\s+moment)?(\s+(in|as)\s+(a\s+)?(text|voice|audio)(\s+format|\s+entry|\s+memory|\s+note)?)?[:,.\s-]*/i,
      '',
    )
    .trim();
}

function detectFormatIntent(text: string, existing?: EntryFormat): EntryFormat {
  const lower = text.toLowerCase();
  if (
    /\b(voice\s*(memory|note|entry|format|recording|clip)|audio\s*(memory|note|entry|format|clip)|record\s*(my\s*)?voice|in\s+voice)\b/.test(
      lower,
    )
  ) {
    return 'voice';
  }
  if (/\b(text\s*(format|entry|note)|in\s+text|as\s+text|written\s+note)\b/.test(lower)) {
    return 'text';
  }
  return existing ?? 'text';
}

function runLocalDialogueFallback(
  userText: string,
  profile: FamilyProfile,
  currentDraft: DraftEntry | null,
): JayaReasoningResult {
  const lower = userText.toLowerCase().trim();
  const baby = profile.childName.trim() || 'your little one';

  if (/\b(save\s+it\s+as\s+is|save\s+as\s+is|looks\s+good|just\s+save|save\s+now|that'?s\s+all)\b/.test(lower)) {
    if (currentDraft) {
      return {
        reply: `Got it, saving your ${currentDraft.format} memory into ${baby}'s passport now.`,
        toolCalls: [
          {
            name: 'create_entry',
            args: {
              format: currentDraft.format,
              transcript: currentDraft.transcript,
              follow_up_needed: false,
              milestone_id: currentDraft.milestoneId,
            },
          },
        ],
        usedFallback: true,
      };
    }
    return {
      reply: `Tell me what ${baby} just did, and I'll draft the entry for you.`,
      toolCalls: [],
      usedFallback: true,
    };
  }

  if (/\b(open|pick|choose|attach|add)\b.*\b(photo|picture|image|gallery)\b/.test(lower)) {
    return {
      reply: 'Opening your gallery. You can pick up to three photos or short videos.',
      toolCalls: [{ name: 'request_photo_picker', args: { reason: 'Parent asked to attach a photo.' } }],
      usedFallback: true,
    };
  }

  if (/\b(open|use|take|snap)\b.*\b(camera|selfie|video)\b/.test(lower)) {
    const mediaType = /\bvideo\b/.test(lower) ? 'video' : 'photo';
    return {
      reply: `Opening the camera for a quick ${mediaType}.`,
      toolCalls: [{ name: 'request_camera', args: { media_type: mediaType } }],
      usedFallback: true,
    };
  }

  const format = detectFormatIntent(userText, currentDraft?.format);
  const cleaned = cleanCommandPrefix(userText);
  const matchedMilestoneId = matchMilestoneFromText(cleaned || userText) ?? currentDraft?.milestoneId;

  const asksVoiceOnly =
    format === 'voice' &&
    cleaned.length < 18 &&
    !currentDraft?.audioBlob;

  if (asksVoiceOnly) {
    return {
      reply: `Ready whenever you are. Record your voice memory for ${baby} below.`,
      toolCalls: [
        { name: 'request_voice_recorder', args: { reason: 'Parent requested a saved voice memory.' } },
        {
          name: 'create_entry',
          args: {
            format: 'voice',
            transcript: cleaned || `Voice memory with ${baby}.`,
            follow_up_needed: false,
            milestone_id: matchedMilestoneId,
          },
        },
      ],
      usedFallback: true,
    };
  }

  const combined =
    currentDraft && currentDraft.transcript
      ? `${currentDraft.transcript.replace(/\.+$/, '')}. ${cleaned || userText}`.trim()
      : (cleaned || userText).trim();

  const polished =
    combined.charAt(0).toUpperCase() +
    combined.slice(1) +
    (/[.!?।]$/.test(combined) ? '' : '.');

  const isFirstTurn = !currentDraft;
  const wordCount = polished.split(/\s+/).filter(Boolean).length;
  const hasContext = /\b(morning|evening|night|today|yesterday|months?|years?|weeks?|said|laughed|walked|smiled|ate|slept|tooth|amma|mama|dada)\b/i.test(
    polished,
  );

  if (isFirstTurn && (wordCount < 10 || !hasContext)) {
    const isSpeech = /\b(speak|spoke|said|talk|word)\b/i.test(lower);
    const question = isSpeech
      ? `Aww, I'll save this as a ${format} entry. What did ${baby} say, and about when did it happen?`
      : `Sweet moment! I'll draft this as a ${format} entry. Can you share one tiny detail, like when it happened or what ${baby} did?`;
    return {
      reply: question,
      toolCalls: [
        {
          name: 'create_entry',
          args: {
            format,
            transcript: polished,
            follow_up_needed: true,
            milestone_id: matchedMilestoneId,
          },
        },
      ],
      usedFallback: true,
    };
  }

  return {
    reply: `Got it. I'll write: "${polished}" Would you like to add a photo, or save it now?`,
    toolCalls: [
      {
        name: 'create_entry',
        args: {
          format,
          transcript: polished,
          follow_up_needed: false,
          milestone_id: matchedMilestoneId,
        },
      },
    ],
    usedFallback: true,
  };
}

export async function runJayaReasoning(
  turns: DialogueTurn[],
  profile: FamilyProfile,
  currentDraft: DraftEntry | null,
): Promise<JayaReasoningResult> {
  const latestUserText = [...turns].reverse().find((t) => t.role === 'user')?.text ?? '';
  if (!latestUserText.trim()) {
    return {
      reply: `I didn't catch that. What is ${profile.childName || 'your little one'} doing?`,
      toolCalls: [],
      usedFallback: true,
    };
  }

  try {
    const ageMonths = calculateAgeMonths(profile.dob);
    const res = await fetch('/api/sarvam/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: turns.slice(-10).map((t) => ({ role: t.role, content: t.text })),
        parentName: profile.primaryParentName || profile.motherName || profile.fatherName || '',
        childName: profile.childName || '',
        childAgeMonths: ageMonths,
        currentDraftText: currentDraft?.transcript ?? '',
        currentDraftFormat: currentDraft?.format ?? 'text',
        languageCode: profile.languageCode || 'en-IN',
      }),
    });

    if (!res.ok) {
      return runLocalDialogueFallback(latestUserText, profile, currentDraft);
    }

    const data = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            function?: { name?: string; arguments?: string };
          }>;
        };
      }>;
    };

    const message = data.choices?.[0]?.message;
    const rawToolCalls = Array.isArray(message?.tool_calls) ? message.tool_calls : [];
    const parsedToolCalls: JayaToolCall[] = [];

    for (const tc of rawToolCalls) {
      const fnName = tc.function?.name;
      if (
        fnName !== 'create_entry' &&
        fnName !== 'request_photo_picker' &&
        fnName !== 'request_camera' &&
        fnName !== 'request_voice_recorder'
      ) {
        continue;
      }
      let args: JayaToolCall['args'] = {};
      if (typeof tc.function?.arguments === 'string') {
        try {
          args = JSON.parse(tc.function.arguments) as JayaToolCall['args'];
        } catch {
          args = {};
        }
      }
      parsedToolCalls.push({ name: fnName, args });
    }

    const rawContent = typeof message?.content === 'string' ? message.content.trim() : '';
    if (!rawContent && parsedToolCalls.length === 0) {
      return runLocalDialogueFallback(latestUserText, profile, currentDraft);
    }

    const replyText =
      rawContent.length > 0
        ? rawContent
        : parsedToolCalls.some((t) => t.name === 'create_entry')
          ? 'Got it, I updated your draft. Would you like to add a photo or save it?'
          : 'Tell me one small detail about that moment.';

    return {
      reply: replyText,
      toolCalls: parsedToolCalls,
      usedFallback: false,
    };
  } catch {
    return runLocalDialogueFallback(latestUserText, profile, currentDraft);
  }
}

let activeAudioEl: HTMLAudioElement | null = null;

function emitAudioPlayback(playing: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('log-audio-playback', { detail: playing }));
}

export function stopJayaSpeaking(): void {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.src = '';
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  emitAudioPlayback(false);
}

function browserTtsFallback(text: string, languageCode: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = languageCode || 'en-IN';
      utter.rate = 0.98;
      utter.pitch = 1.03;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    } catch {
      resolve();
    }
  });
}

export async function speakWithJaya(text: string, languageCode: string): Promise<void> {
  const clean = text.trim();
  if (!clean) return;
  stopJayaSpeaking();
  emitAudioPlayback(true);

  try {
    const res = await fetch('/api/sarvam/text-to-speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: clean,
        target_language_code: languageCode || 'en-IN',
      }),
    });

    if (!res.ok) {
      await browserTtsFallback(clean, languageCode);
      return;
    }

    const data = (await res.json()) as { audios?: string[] };
    const wavBase64 = data.audios?.[0];
    if (!wavBase64) {
      await browserTtsFallback(clean, languageCode);
      return;
    }

    const audio = new Audio(`data:audio/wav;base64,${wavBase64}`);
    activeAudioEl = audio;
    await new Promise<void>((resolve) => {
      audio.onended = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        resolve();
      };
      audio.onerror = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        void browserTtsFallback(clean, languageCode).then(resolve);
      };
      void audio.play().catch(() => {
        if (activeAudioEl === audio) activeAudioEl = null;
        void browserTtsFallback(clean, languageCode).then(resolve);
      });
    });
  } catch {
    await browserTtsFallback(clean, languageCode);
  } finally {
    emitAudioPlayback(false);
  }
}
