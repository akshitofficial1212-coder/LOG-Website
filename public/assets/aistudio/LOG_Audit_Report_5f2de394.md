# LOG — Independent Audit Report

Security, child-data privacy, AI risk, accessibility, performance, code quality and logging

---

Subject  LOG — Your Child’s Book (github.com/akshitofficial1212-coder/LOG-Website)  
Version  commit be2af7c, 25 December 2026 · 79 files · 23,375 lines  
Live link  poplano.ai.studio (healthy, Sarvam key configured)  
Prepared for  Akshit Pal  
Date  26 December 2026  
45 findings  5 High · 19 Medium · 13 Low · 8 controls that pass  
Verdict  a sound product with a thin security and consent layer around it

# Contents

1.  Executive summary  
2.  Scope, method and severity scale  
3.  Standards and references  
4.  Architecture and data flow  
5.  Findings by domain  
6.  Findings register (45 items)  
7.  What the project does well  
8.  Remediation order  
Appendix A — Measurements and commands  
Appendix B — Standards text quoted

# 1.  Executive summary

LOG is a voice-first child journal that runs almost entirely on the device. It talks to Sarvam through a small Express proxy that holds the API key, and it stores the family’s entries, photos and voice clips in IndexedDB. This report is a review of that design against the standards that apply to a product handling a child’s personal data in India: the DPDP Act 2023 (section 9, children), the OWASP Top 10 for LLM Applications 2025, WCAG 2.2 AA, and ordinary web-security practice.

The engineering is better than the average hackathon build: the key never reaches the browser, the tool allow-list is real, the delete path has a confirmation gate, all 43 automated checks pass, and the TypeScript code passes with strict mode switched on. The weaknesses are not in the model work. They sit in the layer around it — an unauthenticated proxy, no verifiable parental consent, a privacy notice that misdescribes what leaves the device, no logging at all on the server, and a 7.4 MB image payload on first load.

## Scorecard by domain

| Domain | Verdict | High | Med. | Low |
| --- | --- | --- | --- | --- |
| Security | Needs work | 2 | 2 | 2 |
| Privacy and child data | Needs work | 2 | 3 | 0 |
| AI-specific risk | Sound | 0 | 3 | 2 |
| Accessibility | Sound | 0 | 3 | 1 |
| Performance | Needs work | 1 | 1 | 2 |
| Code quality | Sound | 0 | 3 | 2 |
| Logging and audit trail | Needs work | 0 | 3 | 2 |
| Testing and CI | Needs work | 0 | 1 | 1 |
| Repository and supply chain | Sound | 0 | 0 | 1 |

## The five High findings

- SEC-01 — The Sarvam proxy is open to anyone. The origin allowlist is empty by default and there is no authentication; the only guard is 90 requests a minute per IP, held in memory.
- SEC-02 — Behind a hosting proxy the per-IP limit collapses. There is no trust proxy setting, so every visitor shares the proxy’s IP and one 90-a-minute bucket. A busy judge hour turns into 429s for everybody.
- PRIV-01 — No verifiable parental consent. The app collects a child’s name, date of birth, photos and voice with no consent step and no consent record, which is the first obligation in section 9(1) of the DPDP Act.
- PRIV-02 — The privacy notice misdescribes the data flow. It says audio is “discarded” and that data stays “strictly on this device”; audio, transcripts and the reply are sent to Sarvam on every turn.
- PERF-01 — 7.4 MB of images load eagerly on first paint, served from unhashed absolute paths with no dimensions and no lazy loading.

## The one-sentence version

> The product is good and the promise is honest in the README; the gap is that the app does not yet ask a parent’s permission, does not say clearly who sees the data, and does not log a single request. Those three cost a judge’s trust more than any missing feature.

# 2.  Scope, method and severity scale

## What was reviewed

- The repository at commit be2af7c (79 files, 23,375 lines of TypeScript, TSX, CSS and HTML): every file in src/, server.ts, scripts/, the config files and the docs.
- The live deployment at poplano.ai.studio — three GET checks: the page, /api/health, /api/sarvam/status; and a 404 probe on an unknown /api path.
- The published policies of the services the app depends on: Sarvam’s privacy policy and its data-retention documentation.
- The published standards: DPDP Act 2023, OWASP Top 10 for LLM Applications 2025, WCAG 2.2.

## What was done

| Step | What it covered |
| --- | --- |
| Static review | Read the server routes, the agent loop, the storage layer, the privacy modal and the components; traced every path by which data leaves the device. |
| Type check | npm run lint (tsc --noEmit) passes. Repeated with "strict": true added: 0 errors. |
| Tests | npm test: 18 logic checks + 25 server-route checks = 43, all pass. |
| Dependency audit | npm audit --omit=dev: 0 vulnerabilities. |
| Measurements | File sizes, line counts, grep counts for accessibility, logging, storage and security signals (Appendix A). |
| Live checks | GET /api/health → {"status":"ok"}; GET /api/sarvam/status → {"configured":true}; GET on a POST-only route → 404. |

## What was not done

- No authenticated penetration test and no attempt to spend the owner’s credits. The rate-limit and origin findings are read from the code, not fired at the live host.
- No calls to the paid Sarvam endpoints, so latency and model quality are not measured here.
- No screen-reader session and no browser automation: accessibility findings come from the markup, not from a VoiceOver or NVDA run.
- No load test and no production build: vite build ran out of memory in a 1.6 GB environment, so bundle size is unmeasured.

## Severity scale

| Level | Meaning |
| --- | --- |
| Critical | Exploitable now, or a legal obligation breached with no mitigation at all. |
| High | A realistic loss in normal use — money, personal data, or a judge’s trust. |
| Medium | A real weakness with a clear, bounded fix. |
| Low | Hygiene: worth doing, costs little, changes little on its own. |
| Pass | A control that is present and working; listed so the audit is not only a list of faults. |

# 3.  Standards and references

## DPDP Act 2023 — section 9, processing of personal data of children

A child is anyone under 18. The Act places three obligations on a data fiduciary that processes a child’s personal data:

| Clause | What it requires | Where LOG stands |
| --- | --- | --- |
| 9(1) | Verifiable consent of the parent or lawful guardian before processing | No consent step, no record — PRIV-01 |
| 9(2) | No processing likely to cause a detrimental effect on the child’s well-being | No behaviour to the contrary found |
| 9(3) | No tracking or behavioural monitoring of children, no targeted advertising | No analytics or trackers in the code — passes |

A journal about a child is personal data about that child, so section 9 applies to the entries, the date of birth, the photographs and the voice clips — not only to the account.

## OWASP Top 10 for LLM Applications 2025 — the entries that apply here

| Risk | In LOG |
| --- | --- |
| LLM01 Prompt injection | Entry text and photo filenames reach the prompt — AI-01 |
| LLM02 Sensitive information disclosure | The last 12 entries go to Sarvam on every turn — AI-03, PRIV-03 |
| LLM05 Improper output handling | Output rendered as text only, no HTML injection — passes |
| LLM06 Excessive agency | 11 tools; delete is confirm-gated, save is not — AI-02 |
| LLM07 System prompt leakage | Prompt holds the milestone catalogue; not sensitive — noted only |
| LLM08 Vector and embedding weakness | Embeddings are used for search over the user’s own entries only — low exposure |

## WCAG 2.2 AA — the criteria in play

- 3.1.1 Language of Page — the page language must be declared and correct.
- 2.4.3 Focus Order — keyboard focus must follow a meaningful sequence, and a dialog must move focus into it and back.
- 4.1.3 Status Messages — status changes must be announced without moving focus.
- 2.5.8 Target Size (Minimum), new in 2.2 — pointer targets at least 24 by 24 CSS pixels, or with enough spacing.

## Sarvam’s own data policy (the third party in the flow)

- Sarvam’s privacy policy states that content is used to train and improve models by default, unless the account opts out.
- Its data-retention documentation states that a workspace’s data is retained indefinitely until an owner sets a retention period; a zero-day retention option is offered for the model APIs.
- That means the default configuration of the Sarvam account is the privacy setting of LOG’s users. PRIV-04.

# 4.  Architecture and data flow

The privacy promise of LOG is that the journal stays on the phone. That is true for storage. It is not true for processing: five flows leave the device, and one of them carries the journal itself.

| Data | Where it goes | When | What the app tells the user |
| --- | --- | --- | --- |
| Microphone audio | Sarvam: Dictate, then saaras:v4 | Every spoken command | Modal: audio is used for transcription and “discarded” |
| Transcript of the utterance | Sarvam: 105B chat, then Bulbul for the reply | Every turn | Modal does not mention it |
| The last 12 saved entries, 140 characters each; draft text; child and parent names | Sarvam: 105B chat (buildRecentEntriesSummary) | Every turn | Not mentioned anywhere |
| Photo filenames and folder names | Sarvam: 105B chat (gallery tool query) | When a photo is picked | Not mentioned |
| Text to be translated | Sarvam: Mayura | When the spoken language differs from the profile language | Not mentioned |

Storage is local: IndexedDB holds entries, milestone progress, media blobs and the photo vault; localStorage holds the family profile (child name, date of birth, parent names), chat history and a theme override. There is no account, no server-side database and no analytics.

> The mismatch in the last column is finding PRIV-02. A judge who reads PrivacyTermsModal.tsx and then README.md finds two different descriptions of the same flow. The README is right; the modal is the one that needs a sentence.

# 5.  Findings by domain

## 5.1  Security

The proxy in server.ts is the whole attack surface: seven POST routes that spend the owner’s Sarvam credits, and a key that never reaches the browser. Input validation is careful — base64 is checked, audio is capped at 12 MB, languages are checked against a set of eleven, messages are rebuilt field by field and tool names are matched to a pattern. What is missing is a boundary.

- SEC-01 (High). API_ALLOWED_ORIGINS is empty by default and the check is skipped when it is empty, so any script can call /api/sarvam/*. There is no authentication of any kind. The 90-requests-a-minute limiter is per IP, in memory, and resets when the process restarts.
- SEC-02 (High). No app.set(“trust proxy”, 1). On a host that terminates TLS in front of the app (Render, Railway, Fly, nginx) req.ip is the proxy’s address, so every visitor shares one bucket and the limit becomes global.
- SEC-03 (Medium). Two security headers only (X-Content-Type-Options, Referrer-Policy). No Content-Security-Policy, no X-Frame-Options or frame-ancestors, no Permissions-Policy.
- SEC-04 (Medium). express.json({limit: “18mb”}) applies to every route, including the tiny chat request. A single route needs the big limit; none of the others do.
- SEC-05 (Low). The rate-limit map is cleared wholesale when it reaches 5,000 keys — one burst of addresses resets everybody’s bucket.
- SEC-06 (Low). Upstream error bodies are copied to the client (detail: textBody.slice(0, 300)). The key is not echoed, but upstream internals are.

What passes: the API key is read only from process.env on the server and no api-subscription-key appears anywhere in src/; npm audit reports 0 vulnerabilities; there is no cookie or session to forge, so no CSRF surface.

## 5.2  Privacy and child data

This is the domain with the largest gap between what the product is and what the paperwork says. LOG is, by design, a record of a child — name, birth date, first words, photographs, voice. Section 9 of the DPDP Act asks for verifiable parental consent before that is processed, and the app has no consent step at all.

- PRIV-01 (High). The sign-in screen collects the child’s name, date of birth and both caregivers’ names, and continues straight to the journal. There is no consent checkbox, no record of when consent was given, and no version of the notice that was agreed to.
- PRIV-02 (High). The privacy modal says the journal “stays strictly on this device”, that audio is “discarded” and that photos are “never sent to language models”. It never names Sarvam as the processor of the audio, the transcript and the reply — although the README does.
- PRIV-03 (Medium). Every chat turn sends a summary of the last 12 entries (140 characters each), the draft text, and the child’s and parents’ names to Sarvam. The model needs a little context; it does not need the journal.
- PRIV-04 (Medium). On the Sarvam account, training is on by default and workspace data is retained indefinitely until an owner sets a period. Zero-day retention is offered for the model APIs. Nothing in the repository or README says which setting the deployed key uses.
- PRIV-05 (Medium). The family profile (child name, date of birth, parent names) and the chat history are stored in plain localStorage under log_family_profile_v2 and log_chat_history_v1 — readable by any script on the origin and by anyone holding the unlocked device.

What passes: there is no analytics, no tag manager, no crash reporter and no cookie — which satisfies the no-tracking limb of section 9(3) — and the app offers both a full local delete (resetAllLocalData) and a JSON export.

## 5.3  AI-specific risk

The agent is well fenced for a hackathon build: eleven tools, an allow-list, a rejected call answered with an error result so the model can retry, a hard stop at eight steps, a confirmation gate on delete, and a guardrail that refuses to accept an age that does not match the milestone. The residual risk is mostly about what enters the prompt.

- AI-01 (Medium). Entry transcripts and photo filenames are user-controlled and enter the prompt unmarked. A line in an entry that reads like an instruction could steer the tool loop (LLM01, indirect injection). The allow-list limits the damage; the fix is a delimiter and a line in the system prompt that says content is data, not instructions.
- AI-02 (Medium). save_entry has no confirmation gate. The model can commit a memory on its own turn; delete_entry is correctly gated behind confirm:false then a spoken or tapped yes (LLM06, excessive agency).
- AI-03 (Medium). The journal content travels in every prompt (LLM02). Same fix as PRIV-03.
- AI-04 (Low). No injection or refusal case exists in the 43 checks. Three fixed cases would do.

What passes: model output is rendered as plain text (no dangerouslySetInnerHTML anywhere), the tool names are matched against a regex and an allow-list, and an invalid milestone id is dropped rather than trusted.

## 5.4  Accessibility

The markup is better than most: all 20 images carry alt text, icon buttons carry aria-label, five dialogs set role="dialog" aria-modal="true", reduced-motion is honoured in seven rules, and there are main and nav landmarks. The gaps are the ones that matter most for a voice product.

- A11Y-01 (Medium). <html lang="en"> is fixed, and nothing ever changes it. The app speaks and writes ten Indian languages; a screen reader will read Hindi or Tamil with English pronunciation rules (WCAG 3.1.1).
- A11Y-02 (Medium). Five aria-modal dialogs, zero .focus() calls, zero autoFocus: focus never moves into a dialog, is never trapped, and is never returned (WCAG 2.4.3).
- A11Y-03 (Medium). Jaya’s caption — the main output of the product — is not in a live region. The only aria-live in the app is on the toast banner (WCAG 4.1.3).
- A11Y-04 (Low). The Stop and Interrupt controls are px-2.5 py-1 with 11 px text, below the 24 × 24 CSS pixel minimum of WCAG 2.5.8 (AA, new in 2.2).

## 5.5  Performance

- PERF-01 (High). Nine images totalling 7.4 MB sit in src/assets/images and are loaded from absolute /src/assets/... paths that a custom Vite plugin copies verbatim. No content hash, no WebP, no width and height, no loading="lazy". The splash PNG alone is 1.0 MB; the sign-in PNG is 1.4 MB.
- PERF-02 (Medium). design/ (96 KB) and stitch_jy_voice_child_journal/ (3.2 MB) are committed mock-ups. They are dead weight in the clone and they make GitHub label the repository “HTML”.
- PERF-03 (Low). Four Google font families load from fonts.googleapis.com — a third-party request on first paint, and a font that a self-hosted build would not need.
- PERF-04 (Low). vite build aborted with an out-of-memory error in a 1.6 GB environment. Check the smallest CI runner you plan to use before you rely on it.

## 5.6  Code quality

- CODE-01 (Medium). useJayaVoiceEngine.ts is 3,354 lines; processUtterance alone spans 1,070 of them; 19 useEffect, 48 useRef, 23 useState live in one hook. It is the part of the codebase a reviewer cannot hold in their head.
- CODE-02 (Medium). tsconfig.json has no "strict". Turning it on produces 0 errors, so this is a one-line change that makes the word “type-checked” mean what the README says.
- CODE-03 (Medium). No error boundary anywhere: one render error blanks the app with no explanation.
- CODE-04 (Low). LogContext.tsx is 1,022 lines with 20-plus state values in one provider; every consumer re-renders on any change.
- CODE-05 (Low). No linter. lint is tsc --noEmit; no ESLint config exists.

What passes: zero any, zero @ts-ignore, zero console.log in src, and every failure lands in one typed place (sarvamError.ts) with a plain-language message.

## 5.7  Logging, observability and audit trail

This is the domain the product has not started. There is no log of anything, on either side.

- LOG-01 (Medium). server.ts writes one line at start-up and nothing else. No request log, no error log, no request id. When a judge’s call fails, the server records nothing about it; the only trace is in the browser.
- LOG-02 (Medium). There is no audit trail of what Jaya did. recentToolEventsRef holds the last few tool events in memory and dies on reload. For a journal about a child, a short local “what Jaya changed and when” list would be both a feature and the evidence a parent might want.
- LOG-03 (Medium). No record of consent. If a parent asks when they agreed to what, there is no answer to give.
- LOG-04 (Low). No retention rule: nothing in the app ever ages out old entries, photos or chat sessions.
- LOG-05 (Low). /api/health exists but nothing watches it.

What passes: the client keeps a ring buffer of the last ten Sarvam errors with scope, HTTP status, code and a plain message (sarvamError.ts), and can copy them for a bug report. That is a good pattern — it just has no server-side twin.

## 5.8  Testing and CI

- TEST-01 (Medium). The 43 checks cover pure functions and Express routes. Nothing exercises a React component, the 3,354-line engine, the microphone, the wake word or the tool loop; there is no end-to-end test and no CI workflow.
- TEST-02 (Low). No coverage measurement.

What passes: the server suite mounts the real Express app and stubs global fetch, so it tests the routes as written rather than a mock of them; the tests run in seconds.

## 5.9  Repository and supply chain

- REPO-01 (Low). No lockfile (bun.lock is 0 bytes, no package-lock.json), no LICENSE, one commit, package.json still named “react-example”, metadata.json still declaring MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API.

What passes: seven runtime dependencies, no transitive surprises, and npm audit reports 0 vulnerabilities today.

# 6.  Findings register

45 items: 5 High, 19 Medium, 13 Low and 8 controls that pass. Evidence points at the file, the line or the measured value.

## Security and privacy

| ID | Sev. | Finding | Evidence | Fix |
| --- | --- | --- | --- | --- |
| SEC-01 | High | The Sarvam proxy is open to anyone | API_ALLOWED_ORIGINS empty by default; no auth; 90/min per IP in memory | Default the allowlist to the deployed origin; add a per-day cap |
| SEC-02 | High | Per-IP limit collapses behind a host proxy | no app.set("trust proxy"); req.ip is the proxy address | app.set("trust proxy", 1) |
| SEC-03 | Med. | No CSP or security headers | only X-Content-Type-Options, Referrer-Policy | CSP, frame-ancestors, Permissions-Policy |
| SEC-04 | Med. | 18 MB JSON limit on every route | express.json({limit: "18mb"}) | 1 MB for JSON; keep the audio route separate |
| SEC-05 | Low | Rate-limit map clears at 5,000 keys | rateBuckets.clear() | Evict oldest entries instead |
| SEC-06 | Low | Upstream error text forwarded to the client | detail: textBody.slice(0, 300) | Keep the code, drop the detail in production |
| SEC-07 | Pass | Key never in the client; 0 vulnerable dependencies | no api-subscription-key in src; npm audit --omit=dev → 0 | — |
| PRIV-01 | High | No verifiable parental consent | SignInScreen collects child name, DOB, parent names; no consent step or record; DPDP s.9(1) | Consent step with a stored timestamp and policy version |
| PRIV-02 | High | Privacy notice misdescribes the data flow | modal says audio "discarded", data "strictly on this device"; Sarvam is never named | Rewrite three sentences; name Sarvam as the processor |
| PRIV-03 | Med. | The journal is sent on every chat turn | buildRecentEntriesSummary: last 12 entries × 140 chars + draft + names | Send only what the turn needs |
| PRIV-04 | Med. | Sarvam account defaults: training on, retention indefinite | Sarvam privacy policy and data-retention docs; 0-day retention offered for model APIs | Set retention to 0 days, opt out of training, say so in the README |
| PRIV-05 | Med. | Child name, DOB and parent names in plain localStorage | storage.ts: log_family_profile_v2, log_chat_history_v1 | Say so in the modal; offer clear-data; consider encryption |
| PRIV-06 | Pass | No analytics or trackers (DPDP s.9(3)) | 0 analytics, gtag, sentry, posthog in src | — |
| PRIV-07 | Pass | Delete-all and export exist | resetAllLocalData(), exportLogSummaryJson() | — |

## AI risk, accessibility and performance

| ID | Sev. | Finding | Evidence | Fix |
| --- | --- | --- | --- | --- |
| AI-01 | Med. | Indirect prompt injection through entry text and photo names | transcripts and filenames enter the prompt unmarked | Delimit untrusted content; state "data, not instructions" |
| AI-02 | Med. | save_entry has no confirmation gate | delete is confirm-gated; save is called by the model directly | Require a tap or spoken yes before save |
| AI-03 | Med. | Journal content travels in every prompt | same path as PRIV-03 | Minimise the context |
| AI-04 | Low | No injection or refusal tests | scripts/agent-smoke.ts has none | Add three fixed cases |
| AI-05 | Pass | Model output rendered as text only | no dangerouslySetInnerHTML in src | — |
| AI-06 | Low | System prompt holds the 18 milestone ids | JAYA_SYSTEM_PROMPT + create_entry description | Not sensitive; no change |
| A11Y-01 | Med. | html lang stays "en" in ten languages | index.html:2; no document.documentElement.lang | Set lang from profile.languageCode |
| A11Y-02 | Med. | Dialogs do not move or return focus | 5 aria-modal dialogs, 0 .focus(), 0 autoFocus | Focus the first control, trap, restore |
| A11Y-03 | Med. | Jaya’s caption is not a live region | only ToastBanner has aria-live | role="status" aria-live="polite" on the caption |
| A11Y-04 | Low | Some targets below 24 × 24 px | Stop / Interrupt: px-2.5 py-1, 11 px text | min-h-6 min-w-6 |
| A11Y-05 | Pass | Alt text, labels, landmarks, reduced motion | 20/20 images have alt; 7 reduced-motion rules; main and nav present | — |
| PERF-01 | High | 7.4 MB of images, unhashed and eager | src/assets/images, 9 files, 11 KB–1.4 MB; /src/assets paths via a Vite plugin | WebP <200 KB, imported through Vite, width/height, lazy |
| PERF-02 | Med. | 3.3 MB of dead Stitch exports in the repo | design/ 96 KB + stitch_jy_voice_child_journal/ 3.2 MB | Delete both |
| PERF-03 | Low | Four Google font families from a third party | index.html:30-33 | Self-host two, drop two |
| PERF-04 | Low | Production build needs more than 1.6 GB | vite build aborted out of memory | Check the smallest CI runner you plan to use |

## Code, logging, testing and repository

| ID | Sev. | Finding | Evidence | Fix |
| --- | --- | --- | --- | --- |
| CODE-01 | Med. | One hook is 3,354 lines with a 1,070-line callback | useJayaVoiceEngine.ts; 19 useEffect, 48 useRef, 23 useState | Split into speech controller, tool executor, draft reducer |
| CODE-02 | Med. | TypeScript strict mode is off | tsconfig.json; strict gives 0 errors | Add "strict": true |
| CODE-03 | Med. | No error boundary | no componentDidCatch in src | Wrap the app shell |
| CODE-04 | Low | One provider holds 20+ state values | LogContext.tsx, 1,022 lines | Split state from actions |
| CODE-05 | Low | No linter | no ESLint config; lint is tsc --noEmit | eslint + react-hooks plugin |
| CODE-06 | Pass | No any, no @ts-ignore, no console.log in src | grep counts: 0 / 0 / 0 | — |
| LOG-01 | Med. | The server writes no request or error log | one console.log at start-up; no request id | One structured line per request; never log the transcript |
| LOG-02 | Med. | No audit trail of what the agent did | recentToolEventsRef is in-memory only | Persist a local list of Jaya’s actions with timestamps |
| LOG-03 | Med. | No record of consent | ties to PRIV-01 | Store consentAt and the policy version |
| LOG-04 | Low | No retention rule for the local journal | nothing ages out entries, photos or chats | State a policy; offer delete-older-than |
| LOG-05 | Low | No uptime monitoring | /api/health exists but nothing watches it | A free uptime monitor on /api/health |
| LOG-06 | Pass | Every failure lands in one typed place with a plain message | sarvamError.ts ring buffer, last 10 | — |
| TEST-01 | Med. | No UI, engine or E2E tests; no CI | 43 checks are pure logic or Express routes | Playwright for three flows; a CI workflow |
| TEST-02 | Low | No coverage measurement | — | vitest --coverage |
| TEST-03 | Pass | 43 checks pass on a fresh clone; real Express app, mocked fetch | npm test | — |
| REPO-01 | Low | No lockfile, no LICENSE, one commit, scaffold leftovers | 0-byte bun.lock; "react-example"; GEMINI capability in metadata.json | Clean up; add LICENSE and a CI workflow |

# 7.  What the project does well

An audit that only lists faults is a bad audit. These controls are present, deliberate and worth keeping.

- The API key lives only on the server. No api-subscription-key anywhere in src/; the client only ever calls /api/sarvam/*.
- Input validation on every proxy route. Base64 checked, audio capped at 12 MB, language checked against eleven codes, tool names matched to a pattern, messages rebuilt field by field.
- A tool allow-list with a bounded loop. Eleven tools; unknown names and broken JSON are answered with an error result; the loop stops at eight steps.
- A confirmation gate on deletion. delete_entry must be called first with confirm:false, then with a spoken or tapped yes.
- A guardrail that argues with the user. An age that does not fit the milestone produces a question, not a silent save.
- Typed errors with plain-language messages. sarvamError.ts: scope, status, code and a sentence a parent can read.
- Local-first storage with delete and export. IndexedDB plus localStorage; resetAllLocalData and exportLogSummaryJson.
- No analytics or trackers. Nothing to satisfy the no-tracking limb of DPDP section 9(3).
- 43 automated checks that pass. 18 logic + 25 server-route, driving the real Express app with a stubbed fetch.
- Clean type hygiene. No any, no @ts-ignore, and strict mode already passes.
- Accessibility basics in place. Alt text on all 20 images, aria-labels on icon buttons, aria-modal dialogs, reduced motion.

# 8.  Remediation order

## The first hour — nothing here needs a design decision

| Order | Fix | Findings | Time |
| --- | --- | --- | --- |
| 1 | app.set("trust proxy", 1) and default API_ALLOWED_ORIGINS to the deployed origin | SEC-01, SEC-02 | 10 min |
| 2 | Add "strict": true to tsconfig.json | CODE-02 | 1 min |
| 3 | Rewrite the privacy modal: name Sarvam, correct the "discarded" line | PRIV-02 | 15 min |
| 4 | Add a consent checkbox to the sign-in form and store consentAt + version | PRIV-01, LOG-03 | 30 min |

## Before the submission

| Order | Fix | Findings | Time |
| --- | --- | --- | --- |
| 5 | Compress the nine images to WebP under 200 KB, import through Vite, add width, height, loading="lazy" | PERF-01 | 1 h |
| 6 | Delete design/ and stitch_jy_voice_child_journal/ | PERF-02 | 1 min |
| 7 | Set the Sarvam workspace to 0-day retention and opt out of training; write one line about it in the README | PRIV-04 | 10 min |
| 8 | Stop sending the last 12 entries on every turn — send only the current draft | PRIV-03, AI-03 | 1 h |
| 9 | Delimit untrusted text in the prompt; add the "data, not instructions" line | AI-01 | 1 h |
| 10 | Add role="status" aria-live="polite" to the caption; set document lang from the profile language | A11Y-01, A11Y-03 | 30 min |
| 11 | One structured log line per request on the server (method, path, status, ms, code — never the transcript) | LOG-01 | 30 min |
| 12 | Add an error boundary around the app shell | CODE-03 | 30 min |
| 13 | Clean the repository: LICENSE, package-lock.json, package name, metadata.json, CI workflow | REPO-01, TEST-01 | 1 h |

## If there is a spare day

- Split useJayaVoiceEngine.ts into a speech controller, a tool executor and a draft reducer (CODE-01).
- Persist an audit trail of Jaya’s actions: “saved entry at 14:02”, “deleted entry at 14:20” (LOG-02).
- Three Playwright flows: sign in with sample data, speak a line, save and see it on the map (TEST-01).
- Focus management in the five dialogs (A11Y-02).

# Appendix A — Measurements and commands

| Measure | Value | How it was taken |
| --- | --- | --- |
| Source files / lines | 79 files, 23,375 lines of TS, TSX, CSS and HTML | find + wc -l on the clone |
| useJayaVoiceEngine.ts | 3,354 lines; processUtterance spans 1,027–2,096 (1,070 lines) | wc -l, sed range |
| Hooks in that file | 19 useEffect, 48 useRef, 23 useState | grep -c |
| Largest components | QuestMapScreen 1,260 · CaptureScreen 1,158 · LogContext 1,022 · PassportSpreadsB 1,011 · PassportScreen 1,002 | wc -l |
| Images | 9 files, 7.4 MB (11 KB to 1.4 MB) | ls -l src/assets/images |
| Dead mock-ups | design/ 96 KB + stitch_jy_voice_child_journal/ 3.2 MB | du -sh |
| Automated checks | 43 (18 logic + 25 server routes), all pass | npm test |
| Type check | tsc --noEmit passes; with "strict": true, 0 errors | npm run lint; tsc -p tsconfig.strict.json |
| Dependency audit | 0 vulnerabilities | npm audit --omit=dev |
| Accessibility signals | 20/20 images have alt; 5 aria-modal dialogs; 1 aria-live (toast only); 0 .focus() calls; 0 autoFocus; 7 reduced-motion rules; html lang fixed to "en" | grep / regex over src |
| Logging | 1 console.log in server.ts (start-up); 0 request logs; no request id | grep console\. server.ts |
| Storage keys | log_family_profile_v2, log_chat_history_v1, log_theme_override_v1, log_capture_recommendations_cache_v3 | grep localStorage src/lib/storage.ts |
| Live checks | /api/health → {"status":"ok"} · /api/sarvam/status → {"configured":true} · GET on a POST-only route → 404 | HTTPS GET, 26 Dec 2026 |
| Repository | 1 commit (be2af7c); 22 MB; GitHub reports the language as HTML; no LICENSE; no CI | git log; GitHub API |

# Appendix B — Standards text quoted

## Digital Personal Data Protection Act, 2023 — section 9(1)

“The Data Fiduciary shall, before processing any personal data of a child or a person with disability who has a lawful guardian obtain verifiable consent of the parent of such child or the lawful guardian, as the case may be, in such manner as may be prescribed.”

“A child means an individual who has not completed the age of eighteen years.” (section 2(f))

## Digital Personal Data Protection Act, 2023 — section 9(3)

“A Data Fiduciary shall not undertake tracking or behavioural monitoring of children or targeted advertising directed at children.”

## WCAG 2.2 — success criterion 2.5.8, Target Size (Minimum), Level AA

“The size of the target for pointer inputs is at least 24 by 24 CSS pixels” — except for the five stated exceptions (spacing, equivalent, inline, user-agent control, essential). New in WCAG 2.2.

## OWASP Top 10 for LLM Applications 2025 — LLM06, Excessive Agency

“Excessive Agency is the vulnerability that enables damaging actions to be performed in response to unexpected, ambiguous or manipulated outputs from an LLM… The root cause of Excessive Agency is typically one or more of: excessive functionality; excessive permissions; excessive autonomy.”

## OWASP Top 10 for LLM Applications 2025 — LLM01, Prompt Injection

“Indirect prompt injections occur when an LLM accepts input from external sources… The content may contain data that, when interpreted by the model, alters the model’s behaviour in unintended or unexpected ways.”

## Sarvam — data policy (as published on 26 December 2026)

- “We use Your content (including inputs, uploads, prompts, or generated outputs) to train, fine-tune, and/or improve our AI models unless you explicitly opt-out through your account settings.”
- “Until an Owner sets a retention period, your workspace’s data is retained indefinitely. Nothing is deleted automatically until a period is configured.”
- “Zero data retention (No retention, 0 days) is supported for Model APIs.”

---

Prepared 26 December 2026. Every finding was checked against commit be2af7c of the repository or a live endpoint; where something is an estimate it is marked. This report is a technical review, not legal advice — for the DPDP obligations, take a lawyer’s view.
