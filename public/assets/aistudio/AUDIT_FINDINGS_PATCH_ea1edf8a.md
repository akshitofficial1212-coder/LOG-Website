# Audit findings — what was confirmed, what was fixed, what needs the owner

**Repo:** `LOG-Website` @ `14f7fab` (after `3b2d7f0`)
**Patch:** `fix-audit-findings.patch` — applies cleanly to `14f7fab`
**Verified here:** `npm run typecheck` clean · `npm test` → 26 agent + 77 logic + 54 server + theme
contrast (45 pairs, 3 themes) · patch `git apply --check` passes on a fresh clone.

---

## 1. The Act 1 milestone bug — CONFIRMED, fixed

**The finding was right.** `MILESTONE_ACTS` lists Act 1 (0–3 months) but `MILESTONE_CATALOG` began
at `q-2-1` (Act 2, 3–4 months). `getStartingQuestIndex(0)` → `0 <= 4 + 2` → index 0 → a newborn was
put on the "Cooing Concerts" 3–4-month quest.

**Fix (`src/data/milestones.ts`):** added the missing Act 1 quest as the first catalog entry:

- `id: 'q-1-1'`, `actNumber: 1`, `code: '1.1'`, title **"First Smile, Coos & Tummy Time"**
- `avgWindowMonths: [1.5, 3.0]`, `plausibleWindowMonths: [0.5, 4.5]`, label "1.5–3 Months"
- content grounded in the CDC 2-month checkpoints: smiles at people, coos, turns toward sounds,
  lifts head on tummy time (the source is named in the guardrail note and the reward fact)
- three side quests (`sq-1-1-a/b/c`), keywords: `first smile`, `social smile`, `smiled at me`,
  `smiled back`, `tummy time`, `lifts head`, `head lift`, `coos`, `coo`, `turns to my voice`,
  plus Hindi keywords.

Also: `MilestoneMedallionIcon.tsx` maps `q-1-1` → `03_cooing_voice.svg` (so it no longer hits the
dev fallback), and **two new logic checks** pin the behaviour:

```ts
check('catalog: every act has at least one quest, and a newborn starts in Act 1', () => {
  for (const act of MILESTONE_ACTS) {
    assert.ok(MILESTONE_CATALOG.some((m) => m.actNumber === act.number), …);
  }
  assert.equal(MILESTONE_CATALOG[0].actNumber, 1);
  assert.equal(getStartingQuestIndex(0), 0);
  assert.equal(getActiveQuestForChild(0, {}).id, 'q-1-1');
  assert.equal(getActiveQuestForChild(2, {}).id, 'q-1-1');
});
```

Updated expectations: catalog length 18 → **19**; `matchMilestoneFromText('her first smile today', 2)`
→ `q-1-1` (and at 4 months it still resolves to `q-2-1`). The nudge test at 3.5 months still lands
on `q-2-1` — the Act 1 window does not cover 3.5.

---

## 2. CI did not run typecheck or build — CONFIRMED, fixed

`.github/workflows/ci.yml` ran `lint`, `test`, `knocker` only. Now:

```yaml
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm test
      - run: npm run build
      - run: npm run knocker
```

Both documented commands now gate every push, and `build` also catches the Tailwind/vite breakages
the tests cannot see.

---

## 3. The privacy statement was understated — CONFIRMED, wording fixed

The README said "the audio, the text and Jaya's reply" leave the device. In fact the chat route
also sends a context block (`server.ts` → `contextParts`): parent name, child name, child age,
the open draft, and a summary of recent entries.

**Fixed in README** — the section is now "What stays on your phone — and what leaves it" and lists
the context block explicitly, plus two verifiable facts:

- the server's log line holds only `requestId`, `method`, `path`, `status`, `durationMs`,
  `errorCode` — **never the text or the audio** (checked in `server.ts`);
- "Your data" on the Profile screen shows the same list with export and delete (already shipped).

It also says plainly: what Sarvam retains is governed by Sarvam's API terms.

---

## 4. "20/20" read as a model score — CONFIRMED ambiguity, wording fixed

The 20/20 is the deterministic offline guardrail set (`runGuardrailEval()` in `scripts/ai-eval.ts`);
the live 105B tool-decision eval is a separate run that needs `SARVAM_API_KEY`. The README line now
says exactly that:

```
npm run eval:ai             # 20/20 offline age guardrails — deterministic, no key.
                            # The live 105B tool-decision eval is a separate run with SARVAM_API_KEY (docs/AI_EVAL.md)
```

and the test count line is now 26 + 77 + 54 + theme contrast.

---

## 5. Milestone sourcing / "not a screening tool" — added

`Honest edges` now carries the source and the limit:

> The age windows follow CDC's developmental milestones (cdc.gov/act-early/milestones) plus AAP/ADA
> guidance. CDC says its checklists are not a substitute for a validated developmental screen — LOG
> is a journal, not a screening tool. If something worries you, ask your paediatrician.

---

## 6. What is not a code fix — the owner has to do these

| Audit point | Why it is not in this patch |
| --- | --- |
| Demo video needs Google sign-in | Change the Drive link to "anyone with the link", or upload to YouTube and swap the README link |
| No public app URL | Deploy it (domain + `APP_URL`), then link it in the README |
| Live 105B eval results | Needs a key: `SARVAM_API_KEY=… npm run eval:ai -- --write-doc` fills `docs/AI_EVAL.md` |
| Paediatric / dental review of milestone text | A human reviewer; the README now states the source and the limit |
| `useJayaVoiceEngine.ts` ~3,300 lines, `server.ts` large | A real refactor, not an edge-case fix — do it in its own PR with the tests as the net |
| Cowork / Voice Agents "configured?" | They stay dormant until their env vars are set; the app shows that state instead of failing |

---

## Files changed in the patch

| File | Change |
| --- | --- |
| `src/data/milestones.ts` | new `q-1-1` Act 1 quest at the top of the catalog |
| `src/components/MilestoneMedallionIcon.tsx` | `q-1-1` emblem mapping |
| `scripts/logic-tests.ts` | 19-quest count, Act 1 coverage + newborn selection test, smile matcher |
| `.github/workflows/ci.yml` | `typecheck` + `build` steps |
| `README.md` | precise privacy list, eval wording, test count, CDC source + not-a-screening-tool line |

---

## The full patch

Apply from the repo root on commit `14f7fab`:

```bash
git apply fix-audit-findings.patch
npm run typecheck && npm test
```

Or paste the diff into a file named `fix-audit-findings.patch` exactly as below and run the two
commands above. Expected after applying: `npm run typecheck` clean, `npm test` → 26 agent +
77 logic + 54 server checks passed, "All theme contrast checks passed".

```diff
diff --git a/.github/workflows/ci.yml b/.github/workflows/ci.yml
index cecbf73..c63d004 100644
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
@@ -14,6 +14,8 @@ jobs:
           node-version: 20
           cache: npm
       - run: npm ci
+      - run: npm run typecheck
       - run: npm run lint
       - run: npm test
+      - run: npm run build
       - run: npm run knocker
diff --git a/README.md b/README.md
index 3f22132..2ebe03a 100644
--- a/README.md
+++ b/README.md
@@ -50,9 +50,13 @@ Every major step runs on Sarvam, with local fallbacks where it makes sense so a
 
 Cowork never reads `IndexedDB` on its own — the parent exports a JSON summary from chat history and hands it over. The API key never reaches the browser. `server.ts` is the only thing that talks to Sarvam: it validates, caps, rate-limits (90 calls a minute per IP), and answers with a real reason when something fails.
 
-## What stays on your phone
+## What stays on your phone — and what leaves it
 
-Notes, photos (up to three per memory), voice clips and chats live in `IndexedDB` and `localStorage` on your device. What leaves it: the audio, the text and Jaya's reply — to Sarvam, to be transcribed, answered and spoken. The key stays on your server. No account, no feed, no cloud copy of your child's book.
+Notes, photos (up to three per memory), voice clips and chats live in `IndexedDB` and `localStorage` on your device. No account, no feed, no cloud copy of the journal.
+
+What is sent to Sarvam to get an answer: the audio of a voice note (to transcribe it), the text you said, and a small context block — the parent's name, the child's first name and age, the open draft, and a short summary of recent memories — so Jaya can answer sensibly. Jaya's reply comes back as text and, when spoken, as audio.
+
+What the server keeps: nothing. Its log line has the request id, route, status and duration — never the text or the audio. Your key stays on the server; what Sarvam retains is governed by Sarvam's API terms. **Your data** on the Profile screen shows the same list, with export and delete.
 
 ## Run it
 
@@ -63,8 +67,9 @@ npm install
 cp .env.example .env        # add SARVAM_API_KEY
 npm run typecheck           # tsc --noEmit
 npm run lint                # eslint src server.ts scripts
-npm test                    # 26 agent + 76 logic + 54 server + 45 theme contrast checks
-npm run eval:ai             # 20/20 offline age guardrails (+ live tool eval with SARVAM_API_KEY; see docs/AI_EVAL.md)
+npm test                    # 26 agent + 77 logic + 54 server + 45 theme contrast checks
+npm run eval:ai             # 20/20 offline age guardrails — deterministic, no key.
+                            # The live 105B tool-decision eval is a separate run with SARVAM_API_KEY (docs/AI_EVAL.md)
 npm run build && npm run perf:report  # bundle & asset budget report (docs/PERF.md)
 npm run dev                 # http://localhost:3000
 ```
@@ -88,6 +93,7 @@ No key yet? The app still runs on the browser's speech APIs and local text parsi
 - Background listening needs the tab open. A closed tab cannot hear.
 - iOS Safari asks for the microphone each session.
 - A hosted server is required in production: the key lives there, never in the client.
+- The age windows follow CDC's developmental milestones (cdc.gov/act-early/milestones) plus AAP/ADA guidance. CDC says its checklists are not a substitute for a validated developmental screen — LOG is a journal, not a screening tool. If something worries you, ask your paediatrician.
 
 ## Family Circle — the two features that bring the whole family in
 
diff --git a/scripts/logic-tests.ts b/scripts/logic-tests.ts
index 930460d..0ccf367 100644
--- a/scripts/logic-tests.ts
+++ b/scripts/logic-tests.ts
@@ -185,9 +185,24 @@ function entry(id: string, createdAt: string, extra: Partial<JournalEntry> = {})
 const progressMap: Record<string, MilestoneProgress> = {};
 
 // ---------------------------------------------------------- milestone data
-check('catalog: 18 quests with unique ids', () => {
-  assert.equal(MILESTONE_CATALOG.length, 18);
-  assert.equal(new Set(MILESTONE_CATALOG.map((m) => m.id)).size, 18);
+check('catalog: 19 quests with unique ids', () => {
+  assert.equal(MILESTONE_CATALOG.length, 19);
+  assert.equal(new Set(MILESTONE_CATALOG.map((m) => m.id)).size, 19);
+});
+
+check('catalog: every act has at least one quest, and a newborn starts in Act 1', () => {
+  for (const act of MILESTONE_ACTS) {
+    assert.ok(
+      MILESTONE_CATALOG.some((m) => m.actNumber === act.number),
+      `Act ${act.number} (${act.rangeLabel}) has no quest`,
+    );
+  }
+  const first = MILESTONE_CATALOG[0];
+  assert.equal(first.actNumber, 1);
+  assert.equal(first.id, 'q-1-1');
+  assert.equal(getStartingQuestIndex(0), 0);
+  assert.equal(getActiveQuestForChild(0, {}).id, 'q-1-1');
+  assert.equal(getActiveQuestForChild(2, {}).id, 'q-1-1');
 });
 
 check('catalog: every window is ordered and inside its plausible window', () => {
@@ -269,7 +284,8 @@ check('matcher: first steps, first word, first tooth, first smile all land on a
   assert.equal(matchMilestoneFromText('first steps today', 12), 'q-3-3');
   assert.equal(matchMilestoneFromText('he said his first word', 12), 'q-3-2');
   assert.equal(matchMilestoneFromText('first tooth appeared', 6), 'q-3-1');
-  assert.equal(matchMilestoneFromText('her first smile today', 2), 'q-2-1');
+  assert.equal(matchMilestoneFromText('her first smile today', 2), 'q-1-1');
+  assert.equal(matchMilestoneFromText('her first smile today', 4), 'q-2-1');
   assert.equal(matchMilestoneFromText('rolled over', 4), 'q-2-2');
   assert.equal(matchMilestoneFromText('the weather is nice today', 30), undefined);
 });
diff --git a/src/components/MilestoneMedallionIcon.tsx b/src/components/MilestoneMedallionIcon.tsx
index ea6807a..806edc6 100644
--- a/src/components/MilestoneMedallionIcon.tsx
+++ b/src/components/MilestoneMedallionIcon.tsx
@@ -9,6 +9,7 @@ interface MilestoneMedallionIconProps {
 }
 
 const MILESTONE_SVG_MAP: Record<string, string> = {
+  'q-1-1': '03_cooing_voice.svg',
   'q-2-1': '03_cooing_voice.svg',
   'q-2-2': '04_rolling_over.svg',
   'q-3-1': '07_first_tooth.svg',
diff --git a/src/data/milestones.ts b/src/data/milestones.ts
index 3e0cd13..0a43528 100644
--- a/src/data/milestones.ts
+++ b/src/data/milestones.ts
@@ -15,6 +15,31 @@ export const MILESTONE_ACTS = [
 
 export const MILESTONE_CATALOG: MilestoneDefinition[] = [
 
+  // ACT I — 0-3 Months
+  {
+    id: 'q-1-1',
+    actNumber: 1,
+    actTitle: 'Sensory Awakening & Survival Ninjas',
+    actRangeLabel: '0–3 Months',
+    code: '1.1',
+    title: 'First Smile, Coos & Tummy Time',
+    summary: 'The newborn turns toward your voice, lifts their head on the tummy and answers your face with the first real smile.',
+    yearBucket: 1,
+    avgWindowLabel: '1.5–3 Months',
+    avgWindowMonths: [1.5, 3.0],
+    plausibleWindowMonths: [0.5, 4.5],
+    prerequisites: [],
+    sideQuests: [
+      { id: 'sq-1-1-a', title: 'Tummy-Time Head Lift', avgTime: '1–2m', detail: 'Lifts the head briefly and turns it side to side while awake on the tummy (CDC 2-month checkpoint).' },
+      { id: 'sq-1-1-b', title: 'Sound Radar', avgTime: '2m', detail: 'Turns toward the sound of your voice and quiets when spoken to.' },
+      { id: 'sq-1-1-c', title: 'Face Follow', avgTime: '1–2m', detail: 'Watches your face closely — a newborn sees best at about 20–30 cm.' },
+    ],
+    upcomingTeaser: 'A newborn sees clearly at about 20–30 cm — roughly the distance from your face to theirs while feeding. Your face is the first thing they learn to focus on.',
+    unlockedRewardFact: 'CDC lists the social smile, coos and a head lift on tummy time as 2-month checkpoints: the baby is answering you now, not just reacting.',
+    guardrailNote: 'Plausible window: 0.5–4.5m. CDC 2-month checkpoints: smiles at people, coos, turns toward sounds, lifts head on tummy. A "first word" claimed before 6m is flagged.',
+    matchKeywords: ['first smile', 'social smile', 'smiled at me', 'smiled back', 'tummy time', 'lifts head', 'head lift', 'coos', 'coo', 'turns to my voice', 'पहली मुस्कान', 'मुस्कान'],
+  },
+
   // ACT II — 3-6 Months
   {
     id: 'q-2-1',
```

---

## If you are applying this by hand (no `git apply`)

1. **`src/data/milestones.ts`** — insert the new `q-1-1` object as the **first** entry of
   `MILESTONE_CATALOG`, right after the opening `[` and before the `// ACT II — 3-6 Months`
   comment. Use the whole object from the diff (id, actNumber 1, code `'1.1'`, title
   "First Smile, Coos & Tummy Time", `avgWindowMonths: [1.5, 3.0]`,
   `plausibleWindowMonths: [0.5, 4.5]`, three side quests `sq-1-1-a/b/c`, teaser, reward fact,
   guardrail note, keywords).
2. **`src/components/MilestoneMedallionIcon.tsx`** — add `'q-1-1': '03_cooing_voice.svg',` as the
   first line inside `MILESTONE_SVG_MAP`.
3. **`scripts/logic-tests.ts`** — change the catalog check to 19, add the
   "every act has at least one quest, and a newborn starts in Act 1" check, and change the
   "her first smile today" expectation at 2 months from `q-2-1` to `q-1-1` (keep a 4-month case
   that still lands on `q-2-1`).
4. **`.github/workflows/ci.yml`** — add `- run: npm run typecheck` after `npm ci` and
   `- run: npm run build` after `npm test`.
5. **`README.md`** — replace the "What stays on your phone" section with the two-part version
   (what is sent: audio, text, context block; what the server keeps: nothing), change the test
   count to `26 agent + 77 logic + 54 server`, reword the `eval:ai` line so 20/20 is clearly the
   offline guardrail set, and add the CDC-source / not-a-screening-tool bullet to `Honest edges`.

## What still needs a human (not in the patch)

- Make the demo video link public (Google Drive → "anyone with the link", or YouTube) and add a
  live app URL to the README once it is deployed.
- Run the live eval with a key: `SARVAM_API_KEY=… npm run eval:ai -- --write-doc` → fills
  `docs/AI_EVAL.md` with the 105B tool-decision table.
- A paediatric / dental review of the milestone text.
- Split `src/hooks/useJayaVoiceEngine.ts` (~3,300 lines) and the big parts of `server.ts` into
  smaller modules — a separate PR, with the existing tests as the safety net.
