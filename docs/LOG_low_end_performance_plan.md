# LOG — low-end device performance plan

Repo: `akshitofficial1212-coder/LOG-Website` · commit `33e0e6f` · build `2026-12-26.29`
Scope: make the app smooth on a low-end Android (4 GB RAM, mid-tier CPU, ~4× CPU throttle)
**without removing a feature, a transition, an effect or a visual, and without adding a
light-mode toggle.**

Rule for every item: the change must be invisible on a capable device and must keep the effect on
a weak one. Where an effect is expensive, the fix is to make it cheaper — not to delete it. The
existing `.lite` mode (`useLiteMode.ts`, `index.css` `.lite …`) stays as the last-resort, automatic,
`prefers-reduced-motion` / `save-data` path — it is not the plan, and it does not get a button.

---

## 0 · What is actually costing frames (measured in the repo)

| Measure | Now | Where |
| --- | --- | --- |
| `public/` payload | **4.3 MB** | `public/` |
| Dead images shipped and never referenced | **3.47 MB** | `public/assets/aistudio/` |
| `backdrop-blur*` classes in components | **47** | 10 component files |
| Infinite CSS animations | **22** | `src/index.css` |
| `will-change` rules (permanent layers) | **12** | `src/index.css` |
| Animated backdrop nodes (fireflies, clouds, butterflies) | **~33** | `StorybookBackdrop.tsx:61-95` |
| Passport leaves always in the DOM | **8 leaves × 2 faces = 16 spreads** | `PassportScreen.tsx:826-890` |
| Passport re-renders per pointer/touch move | **1 full re-render** | `PassportScreen.tsx:486`, `:419` |
| `setMicLevel` state updates while recording | **~15 / s** | `useJayaVoiceEngine.ts:2439`, `:3282` |
| `<img>` tags / with `loading="lazy"` | **21 / 6** | components |
| Google Fonts stylesheets | **2** (5 families + per-language Noto ×4 weights) | `index.html:38-50`, `LogContext.tsx:330-345` |
| Long-running `requestAnimationFrame` loop | 1 (backdrop parallax, never idles) | `StorybookBackdrop.tsx:139-160` |

Nothing below changes what the parent sees on a good phone.

---

## P0 — 1 · Delete 3.47 MB of images nothing references (5 min, zero risk)

`public/assets/aistudio/` ships five files that no file in `src/` or `index.html` mentions:

| File | Size | Refs |
| --- | --- | --- |
| `ai-studio-2026-builder-passport-1_d39a32ca.png` | 3.08 MB | 0 |
| `image_f6ecfc23.png` | 140 KB | 0 |
| `image_8c15fd7c.png` | 121 KB | 0 |
| `image_815f3f92.png` | 113 KB | 0 |
| `image_16712872.png` | 10 KB | 0 |

Keep `fox_a31d2b56.webp`, `lion_8b40923f.webp`, `owl_f9a8fb5b.webp` — `PassportArt.tsx:67-69` uses
them. Everything else in `public/` is referenced.

```bash
git rm public/assets/aistudio/ai-studio-2026-builder-passport-1_d39a32ca.png \
       public/assets/aistudio/image_16712872.png public/assets/aistudio/image_815f3f92.png \
       public/assets/aistudio/image_8c15fd7c.png public/assets/aistudio/image_f6ecfc23.png
```

This is a **payload** win (first load, and every reinstall of the PWA), not a frame win — do it
first because it costs nothing.

---

## P0 — 2 · Stop re-rendering the Passport on every gesture frame (1–2 h)

`pan` and `zoom` are React state (`PassportScreen.tsx:83-84`) and `setPan` is called from
`handlePointerMove` (`:486`) and the touch handler (`:419`). Every pointer move re-renders
`PassportScreen` — and with it the whole `leaves` tree (16 spreads of dense JSX, `:545`), even
though the only thing that changed is one `transform` on the book scene (`:705`).

**Fix — keep the state, drive the gesture from a ref:**

```tsx
// PassportScreen.tsx
const sceneRef = useRef<HTMLDivElement | null>(null);
const panRef = useRef({ x: 0, y: 0 });

const applyTransform = () => {
  const el = sceneRef.current;
  if (!el) return;
  el.style.transform = `translate3d(${panRef.current.x}px, ${panRef.current.y}px, 0) scale(${effectiveScale})`;
};

const handlePointerMove = (e) => {
  if (!mouseDragRef.current.active) return;
  // …same dx/dy maths…
  panRef.current = clampPan(mouseDragRef.current.panStartX + dx, mouseDragRef.current.panStartY + dy, zoom);
  applyTransform();                      // one style write, no React render
};

const handlePointerUp = () => {
  // …existing logic…
  setPan(panRef.current);                // commit once, on release
};
```

Same for the touch path (`:419`) and the pinch path (`:204-210`): write the transform on every
move, `setPan` on `touchend`. The visuals are identical — the transform still comes from the same
`clampPan` maths — but the 16-spread tree is no longer reconciled 60–120 times a second.

Keep `setPan` for the non-gesture paths (double-tap focus, reset, spread change) — they are
one-off and cheap.

---

## P0 — 3 · The mic level is a 15 Hz re-render of Capture (30 min)

`onLevel: (level) => setMicLevel(level)` (`useJayaVoiceEngine.ts:2439` and `:3282`) fires every
~65 ms while recording (`voicePipeline.ts` throttles it), and `micLevel` is read in
`CaptureScreen.tsx:358` and `:622`. That is ~15 re-renders of a 1,100-line screen per second while
the parent is speaking — the exact moment the app must feel light.

**Fix — write the level into a CSS variable on the meter element, not into state:**

```tsx
// CaptureScreen.tsx — the two meters
<div ref={meterRef} className="h-1.5 rounded-full bg-coral-joy" style={{ width: 'var(--mic, 12%)' }} />

// in the engine, where onLevel is passed:
onLevel: (level) => {
  const pct = `${Math.max(12, Math.round(level * 100))}%`;
  document.documentElement.style.setProperty('--mic', pct);
},
```

Delete `const [micLevel, setMicLevel] = useState(0)` once nothing reads it. The meter still moves
on every level change — via a CSS variable, not a React render.

---

## P1 — 4 · `backdrop-filter` is the single most expensive effect in the app (2–3 h)

47 `backdrop-blur*` classes across 10 files (`QuestDetailModals.tsx` alone has 14). Each one makes
the compositor re-blur everything behind it, **every frame**, for as long as it is visible.

Three changes keep the look and cut the cost:

**4a — bake the blur where the backdrop never moves.** Over the static storybook art (no
animation behind the card), a flat tint of the same average colour is indistinguishable from
`backdrop-blur` — because the pixels behind it never change, the blur result never changes either.

```css
/* index.css — replace `backdrop-blur-md bg-cream-card/86` on static cards with: */
.surface-baked {
  background: linear-gradient(180deg, rgba(255,253,248,0.94), rgba(255,253,248,0.90));
  /* no backdrop-filter */
}
```

Apply it to the cards that sit over the static art (modals, the drawer panel, toasts). Keep real
`backdrop-blur` only where the backdrop is moving — the nav bars over the ken-burns scene, the
tour bubble.

**4b — never animate an element that sits under a blur.** Check the blurred nav bars: the
butterflies and clouds drift *behind* them, so the blur re-runs every frame for the whole life of
the screen. Either raise the animated layer above the bar's blur region, or pause the drift while
a blurred bar is on top (`animation-play-state: paused` on `.storybook-*` while a modal is open —
see item 5).

**4c — one blur per surface, not per child.** `QuestDetailModals.tsx` stacks 14 blurred nodes in
one sheet; collapse them into one blurred parent with solid children.

Measure it: DevTools → Rendering → "Paint flashing" and the FPS meter while opening the quest sheet
on a 4× CPU throttle. The frame drops should disappear without the sheet looking different.

---

## P1 — 5 · Pause offscreen animations (IntersectionObserver) (45 min)

Today only `.tab-hidden` pauses the loops (`index.css:1593-1601`) — i.e. only when the whole tab
is hidden. While the tab is visible, all 22 infinite animations run: 12 fireflies (2 nodes each),
3 clouds, 3 butterflies with a 0.36 s wing flap, sunbeam, medallions, mascot bob.

**Fix — pause per element when its layer is out of view, keep it running when it is in view:**

```ts
// StorybookBackdrop.tsx — one observer on the backdrop layer
const io = new IntersectionObserver(([entry]) => {
  layerRef.current?.classList.toggle('storybook-asleep', !entry.isIntersecting);
}, { rootMargin: '120px' });
io.observe(layerRef.current!);
```

```css
.storybook-asleep .storybook-firefly-drift,
.storybook-asleep .storybook-firefly-glow,
.storybook-asleep .storybook-butterfly,
.storybook-asleep .storybook-cloud,
.storybook-asleep .storybook-sunbeam,
.storybook-asleep .storybook-kenburns { animation-play-state: paused !important; }
```

The effect is unchanged when it is on screen — this only stops paying for pixels nobody can see
(e.g. the whole backdrop while the passport is open).

Same idea for `.medallion-icon-wave`, `.quest-ember`, the mascot bob and the tour bubble.

---

## P1 — 6 · `will-change` is set permanently on 12 rules (20 min)

`index.css:469, 479, 1241, 1327, 1681, 1687, 1693, 1714, 1719` — every firefly (24 nodes), every
butterfly, the ken-burns layer, the parallax stage keep a GPU layer alive forever. On a 4 GB phone
that is real texture memory, and it is what makes long sessions janky.

**Fix — promote only while it is moving.** Keep `will-change: transform` on the element that is
animating, remove it from the long-lived wrapper (`.storybook-parallax-stage`), and drop it from
the fireflies (their animation is already `transform`, the compositor promotes them on its own):

```css
/* delete will-change from .storybook-firefly-drift / -glow / .storybook-butterfly */
.storybook-parallax-stage { will-change: auto; }
```

Rule of thumb: at most ~6–8 permanently promoted layers in the whole app.

---

## P1 — 7 · The passport keeps 16 spreads mounted (45 min)

`PassportScreen.tsx:836-850` hides far leaves with `visibility: hidden` — good for paint, but the
DOM (and its style/layout work) is still there: 8 leaves × 2 faces of dense spread JSX.

**Fix — add `content-visibility: hidden` (or `contain: strict`) to the leaves that are not near
the active spread:**

```tsx
<div
  className={`bp-leaf … ${!isNearActiveSpread ? 'bp-leaf-no-transition bp-leaf-parked' : ''}`}
  …
>
```

```css
.bp-leaf-parked { content-visibility: hidden; contain: strict; }
```

`content-visibility: hidden` skips rendering work for the subtree entirely and keeps the DOM (so
the refs the turn ribbon uses still exist). Keep the 4-leaf window
(`i >= spreadIndex - 2 && i <= spreadIndex + 1`) exactly as it is — the turning leaf is always
inside it.

---

## P2 — 8 · Images: 15 of 21 `<img>` have no `loading="lazy"` (30 min)

Add `loading="lazy" decoding="async"` to every image that is not in the first viewport, and keep
the hero/splash images eager (`SplashScreen.tsx:59` is the LCP image — it already has
`fetchPriority="high"`; do not make it lazy).

Check the ones that are lists or grids: `CollapsibleMomentsList.tsx:144`,
`passport/PassportSpreadsA.tsx:51` (memory photos), `passport/PassportArt.tsx:87`,
`passport/PassportCardModal.tsx:67`, `mascot/Mascot.tsx:23`, `mascot/MascotPicker.tsx:54`,
`tour/DemoShowcaseModal.tsx:101`, `NavShell.tsx:112,129,349`, `SignInScreen.tsx:237,289`,
`MilestoneMedallionIcon.tsx:52` (19 medallions — lazy here matters).

Also add explicit `width`/`height` where missing (most already have them via `APP_IMAGES`) so a
late image cannot push the layout.

---

## P2 — 9 · Fonts (45 min)

Two `<link>` stylesheets (`index.html:38-50`): the blocking one is fine (Fraunces 700 + Nunito
600/700). The deferred one asks for **five families**: DM Mono 400/500, Fraunces italic 500 + 800,
Nunito 500/800, **Noto Sans Devanagari 400/600/700**.

- Drop the weights the UI does not use: Nunito 800 and Fraunces italic 500/800 are barely used —
  grep the classes before removing each one.
- The per-language Noto font (`LogContext.tsx:330-345`, `languageFonts.ts`) requests
  `wght@400;500;600;700` for every language. The UI uses `font-medium` (500), `font-semibold`
  (600) and `font-bold` (700) — 400 is the body default. **Cut to `400;700`** and let 600 fall back
  to 700 for the handful of semibold labels (verify visually); that halves the Indic font bytes,
  which are the biggest single font payload in the app.
- Keep `display=swap` (already set).

---

## P2 — 10 · The backdrop parallax never idles (20 min)

`StorybookBackdrop.tsx:139-160`: the rAF loop runs while the tab is visible even when the pointer
has not moved for minutes, writing two CSS variables every frame.

**Fix — stop when settled, restart on the next input:**

```ts
const tick = () => {
  const dx = targetX - currentX;
  const dy = targetY - currentY;
  if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) { rafId = 0; return; } // settled → idle
  currentX += dx * 0.12; currentY += dy * 0.12;
  el.style.setProperty('--parallax-x', `${currentX.toFixed(2)}px`);
  el.style.setProperty('--parallax-y', `${currentY.toFixed(2)}px`);
  rafId = requestAnimationFrame(tick);
};
// in handlePointerMove / handleTouchMove / gyro callback:
if (rafId === 0) rafId = requestAnimationFrame(tick);
```

Identical motion, zero frames at rest.

---

## P2 — 11 · Small things worth doing in the same pass (30 min)

- **`content-visibility: auto` on the long lists** (moments list rows, the activity log, the
  medallion list) with `contain-intrinsic-size` so scrolling stays stable.
- **`will-change` on the turning leaf**: `CurvedTurnLeaf` sets `will-change: transform` on 8
  strips per turn — that is correct; just make sure the strips are removed on `onComplete`
  (they are, via `turnState` nulling).
- **`text-rendering`/font smoothing** are fine — nothing to change.
- **The 60 s theme interval** (`LogContext.tsx:309`) is cheap; leave it.
- **The gallery sync timer** (`LogContext.tsx:426`, every 2 min) already skips when hidden; leave.

---

## What this plan deliberately does NOT do

- Does **not** remove or shorten any transition (route enter, sheet enter, page turn, mascot, tour).
- Does **not** turn `.lite` on by default, and does **not** add a light-mode / lite toggle — the
  existing automatic `.lite` path stays exactly as it is for `prefers-reduced-motion` and
  `save-data`.
- Does **not** drop the butterflies, fireflies, clouds, sunbeam, ken-burns or the mascot.
- Does **not** make the hero/splash image lazy — it is the LCP element.
- Does **not** touch the AI pipeline, IndexedDB schema or the Sarvam routes.

---

## Order of work, and how to prove each one

| # | Change | Effort | Win |
| --- | --- | --- | --- |
| 1 | delete 5 unreferenced images (3.47 MB) | 5 min | payload |
| 2 | passport pan/zoom via ref, commit on release | 1–2 h | gesture smoothness |
| 3 | mic level → CSS variable | 30 min | recording smoothness |
| 4 | bake blur on static surfaces, keep it on moving ones | 2–3 h | steady-state FPS |
| 5 | IntersectionObserver pause for offscreen loops | 45 min | idle + battery |
| 6 | trim `will-change` | 20 min | GPU memory |
| 7 | `content-visibility: hidden` on parked leaves | 45 min | passport open time |
| 8 | lazy/async on the 15 images | 30 min | first load |
| 9 | font weights | 45 min | first load (Indic) |
| 10 | parallax idle-stop | 20 min | idle CPU |
| 11 | misc (lists, etc.) | 30 min | scroll |

**Measure before and after** with the script that already exists:

```bash
npm run build && npm run perf:report
```

and in Chrome DevTools on a phone-sized viewport with **CPU 4× slowdown** and **Fast 3G**:
Performance → record a page turn, a passport pinch and a 10 s voice recording. Record: frame
drop %, long tasks, and the JS heap after 2 minutes. The three screens to check are Capture,
Quest Map (sheet open) and Passport (page turn).

Expected after items 1–3: the page turn and the pinch stop producing long tasks at all (they are
currently React renders, not animation cost). After 4–7: the steady-state FPS on the backdrop
screen stops dropping below 60 on a mid phone.
