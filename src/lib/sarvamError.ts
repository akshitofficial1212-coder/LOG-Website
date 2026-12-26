/**
 * One place where every Sarvam failure lands, so the UI can show a real reason
 * instead of a single generic sentence. Keeps the last ten entries in memory
 * and broadcasts each new one as a window event.
 */
export type SarvamScope =
  | 'chat'
  | 'stt'
  | 'tts'
  | 'dictate'
  | 'decide'
  | 'embed'
  | 'translate'
  | 'doc'
  | 'dub'
  | 'family'
  | 'nudge'
  | 'letter'
  | 'voice';

export interface SarvamErrorEntry {
  scope: SarvamScope;
  status: number | null;
  code: string;
  detail: string;
  message: string;
  at: number;
  /** An optional helper call (Prism, embeddings, translate) - never shown as a banner. */
  optional?: boolean;
}

const MAX_ENTRIES = 10;
const entries: SarvamErrorEntry[] = [];

const SCOPE_LABEL: Record<SarvamScope, string> = {
  chat: 'Jaya (chat)',
  stt: 'speech to text',
  tts: 'speech voice',
  dictate: 'dictation',
  decide: 'milestone check',
  embed: 'memory search',
  translate: 'translation',
  doc: 'document scan',
  dub: 'clip dubbing',
  family: 'family page',
  nudge: 'Jaya’s nudge',
  letter: 'weekly letter',
  voice: 'Jaya call',
};

function plainMessage(scope: SarvamScope, status: number | null, code: string): string {
  const label = SCOPE_LABEL[scope];
  if (code === 'aborted') return '';
  if (status === null) return `Could not reach Sarvam for ${label}. Check your connection.`;
  if (status === 401 || status === 403) {
    return `Sarvam rejected the key on ${label} (${status}). Check SARVAM_API_KEY.`;
  }
  if (status === 429) return `Sarvam rate limit on ${label} (429). Try again in a moment.`;
  if (status === 400 || status === 422) {
    return `Sarvam refused the ${label} request (${status}). The request is malformed.`;
  }
  if (status >= 500) return `Sarvam had a problem on ${label} (${status}). Try again in a moment.`;
  return `Sarvam returned ${status} on ${label}.`;
}

export function reportSarvamError(
  scope: SarvamScope,
  status: number | null,
  code: string,
  detail = '',
  options: { optional?: boolean } = {},
): SarvamErrorEntry {
  const entry: SarvamErrorEntry = {
    scope,
    status,
    code,
    detail: detail.slice(0, 300),
    message: plainMessage(scope, status, code),
    at: Date.now(),
    ...(options.optional ? { optional: true } : {}),
  };
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) entries.shift();
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent<SarvamErrorEntry>('log-sarvam-error', { detail: entry }));
    } catch {
      // ignore
    }
  }
  return entry;
}

export function getRecentSarvamErrors(): SarvamErrorEntry[] {
  return [...entries];
}

export function clearSarvamErrors(): void {
  entries.length = 0;
}

export function formatSarvamErrorForClipboard(): string {
  return entries
    .map((e) => `[${new Date(e.at).toISOString()}] ${e.scope} ${e.status ?? 'network'} ${e.code} ${e.detail}`)
    .join('\n');
}
