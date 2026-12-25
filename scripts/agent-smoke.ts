/**
 * Smoke test for the logic that was changed in this pass. Run with:
 *   npx tsx scripts/agent-smoke.ts
 * It asserts behaviour, not types, so a regression fails loudly.
 */
import assert from 'node:assert/strict';
import {
  affirmativeStatusFromUtterance,
  isAffirmativeUtterance,
  isNegativeUtterance,
  mergeTranscriptSafely,
} from '../src/hooks/useJayaVoiceEngine';
import { repairJsonArguments } from '../src/lib/sarvam';
import { shouldCancelPendingPicker } from '../src/lib/galleryScanner';
import { evaluateMilestoneVerification, calculateAgeMonths } from '../src/lib/guardrails';
import { splitIntoSpeechChunks } from '../src/lib/voicePipeline';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`ok  ${name}`);
}

// --- F11: the model owns the transcript
check('merge: replace is the default, no heuristics', () => {
  assert.equal(mergeTranscriptSafely('He walked to the park today.', 'He ran.', undefined, 'he ran'), 'He ran.');
});
check('merge: append joins cleanly', () => {
  assert.equal(mergeTranscriptSafely('He walked.', 'It was 6pm.', 'append', 'also at 6pm'), 'He walked. It was 6pm.');
});
check('merge: empty incoming keeps the draft', () => {
  assert.equal(mergeTranscriptSafely('He walked.', '', 'replace', 'x'), 'He walked.');
});

// --- F6 / F14: a spoken yes must be understood in code
check('gate: yes -> overridden', () => {
  assert.equal(affirmativeStatusFromUtterance('yes'), 'overridden');
});
check('gate: family note -> unverified_note', () => {
  assert.equal(affirmativeStatusFromUtterance('save it as a family note'), 'unverified_note');
});
check('gate: a question is not a confirmation', () => {
  assert.equal(affirmativeStatusFromUtterance('what did I log yesterday?'), null);
});
check('delete: yes / no are recognised', () => {
  assert.equal(isAffirmativeUtterance('yes'), true);
  assert.equal(isNegativeUtterance('no'), true);
  assert.equal(isAffirmativeUtterance('what did I log yesterday?'), false);
});

// --- F7: one cheap JSON repair before a tool call is rejected
check('json repair: fenced block', () => {
  assert.deepEqual(repairJsonArguments('```json\n{"format":"text","transcript":"hi"}\n```'), {
    format: 'text',
    transcript: 'hi',
  });
});
check('json repair: truncated brace', () => {
  assert.deepEqual(repairJsonArguments('{"format":"text","transcript":"hi"'), {
    format: 'text',
    transcript: 'hi',
  });
});
check('json repair: trailing comma', () => {
  assert.deepEqual(repairJsonArguments('{"a":1,}'), { a: 1 });
});
check('json repair: garbage is refused', () => {
  assert.equal(repairJsonArguments('not json at all'), null);
});

// --- guardrail still fires on the absurd case and stays quiet otherwise
check('guardrail: first word at 2 months asks', () => {
  const issue = evaluateMilestoneVerification({
    text: 'He said his first word at 2 months',
    dob: '2024-01-01',
    atIso: '2024-03-05',
    progressMap: {},
  });
  assert.ok(issue && issue.kind === 'asr_disambiguation');
});
check('guardrail: a normal note at 12 months is quiet', () => {
  const issue = evaluateMilestoneVerification({
    text: 'Aarav took his first step at the park today',
    dob: '2024-01-01',
    atIso: '2025-01-05',
    progressMap: {},
  });
  assert.equal(issue, null);
});
check('age maths still sane', () => {
  const months = calculateAgeMonths('2024-01-01', '2025-01-05');
  assert.ok(months !== null && months > 11.5 && months < 12.5);
});

// --- F13: speech is chunked for a fast first sentence
check('speech chunks: long text splits', () => {
  const chunks = splitIntoSpeechChunks('First sentence here. ' + 'Another longer sentence. '.repeat(20));
  assert.ok(chunks.length > 1);
  assert.ok(chunks[0].length <= 140);
});

// --- Pass 3: guarded mobile file-picker focus/cancel rule
check('picker cancel: refuses while grace window is still running', () => {
  assert.equal(shouldCancelPendingPicker({ elapsedMs: 500, fileCount: 0, minWaitMs: 1200 }), false);
});
check('picker cancel: refuses when files are already on the input', () => {
  assert.equal(shouldCancelPendingPicker({ elapsedMs: 2500, fileCount: 1, minWaitMs: 1200 }), false);
});
check('picker cancel: allows when grace window elapsed and input is empty', () => {
  assert.equal(shouldCancelPendingPicker({ elapsedMs: 1200, fileCount: 0, minWaitMs: 1200 }), true);
});

console.log(`\n${passed} checks passed`);
