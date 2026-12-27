# LOG — robustness audit

**Repo:** `https://github.com/akshitofficial1212-coder/LOG-Website`
**Commit audited:** `0134eb2` (feat(cowork): integrate Sarvam Cowork agent for weekly letters)
**Date:** 2026-12-27

Findings are ordered **most likely → least likely to hit a real family**. Items 1–4 are fixed in
`robustness-fixes.patch` (applies to `0134eb2`, typecheck + 26 agent / 73 logic / 54 server checks pass).
Items 5–11 are flagged only; they are real but low-frequency, and each says what to change if you want it fixed.

---

## Fixed

### 1. An older or half-written entry in IndexedDB can crash the whole app — FIXED

**Where:** `src/lib/storage.ts` `getAllEntries()` (line ~112), `exportLogSummaryJson()` (line ~306)

`getAllEntries()` returned whatever IndexedDB held, cast to `JournalEntry[]`, with no shape check.
Any record saved by an earlier version — missing `mediaBlobs`, `mediaTypes` or `transcript` — was
handed to screens that assume those fields exist:

- `src/components/CollapsibleMomentsList.tsx:179` — `entry.mediaBlobs.length` → `TypeError` during
  render → the `ErrorBoundary` takes the whole app (nav included, so no back button).
- `src/lib/storage.ts:319` — `e.mediaBlobs.length` inside `exportLogSummaryJson` → throws → the
  Passport **Weekly letter** copy button (`PassportScreen.tsx:304–327`) has an empty `catch`, so it
  silently does nothing: no toast, no clipboard.

**Fix:** `normalizeStoredEntry(raw)` repairs a record on read (fills `mediaBlobs`/`mediaTypes` via
`enforceMediaCap`, `transcript`, `format`, a valid `createdAt`, `year`, drops an invalid
`verificationStatus`, ignores a non-string id → drops the record only when it has no id).
`getAllEntries()` maps through it; `exportLogSummaryJson()` now guards `mediaBlobs`/`mediaTypes`.
Test: `scripts/logic-tests.ts` — "an older entry without mediaBlobs is repaired on read instead of crashing a screen".

### 2. The ErrorBoundary's "Try Again" could never recover a lazy-chunk failure — FIXED

**Where:** `src/components/ErrorBoundary.tsx`

`FamilyCircleScreen`, `PassportScreen`, `QuestMapScreen`, `SignInScreen`, `SplashScreen` are loaded
with `React.lazy` (`App.tsx:12–30`). React caches a rejected import, so after a stale-chunk 404
(old page after a deploy) **Try Again** re-rendered the same rejected promise and failed again;
only **Reload App** worked. That is the "opens after Try Again / Reload appears" report.
The boundary also wraps the whole app (`App.tsx:104`), so while it shows, the bottom nav is gone —
there is no back button on that screen.

**Fix:** `getDerivedStateFromError` now stores the message; `handleReset` calls the reload when the
message matches a chunk/import failure (`dynamically imported module`, `Loading chunk`,
`Importing a module script failed`, `Failed to fetch`), and otherwise clears the error as before.
Still worth doing later: a per-screen boundary inside `NavShell` so one bad screen keeps the nav.

### 3. A failed journal load was swallowed and looked like an empty book — FIXED

**Where:** `src/context/LogContext.tsx` boot effect (line ~278)

```ts
void Promise.all([getAllEntries(), getAllMilestoneProgress()])
  .then(...)
  .catch(() => { /* IndexedDB unavailable or empty */ });
```

If IndexedDB is blocked (private browsing, storage pressure), the app showed 0 entries with no
message — indistinguishable from data loss, and the next save would overwrite what is there.

**Fix:** the catch now pushes a coral toast: "Could not open your saved memories — Private
browsing or blocked storage can stop the journal loading. Nothing was deleted."
(`pushToast`/`dismissToast` were moved above the effect so the closure is valid — TS2448.)

### 4. The dub route returned the first URL in the payload, unbounded — FIXED

**Where:** `server.ts` `/api/sarvam/dub` (line ~2460)

```ts
const queue: unknown[] = [exportsJson];
while (queue.length > 0) {
  const cur = queue.shift();
  if (typeof cur === 'string' && /^https?:\/\//i.test(cur)) return cur;
  ...
}
```

No visit limit (a big export-status payload is walked forever), `shift()` is O(n²), and the first
`http(s)` string anywhere in the payload wins — a status/docs link would be fetched and its bytes
returned base64 as "audio".

**Fix:** bounded walk (5000 nodes), prefers a link that looks like a media file
(`.wav/.mp3/.m4a/.aac/.ogg/.opus/.flac`), falls back to the first URL as before.

---

## Flagged, not fixed (ranked)

### 5. Daily rate-limit bucket rolls over at 05:30 IST, not midnight

`server.ts` — `const today = new Date(now).toISOString().slice(0, 10);`
UTC date, so the per-IP daily cap (`API_RATE_LIMIT_PER_DAY`, default 600) resets at 05:30 IST.
A family that hits the cap at 23:00 IST gets a fresh budget five and a half hours later.
Fix: compute the day key in `Asia/Kolkata` (or the server's `TZ`) instead of `toISOString()`.

### 6. `fetchWithRetry` never drains a retried response

`src/lib/voicePipeline.ts:38–66` — on a retryable 429/502/503/504 the previous `Response` body is
dropped without `res.body?.cancel()`. Browsers keep the connection busy until GC.
Fix: `void res.body?.cancel?.();` before sleeping.

### 7. `getWeekKey` uses the device's local calendar day

`src/lib/familyCircle.ts:80` — `d.getFullYear()/getMonth()/getDate()` (local) then `Date.UTC(...)`.
A family that changes timezone can see a moment jump to the neighbouring ISO week; the Sunday
letter and the weekly family question follow that key.
Fix (if you want it): compute the day from `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })`.

### 8. Wake-listener timers can fire after the hook unmounts

`src/hooks/useJayaVoiceEngine.ts:788, 811, 982, 3241, 3291` — fire-and-forget
`window.setTimeout(() => startWakeListener(), 350)` with no stored id and no cleanup.
The hook lives in `LogProvider` for the app's lifetime, so in practice it only matters on a hard
remount (fast refresh, tests). Fix: keep the id in a ref and clear it in the hook's unmount cleanup.

### 9. `withDb` retries the whole executor on `InvalidStateError`

`src/lib/storage.ts:78–95` — the retry re-runs `executor(tx)`. If the first transaction actually
committed and only the callback threw, the write is applied twice (puts are idempotent by `id`, so
the risk is a duplicated side effect, not duplicated data). Low.

### 10. The moment list still trusts in-memory entries

`CollapsibleMomentsList.tsx:179` etc. assume `mediaBlobs` exists. After fix 1 that is true for
everything read from IndexedDB; a draft created in the engine always has the array. If you add any
other source of entries later, run it through `normalizeStoredEntry` first.

### 11. Passport's copy button has an empty catch

`src/components/PassportScreen.tsx:312–314` — `catch { /* Silent fallback when clipboard access is blocked */ }`.
Now that `exportLogSummaryJson` no longer throws, the only remaining failure is a blocked clipboard,
which also leaves the user with no feedback. Fix: push a toast ("Could not copy — copy is blocked in
this browser") instead of nothing.

---

## Checked and found sound (so you know the coverage)

- Every async Express route has a `try/catch` (`server.ts`); a thrown handler cannot take the process down.
- All server poll loops are deadline-bounded: document-ai (45 s), dub (50 s), cowork-letter (45 s).
- Every `JSON.parse` in `src/` is inside a `try` or a guarded helper (`sarvam.ts:176/332/772`,
  `weeklyLetter.ts:84`, `familyCircle.ts:192`, `storage.ts`, `familyCircleStore.ts`, `nudges.ts`, `actionTrail.ts`).
- `localStorage` access is wrapped in `try/catch` in every helper (`storage.ts`, `familyCircleStore.ts`,
  `nudges.ts`, `actionTrail.ts`); quota errors cannot break a turn.
- `URL.createObjectURL` / `revokeObjectURL` are balanced in all six files that use them.
- `addEventListener` / `removeEventListener` are paired in every effect (NavShell, LogContext,
  useJayaVoiceEngine, QuestMapScreen, StorybookBackdrop, useDialogFocus, sarvam.ts, voicePipeline.ts).
- `calculateAgeMonths` rejects impossible dates (Feb 31, year < 1900, future DOB) and returns `null`
  rather than `NaN`; `formatChildAge` handles `null`.
- `enforceMediaCap` already tolerates non-array input.
- Server request size caps (1 MB JSON, 18 MB audio routes), origin allow-list and per-IP rate limiter
  are in place and covered by `scripts/server-smoke.ts`.

---

## Apply the fixes

```bash
git apply robustness-fixes.patch
npm install
npm run typecheck   # clean
npm test            # 26 agent + 73 logic + 54 server checks
```
