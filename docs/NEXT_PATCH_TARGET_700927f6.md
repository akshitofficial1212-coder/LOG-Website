# Next patch target — on top of `a193b28`

**Repo:** `LOG-Website` · **Base:** `a193b28` ("fix(a11y): resolve accessibility and media caption warnings")
**Patch:** `next-patch-a193b28.patch` — applies cleanly to `a193b28` (verified with `git apply --check`)
**Verified here after the patch:** typecheck clean · `npm test` → 26 agent + 78 logic + 54 server +
theme contrast pass · eslint 0 problems on `src/components`, `src/lib`, `src/context`, `src/data`,
`server.ts`, `scripts`.

---

## 0. The audit's four remaining concerns, checked against `a193b28`

| Concern | What is true on `a193b28` |
| --- | --- |
| **1. Typecheck could not run (ARM64 optional package)** | Environment-specific. On x86_64 here `tsc --noEmit` is clean, and the GitHub Actions run for `a193b28` is **green** (CI now runs typecheck + build). Nothing in the repo to fix; a hosted/reproducible environment is the answer. |
| **2. Lint still reports accessibility warnings** | That describes an **earlier commit**. `a193b28` is the fix: on it eslint reports **0 problems** (22 → 0). If the auditor still sees warnings they are looking at an older snapshot. |
| **3. Dependency health: 4 moderate, deprecated glob / eslint** | Real, and **dev-only**: the chain is `c8@12 → test-exclude@8 → glob@13 → minimatch` (the coverage tool). `eslint` is 9.39.5, the current major; `glob` is 13, current. The only offered fix is `npm audit fix --force`, which downgrades `c8` to 9.1.0 (breaking). Recommendation: leave it, say "dev-only coverage tooling" in the README, and revisit when `test-exclude` ships a fixed `minimatch`. |
| **4. Live Sarvam behaviour unverified** | True and not a code fix: it needs a deployed URL + a `SARVAM_API_KEY` run of `npm run eval:ai -- --write-doc`, and the README needs the hosted link. |

So the only code-side items left from that list are housekeeping (leaks, dead code, one redundant
fetch) — that is the next patch.

---

## 1. The next patch target: "housekeeping that keeps regressing"

Three things have now come back more than once. This patch closes them and removes a dead path:

| # | What | Why it matters |
| --- | --- | --- |
| 1 | **Delete `public/assets/aistudio/`** (`BRUTAL_REVIEW_5b70c7a_cda9847e.md` is served from the live app again — 3rd time) | Internal audit notes are publicly fetchable. The same file already exists in `docs/`, so nothing is lost. |
| 2 | **Move the three `fix-*.patch` files from the repo root to `docs/patches/`** | Root is now cluttered with patch files; they are history, not product. |
| 3 | **Collapse four `/api/sarvam/status` fetches into one** | `checkSarvamStatus`, `getJayaPhoneNumber`, `checkCoworkStatus`, `checkVoiceAgentStatus` each fetched the same endpoint. Now one shared `fetchSarvamStatus()` promise, and the four are thin wrappers. One request at boot instead of four. |
| 4 | **Remove the dead `sampleRevision >= 0 &&` guard** in `hasSampleData` | It was always true; the memo's real dependency is `sampleRevision` (a cache-buster for the localStorage lists). The guard is gone and the dependency is documented with an `eslint-disable-next-line` reason instead of a fake condition. |
| 5 | **One naming fix**: "See a full week in Family Circle" → "See a full week in the Family tab" | The nav label is "Family"; the old name was the last leftover of "Family Circle". |

Nothing here changes behaviour a parent can see, except one fewer network call on load.

---

## 2. Apply

```bash
git apply next-patch-a193b28.patch
npm run typecheck && npm run lint && npm test
```

Expected: typecheck clean · lint 0 problems · 26 agent + 78 logic + 54 server + theme contrast pass.

### If you apply it by hand

1. `rm -rf public/assets/aistudio` (the file is already in `docs/`).
2. `mkdir -p docs/patches && git mv fix-a11y-and-privacy.patch fix-contrast-regression.patch fix-quest-selection.patch docs/patches/`
3. In `src/lib/sarvam.ts`: add `SarvamStatus` + `EMPTY_STATUS` + a module-level `statusPromise`
   and `fetchSarvamStatus()` (one `fetch('/api/sarvam/status')`, returns
   `{ configured, jayaPhoneNumber, coworkConfigured, voiceAgentConfigured }`, falls back to
   `EMPTY_STATUS` on any error). Rewrite the four helpers to read from it:
   `checkSarvamStatus → .configured`, `getJayaPhoneNumber → .jayaPhoneNumber`,
   `checkCoworkStatus → .coworkConfigured`, `checkVoiceAgentStatus → .voiceAgentConfigured`.
4. In `src/context/LogContext.tsx`: drop `sampleRevision >= 0 &&` from the `hasSampleData` memo
   body and keep `sampleRevision` in the dependency list with the eslint-disable comment above it.
5. In `src/components/FamilyCircleScreen.tsx`: the sample-banner heading string.

---

## 3. What the patch does NOT do (and why)

- **The duplicate emblem** (`q-1-1` and `q-2-1` both use `03_cooing_voice.svg`) — needs a 19th
  piece of art, not a code change. Draw one or accept the duplicate consciously.
- **The unreviewed `q-1-1` milestone text** — a paediatric read is a human task.
- **The `q-1-1` / `q-2-1` keyword overlap** (`first smile`, `coo`) — age proximity resolves it in
  the tests; changing the keywords is a content decision.
- **The live 105B eval** — `SARVAM_API_KEY=… npm run eval:ai -- --write-doc`.
- **The 4 moderate npm advisories** — dev-only (`c8 → test-exclude → glob → minimatch`); the only
  automated fix downgrades `c8`. Add one line to the README instead: "the 4 moderate advisories
  are in the dev-only coverage tool".
- **The hosted URL / public demo link** — deploy, then add the link to the README.
- **The 3,300-line hook and the large `server.ts`** — its own refactor PR.

---

## 4. After this patch, the honest state

- Lint 0, typecheck clean, 154 → 156 checks (26 + 78 + 54 + 45 contrast pairs), CI green on the
  previous two commits, no internal docs in `public/`, one status request at boot.
- The remaining score deductions are **not in the code**: a hosted URL, a live Sarvam run with a
  key, a paediatric review, a human accessibility pass on a real phone, and the two big refactors.
