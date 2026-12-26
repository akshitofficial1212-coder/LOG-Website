# LOG — Your Child's Book

A parent's hands are full. The moment isn't.

**[Watch the demo video](https://drive.google.com/file/d/1DcOSka4pcEj_HkvLbSMacKzBNBR04jDF/view?usp=sharing)**

Aarav says his first word while you are washing a bottle. By the time you find your phone you are holding a baby, not a keyboard. Most parents start the year wanting to keep a proper baby book and fall behind by week two. So the notebook had to learn to listen.

Say it out loud — *"Hey Jaya, log that Aarav took his first step today at the park."* Jaya writes it down, files it under the right milestone, checks it makes sense for his age, and keeps it in a book that stays on your phone. Eleven Indian languages, one sentence at a time — plus a Sunday Cowork family letter so the weekly habit actually sticks.

## What happens in the next ten seconds

- **You speak.** *"Hey Jaya"* wakes her. Dictate turns the voice note into finished text — punctuation, and Aarav spelled the way your family spells it.
- **Jaya thinks.** Sarvam 105B reads the live context — open memory, saved entries, what you just did — and picks a tool: make a note, attach a photo, save it, find an old one.
- **It checks itself.** *"He said his first word at 2 months"* gets a gentle question back: did you mean 12 months, or save it as a Family Note? The windows come from CDC, AAP and ADA guidance. Every child grows at their own pace, so **Early Bloomer** and **Family Note** are always one tap away.
- **It lands somewhere.** The moment lights up Act III of the Quest Map, and the year gets a page in the Yearly Passport.

| Capture (Jaya) | Quest Map | Yearly Passport |
| --- | --- | --- |
| ![Capture screen](docs/screenshots/capture.jpg) | ![Quest map](docs/screenshots/quest-map.jpg) | ![Yearly passport](docs/screenshots/passport.jpg) |

## Sarvam is the pipeline, not a footnote

Every major step runs on Sarvam, with local fallbacks where it makes sense so a bad day at the API never loses a memory.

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

Cowork never reads `IndexedDB` on its own — the parent exports a JSON summary from chat history and hands it over. The API key never reaches the browser. `server.ts` is the only thing that talks to Sarvam: it validates, caps, rate-limits (90 calls a minute per IP), and answers with a real reason when something fails.

## What stays on your phone

Notes, photos (up to three per memory), voice clips and chats live in `IndexedDB` and `localStorage` on your device. What leaves it: the audio, the text and Jaya's reply — to Sarvam, to be transcribed, answered and spoken. The key stays on your server. No account, no feed, no cloud copy of your child's book.

## Run it

Node 20+, and a Sarvam API key.

```bash
npm install
cp .env.example .env        # add SARVAM_API_KEY
npm run lint                # tsc --noEmit
npm test                    # 26 agent + 40 logic + 32 server checks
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

**Install as an app:** host it on HTTPS, open it in Chrome, tap **Install app** next to the build stamp. It opens fullscreen with its own icon and keeps the microphone permission and the photo vault between launches. The service worker caches the shell; `/api/*` is never cached.

## The five questions

- **Does it work?** Yes, end to end: speak → transcript → tool call → draft → save → spoken reply → Quest Map → Passport. `npm test` drives the real Express app with a mocked Sarvam and walks a three-step tool loop. What I could not test here is a phone in my hand — the photo step needs one pick the first time, then the vault answers.
- **Sarvam depth.** Sarvam powers the whole loop: speech in, finished text, milestone matching, semantic search, translation, Document AI reading, the Token Factory agent, Bulbul voice out, plus Content Studio dubbing and a Cowork weekly letter agent. Take Sarvam out and there is no app — not a badge, the engine.
- **Usefulness.** It solves the thing that stops parents journaling: the moment happens when your hands are busy. Voice-first, eleven languages, no forms, and a passport you would actually show someone.
- **Originality.** A voice-first child journal is not new. An agent that edits your draft through tools, and a guardrail that argues with you about the age of a milestone, is. That dialog — *"Mirror Buddy or Mirror Moment?"* — is the part nobody else has.
- **Polish.** Type-checked, 98 automated checks, a production build under 500 kB, a build stamp on screen, every failure showing a plain reason instead of a shrug. `FIXES.md` records every bug found in review and what changed.

## Honest edges

- The gallery picker appears the first time; after that the vault answers hands-free.
- On a phone the photo step can ask for one tap — a browser cannot read a gallery silently.
- Background listening needs the tab open. A closed tab cannot hear.
- iOS Safari asks for the microphone each session.
- A hosted server is required in production: the key lives there, never in the client.

## The rest of the map

```text
src/hooks/useJayaVoiceEngine.ts   the agent loop: 8 steps, tools, the guardrail, barge-in
src/lib/sarvam.ts                 every Sarvam call, typed errors, JSON repair, voice source
src/lib/guardrails.ts             CDC / AAP / ADA age checks and the milestone matcher
src/lib/galleryScanner.ts         photo vault: folder → vault → this session
server.ts                         the only holder of the key: proxy, limits, prompt
```

[Demo video](https://drive.google.com/file/d/1DcOSka4pcEj_HkvLbSMacKzBNBR04jDF/view?usp=sharing) · 90-second demo shot list: [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) · Change log: [`FIXES.md`](FIXES.md)
