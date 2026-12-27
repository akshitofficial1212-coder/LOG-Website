# Speed & jitter report — LOG on a phone

**Repo:** `LOG-Website` @ `5389d10` · **Scope:** perceived speed, frame drops and layout jitter on
mobile — the splash, the Quest Map, and the transitions between screens.
**Method:** read the shipped code and count what runs per frame; the numbers below are from the
repo, not from a profiler run.

---

## 0. TL;DR — the six changes that matter

| # | Change | File | Why |
| --- | --- | --- | --- |
| 1 | **Don't lazy-load the splash** — it is the first thing painted | `src/App.tsx:24` | today the first paint is a text fallback while the splash chunk downloads |
| 2 | **Prefetch every screen on idle after first paint** | `src/App.tsx:41-47` | only Passport is warmed (after 1.2 s); Family, Quest Map, Capture and Sign In load on tap |
| 3 | **Let the splash wait for the next screen, not a fixed 900 ms** | `src/components/SplashScreen.tsx:8` | 900 ms is spent even when the chunk is already in memory, and is too short when it isn't |
| 4 | **A "lite mode" for low-end phones** (reduced motion · low memory · data saver) | new hook + `src/index.css` | switches off the 31 `backdrop-blur` surfaces and the firefly/butterfly layers in one class |
| 5 | **Solid cards on mobile instead of blurred glass** | 31 `backdrop-blur` usages | a blur layer re-reads what is under it every frame — the main scroll jank source |
| 6 | **Turn the 19 base64-in-SVG emblems into plain images** | `public/assets/milestone-icons/` | base64 costs +33%, and 19 of them decode when the map opens |

---

## 1. What is actually making it feel jittery

### 1.1 The first paint is a chain of three waits

```
index.html → main bundle → <Suspense> "Opening your book…"      (App.tsx:31-37)
                        → SplashScreen chunk (lazy)              (App.tsx:24)
                        → 900 ms timer                           (SplashScreen.tsx:8)
                        → QuestMapScreen chunk (lazy)            (App.tsx:15)
                        → 19 emblem images + the backdrop
```

Each step is a separate round trip. On a cold 4G phone that is what "the loading page feels slow"
is: the user sees *Opening your book…*, then the splash, then *Opening your book…* again, then the
map.

### 1.2 What runs on every screen, all the time

`StorybookBackdrop` is rendered on every screen (`App.tsx:101`) and keeps running:

- **9 fireflies** (`StorybookBackdrop.tsx:60`) — each with a drift animation *and* a glow animation = 18
  running animations.
- **butterflies** with flight animations on the Quest Map.
- a **window-level `pointermove` parallax** (`StorybookBackdrop.tsx:267`) — fires on every finger move.
- **32 keyframes** in `src/index.css`, 5 `will-change` declarations.
- **31 `backdrop-blur` surfaces** across the components — the glass cards.

Only one keyframe animates a layout property (`loadFill` — the splash bar width); the rest use
`transform` / `opacity`, which is the right thing. Reduced motion is already honoured in the
backdrop and in `index.css` — that part is solid.

### 1.3 Assets on the map

- **19 emblems**, each a 64×64 **PNG embedded as base64 inside an SVG** (7–18 KB each → ~200 KB).
  Base64 adds a third, and each one is parsed when the map opens.
- **560 KB** of `.webp` art in `src/assets/images` (the map scene, the cottage, the fox).
- only **5** images in the whole app carry `loading="lazy"`.
- **5 Google Font families** in one blocking `<link>` in `index.html` (DM Mono, Fraunces, Noto Sans
  Devanagari, Nunito).

### 1.4 What is not the problem

- Route changes are already `transform`/`opacity` (`animate-route-enter`).
- `prefers-reduced-motion` is handled.
- The JS budget is healthy: `docs/PERF.md` — largest chunk 140 KB gzip against a 400 KB budget.

---

## 2. The plan

### P0 — first paint and prefetch (the "loading page feels slow" fix)

1. **Un-lazy `SplashScreen`** — import it directly in `App.tsx`. It is small and it is the first
   thing a user should see; a lazy splash guarantees a text fallback before it.
2. **Prefetch all screens on idle.** Replace the single Passport warm-up (`App.tsx:41-47`) with one
   idle task after first paint:

   ```ts
   useEffect(() => {
     const warm = () => {
       void import('./components/QuestMapScreen');
       void import('./components/PassportScreen');
       void import('./components/FamilyCircleScreen');
       void import('./components/CaptureScreen');
       void import('./components/SignInScreen');
     };
     const id = (window as any).requestIdleCallback?.(warm, { timeout: 2000 })
       ?? window.setTimeout(warm, 600);
     return () => { (window as any).cancelIdleCallback?.(id); window.clearTimeout(id); };
   }, []);
   ```

   Also add `<link rel="prefetch" href="...">` for the built chunks in `index.html` if you prefer
   the browser to do it.
3. **Splash waits for the target, not the clock.** In `SplashScreen.tsx`, start loading the next
   screen's chunk with the splash and leave when both are ready:

   ```ts
   const target = { quests: () => import('./QuestMapScreen'), family: () => import('./FamilyCircleScreen'), … }[nextScreen];
   Promise.all([target?.(), new Promise((r) => setTimeout(r, 450))]).then(() => setScreen(nextScreen));
   ```

   Minimum 450 ms so the logo doesn't flash, no fixed 900 ms on top of a network wait.
4. **Same-size fallback.** `ScreenFallback` is a text line (`min-h-[60dvh]`); replace it with a
   skeleton block of the same height so the screen never jumps when the chunk lands.

### P1 — the per-frame cost (the "jittery on the map" fix)

5. **A structured lite mode.** One hook, one class:

   ```ts
   // src/hooks/useLiteMode.ts
   export function useLiteMode() {
     const lite =
       window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
       (navigator as any).deviceMemory <= 4 ||
       (navigator as any).connection?.saveData === true;
     document.documentElement.classList.toggle('lite', lite);
   }
   ```

   Then in `index.css`: `.lite .backdrop-blur-*, .lite .storybook-firefly, .lite .storybook-butterfly,
   .lite .storybook-sunbeam { display: none }` and `.lite .glass { backdrop-filter: none }`.
   Low-end phones get a flat, fast app; everyone else keeps the illustration.
6. **No blur on mobile cards.** Of the 31 `backdrop-blur` uses, the cards don't need it — swap to
   solid `bg-cream-card` below `sm:` and keep the blur only from `md:` up. This is the single
   biggest scroll-jank fix: a blurred surface behind scrolling content is repainted every frame.
7. **Scope the backdrop animations.** Render the fireflies/butterflies only when
   `screen === 'quests'` (butterflies already are), add `contain: paint` on each layer, and pause
   animations when `document.visibilityState !== 'visible'`.
8. **Audit the 5 `will-change`s.** Keep them only on the elements that are actually animating; a
   permanent `will-change` on a big layer costs GPU memory on low-end Android.

### P2 — assets

9. **Emblems: PNG, not base64-in-SVG.** Save the same 64×64 art as `.png` files and point the map
   at them (`loading="lazy" decoding="async"` are already on the component). ~33% smaller, decoded
   off the main thread, and cached per file.
10. **Give every image a size.** `width`/`height` on each `<img>` (the emblem already has them),
    `decoding="async"`, and `fetchpriority="high"` on the map's backdrop image — it is the LCP
    element. Add `loading="lazy"` to the images below the fold.
11. **Fonts.** Five families in one blocking link. Load only the weights used above the fold
    (Fraunces 700, Nunito 600) and let the rest come from the fallback; `display=swap` is already on.

### P3 — transitions that feel intentional

12. **One motion token.** Every screen change: 180–220 ms, `opacity 0→1` + `translateY(4px)→0`,
    `ease-out`. `animate-route-enter` already does this — use it everywhere and nowhere else.
13. **Don't remount for same-screen updates.** `<div key={screen}>` (`App.tsx:104`) is right for a
    screen change; make sure a tab switch inside Family (This week / Then & Now / Letter) does not
    re-key the whole screen.
14. **Skeletons, not spinners, for anything over 150 ms.**

---

## 3. How to prove it improved

Measure on a **throttled phone profile** (Chrome DevTools: 4× CPU, Fast 3G), not on the laptop:

| Metric | Where | Target |
| --- | --- | --- |
| LCP (map open) | Lighthouse mobile | < 2.5 s |
| INP on a map tap | DevTools Performance | < 200 ms |
| CLS | Lighthouse | < 0.1 |
| Long tasks > 50 ms during map scroll | Performance recording | none |
| Frame drops while scrolling the Family tab | Performance (Frames) | 0 dropped |

Add a cheap guard to `scripts/perf-report.ts` (it already reads `dist/`): fail if the emblem folder
grows past 200 KB or the largest chunk past 400 KB gzip.

---

## 4. Order of work

| Step | Work | Effort | Effect |
| --- | --- | --- | --- |
| 1 | Un-lazy splash, splash waits for target, skeleton fallback | 1 h | kills the double "Opening your book…" flash |
| 2 | Idle prefetch of all screens | 30 min | every screen opens instantly after the first paint |
| 3 | Lite mode + no blur on mobile cards | 2–3 h | the map stops dropping frames on mid-range Android |
| 4 | Backdrop animations scoped + paused off-screen | 1 h | less work on every screen, not just the map |
| 5 | Emblems → PNG, image sizes, `fetchpriority` | 1 h | faster map open, no layout shift |
| 6 | Fonts trimmed | 30 min | faster first paint |
| 7 | Measure and record the five numbers above | 1 h | the claim is checkable |
