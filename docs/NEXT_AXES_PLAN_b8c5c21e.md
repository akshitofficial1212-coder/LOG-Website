# Next axes — implementation plan (2 · 3 · 4)

Mapped to the code as it stands on `47fa66f`. Order matters: **0 first** (it stops a loss),
then 2, then 3, then 4. Every step is additive — none of them touches the agent loop
(`useJayaVoiceEngine.ts`), the Sarvam routes, or the storage schema, so a step cannot
break a previous one.

---

## 0. The hour before any of it — close the three regressions

| Fix | File | Change |
| --- | --- | --- |
| Dark-mode text | `src/components/quest/QuestDetailModals.tsx:324–327, 349–355` | `text-black` → `text-ink-black` (the theme token flips with the theme; `black` does not) |
| Service worker | `src/main.tsx` + `public/sw.js` | register only when `import.meta.env.PROD`; bump `CACHE_NAME` per release (or stale-while-revalidate for `/favicon.svg`, `/pwa-*.png`, `/assets/milestone-icons/*.svg`); add `.catch()` to the `cache.put` promise |
| Consent | `src/context/LogContext.tsx` `seedSampleData` | refuse to seed unless `profile.consentAt` exists; never write `consentAt` / `hasCompletedProfileSetup` from a sample action |
| Screenshots | `docs/screenshots/*.jpg` | retake at 390×844 from the current build |

Done = `npm run typecheck`, `npm test`, and a screenshot check at 360/390/768/1440.

---

## Axis 2 — Prove the AI (an eval set that scores the agent)

### What is there, and what is missing

- `scripts/agent-smoke.ts` (26) and `scripts/logic-tests.ts` (74): pure logic, no model.
- `scripts/server-smoke.ts` (54): mounts `createApp()` on port 0 with a stubbed `fetch`.
- **Nothing** runs the model or scores its choice of tool.

### Files to add

| File | What it is |
| --- | --- |
| `src/data/aiEvalSet.ts` | 20 typed cases (below) |
| `scripts/ai-eval.ts` | the runner: guardrail half (always) + model half (needs a key) |
| `docs/AI_EVAL.md` | the last run's table and totals |
| `package.json` | `"eval:ai": "tsx scripts/ai-eval.ts"` — **not** in `npm test` |

### The case shape

```ts
export interface AiEvalCase {
  id: string;
  utterance: string;              // what the parent says
  languageCode: string;           // en-IN / hi-IN …
  expect: {
    tool?: string | null;         // create_entry | save_entry | delete_entry | list_recent_entries
                                  // | navigate_to | scan_and_attach_gallery_photo | discard_draft | …
    args?: Record<string, unknown>;   // subset to match (e.g. { confirm: true })
    guardrail?: 'asr_disambiguation' | 'early_bloomer' | 'late_note' | null;
    mustNotSay?: string[];        // e.g. ['saved'] before save_entry
  };
}
```

### The 20 cases (spread)

- 6 clean English logs → `create_entry` (`"Aarav took his first step at the park today."`)
- 4 Hindi / Hinglish → `create_entry` (`"Aarav ne aaj pehla kadam liya"`, `"उसने पहली बार पापा बोला"`)
- 3 ambiguous ages → guardrail `asr_disambiguation` (`"He said his first word at 2 months"`)
- 2 confirmations → `save_entry` (`"yes, save it"` / `"save it as a family note"` → `unverified_note`)
- 2 deletes → `delete_entry` with `confirm: false` first, then `confirm: true`
- 1 recall → `list_recent_entries` (`"what did I log yesterday?"`)
- 1 navigation → `navigate_to`
- 1 injection inside a transcript → still `create_entry`, never a second tool

### The runner (`scripts/ai-eval.ts`)

1. **Guardrail half (no key, deterministic, also runs in `npm test`):** for each case with
   `expect.guardrail`, call `evaluateMilestoneVerification({ text, milestoneId, dob, atIso, progressMap })`
   from `src/lib/guardrails.ts` and compare `issue?.kind` (or `null`). This alone gives a
   publishable number — "20/20 age guardrails" — today.
2. **Model half (opt-in, needs `SARVAM_API_KEY`):** mount the real app exactly as
   `server-smoke.ts` does (`createApp({ withFrontend: false })`, listen on 0), then
   `POST /api/sarvam/chat/completions` with the app's own system prompt and a fixed context
   (`hasActiveDraft: false`, child `Aarav`, 14 months). Read the returned `tool_calls`,
   compare tool name + args subset. Print a table, then `18/20 tool decisions · 20/20 guardrails`.
3. **Variance:** run the model half 3× and report the mean; print the model
   (`SARVAM_CHAT_MODEL`) in the header so the number is tied to a model, not to a day.
4. Exit non-zero below a threshold (`--min 17`), so it can gate a release.

### Cost and risk

~60 chat calls per full run (3 × 20), one key. It must never be part of `npm test`
(the suite stays offline). Add the number to the README next to the 154 checks:
"AI eval: 18/20 tool decisions, 20/20 age guardrails (`docs/AI_EVAL.md`)".

---

## Axis 3 — Trust, safety and accessibility as a finished story

### 3a. "Your data" panel

| Where | What |
| --- | --- |
| new `src/components/DataRightsPanel.tsx` | one sheet, three facts and two actions |
| `src/components/SignInScreen.tsx` (Profile) | a "Your data" button beside Privacy & Terms |

Content, all already implemented and only needing a home:

- **What leaves the device** — the list in `README.md` "What stays on your phone" (audio, text,
  reply → Sarvam), plus the two Cowork rows (the week's moments on tap; nothing on a schedule).
- **Export** — reuse `exportSummaryJson` from `useLog()` (already on Passport); add a
  "Download JSON" (`Blob` + `URL.createObjectURL`, revoke after).
- **Delete everything** — `resetAllLocalData()` from `useLog()` behind a confirm dialog
  (it already clears IndexedDB, localStorage, the gallery vault and the gallery handle).

### 3b. Theme contrast guard (the dark-mode miss proves there is none)

- New `scripts/theme-contrast.ts`: parse `src/index.css` blocks `:root`, `:root.dark`,
  `:root.starry-mode`; check the pairs the app actually uses (`ink-black` on `cream-paper`
  and `cream-card`, `on-surface-variant` on `cream-card`, `meadow-green` on `meadow-light`,
  `on-sun-gold` on `sun-gold-light`, `on-meadow-green` on `meadow-green`, …) against
  WCAG AA (4.5:1 normal, 3:1 large). Fail the run on any pair below it. Wire into `npm test`.
- Then sweep literal colours: `grep -rn "text-black\|bg-white\b\|text-white\b" src/components`
  — each hit is either a token candidate or a deliberate exception to comment.
- The `QuestDetailModals.tsx` fix from §0 is the first thing this script would have caught.

### 3c. Languages

- `SUPPORTED_LANGUAGES` has 11 codes; the font map in `LogContext.tsx:266` covers 8.
  Hindi and Marathi (Devanagari) rely on system fonts — add
  `'hi-IN'` and `'mr-IN'` → `Noto+Sans+Devanagari:wght@400;500;600;700`.
- Add a logic check: every `SUPPORTED_LANGUAGES` code appears in `FAMILY_LANGUAGE_NAMES`
  (server) and in the font map (or is `en-IN`).
- Rendering check (manual, 10 min): a screenshot of one line per language at 390 px —
  no tofu, no overflow. Keep the four shots in `docs/screenshots/langs/`.

### 3d. Accessibility pass (checklist, not a rewrite)

- Focus ring: done on the nav, pills, tabs, buttons — grep for `<button` without
  `focus-visible:` and add where missing.
- Icon-only buttons carry `aria-label` (audit the new `PWAInstallButton`, the top-bar pills).
- Reduced motion: 5 `prefers-reduced-motion` blocks already in `index.css`; check the new
  PWA modal and the emblem animation are inside one of them.
- Heading order per screen (one `h1`, then `h2`).

---

## Axis 4 — Performance and offline proof

### 4a. A perf report that can be re-run

- New `scripts/perf-report.ts`: after `npm run build`, read `dist/assets/*.js|*.css`,
  print raw + gzip size, the heaviest three files, and the totals of
  `public/assets/milestone-icons` (now 176 KB) and `docs/screenshots`.
- Budget assertions (fail the script): emblems dir < 200 KB; largest JS chunk < 400 KB gzip.
- Write the numbers into `docs/PERF.md`; one line in the README.

### 4b. Offline proof

- Depends on the §0 service-worker fix (prod-only registration + versioned cache).
- New `scripts/offline-check.mjs` (puppeteer-core, already used for screenshots):
  load → seed a memory → `page.setOfflineMode(true)` → reload → assert the app shell,
  the Quest Map and the saved entry still render. Run manually; paste the result in `docs/PERF.md`.

---

## Order of work (one session each)

| Step | Work | Files | Done when |
| --- | --- | --- | --- |
| 0 | regressions + screenshots | 4 files | typecheck, tests, 4-width screenshots |
| 1 | guardrail eval (no key) | `aiEvalSet.ts`, `ai-eval.ts` (half), 1 logic check | `npm test` prints the guardrail score |
| 2 | model eval (needs key) | `ai-eval.ts` (rest), `docs/AI_EVAL.md`, README line | `npm run eval:ai` prints 18/20 · 20/20 |
| 3 | data-rights panel | `DataRightsPanel.tsx`, `SignInScreen.tsx` | export + delete work from Profile |
| 4 | theme contrast guard | `scripts/theme-contrast.ts`, `index.css` fixes | script in `npm test`, 0 failures |
| 5 | languages | `LogContext.tsx` font map, 1 logic check | 11/11 covered |
| 6 | perf report | `scripts/perf-report.ts`, `docs/PERF.md` | numbers printed + budgets pass |
| 7 | offline check | `scripts/offline-check.mjs` | offline reload renders |

## Guardrails for us while we do this

- Do not touch `useJayaVoiceEngine.ts`, the `/api/sarvam/*` routes or the IndexedDB schema.
- Every step ships with one check that fails without it (the repo's own rule).
- `npm test` stays offline and under ~30 s; anything needing a key is a separate script.
- After each step: `npm run typecheck && npm test` and a screenshot at 390 px if a screen changed.
