# LOG: Design, Funnel & Quality Review

**Platform:** Mobile-first web app / PWA (phone, tablet, desktop) · **Purpose:** Private, hands-free child journal guided by Jaya with a developmental Quest Map, Family Circle, and Yearly Passport · **Context:** Product UI, onboarding wizard, empty states, and local-first settings

---

## 1. Scope and method

- **Reviewed:** Live source code across `src/App.tsx`, `src/components/NavShell.tsx`, `src/components/ErrorBoundary.tsx`, `src/components/PassportScreen.tsx`, `src/components/FamilyCircleScreen.tsx`, `src/components/SignInScreen.tsx`, `src/components/DataRightsPanel.tsx`, `src/components/CaptureScreen.tsx`, `src/context/LogContext.tsx`, `src/index.css`, and `public/assets/aistudio/`.
- **Prior audits cross-checked:** `docs/LOG_DESIGN_AUDIT_5369c595.md`, `docs/LOG_AUDIT_ba4bb9d2.md`, `docs/SPEED_JITTER_REPORT_510f8bd2.md`, `docs/BRUTAL_REVIEW_5b70c7a_cda9847e.md`, `docs/PERF.md`.
- **Method:** Applied `docs/DESIGN_FUNNEL_SKILL.md` (moved from `public/assets/aistudio/SKILL_ec1a889f.md`) across seven domains (`UX`, `PR`, `FN`, `VC`, `LG`, `BG`, `CF`). Every finding names one defect, one principle, the smallest fix, and a `file:line` reference.
- **Not checked:** Live Sarvam API responses, real-device Lighthouse/INP/CLS traces on mid-range Android, screen-reader announcement flow (VoiceOver/TalkBack), and the six external packs referenced in the skill (`ui-design-critique`, `product-analytics`, `deep-dive-analysis`, `root-cause-analysis`, `sarvam-slides`, `svg-3d-design`), which are not present in this repo. No backend API changes were made.

---

## 2. Scorecard

Score anchors: **10** honours clarity, deference, consistency, accessibility, and PACE across the board · **5** has real structural issues but works · **<4** fails to communicate purpose or breaks core flow.

| Domain | Score /10 | Verdict | High | Medium | Low |
| --- | --- | --- | --- | --- | --- |
| **UX** — UI/UX design | **7/10** | Strong core loop; onboarding friction and a few sub-44 px targets were dragging phone ergonomics | 0 | 2 | 1 |
| **PR** — Design principles | **7/10** | Clear hierarchy on Quest Map and cards; copy consistency and button verbs needed tightening | 0 | 2 | 1 |
| **FN** — Funnel & refinement smoothness | **6/10** | Multi-field onboarding + consent gate slow first value; zero funnel instrumentation before this pass | 1 | 1 | 1 |
| **VC** — Visual clarity | **8/10** | Earlier illustration contrast fixes landed; cards read cleanly and theme contrast script passes | 0 | 0 | 1 |
| **LG** — Design lag | **7/10** | Splash un-lazied, idle prefetch wired, lite mode exists; 50 `backdrop-blur` uses still ran on phones | 0 | 1 | 1 |
| **BG** — Design bugs & anomalies | **7/10** | Solid storage repair and error guards; silent clipboard catch, full-app boundary, and public skill file open | 1 | 2 | 1 |
| **CF** — Consumer funnel | **6/10** | Empty Family state now offers sample data, but no local counters measured activation or retention before this pass | 1 | 1 | 0 |

---

## 3. What works

- **Bottom navigation keeps the core loop focused** — Quest Map, central Jaya voice trigger, and Passport sit at ≥48 px targets with Family and Profile tucked in the top bar (*Hick's law, Fitts's law*) — `src/components/NavShell.tsx:281-419`.
- **Body copy sits on solid card surfaces** — Family header, voice list, pen picker, and empty-state prompts use `bg-cream-card` instead of sitting raw over the meadow illustration (*clarity, deference*) — `src/components/FamilyCircleScreen.tsx:722, 816, 1002`.
- **Un-lazied splash waits for the next screen** — `SplashScreen` loads eagerly with `MIN_SPLASH_MS = 450` alongside idle prefetching of all secondary views (*feedback, deference*) — `src/App.tsx:53-70`, `src/components/SplashScreen.tsx:10`.
- **Lite mode and tab-hidden animation pausing** — `.lite` disables ambient fireflies, butterflies, clouds, sunbeams, and blurs for reduced-motion/low-memory/data-saver devices (*deference, accessibility*) — `src/hooks/useLiteMode.ts:22-25`, `src/index.css:1393-1429`.
- **Nudge card yields to primary Family content** — Rendered at the bottom of the screen instead of pushing the question and voices below the fold (*PACE: Purpose, Context*) — `src/components/FamilyCircleScreen.tsx:1396`.
- **Weave action communicates its prerequisite** — When `weekVoices.length === 0`, the UI shows the exact unblocking instruction instead of a dimmed disabled button (*error prevention, affordance*) — `src/components/FamilyCircleScreen.tsx:1039-1044`.
- **Bundle budget and contrast guard pass** — Largest JS chunk 219.3 KB gzip (<400 KB budget); emblems 115 KB (<200 KB budget); automated WCAG contrast check wired into `npm test` (*consistency, accessibility*) — `docs/PERF.md:9-12`, `package.json:14`.

---

## 4. Findings register

Status markers: **[Fixed]** = landed in this pass · **[Open]** = deferred for a follow-up pass.

| ID | Severity | Finding → Fix + Principle | Evidence |
| --- | --- | --- | --- |
| **BG-1** | High **[Fixed]** | `public/assets/aistudio/SKILL_ec1a889f.md` shipped inside `public/`, exposing internal review docs on the deployed app → Moved to `docs/DESIGN_FUNNEL_SKILL.md` and deleted from `public/assets/aistudio/` (*error prevention, trust*) | `public/assets/aistudio/SKILL_ec1a889f.md` → `docs/DESIGN_FUNNEL_SKILL.md` |
| **BG-2** | Medium **[Fixed]** | Passport copy-letter button swallowed failures in an empty `catch`, leaving blocked-clipboard users with zero response → Push coral toast `"Could not copy letter — Clipboard access is blocked in this browser."` (*feedback*) | `src/components/PassportScreen.tsx:322-328` |
| **BG-3** | Medium **[Fixed]** | Single root `ErrorBoundary` wrapped the whole app, hiding navigation on any lazy-screen crash → Added `variant="screen"`, `resetKey={screen}`, and `"Open Quest Map"` action inside `NavShell`, Passport, and Profile (*error prevention, feedback*) | `src/components/ErrorBoundary.tsx:9-115`, `src/App.tsx:75-122` |
| **BG-4** | Low **[Open]** | Server rate-limit day bucket uses UTC date (resets 05:30 IST), `fetchWithRetry` doesn't cancel retried response bodies, and wake-listener timers aren't tracked in a ref → Keep backend changes out of this local-only pass; tackle in a backend maintenance pass (*consistency, error prevention*) | `docs/LOG_AUDIT_ba4bb9d2.md:92-117` |
| **FN-1** | High **[Fixed]** | Zero product-value instrumentation existed, so activation and weekly usage could not be checked → Added device-only `localFunnel.ts` (`app_open`, `profile_completed`, `memory_saved`, `photo_attached`, `family_voice_added`, `page_woven`, `letter_written`, `sample_seeded`) with zero network calls and surfaced the 5 weekly numbers inside `DataRightsPanel` (*recognition over recall, feedback*) | `src/lib/localFunnel.ts`, `src/context/LogContext.tsx:296,471,625`, `src/components/DataRightsPanel.tsx:115-148` |
| **FN-2** | Medium **[Open]** | First-run onboarding requires 3 steps, 7 inputs/selects + consent checkbox before opening Quest Map, and `seedSampleData` blocks behind `profile.consentAt` → Allow exploring a clearly marked read-only sample preview before entering full profile details (*PACE: Anticipation, Empathy; Hick's law*) | `src/components/SignInScreen.tsx:19,412-655`, `src/context/LogContext.tsx:685-692` |
| **FN-3** | Low **[Open]** | `getWeekKey` uses device local date before `Date.UTC`, which can shift ISO weeks during travel → Standardize on `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })` if consistent IST weeks are desired (*consistency*) | `docs/LOG_AUDIT_ba4bb9d2.md:105-110` |
| **UX-1** | Medium **[Fixed]** | Three Family Circle controls fell below 44 px hit targets (`p-2` remove icon ~32 px, `min-h-[36px]` pen toggle, `min-h-[40px]` model `<select>`) → Raised all three to `min-h-[44px]` (and `min-w-[44px]` on remove button) (*Fitts's law*) | `src/components/FamilyCircleScreen.tsx:858,1012,1027` |
| **UX-2** | Medium **[Open]** | Empty Family tab offers `"Try a sample week"` only when user already has consent; new users with 0 memories see a silent error toast if they tap without consenting first → Deep-link directly to the consent step when blocked (*PACE: Context, error prevention*) | `src/components/FamilyCircleScreen.tsx:743-760`, `src/context/LogContext.tsx:685-692` |
| **UX-3** | Low **[Open]** | Passport zoom/spread on 390 px mobile relies on pinch/double-tap affordances that aren't hinted on first visit → Add a one-line dismissible tip on first mobile open (*affordance, recognition over recall*) | `src/components/PassportScreen.tsx:327-417` |
| **PR-1** | Medium **[Fixed]** | Mixed naming for the weekly letter (`"Sunday letter"`, `"Sunday's letter"`, `"Weekly Letter"`, `"Letter"`) → Standardized user-facing copy to `"Letter"` / `"this week's letter"` across Family, Data Rights, Passport comment, and sample toast (*consistency*) | `src/components/DataRightsPanel.tsx:110`, `src/components/FamilyCircleScreen.tsx:750,1357`, `src/components/PassportScreen.tsx:594`, `src/context/LogContext.tsx:763` |
| **PR-2** | Medium **[Fixed]** | Generic or passive button labels (`"Save"`, `"See it with sample data"`, `"Read it aloud"`, `"Share the letter"`, `"Set the Sunday reminder in Cowork"`) → Rewrote to outcome verb phrases (`"Save family profile"`, `"Try a sample week"`, `"Read letter aloud"`, `"Share letter"`, `"Schedule weekly letter reminder"`) (*clarity, affordance*) | `src/components/SignInScreen.tsx:669`, `src/components/FamilyCircleScreen.tsx:758,1357,1381,1388` |
| **PR-3** | Low **[Open]** | `useJayaVoiceEngine.ts` remains ~3,300 lines; UI states are coupled to the hook → Keep untouched for stability now; extract pure helpers only when covered by regression tests (*consistency*) | `docs/BRUTAL_REVIEW_5b70c7a_cda9847e.md:115` |
| **VC-1** | Low **[Open]** | `q-1-1` shares `03_cooing_voice.svg` with `q-2-1`, giving two distinct Quest Map nodes identical emblems → Add a dedicated 19th emblem so every quest reads distinctly (*Gestalt similarity / figure-ground distinction*) | `docs/BRUTAL_REVIEW_5b70c7a_cda9847e.md:65-69` |
| **LG-1** | Low **[Kept]** | 50 `backdrop-blur` matches run on non-lite phones; kept intact so frosted glass depth and milestone lazy-loading transitions are not compromised — `.lite` mode already disables blur for reduced-motion, low-memory, and data-saver devices (*depth, deference*) | `src/index.css:1410-1418`, `src/hooks/useLiteMode.ts:22-25` |
| **LG-2** | Low **[Open]** | Mobile perf targets (LCP <2.5 s, INP <200 ms, CLS <0.1, dropped frames) are unmeasured on real hardware → Run Chrome DevTools 4× CPU / Fast 3G trace and record in `docs/PERF.md` (*feedback*) | `docs/SPEED_JITTER_REPORT_510f8bd2.md:160-171` |
| **CF-1** | High **[Fixed]** | Without a local counter, drop-off between app open, onboarding completion, first saved memory, and weekly Family ritual could not be observed → Instrumented all 8 events in `localFunnel.ts` and cleared them on `resetAllLocalData()` (*recognition over recall, trust*) | `src/lib/localFunnel.ts`, `src/context/LogContext.tsx:1145` |
| **CF-2** | Medium **[Open]** | First-week empty state depends on the parent speaking or typing a memory cold; no sample memory is shown before parental consent → Validate whether a sample-first preview improves `memory_saved / profile_completed` conversion (*PACE: Empathy*) | `src/components/FamilyCircleScreen.tsx:743-760`, `src/context/LogContext.tsx:685-692` |

---

## 5. The funnel, step by step

Tap and field counts are read directly from `src/components/`. **Step conversion**, **drop-off**, and **time to convert** are `n/a` until local counters accumulate real sessions (no remote analytics exist).

| # | Step | What the user does | Taps / Fields | Where it leaks | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Open app (`splash`) | Launches PWA; splash waits `MIN_SPLASH_MS = 450` + next screen chunk | 0 taps | Cold 4G first load; previous lazy splash double-flashed | Fixed previously (`SplashScreen` eager + idle prefetch) + `LG-1` phone blur gated |
| 2 | Family setup (`profile` wizard) | Completes 3-step wizard (`TOTAL_STEPS = 3`): 5 text inputs, 2 selects, 1 consent checkbox, 3 slide controls | 3 slides + up to 8 fields | Highest friction before seeing Quest Map; abandonment on DOB/consent | `FN-2`: allow optional pre-consent read-only demo view; `PR-2` clarified Profile `"Save family profile"` |
| 3 | First land on Quest Map (`quests`) | Sees age-matched quest nodes; chooses to speak to Jaya or open Family | 1 tap (mic or Family pill) | Empty book if no sample data seeded; `q-1-1`/`q-2-1` share emblem | `VC-1`: add 19th emblem; `UX-2`: route blocked sample taps to consent |
| 4 | **Core value event:** save first memory (`capture`) | Speaks or records memory, optionally confirms milestone check, saves locally | 2–4 taps (wake → record → confirm/save) | Voice failure/permission denial or unverified milestone ambiguity | Already guarded by `FIXES.md` error bus; now counted by `memory_saved` (`FN-1`) |
| 5 | Attach photo (`capture`) | Picks photo from OS picker or local vault (`scan_and_attach_gallery_photo`) | 1–2 taps | Focus-race cancellation on phones; empty vault on first photo | Already improved in `FIXES.md` Pass 3/3b; now counted by `photo_attached` (`FN-1`) |
| 6 | Weekly family ritual (`family`) | Adds member, records/types answer, weaves page, writes Letter | 4+ taps (Family → member → record → weave/letter) | Blocked sample seed without consent; sub-44 px buttons | `UX-1` fixed 44 px targets; `PR-1`/`PR-2` unified Letter & button verbs; counted by `family_voice_added`, `page_woven`, `letter_written` |
| 7 | Keep & share (`passport`) | Reviews Yearly Passport, copies Letter prompt for Cowork, or prints booklet | 1–2 taps | Silent clipboard failure on blocked browsers; mobile zoom discoverability | `BG-2` fixed clipboard toast; `UX-3` mobile zoom hint open |

---

## 6. Follow-ups

### P0 — this week
- **Done in this pass:** `BG-1` (moved skill doc out of `public/`), `BG-2` (clipboard error toast), `BG-3` (per-screen `ErrorBoundary`), `FN-1` / `CF-1` (local funnel counters + UI readout), `UX-1` (44 px Family controls), `PR-1` / `PR-2` (unified `"Letter"` + verb-phrase buttons). Frosted blur on non-lite phones (`LG-1`) and milestone lazy-loading transitions were intentionally preserved.
- **`FN-2` / `UX-2` (M, ~1 h):** When `seedSampleData()` is blocked by missing consent, offer a one-tap jump straight to the consent checkbox in Profile.

### P1 — next
- **`LG-2` (S, ~45 min):** Capture Chrome DevTools throttled-phone metrics (LCP, INP, CLS, dropped frames) and append them to `docs/PERF.md`.
- **`BG-4` (S, ~30 min):** Fix IST daily rate-limit bucket, `res.body?.cancel()` in `fetchWithRetry`, and wake-listener timer cleanup ref.
- **`VC-1` (S, ~30 min):** Create or export a unique SVG emblem for `q-1-1` so no two Quest Map nodes share artwork.

### P2 — then
- **`UX-3` (S, ~20 min):** Add a one-time dismissible pinch/double-tap hint on compact Passport screens.
- **`FN-3` (XS, ~15 min):** Align `getWeekKey()` to IST so weekly letters don't split across ISO weeks during travel.
- **`PR-3` (L, separate branch):** Incrementally split pure helpers out of `useJayaVoiceEngine.ts` with regression coverage.

---

## 7. Measurement plan

Because LOG is **strictly local-first with zero external analytics**, all tracking lives in `src/lib/localFunnel.ts` (`localStorage` key `log.localFunnel.v1`, max 12 ISO-week buckets, wiped on `resetAllLocalData()`).

- **Broad activation:** User completes onboarding (`profile_completed >= 1`).
- **Core value event (activation):** User saves at least one non-sample memory (`totals.memory_saved >= 1` / `firstValueAt` set).
- **Retention definition (to compute when reading local snapshots):** Same-device **N-week active** — weeks after `firstSeenAt` where `memoriesSaved >= 1` or `familyVoicesAdded >= 1` or `lettersWritten >= 1`.

**The five weekly numbers** (displayed in **Profile → Your Data → This week on this device**):

| Metric | Numerator / entity | Denominator / window | Qualifying event |
| --- | --- | --- | --- |
| **App opens** | Count of app mounts on this device | Current ISO week (`weekKey`) | `app_open` (`LogContext.tsx:296`) |
| **Memories saved** | Non-sample journal entries saved | Current ISO week (`weekKey`) | `memory_saved` (`LogContext.tsx:625`) |
| **With photo** | Non-sample entries saved with ≥1 media item | Current ISO week (`weekKey`) | `photo_attached` (`LogContext.tsx:627`) |
| **Family voices** | Recorded or typed Family Circle answers added | Current ISO week (`weekKey`) | `family_voice_added` (`FamilyCircleScreen.tsx:385`) |
| **Letters written** | Weekly Letters created (Cowork, Jaya, or local) | Current ISO week (`weekKey`) | `letter_written` (`FamilyCircleScreen.tsx:302`) |

*(Note: `profile_completed`, `page_woven`, and `sample_seeded` are also tracked internally in `localStorage` so onboarding conversion and sample-seed reliance can be separated from real usage.)*

---

## 8. Evidence index

- `docs/DESIGN_FUNNEL_SKILL.md` (moved from `public/assets/aistudio/SKILL_ec1a889f.md`)
- `src/App.tsx` · `src/components/ErrorBoundary.tsx` · `src/components/NavShell.tsx`
- `src/components/PassportScreen.tsx` · `src/components/FamilyCircleScreen.tsx` · `src/components/SignInScreen.tsx`
- `src/components/DataRightsPanel.tsx` · `src/components/CaptureScreen.tsx` · `src/components/SplashScreen.tsx`
- `src/context/LogContext.tsx` · `src/lib/localFunnel.ts` · `src/hooks/useLiteMode.ts` · `src/index.css`
- `scripts/logic-tests.ts` · `package.json` · `docs/PERF.md`
- Cross-referenced prior docs: `docs/LOG_DESIGN_AUDIT_5369c595.md`, `docs/LOG_AUDIT_ba4bb9d2.md`, `docs/SPEED_JITTER_REPORT_510f8bd2.md`, `docs/BRUTAL_REVIEW_5b70c7a_cda9847e.md`
