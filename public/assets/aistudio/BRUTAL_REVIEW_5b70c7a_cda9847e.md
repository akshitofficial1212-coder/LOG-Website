# Brutal review of `5b70c7a` — the applied patch

**Commit reviewed:** `5b70c7a` "feat(milestones): add Act 1 quest for newborns and update CI pipeline"
**Base it was applied on:** `14f7fab` · **Verified here:** typecheck clean, `npm test` → 26 agent + 77
logic + 54 server + theme contrast pass, and the age→quest mapping probed directly.

**Verdict:** the patch landed exactly as written — and it is not good enough yet. It fixed the case
the audit named and broke the case next to it. Two of the five files are fine; one is a regression
of my own making; the rest of the audit is still open.

---

## 1. The patch landed — confirmed

| File | In `5b70c7a`? |
| --- | --- |
| `src/data/milestones.ts` → `q-1-1` Act 1 quest | yes |
| `src/components/MilestoneMedallionIcon.tsx` → emblem mapping | yes |
| `scripts/logic-tests.ts` → 19-quest count, Act 1 check, smile matcher | yes |
| `.github/workflows/ci.yml` → `typecheck` + `build` | yes |
| `README.md` → privacy list, eval wording, test count, CDC line | yes |

No stale "18 quests" strings left in README, docs or src.

---

## 2. What is actually wrong — the brutal part

### 2.1 My patch moved the bug instead of killing it (worst finding)

`getStartingQuestIndex` is `MILESTONE_CATALOG.findIndex(q => ageMonths <= q.avgWindowMonths[1] + 2)`
— first match wins, and the `+2` slack means a quest still "wins" for two months after its window.

Before the patch the catalog started at `q-2-1` (3–4m), so the +2 slack swallowed **0–1 month olds**
(the audit's bug). After adding `q-1-1` (1.5–3m) the same slack now swallows **4 and 5 month olds**:

```
age 0 -> q-1-1   1.5–3 Months
age 3 -> q-1-1   1.5–3 Months
age 4 -> q-1-1   1.5–3 Months   <-- wrong, should be q-2-1 (3–4m)
age 5 -> q-1-1   1.5–3 Months   <-- wrong, should be q-2-2 (5–6m)
```

I tested 0 and 2 months — the two ages the audit mentioned — and never asserted the band I broke.
That is the honest failure of the patch: it fixed the reported case and did not test its neighbour.

**Fix (in `fix-quest-selection.patch`):** choose by containment, then by the next upcoming window:

```ts
export function getStartingQuestIndex(ageMonths: number | null): number {
  if (ageMonths === null || !Number.isFinite(ageMonths)) return 0;
  const containing = MILESTONE_CATALOG.findIndex(
    (q) => ageMonths >= q.avgWindowMonths[0] && ageMonths <= q.avgWindowMonths[1],
  );
  if (containing >= 0) return containing;
  const upcoming = MILESTONE_CATALOG.findIndex((q) => q.avgWindowMonths[0] > ageMonths);
  return upcoming >= 0 ? upcoming : MILESTONE_CATALOG.length - 1;
}
```

Probe after the fix: `0,1,2,3 → q-1-1` · `4 → q-2-1` · `5,6 → q-2-2` · `7..14 → q-3-1` ·
`24 → q-5-1`. Plus a new check that pins the band: `idFor(0)=q-1-1, idFor(2)=q-1-1, idFor(4)=q-2-1,
idFor(5)=q-2-2, idFor(14)=q-3-1`. Logic checks 77 → 78, README count updated to match.

### 2.2 The Act 1 quest reuses another quest's emblem

`'q-1-1': '03_cooing_voice.svg'` is the same file `q-2-1` uses. Two nodes on the Quest Map, one
picture. It silences the dev warning and nothing more — either draw/commission a 19th emblem or
accept the duplicate consciously.

### 2.3 The new milestone content is unreviewed

I wrote `q-1-1` (title, summary, three side quests, teaser, reward fact, guardrail note) from the
CDC 2-month checkpoints. It is sourced in the text, but **no paediatrician has read it** — the
audit asked for exactly that review. The README line "not a screening tool — ask your paediatrician"
mitigates the claim; it does not replace the review.

### 2.4 `public/assets/aistudio/` is back

Four internal documents are served from the deployed app again:

```
public/assets/aistudio/AUDIT_FINDINGS_PATCH_ea1edf8a.md   16 KB
public/assets/aistudio/FIX_contrast_regression_b7f1e587.md 3 KB
public/assets/aistudio/NEXT_AXES_PLAN_b8c5c21e.md         9.5 KB
public/assets/aistudio/media_...png                       11 KB
```

This was cleaned once and returned with this push. Anyone can fetch your audit notes and plans
from the live app. Move them to `docs/` and delete the folder.

### 2.5 The firefly change is scope creep in the same commit

`StorybookBackdrop.tsx` + ~150 lines of `index.css` replaced the sparkles with a firefly system
(9 fireflies, drift + glow animations). It is not mentioned in the commit title ("add Act 1 quest
and update CI pipeline"). Good: reduced-motion covers the new classes
(`.storybook-firefly-drift`, `.storybook-firefly-glow` are in the `prefers-reduced-motion` block).
Bad: a decoration rewrite riding in a fix commit is harder to review and to bisect.

### 2.6 The new CI `build` step is unverified here

This sandbox cannot run `vite build` (1.6 GB memory cap), so I could not confirm that the added
`npm run build` step passes on GitHub's runner. If it does not, every push goes red — check the
next Actions run before assuming it is green.

---

## 3. Still open from the audit (not code)

- Demo video still needs a Google sign-in — make the Drive link link-accessible or move it to YouTube.
- No public app URL in the README.
- The live 105B eval has not been run (`SARVAM_API_KEY=… npm run eval:ai -- --write-doc`), so the
  20/20 is still the offline guardrail set only.
- Paediatric / dental review of the milestone text.
- `useJayaVoiceEngine.ts` (~3,300 lines) and the large `server.ts` — untouched, as agreed.

---

## 4. Apply the follow-up

```bash
git apply fix-quest-selection.patch
npm run typecheck && npm test     # 26 agent + 78 logic + 54 server + theme contrast
```

Patch touches: `src/lib/guardrails.ts` (containment-first selection), `scripts/logic-tests.ts`
(the age-band check), `README.md` (test count 77 → 78).
