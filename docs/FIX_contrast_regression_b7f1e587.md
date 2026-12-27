# Fix: `npm test` fails after `3b2d7f0` — theme-contrast check

**Repo:** `LOG-Website` @ `3b2d7f0` ("fix(quest): update text contrast in quest detail modals")
**What fails:** `npm test` → the last step, `scripts/theme-contrast.ts`, exits 1:

```
Theme contrast check FAILED:
  - src/components/quest/QuestDetailModals.tsx:327 uses text-black without dark:text-*
  - src/components/quest/QuestDetailModals.tsx:349 uses text-black without dark:text-*
  - src/components/quest/QuestDetailModals.tsx:352 uses text-black without dark:text-*
```

Typecheck, 26 agent, 76 logic and 54 server checks all pass. Only the contrast guard fails.

## Why

`3b2d7f0` replaced the theme-aware classes with forced black in the two "fun fact" cards of
`src/components/quest/QuestDetailModals.tsx`:

- line 324 → `text-[#000000]! dark:text-[#000000]!` (black in **both** themes)
- lines 327, 349, 352 → plain `text-black`

Two problems, one of them the test failure:

1. `text-black` with no `dark:` pair is exactly what `scripts/theme-contrast.ts` forbids — hence the
   red `npm test`.
2. Forcing `#000000` in dark mode is unreadable: the sheet is a dark glass panel in `dark` and
   `starry` themes (starry also carries the `dark` class), so black text on it disappears.

## The fix — one file, 4 class strings

In `src/components/quest/QuestDetailModals.tsx`, use the theme token `text-ink-black` (it is
`#1C1B19` in the light theme and `#F5F1E8` in dark/starry, so it is high-contrast in all three):

| Line | Before | After |
| --- | --- | --- |
| 324 | `text-[#000000]! dark:text-[#000000]!` | `text-ink-black` |
| 327 | `text-black` | `text-ink-black` |
| 349 | `text-black` | `text-ink-black` |
| 352 | `text-black` | `text-ink-black` |

The full class strings after the change:

```tsx
<p className="font-friendly text-xs font-extrabold text-ink-black">
  Upcoming Quest Teaser
</p>
<p className="font-friendly text-xs text-ink-black mt-1 leading-relaxed">
  {selectedQuest.upcomingTeaser}
</p>
```

```tsx
<p className="font-friendly text-xs font-extrabold text-ink-black">
  {isMilestoneCompleted(progressMap[selectedQuest.id]) ? 'Unlocked Reward Fact' : 'Reward Fact (Log to unlock)'}
</p>
<p className="font-friendly text-xs text-ink-black mt-1 leading-relaxed">
  {isMilestoneCompleted(progressMap[selectedQuest.id])
    ? selectedQuest.unlockedRewardFact
    : 'Record this milestone with Jaya or mark it complete to reveal the science reward fact.'}
</p>
```

Or just apply the patch:

```bash
git apply fix-contrast-regression.patch
npm run typecheck && npm test
```

## Verified after the change

```
npm run typecheck   # clean
npm test            # 26 agent + 76 logic + 54 server checks passed
                    # All theme contrast checks passed (0 unpaired text-black usages).
```

## Rule to keep

Any text on a surface that changes with the theme uses a token (`text-ink-black`,
`text-on-surface-variant`, …) — never `text-black` / `text-white` / `text-[#000000]` without a
`dark:` pair. `scripts/theme-contrast.ts` runs in `npm test` and will catch the next one.
