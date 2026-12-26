const DELIMITER_RE = /<<<\s*(?:END_)?DATA\s*>>>/gi;

/**
 * Strips prompt-boundary markers from untrusted user text so stored notes,
 * drafts, or photo filenames cannot break out of quoted data blocks.
 */
export function sanitizeUntrustedSnippet(text: string, maxLen = 4000): string {
  return String(text ?? '')
    .replace(DELIMITER_RE, '')
    .replace(/[\r\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const SAVE_NEGATION_RE =
  /\b(?:don'?t|do not|never|not yet|wait|hold on|stop|cancel|no need to|mat|nahi|nahin)\b[^.?!]{0,24}\b(?:save|keep|store|log|commit)\b|\b(?:save|keep|store)\b[^.?!]{0,12}\b(?:mat|nahi|nahin|not)\b|(?:मत|नहीं)\s*(?:सेव|सहेज|रख)/i;

const EXPLICIT_SAVE_RE =
  /\b(?:save\s+(?:it|this|that|now|the\s+(?:memory|note|moment|entry|draft))?|save\s+please|please\s+save|keep\s+(?:it|this|that)|store\s+(?:it|this|that)|add\s+(?:it|this|that)\s+to\s+(?:the\s+)?(?:book|journal|passport)|log\s+and\s+save|commit\s+(?:it|this))\b|^\s*save\s*[.!]?\s*$|सेव\s*कर|सहेज|याद\s*रख|சேமி|సేవ్|ಸೇವ್|സേവ്|सेव्ह|સેવ|ਸੇਵ|ସେଭ୍/i;

const AFFIRMATIVE_REPLY_RE =
  /^\s*(?:(?:yes|yeah|yep|yup|sure|ok|okay|please|go ahead|do it|save it|confirm|fine|alright|haan|han|ha|ji|theek hai|thik hai)\b|(?:हाँ|हां|जी|ठीक है|अच्छा)(?:\s|$|[.,!।]))/i;

const NEGATIVE_REPLY_RE =
  /^\s*(?:(?:no|nope|nah|wait|not yet|don'?t|cancel|stop|never|no thanks|nahi|nahin|mat)\b|(?:नहीं|नही|मत|रुक)(?:\s|$|[.,!।]))/i;

/**
 * Smart save gate:
 * - Returns true when the parent explicitly asks to save (and does not negate it).
 * - Returns true when Jaya just asked for save/verification confirmation and the
 *   parent replies affirmatively.
 * - Returns false for inferred saves (e.g., model decides to call save_entry right
 *   after hearing a story without the parent asking to save).
 */
export function hasExplicitSaveIntent(
  utterance: string,
  lastAssistantAction: string,
): boolean {
  const clean = utterance.trim();
  if (!clean) return false;
  if (SAVE_NEGATION_RE.test(clean)) return false;
  if (EXPLICIT_SAVE_RE.test(clean)) return true;

  if (
    lastAssistantAction === 'asked_save_confirmation' ||
    lastAssistantAction === 'asked_verification_confirmation' ||
    lastAssistantAction === 'asked_early_bloomer'
  ) {
    if (NEGATIVE_REPLY_RE.test(clean)) return false;
    return AFFIRMATIVE_REPLY_RE.test(clean);
  }

  return false;
}
