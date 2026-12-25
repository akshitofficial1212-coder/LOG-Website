import { calculateAgeMonths, matchMilestoneFromText } from './guardrails';
import type {
  AppScreen,
  DialogueTurn,
  DraftEntry,
  EntryFormat,
  FamilyProfile,
  JayaReasoningResult,
  JayaToolCall,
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
  'scan_and_attach_gallery_photo',
  'request_photo_picker',
  'request_camera',
  'request_voice_recorder',
]);

function buildRecentEntriesSummary(entries: JournalEntry[]): string {
  if (!entries || entries.length === 0) return '';
  return entries
    .slice(0, 4)
    .map((e, idx) => {
      const dateStr = new Date(e.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });
      const snippet = e.transcript.replace(/\s+/g, ' ').trim().slice(0, 90);
      return `${idx + 1}. [${dateStr}, ${e.format}] ${snippet}`;
    })
    .join(' | ');
}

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
  recentEntries: JournalEntry[] = [],
): JayaReasoningResult {
  const lower = userText.toLowerCase().trim();
  const baby = profile.childName.trim() || 'your little one';

  if (/\b(discard|cancel|clear|drop|forget)\b.*\b(draft|entry|note|memory|this)\b|\bnever\s*mind\b/.test(lower)) {
    if (currentDraft) {
      return {
        reply: 'Draft discarded. Say Hey Jaya whenever you want to capture another moment.',
        toolCalls: [{ name: 'discard_draft', args: { reason: 'Parent discarded the draft.' } }],
        usedFallback: true,
      };
    }
    return {
      reply: 'There is no active draft right now.',
      toolCalls: [],
      usedFallback: true,
    };
  }

  if (
    /\b(delete|remove|erase)\b.*\b(entry|memory|moment|recording|last|latest)\b|\bundo\b.*\b(last|latest|save|entry|memory)\b/.test(
      lower,
    )
  ) {
    const keywordMatch = lower.match(/\b(?:about|with|for)\s+(.+)$/i);
    const keyword = keywordMatch?.[1]?.trim();
    const isLatest = !keyword || /\b(last|latest|recent|most recent)\b/.test(lower);
    return {
      reply: isLatest
        ? 'Removing your most recent saved entry from this device.'
        : `Looking for the saved entry matching "${keyword}" to remove it.`,
      toolCalls: [
        {
          name: 'delete_entry',
          args: {
            target: isLatest ? 'latest' : 'by_keyword',
            keyword: isLatest ? undefined : keyword,
          },
        },
      ],
      usedFallback: true,
    };
  }

  if (
    /\b(list|show|read|what\s+did\s+i|tell\s+me)\b.*\b(recent|last|latest)\b.*\b(entries|memories|moments|logs|notes)\b|\brecent\s+(entries|memories|moments)\b/.test(
      lower,
    )
  ) {
    const countMatch = lower.match(/\b([1-5])\b/);
    const limit = countMatch ? Number(countMatch[1]) : 3;
    const reply =
      recentEntries.length > 0
        ? `Here are your latest ${Math.min(limit, recentEntries.length)} memories.`
        : 'You have not saved any memories yet.';
    return {
      reply,
      toolCalls: [{ name: 'list_recent_entries', args: { limit } }],
      usedFallback: true,
    };
  }

  if (
    /\b(go\s+to|open|show|switch\s+to|view)\b.*\b(quest\s*map|quests|map|passport|yearly\s*passport|family\s*setup|family\s*profile|profile|setup|capture)\b/.test(
      lower,
    )
  ) {
    let targetScreen: AppScreen = 'quests';
    if (/\bpassport\b/.test(lower)) targetScreen = 'passport';
    else if (/\b(profile|setup)\b/.test(lower)) targetScreen = 'profile';
    else if (/\bcapture\b/.test(lower)) targetScreen = 'capture';
    return {
      reply: `Opening ${targetScreen === 'quests' ? 'Quest Map' : targetScreen}.`,
      toolCalls: [{ name: 'navigate_to', args: { screen: targetScreen } }],
      usedFallback: true,
    };
  }

  if (/\b(save\s+it\s+as\s+is|save\s+as\s+is|looks\s+good|just\s+save|save\s+now|save\s+it|save\s+draft|save\s+entry|save\s+anyway|that'?s\s+all)\b/.test(lower)) {
    if (currentDraft) {
      const explicitStatus = /\bearly\s+bloomer\b/.test(lower)
        ? 'overridden'
        : /\bfamily\s+note\b/.test(lower)
          ? 'unverified_note'
          : undefined;
      return {
        reply: `Got it, saving your ${currentDraft.format} memory into ${baby}'s passport now.`,
        toolCalls: [
          {
            name: 'save_entry',
            args: explicitStatus ? { status: explicitStatus } : {},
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

  if (/\b(open|pick|choose|attach|add|find|grab|scan)\b.*\b(photo|photos|picture|pictures|image|images|gallery)\b/.test(lower)) {
    if (/\b(choose\s+manually|open\s+picker|browse\s+files)\b/.test(lower)) {
      return {
        reply: 'Opening your gallery. You can pick up to three photos or short videos.',
        toolCalls: [{ name: 'request_photo_picker', args: { reason: 'Parent asked to pick photos.' } }],
        usedFallback: true,
      };
    }
    const countMatch = lower.match(/\b([1-3]|two|three)\b/);
    const count =
      countMatch?.[1] === 'two'
        ? 2
        : countMatch?.[1] === 'three'
          ? 3
          : countMatch
            ? Number(countMatch[1])
            : 1;
    const pickLatest = /\b(latest|last|newest|recent)\b/.test(lower) || count >= 1;
    const queryMatch = lower.match(/\b(?:of|named|called|about)\s+([a-z0-9\s-]{2,30})$/i);
    const rawQuery = queryMatch?.[1]?.trim();
    const query =
      rawQuery && !/^(today|now|gallery|phone|device|latest|recent)$/i.test(rawQuery)
        ? rawQuery
        : undefined;

    return {
      reply: 'Scanning your connected gallery for that photo now.',
      toolCalls: [
        {
          name: 'scan_and_attach_gallery_photo',
          args: {
            pick_latest: pickLatest,
            count,
            query,
          },
        },
      ],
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

  const asksVoiceRecord =
    format === 'voice' &&
    (/\brecord\b/.test(lower) || cleaned.length < 18) &&
    !currentDraft?.audioBlob;

  if (asksVoiceRecord) {
    return {
      reply: `Starting your voice memory recording for ${baby} now. Say "stop recording" when you're done.`,
      toolCalls: [
        {
          name: 'request_voice_recorder',
          args: { reason: 'Parent requested a saved voice memory.', auto_start: true },
        },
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
  recentEntries: JournalEntry[] = [],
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
    const recentEntriesSummary = buildRecentEntriesSummary(recentEntries);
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
        recentEntriesSummary,
        languageCode: profile.languageCode || 'en-IN',
      }),
    });

    if (!res.ok) {
      return runLocalDialogueFallback(latestUserText, profile, currentDraft, recentEntries);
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
      const fnName = tc.function?.name as JayaToolName | undefined;
      if (!fnName || !ALLOWED_JAYA_TOOLS.has(fnName)) {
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
      return runLocalDialogueFallback(latestUserText, profile, currentDraft, recentEntries);
    }

    const replyText =
      rawContent.length > 0
        ? rawContent
        : parsedToolCalls.some((t) => t.name === 'create_entry')
          ? 'Got it, I updated your draft. Would you like to add a photo or save it?'
          : parsedToolCalls.some((t) => t.name === 'request_voice_recorder')
            ? 'Starting your voice memory recording now.'
            : 'Done.';

    return {
      reply: replyText,
      toolCalls: parsedToolCalls,
      usedFallback: false,
    };
  } catch {
    return runLocalDialogueFallback(latestUserText, profile, currentDraft, recentEntries);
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
