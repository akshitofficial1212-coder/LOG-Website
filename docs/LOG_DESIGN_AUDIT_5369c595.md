# LOG — design clarity, wording and breakpoint audit

**Repo:** `github.com/akshitofficial1212-coder/LOG-Website` · commit `0134eb2`
**Checked:** 2026-12-27 · real screenshots of the running app at **390×844 (phone)**, **768×1024 (tablet)**,
**1440×900 (laptop)**; visible word counts read from the DOM.
**Fixed here:** `design-clarity.patch` (2 files, Family tab + Profile screen).
Everything else below is a concrete instruction, with the class or the copy to change.

---

## 1. What the stress test found, most damaging first

### A. Body copy sits directly on the illustration — unreadable in 3 places — FIXED
**Where:** `FamilyCircleScreen.tsx` header (`<header>` at ~line 691), the `Jaya's pen` `<label>` (~1009),
the closing note (~1347); the nudge card (`bg-meadow-light/50`, ~706).

The app paints `StorybookBackdrop` (a full-bleed meadow/cottage illustration) behind every screen.
On the Family tab the intro paragraph, the pen picker and the footer note had **no surface of their own**,
so they sat on trees and grass at ~2:1 contrast — below WCAG AA (4.5:1) and the first thing a
parent cannot read. On the phone the paragraph "No chat, no likes, no one in charge…" is effectively
invisible.

**Fix (in the patch):** every one of them now sits on `bg-cream-card/92 … backdrop-blur-sm` cards.
Re-shot: legible at all three widths.
**Rule to keep:** on any screen that is not the Quest Map, text is either in a card (`bg-cream-card`,
`bg-cream-card/92` + blur) or in a `text-on-surface`-level colour on a flat surface. Never raw
`text-on-surface-variant` on the illustration.

### B. The nudge card hijacks the first screen of the Family tab — FIXED (surface), PROPOSED (order)
On a 390×844 phone the nudge card ("Jaya's nudge for today") fills the first screen between the
header and the tab bar, pushing the actual Family content below the fold. It also printed a second
explanatory line ("Notifications are blocked in this browser's site settings.") under two buttons.

**Done:** solid surface, line shortened.
**Do next:** move the nudge below the tab content, or collapse it to one line
(`Aarav is in the “Teething” window · Open`), because the tab's own content is the reason the
parent came. A reminder that costs a scroll is a reminder that gets dismissed.

### C. The word noise, measured — FIXED (top 5), table below
Visible words per screen at 390px before this pass: **Quest Map 581 · Family 249 · Then & Now 187 ·
Letter 148 · Profile 142**. Most of it is one-off explanation, not content.

| Screen | Before | Words | After (in patch) | Words |
| --- | --- | --- | --- | --- |
| Family header | "No chat, no likes, no one in charge. The family speaks once a week and Jaya threads the voices into a page for Aarav's book." | 25 | "One question a week. Everyone answers in their own language — Jaya turns it into a page for Aarav's book." | 20 |
| Family footer (repeated on all 3 tabs) | "Everything on this page stays on this device. No accounts, no messages, no notifications — one question a week is the whole ritual. Aarav is 12 months old." | 28 | "Stays on this device. No accounts, no messages. Aarav is 12 months old." | 13 |
| Profile privacy card | "Saved memories, photos, and milestones stay on this device. Voice commands are processed securely via Sarvam AI." | 17 | "Saved on this device. Voice replies go through Sarvam AI." | 10 |
| Profile subtitle | "Local-first setup for Jaya's greetings and milestone age tips." | 9 | "Used for Jaya's greetings and age tips." | 7 |
| Nudge notification line | "Notifications are blocked in this browser's site settings." | 8 | "Notifications are blocked in your browser settings." | 7 |

### D. Still to cut (same rule, not in the patch)
These are the next-biggest offenders, in order. Each is an explanation of something the parent can
see or try in one tap.

| Where | Now | Cut to |
| --- | --- | --- |
| Then & Now intro | "Ask an elder the question the child is living right now. Jaya sets the two moments side by side — neither one is the lesson." (23) | "One question to an elder about their own childhood." (9) |
| Then & Now voice line | "Voice Agents places a call and asks the elder this question by voice." (13) | "Call the elder." (3) — the button already says it |
| Voices card empty state | "No voice yet. Tap a name below and answer in one sentence — that is enough." (15) | "No voice yet. Tap a name." (6) |
| Voices card helper | "Pass the phone around. Amma can speak in Hindi, Ajji in Tamil — every voice is kept in the language it was given in." (22) | "Pass the phone around. Each voice stays in its own language." (10) |
| Family Page empty | "No moments were saved this week — the letter can still be written." (12) | "Quiet week. The letter can still be written." (8) |
| Passport subtitle | "Starting at 12 months old · Show 2 earlier milestones" | keep (it is a control, not prose) |
| Profile "(Optional)" ×2 | label suffix | drop the suffix; the field is already optional (saves two words and one visual token) |
| Profile consent | legal text — keep | keep; it is the one line that must stay full |
| Sign-in card | "Saved memories, photos, and milestones stay on this device." | same fix as the profile card |

**The rule to apply everywhere:** a sentence earns its place only if it says something the screen
cannot show. Anything that describes a visible control ("Voice Agents places a call…", "Tap a name
below…") is deleted. Anything that repeats a message already shown on another screen (the privacy
line is on the Profile card *and* the Family footer) appears once, on Profile.

### E. Hierarchy: four cards fight for the first screen (phone)
At 390×844 the Family tab shows header card → nudge card → tab row → question card → voices card →
pen row → weave button. Seven blocks, four of them cards, before any action.
**Do next:** on phone, show header + tab row + question card + the one primary button
("Weave this week's page" / "Write this week's letter"); fold the pen picker and the voices card
behind a "Family voices (0)" row that expands. One primary action per screen.

### F. The one primary button is unreadable while disabled
`Weave this week's page` is `bg-ink-black … disabled:opacity-40`. With 0 voices (the normal first
visit) it renders as a dark 40%-opacity strip over the illustration — it reads as broken, not as
"add a voice first". **Fix:** when `weekVoices.length === 0`, replace the disabled button with the
one line that unblocks it ("Add a voice above to weave the page") or keep the button at full
contrast and let the tap explain. Never signal a prerequisite with opacity alone.

### G. Breakpoint findings

| Width | What I saw | Fix |
| --- | --- | --- |
| 390 phone | Passport: the book is larger than the viewport and sits off-centre (right edge clipped). Top bar holds back + Weekly letter + zoom pill + Profile in one row — tight but fits. | Fit the book to `min(100vw - 32px, …)` on first paint, or default `zoom` to the fit value on < 640. |
| 390 phone | Bottom nav is correct (Quest Map · Jaya · Family · Passport), 48px targets. | keep |
| 768 tablet | Single column, `max-w-3xl` → prose lines reach ~90 characters; cards stretch full width; no sidebar until `lg` (1024). | Cap prose at `max-w-2xl` inside the page; show the sidebar from `md` (768) or raise the `lg` breakpoint usage for the content max-width. |
| 768 tablet | Family tab: the pen `<select>` is a single full-width row; the voice card and the question card look identical in weight. | Give the question card a stronger surface (e.g. `bg-cream-paper`) and the utility cards the flat one. |
| 1024–1440 laptop | Left rail + centred column: good. Quest Map fills the stage; node labels readable. | keep |
| 1440 laptop | Family tab: the content column starts at x≈464 and ends at 1230 — the illustration is only visible on the left; right side is empty meadow. | Centre the column (`mx-auto` already) but cap it at `max-w-2xl`; the current 768px column leaves a dead band. |
| All | `pt-4 pb-40 lg:pb-16` on Family — 160px of bottom padding on phone is a whole card of empty space. | `pb-28` is enough for the 64px nav + safe area. |

### H. Copy consistency (naming)
- The third tab is **Letter**; the Passport button is **Weekly letter**; the section title is
  **Sunday letter**. Pick one word: "Letter".
- "Weave this week's page" (Family Page) vs "Write this week's letter" (Letter) — both fine, keep.
- "Family Circle" (eyebrow) vs "Family" (nav) vs "Family Setup" (Profile) — the eyebrow adds nothing; drop it.

---

## 2. Consumer-behaviour hypotheses to test

Not facts — each is a claim about how a parent actually uses this, with the change that follows if true.

1. **One-handed, 60-second bursts.** A parent opens the app with a baby on one arm. If true: the
   primary action must be in the bottom 40% of the screen, and the first screen of every tab must
   hold one action, not four cards. *Test:* time-to-first-action from cold open; watch a 5-person
   session. *Change if true:* move the nudge below content, collapse the pen picker (E).
2. **The hand-off.** The Family Page exists to be passed to a grandparent. If true: the screen after
   "This week" should be a name list with big mic buttons and no explanatory text — the current
   voices card is close, the prose above it is not. *Test:* does anyone tap a name in the first
   10 seconds? *Change if true:* lead with the name buttons, put the question above them in one line.
3. **Privacy reassurance is a one-time check, not a per-screen reminder.** If true: the footer note
   on all three Family tabs costs attention and buys nothing after the first visit. *Test:* does
   hiding it change trust answers in a post-task question? *Change if true:* keep it on Profile and
   the first-run screen only (partly done).
4. **Week-1 drop-off is about the empty state, not the features.** A new parent sees "0 voices",
   "0 entries", a disabled weave button. If true: an empty state that shows one example (a
   pre-written page/letter sample, clearly marked) converts better than a disabled button plus a
   sentence. *Test:* first-week return rate with and without a sample. *Change if true:* one-tap
   "See an example page".
5. **Notifications are refused when asked on a content screen.** Asking for permission inside the
   nudge card (where the value is obvious) is better than at boot, but the card is currently the
   first thing on the Family tab. If true: move the ask to the moment after a first voice is saved.
   *Test:* grant rate per placement.
6. **Tablet = shared kitchen device.** If true: tablet needs the 2-column layout and bigger
   touch targets, and the Quest Map should be pinch-zoomable (it is). *Test:* sessions by viewport
   in analytics, if any; otherwise a quick 3-person tablet test.
7. **The Quest Map is the product; Family is the retention loop.** If true: the Family tab should
   read as "this week's ritual" (one question, one action) and stay short — which is what the copy
   cuts are for.

---

## 3. What checked out (do not change)

- Touch targets: every nav item and primary button is ≥ 44px; bottom nav 48px.
- The bottom nav, the left rail and the Passport top bar are consistent and reachable; Passport has
  its own back button.
- Contrast inside cards is fine (`ink-black` on `cream-card` ≈ 14:1).
- The Quest Map labels are legible at all three widths; node numbers are distinct.
- Reduced-motion, focus rings and `aria-label`s are present on the interactive controls.

---

## 4. Action list, in order

1. Apply `design-clarity.patch` — surfaces for text on the illustration, the five copy cuts.
2. Cut the copy in table **D** (10 minutes of edits, no logic).
3. Move the nudge below the tab content; collapse it to one line (B).
4. Replace the disabled weave button with the unblocking line (F).
5. On phone, fold the pen picker and voices list behind one expanding row (E).
6. Phone: default Passport zoom to fit; reduce `pb-40` to `pb-28` (G).
7. Tablet: `max-w-2xl` for prose, sidebar from `md` (G).
8. Pick one word for the letter and drop the "Family Circle" eyebrow (H).
9. Then run the hypotheses in §2 as small tests before changing behaviour further.

```bash
git apply design-clarity.patch
npm run typecheck   # clean
npm test            # 26 agent + 73 logic + 54 server checks
```
