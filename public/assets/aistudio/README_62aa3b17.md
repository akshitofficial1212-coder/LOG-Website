# LOG — Your Child's Book

**A baby book that listens.** Say the moment out loud — Jaya writes it down, files it under the
right milestone, and the year becomes a keepsake passport that stays on your phone.

**Live app:** [log2026.ai.studio](https://log2026.ai.studio/) · no sign-in, it opens straight into setup
**Demo video:** [watch it here](https://drive.google.com/file/d/1_TrGoMB61UU4fnSH9MOK3VDA1PkPlGnZ/view?usp=drive_link)

**Track:** Family · **Resolution:** Keep a real record of my child's first years.

---

Aarav says his first word while you are washing a bottle. By the time you find your phone you are
holding a baby, not a keyboard. Most parents start the year wanting a proper baby book and fall
behind by week two. So the notebook had to learn to listen.

Say it out loud — *"Hey Jaya, log that Aarav took his first step today at the park."* Jaya writes it
down, files it under the right milestone, checks it makes sense for his age, and keeps it in a book
that never leaves your phone. Eleven Indian languages, one sentence at a time — plus a Sunday family
letter so the weekly habit actually sticks.

> *"He said his first word at 2 months"* → LOG checks CDC, AAP and ADA windows and asks: **did you
> mean 12 months, or save it as a Family Note?** Every child grows at their own pace, so
> **Early Bloomer** and **Family Note** are always one tap away.

## What happens in the next ten seconds

- **You speak.** *"Hey Jaya"* wakes her. Dictate turns the voice note into finished text —
  punctuation included, and Aarav spelled the way your family spells it.
- **Jaya thinks.** Sarvam 105B reads the live context — the open memory, saved entries, what you
  just did — and picks a tool: make a note, attach a photo, save it, find an old one.
- **It checks itself.** An age that does not add up gets a gentle question back, not a silent save.
  The windows come from CDC, AAP and ADA guidance.
- **It lands somewhere.** The moment lights up Act III of the Quest Map, and the year gets a page in
  the Yearly Passport.

| Capture (Jaya) | Quest Map | Yearly Passport |
| --- | --- | --- |
| ![Capture screen](docs/screenshots/capture.jpg) | ![Quest map](docs/screenshots/quest-map.jpg) | ![Yearly passport](docs/screenshots/passport.jpg) |

## Sarvam is the pipeline, not a footnote

Every major step runs on Sarvam, with a local fallback where it makes sense — a bad day at the API
never loses a memory.

| Step | Model / Product | Endpoint / Script | If it fails |
| --- | --- | --- | --- |
| Voice note → finished text | Dictate `dictate-v1` | `POST /v2/dictate` | `saaras:v4`, then the browser transcript |
| Which milestone is this | Sarvam Prism | `POST /v2/systemone` | the keyword matcher |
| Find a memory by meaning | EmbeddingGemma 2 | `POST /v2/embeddings` | literal search |
| Speak another language | Mayura | `POST /translate` | the words as spoken |
| The agent, with 11 tools | Sarvam 105B (Token Factory) | `POST /v2/chat/completions` | — |
| Jaya's voice | Bulbul v3 | `POST /text-to-speech` | the device voice, labelled |
| Read a card, PDF, or photo note | Document AI (Sarvam Vision) | `POST /api/sarvam/document-ai` | manual note |
| Dub a saved voice clip | Content Studio | `POST /api/sarvam/dub` (*Dub this clip* on saved clips) | original clip |
| Weekly family letter | Cowork | *Weekly letter* button on Passport ([guide](docs/COWORK_WEEKLY_LETTER.md)) | — |
| Call Jaya by phone | Voice Agents | `tel:` link in Family Profile when `JAYA_PHONE_NUMBER` is set | — |
| Family Page: one question, every voice, one woven page | Sarvam 105B + Dictate + Mayura + Bulbul | `POST /api/sarvam/family-page` (`kind: "weave"`) | `localWeave()` keeps every voice as spoken |
| Then & Now: two childhoods, one thread | Sarvam Prism (question pick) + 105B (`SARVAM_THREAD_MODEL` for Token Factory) | `POST /api/sarvam/family-page` (`kind: "thread"`) | `localThread()` + the milestone anchor |
| Family voice answer → text | Dictate `dictate-v1` | `POST /api/sarvam/dictate` | Saaras `saaras:v4`, then the text box |
| Old letter / diary page → the elder's memory | Document AI (Sarvam Vision) | `POST /api/sarvam/document-ai` | type or speak the memory |
| Jaya's nudge: one personalised notification a day | Token Factory (`glm5.3-flash`) | `POST /api/sarvam/nudge` | the local nudge copy in `src/lib/nudges.ts` |
| Sunday letter: the weekly family letter, written in-app | Sarvam 105B | `POST /api/sarvam/weekly-letter` | `localWeeklyLetter()` |
| Jaya calls an elder with the week's question | Voice Agents (instant outbound) | `POST /api/sarvam/voice-call` | type or speak the answer in Then & Now |
| Jaya's pen: which model writes the page | Token Factory model list | `GET /api/sarvam/models` → `POST /api/sarvam/family-page` (`model`) | Sarvam 105B |

Cowork never reads `IndexedDB` on its own — the parent exports a JSON summary from chat history and
hands it over. The API key never reaches the browser. `server.ts` is the only thing that talks to
Sarvam: it validates, caps, rate-limits (90 calls a minute per IP), and answers with a real reason
when something fails.

## What stays on your phone — and what leaves it

Notes, photos (up to three per memory), voice clips and chats live in `IndexedDB` and `localStorage`
on your device. No account, no feed, no cloud copy of the journal.

What is sent to Sarvam to get an answer: the audio of a voice note (to transcribe it), the text you
said, and a small context block — the parent's name, the child's first name and age, the open draft,
and the saved entry count — so Jaya can answer sensibly. Past memories are not sent automatically on
every turn (the client no longer sends a summary, and the server only forwards one on a recall
turn). Jaya's reply comes back as text and, when spoken, as audio.

What the server keeps: nothing. Its log line has the request id, route, status and duration — never
the text or the audio. Your key stays on the server; what Sarvam retains is governed by Sarvam's API
terms. **Your data** on the Profile screen shows the same list, with export and delete.

## Run it

Node 20+, and a Sarvam API key.

```bash
npm install
cp .env.example .env        # add SARVAM_API_KEY
npm run typecheck           # tsc --noEmit
npm run lint                # eslint src server.ts scripts
npm test                    # 26 agent + 81 logic + 54 server + 45 theme contrast checks
npm run eval:ai             # 20/20 offline age guardrails — deterministic, no key.
                            # The live 105B tool-decision eval is a separate run with SARVAM_API_KEY (docs/AI_EVAL.md)
npm run build && npm run perf:report  # bundle & asset budget report (docs/PERF.md)
npm run dev                 # http://localhost:3000
```

Production: `npm run build && npm start`.

| Variable | Default | What it does |
| --- | --- | --- |
| `SARVAM_API_KEY` | — | required; one key covers every model |
| `SARVAM_CHAT_ENDPOINT` | `/v2/chat/completions` | Token Factory OpenAI-compatible path (`/v1/chat/completions` still works) |
| `SARVAM_CHAT_MODEL` | `sarvam-105b` | `sarvam-105b-conversations` is tuned for voice agents |
| `JAYA_PHONE_NUMBER` | unset | optional Voice Agent number shown as a *Call Jaya* `tel:` link in Family Profile |
| `API_ALLOWED_ORIGINS` | unset | origins allowed to call the proxy |

No key yet? The app still runs on the browser's speech APIs and local text parsing.

## Honest edges

- The gallery picker appears the first time; after that the vault answers hands-free.
- On a phone the photo step can ask for one tap — a browser cannot read a gallery silently.
- Background listening needs the tab open. A closed tab cannot hear.
- iOS Safari asks for the microphone each session.
- A hosted server is required in production: the key lives there, never in the client.
- The age windows follow CDC's developmental milestones (cdc.gov/act-early/milestones) plus AAP/ADA
  guidance. CDC says its checklists are not a substitute for a validated developmental screen — LOG
  is a journal, not a screening tool. If something worries you, ask your paediatrician.
- The 4 moderate npm advisories are in the dev-only coverage tool (`c8` → `test-exclude` → `glob`
  → `minimatch`).

## Family Circle — the two features that bring the whole family in

One screen, the **Family** tab, two AI features, no group chat and no feed:

- **Family Page** — one question a week; every voice in the family answers (voice or text, in their
  own language); Jaya weaves the voices into one short page for the child's book.
- **Then & Now** — one question asked to the elders about their own childhood, set beside the
  child's own moment at the same age, with one sentence joining the two.

Around those two features sit four small Sarvam jobs that make the rest of the stack work inside the
app: **Jaya's nudge** (one personalised notification a day, written by a Token Factory model), the
**Sunday letter** (the weekly family letter written in-app by 105B, no export), **Jaya calls**
(Voice Agents place an outbound call to an elder), and **Jaya's pen** (the model picker: Sarvam 105B
or an open-weight Token Factory model). See [`docs/NUDGES_LETTER_CALL.md`](docs/NUDGES_LETTER_CALL.md).

Full write-up, the Sarvam map and the design rules: [`docs/FAMILY_CIRCLE.md`](docs/FAMILY_CIRCLE.md).
Why these two and the market evidence: [`docs/AI_FEATURES_RESEARCH.md`](docs/AI_FEATURES_RESEARCH.md).

## The rest of the map

```text
src/hooks/useJayaVoiceEngine.ts   the agent loop: 8 steps, tools, the guardrail, barge-in
src/lib/sarvam.ts                 every Sarvam call, typed errors, JSON repair, voice source
src/lib/guardrails.ts             CDC / AAP / ADA age checks and the milestone matcher
src/lib/galleryScanner.ts         photo vault: folder → vault → this session
src/lib/familyCircle.ts           Family Page / Then & Now logic (pure, deterministic)
src/lib/familyCircleStore.ts      family members, voices, pages and pairs on this device
src/data/familyQuestions.ts       the weekly question bank and the elder questions
src/lib/nudges.ts                 Jaya's nudge: rules, local copy, one-per-day gate
src/lib/weeklyLetter.ts           the Sunday letter: this week's moments → a letter
src/lib/notifications.ts          browser notification permission + one nudge
src/components/FamilyCircleScreen.tsx the Family tab: this week's page + Then & Now
server.ts                         the only holder of the key: proxy, limits, prompt
```

## Team

- **Akshit** — akshitofficial1212@gmail.com
- _add the rest of the team here: name — email_

---

[Live app](https://log2026.ai.studio/) · [Demo video](https://drive.google.com/file/d/1_TrGoMB61UU4fnSH9MOK3VDA1PkPlGnZ/view?usp=drive_link) · Demo shot list: [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) · Change log: [`FIXES.md`](FIXES.md)
