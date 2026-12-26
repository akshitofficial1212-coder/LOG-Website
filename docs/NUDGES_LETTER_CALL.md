# Jaya's nudge, the Sunday letter, Jaya calls, Jaya's pen

Four small Sarvam jobs that sit around the two Family Circle features and make the whole
stack work **inside the app** — no export, no copy-paste, no dashboard.

| | What it is | Sarvam product | Route |
| --- | --- | --- | --- |
| **Jaya's nudge** | One personalised notification a day, shown in the app and as a phone notification | Token Factory (`glm5.3-flash`) | `POST /api/sarvam/nudge` |
| **Sunday letter** | The weekly family letter, written from this week's memories | Sarvam 105B | `POST /api/sarvam/weekly-letter` |
| **Jaya calls** | Jaya rings an elder with this week's question | Voice Agents (instant outbound call) | `POST /api/sarvam/voice-call` |
| **Jaya's pen** | Which model writes the page: 105B or an open-weight Token Factory model | Token Factory model list | `GET /api/sarvam/models` |

---

## 1. Jaya's nudge — one personalised notification a day

**The rules are local and deterministic** (`src/lib/nudges.ts`, `pickNudgeCandidate`). In
priority order, the first one that applies is today's nudge:

1. **A milestone window is open now** and not logged — *"Aarav is in the 'Cooing Concerts &
   Belly Laughs' window."*
2. **This week's family question has no voice yet** — the question itself is the body.
3. **Voices are in, the page is not woven** — *"2 voices are in. Weave this week's page."*
4. **A quiet week** — no memory for 4+ days.
5. **No Then & Now pair yet** — the elder question is the body.

Nothing is worth a nudge after that: `pickNudgeCandidate` returns `null`.

**The wording is AI.** The candidate's context goes to `POST /api/sarvam/nudge`, which calls
a cheap Token Factory model (`SARVAM_NUDGE_MODEL`, default `glm5.3-flash`) and returns
`{title, body}` — 7 words + one sentence, warm, never guilt, never medical advice. If the
call fails the local copy is used, so a nudge is never lost.

**Delivery.** The nudge card shows at the top of the Family tab. If the parent taps *Turn on
phone notifications*, the app asks for the browser Notification permission and raises
`new Notification(title, { body, tag: 'log-nudge' })` — **while the app is open** (LOG has
no push server, by design). Rules that keep it gentle:

- at most **one nudge a day** (`log_nudge_last_v1` in localStorage);
- **quiet hours** 21:00–08:00 — no phone notification at night;
- nothing fires until the parent opts in.

## 2. Sunday letter — the weekly letter, inside the app

`POST /api/sarvam/weekly-letter` takes this week's saved memories (date + text, max 12 ×
400 chars) and asks Sarvam 105B for a 120–180 word letter with a subject line: at most three
moments in date order, never inventing a date or a name, ending with one question the parent
might ask the child. It is the same brief as the Cowork weekly-letter agent
(`docs/COWORK_WEEKLY_LETTER.md`), without the export-and-paste step.

The letter is saved on the device (`log_weekly_letters_v1`), can be read aloud (Bulbul) and
shared. If Sarvam is unreachable, `localWeeklyLetter()` writes the week as it happened.

## 3. Jaya calls — Voice Agents, an outbound call to an elder

`POST /api/sarvam/voice-call` places an **instant outbound call** with Sarvam Voice Agents:

```text
POST https://apps.sarvam.ai/api/outbounds/v1/orgs/{org_id}/workspaces/{workspace_id}/outbounds
X-API-Key: <SARVAM_API_KEY>
{
  "app_config": { "app_id", "app_version",
                  "connection_config": { "connection_id", "agent_phone_number" } },
  "user_config": { "user_phone_number": "+91..." }
}
→ { "attempt_id": "..." }
```

The agent itself (its prompt: ask this week's question, listen, thank them) is configured
once in the Sarvam Voice Agents dashboard. The browser only sends a phone number — the org,
workspace, agent and connection ids stay on the server.

**Setup** (`.env`): `SARVAM_ORG_ID`, `SARVAM_WORKSPACE_ID`, `SARVAM_VOICE_APP_ID`,
`SARVAM_VOICE_APP_VERSION` (default 1), `SARVAM_VOICE_CONNECTION_ID`,
`SARVAM_VOICE_AGENT_NUMBER`. Without them the route answers
`503 VOICE_AGENT_NOT_CONFIGURED` with the exact list of missing variables, and the screen
shows that list.

In the Then & Now tab: pick the elder, type their number, *Call Ajji*. After the call, the
answer is typed or spoken into the same card as before.

## 4. Jaya's pen — the Token Factory model picker

`GET /api/sarvam/models` proxies `https://api.sarvam.ai/v2/models` (no key needed) and caches
it for an hour. The Family tab shows a select — **Jaya's pen** — with the serverless chat
models:

| Model id | Label | Note |
| --- | --- | --- |
| `sarvam-105b` | Sarvam 105B | default — best for Indian languages |
| `glm5.3-flash` | GLM-5.3 Flash | cheapest open-weight model |
| `gemma4` | Gemma 4 31B | fast, reasoning off by default |
| `deepseekv4.1-flash-1214` | DeepSeek V4.1 Flash | low-cost reasoning |
| `qwen38-27b` | Qwen 3.8 27B | mid-size reasoning |
| `glm5.3` | GLM-5.3 | strongest reasoning, priciest |

The choice is stored on the device (`log_jaya_pen_v1`) and sent as `model` with the weave
request. The server accepts only ids on the Token Factory list; anything else falls back to
Sarvam 105B.

---

## Tests

- `scripts/logic-tests.ts` — the `nudge:`, `letter:`, `pen:` and `notifications:` checks
  (12): priority order, quiet hours, one-per-day gate, week filtering, caps, JSON repair,
  the pen default, notifications unavailable in node.
- `scripts/server-smoke.ts` — 8 checks: nudge validation + the cheap model + a bad reply,
  the letter prompt and caps, voice-call 503 with the missing list, 400 on a bad number,
  the outbound request shape, the models proxy + cache, the `model` pick on family-page.

## Honest edges

- A browser notification only fires while the page is open — there is no push server in LOG.
- The Voice Agents call needs the dashboard ids in `.env`; until then the button explains
  exactly what is missing.
- The open-weight Token Factory models are not tuned for Indian languages the way Sarvam 105B
  is — the picker says so, and 105B stays the default.
