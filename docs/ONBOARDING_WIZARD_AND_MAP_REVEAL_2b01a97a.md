# Onboarding wizard + a quieter Quest Map — patch for `dab477a`

**Repo:** `LOG-Website` · **Base:** `dab477a` ("refactor: optimize font loading, caching strategy, and performance budgets")
**Patch:** `onboarding-wizard-and-map-reveal.patch` (2 files) — applies cleanly to `dab477a`
**Verified here:** typecheck clean · `npm test` → 26 agent + 78 logic + 54 server + theme contrast pass ·
eslint 0 problems on both touched files.

---

## 1. What the newest push already did (checked)

`dab477a` implemented most of the speed report:

- **Emblems are PNG now** (19 files, `01_first_smile.png` …), no more base64 inside SVG.
- **`src/hooks/useLiteMode.ts`** — reduced-motion / low-memory / data-saver detection.
- **Splash no longer lazy**, and it waits for the target screen's chunk with a 450 ms minimum
  (`SplashScreen.tsx`) instead of a fixed 900 ms.
- **Idle prefetch** of the remaining screens after first paint (`App.tsx`).
- Fonts, `sw.js` caching and `docs/PERF.md` budgets updated.

One thing came back: **`public/assets/aistudio/SPEED_JITTER_REPORT_510f8bd2.md`** is served from
the live app again (4th time an internal doc lands in `public/`). Delete the folder — the same file
belongs in `docs/`.

---

## 2. What this patch changes

### A. First-run onboarding becomes a four-step wizard (`SignInScreen.tsx`)

The whole form used to be one screen: child name, DOB, start year, your name, co-parent, two
language pickers, consent and the save button — 7 controls and a checkbox at once.

Now, on first run only, it is one small group per screen:

| Step | What it shows |
| --- | --- |
| **1 of 4 · The child** | Child's name (optional), Date of birth, Start year — plus the "Try with sample data" shortcut |
| **2 of 4 · The grown-ups** | Your name, Co-parent / caregiver (optional) |
| **3 of 4 · Languages** | Jaya voice language, Second parent / dub language (+ the Call Jaya link if configured) |
| **4 of 4 · Consent** | The DPDP consent checkbox, the recorded date, and **Save & Open Quest Map** |

- A progress line at the top of the form: **"Step 1 of 4"**, the step name, and a thin bar that
  fills as you go (`transition-[width]`, 300 ms).
- **Next** (black, full width) on steps 1–3, **Back** (outlined) on steps 2–4.
- The submit button only exists on step 4 — so nobody can hit "Save" before the consent step.
- **Editing an existing profile is unchanged**: when `profile.hasCompletedProfileSetup` is true,
  `showStep()` returns true for every group and the old single-screen form renders as before, with
  no progress bar and no Next/Back.
- "Try with sample data" now fills the fields *and jumps to step 4*, so the parent only has to tick
  the consent box and save.

Code: `TOTAL_STEPS = 4`, `STEP_LABELS`, `const [step, setStep] = useState(0)`,
`isFirstRun`, `showStep(n)`; the four field groups are wrapped in `{showStep(n) && (<> … </>)}`.

### B. The Quest Map reveals at most four labels at a time (`QuestMapScreen.tsx`)

Before: an `IntersectionObserver` set `data-revealed` per node inside a ±10% band, so every label
in that band was fully visible — on a phone that is 6–8 labels at once, a wall of text.

Now: one rAF-throttled scroll/resize handler keeps **the four labels closest to the middle of the
screen** revealed and fades the rest (`data-revealed="false"` — the existing CSS handles the fade,
and reduced-motion still reveals everything). The observer is gone, so there is no per-node
callback work while scrolling.

```ts
const MAX_REVEALED = 4;
// …on each frame: measure the nodes in view, sort by distance to the viewport centre,
// mark the first four revealed and everything else false.
```

---

## 3. Apply

```bash
git apply onboarding-wizard-and-map-reveal.patch
npm run typecheck && npm run lint && npm test
```

### By hand

1. `src/components/SignInScreen.tsx`
   - add `TOTAL_STEPS = 4` and `STEP_LABELS` above the component;
   - add `const [step, setStep] = useState(0)`, `isFirstRun`, `showStep = (n) => !isFirstRun || step === n`;
   - wrap the four field groups (child / grown-ups / languages / consent+submit) in
     `{showStep(n) && (<> … </>)}`;
   - insert the "Step {n} of {TOTAL_STEPS}" header right after `<form …>` and the Next/Back buttons
     right before `</form>`;
   - the "Try with sample data" block becomes `{isFirstRun && step === 0 && (…)}` and its handler
     calls `setStep(TOTAL_STEPS - 1)`.
2. `src/components/QuestMapScreen.tsx` — replace the `IntersectionObserver` block in the
   "scroll-linked uncover" effect with the four-label rAF reveal shown in the diff.

---

## 4. Not in this patch, worth doing next

- Delete `public/assets/aistudio/` (again) and keep those docs in `docs/` only.
- The Quest Map still renders all 19 emblem `<img>`s up front; `loading="lazy"` is on them, but the
  list is not virtualised — if scroll still feels heavy on a low-end phone, window the list
  (render ±3 nodes around the visible one).
- The onboarding still asks for *Start Year* on step 1; it is derivable from the date of birth for
  almost everyone — a candidate for removal in a later pass.
