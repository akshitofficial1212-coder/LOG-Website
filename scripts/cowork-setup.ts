/**
 * One-time Cowork (Indus) setup: creates the weekly-letter agent, saves a
 * version, deploys it, and prints the two ids to put in .env.
 *
 *   npm run cowork:setup
 *
 * Needs SARVAM_API_KEY in .env. Uses the Managed Agents REST API
 * (https://chat.sarvamclaw.sarvam.ai, override with COWORK_API_BASE).
 * The Gmail connector is added in Cowork itself: indus.sarvam.ai/indus → Agents.
 */
import 'dotenv/config';
import { COWORK_WEEKLY_LETTER_PROMPT } from '../src/lib/coworkPrompt';

const BASE = (process.env.COWORK_API_BASE || 'https://chat.sarvamclaw.sarvam.ai').replace(/\/$/, '');
const KEY = process.env.SARVAM_API_KEY?.trim();

if (!KEY) {
  console.error('SARVAM_API_KEY is not set. Add it to .env first.');
  process.exit(1);
}

const HEADERS: Record<string, string> = {
  Authorization: `Bearer ${KEY}`,
  'X-Panja-Origin': 'managed_agents',
  'Content-Type': 'application/json',
};

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: HEADERS });
  const text = await res.text();
  if (!res.ok) {
    console.error(`${init.method ?? 'GET'} ${path} failed (${res.status}): ${text.slice(0, 400)}`);
    process.exit(1);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

async function main(): Promise<void> {
  const agent = await call<{ id?: string }>('/v2/agents', {
    method: 'POST',
    body: JSON.stringify({
      name: 'LOG · weekly family letter',
      instructions: COWORK_WEEKLY_LETTER_PROMPT,
      settings: {
        version: 1,
        reasoning: 'low',
        temperature: 0.5,
        max_output_tokens: 1200,
        limits: { max_turns: 4, max_tool_calls_per_turn: 4, max_tokens_per_turn: 4000 },
        builtin_tools: {
          web_search: false,
          sandbox: false,
          code_mode: false,
          todo: false,
          schedules: false,
          clarify: false,
          subagents: false,
        },
      },
    }),
  });
  const agentId = agent.id;
  if (!agentId) {
    console.error('The agent was created but no id came back.');
    process.exit(1);
  }

  await call(`/v2/agents/${encodeURIComponent(agentId)}/versions`, {
    method: 'POST',
    body: JSON.stringify({ note: 'LOG weekly letter' }),
  });
  await call(`/v2/agents/${encodeURIComponent(agentId)}/deploy`, {
    method: 'POST',
    body: JSON.stringify({}),
  });

  const channels = await call<{ data?: Array<{ id?: string }> }>('/v1/channels?type=web');
  const channelId = channels.data?.[0]?.id ?? '';

  console.log('Cowork agent ready. Add these two lines to .env:\n');
  console.log(`COWORK_AGENT_ID=${agentId}`);
  console.log(`COWORK_CHANNEL_ID=${channelId}`);
  console.log(
    '\nThen open the agent in Cowork (indus.sarvam.ai/indus → Agents) and add the Gmail connector if you want it to email the letter.',
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
