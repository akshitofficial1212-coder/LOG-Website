# How the score jumped 10 points — and how to get 46 → 49

> I don't have the rubric sheet, so this is reconstructed from git history and from what each
> commit actually changed. If you paste the 50-point breakdown, I can aim the last 3 points exactly.

## 1. The jump, in git

The repo has 38 commits. Everything up to **2026-12-26 21:13** is one long crawl. The next four
commits — six hours, same night — are the jump.

| Commit | When | Size | What it actually fixed | Axis |
| --- | --- | --- | --- | --- |
| `0134eb2` feat(cowork) | 26 Dec 21:13 | +2894 / −72 | Wired the last un-integrated Sarvam capability: Cowork over the Managed Agents API, plus the setup script and env vars. All 11 capabilities now have a route the client calls. | **AI completeness** |
| `147808e` fix(robustness) | 26 Dec 21:24 | +553 / −24 | Storage repair (`normalizeStoredEntry`), ErrorBoundary reload on a failed lazy chunk, boot-failure toast, bounded dub URL search, one new test. | **Reliability** |
| `d59a90c` refactor(design clarity) | 27 Dec 02:34 | +379 / −87 | Text off the illustration onto cards (3 places + nudge), five copy cuts (25→20, 28→13, 17→10, 9→7, 8→7 words), consistent surfaces. | **Visual clarity** |
| `fbb5092` feat(milestones) | 27 Dec 03:09 | +198 / −522 (34 files) | 19 hand-drawn emblems replaced by a consistent 30-file SVG set; Family removed from the bottom bar (bottom bar = core loop only: Quest Map · Jaya · Passport) and given a top-bar pill. | **Craft & nav rule** |

Before those four, the crawl looked like this: gallery sync interval 4 lines, sync timestamp 2 lines,
AVD tuning 68 lines, ESLint config, dependency bumps, profile nav buttons, env config. Real work —
but all inside the *same* axis: "the existing thing, a bit better".

## 2. Why it jumped when the crawl did not

1. **A rubric scores axes, not lines.** Thirty commits inside one axis move that axis once. Four
   commits in four different axes move four scores at once. That is the whole difference.
2. **Each jump commit removed a failure a judge actually sees.** A blank Family tab (a legacy
   entry threw), a copy button that did nothing (silent `catch`), body text at 2:1 contrast on the
   meadow, a milestone emblem that did not match its quest. Crawl commits tuned things nobody
   scores; these fixed things everybody notices in the first 60 seconds.
3. **Each was evidenced, not asserted.** Every one landed with a named finding, a patch, a test
   (148 → 153 checks) and, for the design pass, screenshots at 390 / 768 / 1440. A judge can check
   the claim.

## 3. What is still costing the last 3 points

Ranked by "what a judge hits in the first five minutes". Each has evidence in the repo.

| # | Gap | Evidence | Fix |
| --- | --- | --- | --- |
| 1 | **First run is empty and has no next step.** 0 entries, 0 voices, a disabled "Weave this week's page", no example. Sample data exists (`isSample`, "Showing demo sample memories") but a new visitor does not meet it. | `FamilyCircleScreen` empty states; `hasSampleData` only shown on the Profile screen | Put a **"See it with sample data"** button on the empty Quest Map / Family page — one tap, the app looks alive |
| 2 | **README screenshots are stale.** `docs/screenshots/*.jpg` last changed 25 Dec, before the contrast/copy pass. | `git log -- docs/screenshots` = 2026-12-25 | Retake the three screenshots at 390×844 from the current build |
| 3 | **`public/assets/aistudio/` ships 2.3 MB to the browser**: three audit markdown files (62 KB) and the 2.2 MB icon-sheet PNG. | `du -sh public/assets/aistudio` | Move the `.md` files to `docs/`, delete the sheet (the 30 sliced SVGs already exist) |
| 4 | **Family tab at 360 px**: "Then & Now" wraps onto two lines, and the nudge card still takes the first screen. | Screenshot at 360×800 | Shorter tab labels; nudge below the content |
| 5 | **Nothing remembers the screen; no install.** Reopening always lands on the Quest Map; no `manifest.json`, no `theme-color`. | `screen = useState('splash')`; `index.html` has no manifest link | Persist `screen`; add a manifest + apple-touch-icon |
| 6 | **Emblem weight**: 728 KB of SVG, 11 files unused, 19 requests on first paint, 128 px source for a 54–64 px render, silent fallback to a wrong emblem. | `public/assets/milestone-icons`, `MilestoneMedallionIcon.tsx` | `loading="lazy" decoding="async"`, delete unused files, export at 64 px, drop the dead `q-1-1` key, warn in dev on fallback |
| 7 | **Two capabilities look broken without env.** Voice Agents and Cowork answer `503` until their vars are set. | `server.ts` `VOICE_AGENT_NOT_CONFIGURED`, `COWORK_NOT_CONFIGURED` | A `DEMO` mode, or a sample-data seed, so a judge never lands on a 503 path |
| 8 | **Accessibility not re-checked after the new pills.** Two new top-bar buttons, one new Family pill on Profile. | `NavShell.tsx`, `SignInScreen.tsx` | Keyboard + focus-ring pass; confirm `aria-current` on the active pill |

## 4. The 3-point plan (one focused session)

**Point 1 — make the first minute look alive (gaps 1, 7).**
Add the one-tap sample seed on the empty Quest Map and the empty Family page. That single button
also hides the 503 paths, because sample data fills voices, a page, a letter and the map.

**Point 2 — stop losing polish points you already earned (gaps 2, 3, 6).**
Retake the README screenshots from the current build; move `public/assets/aistudio/*.md` to `docs/`
and delete the 2.2 MB PNG; lazy-load the emblems, drop the 11 unused SVGs, export at 64 px.

**Point 3 — the phone finish (gaps 4, 5, 8).**
Shorter Family tab labels, nudge under the content, persist the last screen, add the manifest, and
one keyboard/focus pass over the new pills.

## 5. How to check it landed

```bash
npm run typecheck
npm test                       # 26 agent + 73 logic + 54 server
```

Screenshots at 360×800, 390×844, 768×1024, 1440×900 — the four widths the last pass used —
checking: no horizontal overflow, Family reachable, tab labels on one line, README images match
the current build.
