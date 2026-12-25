import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SARVAM_BASE_URL = 'https://api.sarvam.ai';

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/mpeg',
  'audio/ogg',
  'audio/aac',
]);

const ALLOWED_LANGUAGES = new Set([
  'en-IN',
  'hi-IN',
  'bn-IN',
  'gu-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'od-IN',
  'pa-IN',
  'ta-IN',
  'te-IN',
]);

const MAX_AUDIO_BYTES = 12 * 1024 * 1024;
const MAX_TTS_CHARS = 600;
const MAX_CHAT_MESSAGES = 16;

const JAYA_SYSTEM_PROMPT = `You are Jaya (ज्या / Jyā), a warm, concise voice assistant inside LOG, a parent's local child journal.
Rules:
- Honor the requested format ('text' or 'voice'). Never save a spoken command as a voice recording unless the user explicitly asks to record a voice memory.
- Ask only for essential missing details (1 short question). Let the user say "save it as is" anytime.
- Keep every spoken reply to 1–2 short sentences.
- If a parent mentions a milestone, include its matching milestone_id only if clear; never invent dates or ages.
- Use \`create_entry\` to create or update the draft journal entry.
- Use \`save_entry\` when the parent asks to save or confirm the active draft. Leave \`status\` omitted on normal saves; set \`status: "overridden"\` only if they confirm an Early Bloomer, or \`status: "unverified_note"\` for a Family Note.
- Use \`discard_draft\` when the parent asks to cancel, clear, or discard the active draft.
- Use \`delete_entry\` when the parent asks to delete a saved journal entry (latest or matching keyword).
- Use \`list_recent_entries\` when the parent asks what they recently logged or wants recent entries read back.
- Use \`navigate_to\` when the parent asks to switch screens ('quests', 'capture', 'passport', or 'profile').
- Use \`scan_and_attach_gallery_photo\` for hands-free photo attachment. Set \`pick_latest: true\` and omit \`query\` unless the parent explicitly names a subject/filename keyword.
- Use \`request_photo_picker\` only if the parent explicitly asks to browse/pick manually.
- Use \`request_camera\` to open the camera for a photo or video.
- Use \`request_voice_recorder\` with \`auto_start: true\` (paired with \`create_entry\` format='voice') when the parent asks to record a voice/audio memory.`;

const JAYA_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'create_entry',
      description: 'Create or update the draft journal entry with cleaned text and chosen format.',
      parameters: {
        type: 'object',
        properties: {
          format: { type: 'string', enum: ['text', 'voice'] },
          transcript: { type: 'string', description: 'Cleaned journal entry text.' },
          follow_up_needed: { type: 'boolean', description: 'True if one short clarifying question helps.' },
          milestone_id: {
            type: 'string',
            description: 'Optional matching quest ID across Acts I–X (e.g. q-2-1, q-3-2, q-6-1, q-7-1, q-8-2, q-9-1, q-10-2).',
          },
        },
        required: ['format', 'transcript', 'follow_up_needed'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'save_entry',
      description: 'Commit and save the current draft entry to the local journal.',
      parameters: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['verified', 'overridden', 'unverified_note'],
            description: 'Verification status override if parent explicitly confirms early bloomer or family note.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'discard_draft',
      description: 'Discard the current unsaved draft entry.',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_entry',
      description: 'Delete a previously saved entry (either the latest entry or one matching a keyword).',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', enum: ['latest', 'by_keyword'] },
          keyword: { type: 'string', description: 'Keyword to match when target is by_keyword.' },
        },
        required: ['target'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_recent_entries',
      description: 'Read back a brief summary of the parent’s most recent saved entries.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Number of recent entries to summarize (1 to 5).' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'navigate_to',
      description: 'Navigate to another screen in LOG.',
      parameters: {
        type: 'object',
        properties: {
          screen: { type: 'string', enum: ['quests', 'capture', 'passport', 'profile'] },
        },
        required: ['screen'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'scan_and_attach_gallery_photo',
      description: 'Hands-free scan of the connected gallery folder to attach the latest or matching photos (max 3).',
      parameters: {
        type: 'object',
        properties: {
          pick_latest: { type: 'boolean', description: 'True to pick the most recent photos.' },
          count: { type: 'number', description: 'How many photos to attach (1 to 3).' },
          query: { type: 'string', description: 'Optional filename/folder filter tokens.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'request_photo_picker',
      description: 'Open the parent device gallery picker manually (max 3 photos/videos enforced by app).',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string' },
        },
        required: ['reason'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'request_camera',
      description: 'Open the device camera to capture a photo or video.',
      parameters: {
        type: 'object',
        properties: {
          media_type: { type: 'string', enum: ['photo', 'video'] },
        },
        required: ['media_type'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'request_voice_recorder',
      description: 'Open and auto-start the voice memory recorder when the parent asks to record an audio memory.',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string' },
          auto_start: { type: 'boolean', description: 'Always set true for hands-free voice recording.' },
        },
        required: ['reason', 'auto_start'],
      },
    },
  },
];

function getApiKey(): string | null {
  const key = process.env.SARVAM_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

function normalizeMimeType(raw: unknown): string {
  if (typeof raw !== 'string') return 'audio/webm';
  const base = raw.split(';')[0]?.trim().toLowerCase() ?? 'audio/webm';
  return ALLOWED_AUDIO_MIME_TYPES.has(base) ? base : 'audio/webm';
}

function extensionForMime(mime: string): string {
  if (mime.includes('wav') || mime.includes('wave')) return 'wav';
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('mpeg')) return 'mp3';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('aac')) return 'aac';
  return 'webm';
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 15000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '18mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/sarvam/status', (_req: Request, res: Response) => {
    res.json({ configured: getApiKey() !== null });
  });

  app.post('/api/sarvam/speech-to-text', async (req: Request, res: Response) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'SARVAM_API_KEY_NOT_CONFIGURED' });
      return;
    }

    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
    if (!audioBase64) {
      res.status(400).json({ error: 'Missing audioBase64 payload' });
      return;
    }

    let audioBuffer: Buffer;
    try {
      audioBuffer = Buffer.from(audioBase64, 'base64');
    } catch {
      res.status(400).json({ error: 'Invalid base64 audio payload' });
      return;
    }

    if (audioBuffer.length === 0 || audioBuffer.length > MAX_AUDIO_BYTES) {
      res.status(400).json({ error: 'Audio payload size out of bounds' });
      return;
    }

    const mimeType = normalizeMimeType(req.body?.mimeType);
    const filename = `utterance.${extensionForMime(mimeType)}`;
    const languageCode =
      typeof req.body?.languageCode === 'string' && ALLOWED_LANGUAGES.has(req.body.languageCode)
        ? req.body.languageCode
        : 'unknown';

    const formData = new FormData();
    formData.append('model', 'saaras:v4');
    formData.append('mode', 'transcribe');
    if (languageCode !== 'unknown') {
      formData.append('language_code', languageCode);
    }
    const blob = new Blob([new Uint8Array(audioBuffer)], { type: mimeType });
    formData.append('file', blob, filename);

    try {
      const upstream = await fetchWithTimeout(`${SARVAM_BASE_URL}/speech-to-text`, {
        method: 'POST',
        headers: {
          'api-subscription-key': apiKey,
        },
        body: formData,
      });

      const textBody = await upstream.text();
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'SARVAM_STT_ERROR', detail: textBody.slice(0, 300) });
        return;
      }

      const data = JSON.parse(textBody) as { transcript?: string; language_code?: string };
      res.json({
        transcript: typeof data.transcript === 'string' ? data.transcript : '',
        language_code: data.language_code ?? null,
      });
    } catch {
      res.status(502).json({ error: 'SARVAM_STT_UNREACHABLE' });
    }
  });

  app.post('/api/sarvam/chat/completions', async (req: Request, res: Response) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'SARVAM_API_KEY_NOT_CONFIGURED' });
      return;
    }

    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const safeMessages = rawMessages
      .slice(-MAX_CHAT_MESSAGES)
      .filter(
        (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
          typeof m === 'object' &&
          m !== null &&
          ((m as { role?: unknown }).role === 'user' || (m as { role?: unknown }).role === 'assistant') &&
          typeof (m as { content?: unknown }).content === 'string',
      )
      .map((m: { role: 'user' | 'assistant'; content: string }) => ({
        role: m.role,
        content: m.content.slice(0, 1200),
      }));

    if (safeMessages.length === 0) {
      res.status(400).json({ error: 'No valid text messages provided' });
      return;
    }

    const languageCode =
      typeof req.body?.languageCode === 'string' && ALLOWED_LANGUAGES.has(req.body.languageCode)
        ? req.body.languageCode
        : 'en-IN';

    const languageNames: Record<string, string> = {
      'en-IN': 'English',
      'hi-IN': 'Hindi (हिन्दी)',
      'bn-IN': 'Bengali (বাংলা)',
      'gu-IN': 'Gujarati (ગુજરાતી)',
      'kn-IN': 'Kannada (ಕನ್ನಡ)',
      'ml-IN': 'Malayalam (മലയാളം)',
      'mr-IN': 'Marathi (मराठी)',
      'od-IN': 'Odia (ଓଡ଼ିଆ)',
      'pa-IN': 'Punjabi (ਪੰਜਾਬੀ)',
      'ta-IN': 'Tamil (தமிழ்)',
      'te-IN': 'Telugu (తెలుగు)',
    };
    const langName = languageNames[languageCode] || 'English';

    const parentName = typeof req.body?.parentName === 'string' ? req.body.parentName.slice(0, 60) : '';
    const childName = typeof req.body?.childName === 'string' ? req.body.childName.slice(0, 60) : '';
    const childAgeMonths =
      typeof req.body?.childAgeMonths === 'number' && Number.isFinite(req.body.childAgeMonths)
        ? Math.max(0, Math.min(264, Math.round(req.body.childAgeMonths * 10) / 10))
        : null;
    const childAgeDisplay =
      childAgeMonths === null
        ? ''
        : childAgeMonths >= 24
          ? `${Math.floor(childAgeMonths / 12)} years ${Math.floor(childAgeMonths % 12)} months (${childAgeMonths} months)`
          : `${childAgeMonths} months`;
    const currentDraftText =
      typeof req.body?.currentDraftText === 'string' ? req.body.currentDraftText.slice(0, 800) : '';
    const currentDraftFormat = req.body?.currentDraftFormat === 'voice' ? 'voice' : 'text';
    const recentEntriesSummary =
      typeof req.body?.recentEntriesSummary === 'string'
        ? req.body.recentEntriesSummary.trim().slice(0, 1200)
        : '';

    const contextParts = [
      parentName ? `Parent name: ${parentName}.` : '',
      childName ? `Child name: ${childName}.` : 'Child name: not set yet.',
      childAgeDisplay ? `Child age: about ${childAgeDisplay}.` : '',
      currentDraftText
        ? `Current draft (${currentDraftFormat}): "${currentDraftText}".`
        : 'No active draft yet.',
      recentEntriesSummary ? `Recent saved entries: ${recentEntriesSummary}` : 'No saved entries yet.',
      `IMPORTANT LANGUAGE RULE: You MUST reply entirely in ${langName} (${languageCode}). Never reply in English if an Indian language is selected.`,
    ].filter(Boolean);

    try {
      const upstream = await fetchWithTimeout(`${SARVAM_BASE_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'api-subscription-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'sarvam-105b',
          reasoning_effort: 'low',
          max_tokens: 1024,
          temperature: 0.4,
          messages: [
            { role: 'system', content: `${JAYA_SYSTEM_PROMPT}\nContext: ${contextParts.join(' ')}` },
            ...safeMessages,
          ],
          tools: JAYA_TOOLS,
          tool_choice: 'auto',
        }),
      });

      const textBody = await upstream.text();
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'SARVAM_LLM_ERROR', detail: textBody.slice(0, 300) });
        return;
      }

      const data = JSON.parse(textBody);
      res.json(data);
    } catch {
      res.status(502).json({ error: 'SARVAM_LLM_UNREACHABLE' });
    }
  });

  app.post('/api/sarvam/text-to-speech', async (req: Request, res: Response) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'SARVAM_API_KEY_NOT_CONFIGURED' });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Missing text input' });
      return;
    }

    const text = rawText.slice(0, MAX_TTS_CHARS);
    const targetLanguageCode =
      typeof req.body?.target_language_code === 'string' &&
      ALLOWED_LANGUAGES.has(req.body.target_language_code)
        ? req.body.target_language_code
        : 'en-IN';

    try {
      const upstream = await fetchWithTimeout(`${SARVAM_BASE_URL}/text-to-speech`, {
        method: 'POST',
        headers: {
          'api-subscription-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          target_language_code: targetLanguageCode,
          speaker: 'ritu',
          model: 'bulbul:v3',
          pace: 1.0,
          speech_sample_rate: 24000,
          output_audio_codec: 'wav',
        }),
      });

      const textBody = await upstream.text();
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'SARVAM_TTS_ERROR', detail: textBody.slice(0, 300) });
        return;
      }

      const data = JSON.parse(textBody) as { audios?: string[] };
      res.json({ audios: Array.isArray(data.audios) ? data.audios : [] });
    } catch {
      res.status(502).json({ error: 'SARVAM_TTS_UNREACHABLE' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`LOG server running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LOG server:', err);
  process.exit(1);
});
