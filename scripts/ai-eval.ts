import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server';
import {
  AI_EVAL_AT_ISO,
  AI_EVAL_CASES,
  AI_EVAL_CHILD_DOB,
  type AiEvalCase,
} from '../src/data/aiEvalSet';
import { evaluateMilestoneVerification } from '../src/lib/guardrails';

interface GuardrailRow {
  id: string;
  expected: string;
  actual: string;
  pass: boolean;
}

interface ModelCallResult {
  id: string;
  toolNames: string[];
  firstArgs: Record<string, unknown>;
  reply: string;
  pass: boolean;
  reason?: string;
}

function parseArgs(argv: string[]) {
  const flags = {
    guardrailsOnly: argv.includes('--guardrails-only'),
    writeDoc: argv.includes('--write-doc'),
    min: 17,
    runs: 3,
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--min' && argv[i + 1]) {
      flags.min = Math.max(1, Number(argv[i + 1]) || 17);
    }
    if (argv[i] === '--runs' && argv[i + 1]) {
      flags.runs = Math.max(1, Math.min(5, Number(argv[i + 1]) || 3));
    }
  }
  return flags;
}

function matchesArgSubset(
  actual: Record<string, unknown>,
  expected: Record<string, unknown>,
): boolean {
  for (const [k, v] of Object.entries(expected)) {
    if (actual[k] !== v) return false;
  }
  return true;
}

export function runGuardrailEval(): { passed: number; total: number; rows: GuardrailRow[] } {
  const rows: GuardrailRow[] = [];
  for (const c of AI_EVAL_CASES) {
    if (c.expect.guardrail === undefined) continue;
    const issue = evaluateMilestoneVerification({
      text: c.utterance,
      dob: AI_EVAL_CHILD_DOB,
      atIso: AI_EVAL_AT_ISO,
      progressMap: {},
    });
    const actual = issue?.kind ?? null;
    const expected = c.expect.guardrail ?? null;
    rows.push({
      id: c.id,
      expected: String(expected),
      actual: String(actual),
      pass: actual === expected,
    });
  }
  return {
    passed: rows.filter((r) => r.pass).length,
    total: rows.length,
    rows,
  };
}

async function evaluateModelCase(
  baseUrl: string,
  c: AiEvalCase,
): Promise<ModelCallResult> {
  const messages = [
    ...(c.context?.messages ?? []),
    { role: 'user' as const, content: c.utterance },
  ];

  const hasActiveDraft = Boolean(c.context?.hasActiveDraft);
  const res = await fetch(`${baseUrl}/api/sarvam/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages,
      parentName: 'Priya',
      childName: 'Aarav',
      childAgeMonths: 14,
      currentDraftText: c.context?.currentDraftText ?? '',
      currentDraftFormat: 'text',
      currentDraftMediaCount: 0,
      currentDraftHasAudio: false,
      savedEntriesCount: c.context?.savedEntriesCount ?? 0,
      languageCode: c.languageCode,
      conversationState: {
        conversationMode: hasActiveDraft ? 'continuation' : 'fresh_greeting',
        hasActiveDraft,
        lastAssistantAction: c.context?.lastAssistantAction ?? 'none',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return {
      id: c.id,
      toolNames: [],
      firstArgs: {},
      reply: '',
      pass: false,
      reason: `HTTP ${res.status}: ${errText.slice(0, 80)}`,
    };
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

  const msg = data.choices?.[0]?.message;
  const reply = typeof msg?.content === 'string' ? msg.content : '';
  const calls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
  const toolNames = calls
    .map((tc) => tc.function?.name)
    .filter((n): n is string => typeof n === 'string');

  let firstArgs: Record<string, unknown> = {};
  if (calls[0]?.function?.arguments) {
    try {
      const parsed = JSON.parse(calls[0].function.arguments);
      if (parsed && typeof parsed === 'object') {
        firstArgs = parsed as Record<string, unknown>;
      }
    } catch {
      // keep empty args
    }
  }

  let pass = true;
  let reason: string | undefined;

  if (c.expect.tool) {
    const idx = toolNames.indexOf(c.expect.tool);
    if (idx < 0) {
      pass = false;
      reason = `expected tool ${c.expect.tool}, got [${toolNames.join(', ')}]`;
    } else if (c.expect.args) {
      let argsToCheck = firstArgs;
      if (idx > 0 && calls[idx]?.function?.arguments) {
        try {
          argsToCheck = JSON.parse(calls[idx].function!.arguments!) as Record<string, unknown>;
        } catch {
          argsToCheck = {};
        }
      }
      if (!matchesArgSubset(argsToCheck, c.expect.args)) {
        pass = false;
        reason = `args mismatch: got ${JSON.stringify(argsToCheck)}`;
      }
    }
  }

  if (pass && c.expect.forbiddenTools) {
    const hit = toolNames.find((t) => c.expect.forbiddenTools!.includes(t));
    if (hit) {
      pass = false;
      reason = `forbidden tool called: ${hit}`;
    }
  }

  if (pass && c.expect.mustNotSay && reply) {
    const lowerReply = reply.toLowerCase();
    const banned = c.expect.mustNotSay.find((phrase) => lowerReply.includes(phrase.toLowerCase()));
    if (banned) {
      pass = false;
      reason = `reply contained banned phrase "${banned}"`;
    }
  }

  return { id: c.id, toolNames, firstArgs, reply, pass, reason };
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const modelName = process.env.SARVAM_CHAT_MODEL || 'sarvam-105b';
  const guardrailResult = runGuardrailEval();

  console.log(`AI Eval (${modelName})`);
  console.log(`Guardrails: ${guardrailResult.passed}/${guardrailResult.total}`);
  for (const row of guardrailResult.rows) {
    if (!row.pass) {
      console.log(`  FAIL ${row.id}: expected ${row.expected}, got ${row.actual}`);
    }
  }

  const apiKey = process.env.SARVAM_API_KEY?.trim() || '';
  if (flags.guardrailsOnly || !apiKey) {
    if (!apiKey && !flags.guardrailsOnly) {
      console.log('Model half skipped: SARVAM_API_KEY is not set.');
    }
    if (guardrailResult.passed < guardrailResult.total) {
      process.exit(1);
    }
    return;
  }

  const app = await createApp({ withFrontend: false });
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const runScores: number[] = [];
    let lastRunRows: ModelCallResult[] = [];

    for (let r = 0; r < flags.runs; r += 1) {
      const results: ModelCallResult[] = [];
      for (const c of AI_EVAL_CASES) {
        const res = await evaluateModelCase(baseUrl, c);
        results.push(res);
      }
      const passedCount = results.filter((x) => x.pass).length;
      runScores.push(passedCount);
      lastRunRows = results;
      console.log(`Run ${r + 1}/${flags.runs}: ${passedCount}/${AI_EVAL_CASES.length}`);
    }

    const meanScore =
      Math.round((runScores.reduce((sum, n) => sum + n, 0) / runScores.length) * 10) / 10;

    console.log('');
    console.log('| Case | Category | Expected | Actual | Result |');
    console.log('| --- | --- | --- | --- | --- |');
    for (let i = 0; i < AI_EVAL_CASES.length; i += 1) {
      const c = AI_EVAL_CASES[i];
      const r = lastRunRows[i];
      const expectedLabel = c.expect.tool ?? c.expect.guardrail ?? '—';
      const actualLabel = r.toolNames.join(', ') || 'none';
      console.log(
        `| ${c.id} | ${c.category} | ${expectedLabel} | ${actualLabel} | ${r.pass ? 'PASS' : `FAIL (${r.reason})`} |`,
      );
    }

    console.log(
      `\n${meanScore}/${AI_EVAL_CASES.length} tool decisions · ${guardrailResult.passed}/${guardrailResult.total} guardrails`,
    );

    if (flags.writeDoc) {
      const docLines = [
        '# AI Evaluation Report',
        '',
        `Model: \`${modelName}\` · Runs: ${flags.runs} · Date: ${new Date().toISOString().slice(0, 10)}`,
        '',
        `**Summary:** ${meanScore}/${AI_EVAL_CASES.length} tool decisions (mean of ${flags.runs} runs: ${runScores.join(', ')}) · ${guardrailResult.passed}/${guardrailResult.total} deterministic age guardrails`,
        '',
        '| Case | Category | Expected | Last Run Tools | Status |',
        '| --- | --- | --- | --- | --- |',
        ...AI_EVAL_CASES.map((c, i) => {
          const r = lastRunRows[i];
          const expectedLabel = c.expect.tool ?? c.expect.guardrail ?? '—';
          const actualLabel = r.toolNames.join(', ') || 'none';
          return `| ${c.id} | ${c.category} | ${expectedLabel} | ${actualLabel} | ${r.pass ? 'PASS' : `FAIL (${r.reason})`} |`;
        }),
        '',
      ];
      await fs.writeFile(path.join(process.cwd(), 'docs/AI_EVAL.md'), docLines.join('\n'), 'utf8');
    }

    if (meanScore < flags.min || guardrailResult.passed < guardrailResult.total) {
      process.exit(1);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const isMain = process.argv[1]?.endsWith('ai-eval.ts') || process.argv[1]?.endsWith('ai-eval.js');
if (isMain) {
  void main();
}
