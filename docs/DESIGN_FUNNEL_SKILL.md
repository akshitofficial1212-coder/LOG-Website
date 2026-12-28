---
name: design-funnel-review
description: >-
  Review a product — a screen, a flow or a repo — across UI/UX design, design principles,
  funnel and refinement smoothness, visual clarity, design lag, design bugs and anomalies,
  and the consumer funnel, and return one evidence-backed report with an ordered follow-up
  list. Use whenever a screenshot, mockup or flow is shared, or someone asks "critique this",
  "where does the funnel leak", "any design bugs", "why did X move", or "what is broken".
  Distils the six packs kept in skills/ (ui-design-critique, product-analytics,
  deep-dive-analysis, root-cause-analysis, sarvam-slides, svg-3d-design).
---

# Design, Funnel & Quality Review

One operating procedure for a collective review. Every finding carries the same three things:
what the user sees, why it is weak (the named principle), and the smallest fix — plus the
evidence (file:line or screenshot). No finding without evidence; no praise without a principle.

## When to run

- A screenshot, mockup or screen is shared, or the ask is "review this", "critique this", "what is wrong here".
- A funnel question: "where do people drop off", "is activation healthy".
- A metric movement: "why did X change" (use the deep-dive steps).
- An incident or regression: "why did the page stop weaving" (use the root-cause steps).

## The loop

1. **Read before judging** — platform, purpose, context, on one line.
2. **Critique the screen** — short mode first; deep mode only when asked.
3. **Map the funnel** — the designed path, the taps, the leaks.
4. **Prove the leak** — decompose, segment, put uncertainty on it.
5. **Name the cause** — hypotheses, the test that could kill the top one, competing explanations.
6. **One collective report** — scorecard, findings register, funnel table, follow-ups, measurement plan.

---

## 1. Read the screen before judging

Before writing a word, establish and state on one line:

- **Platform** — mobile or desktop/web (default desktop when unsure).
- **Purpose** — the single thing this screen is for.
- **Context** — marketing page, product UI, onboarding, empty state, error state, form, dashboard.

A critique that misreads the purpose is worse than no critique.

## 2. UI/UX critique — short mode (the default)

Hard cap: **120 words**. Never a paragraph overview.

```
## Quick read

**Score: X/10** — one sentence: what the screen is, whether it works, the headline issue.

Platform · Purpose · Context

**Working**
- one or two short bullets, each naming the principle

**Not working**
- issue, then the fix, on the same line

**Fix first** — the single most important change, one line.
```

Rules: no law names in the Quick read; use everyday language. Praise must be as specific as
the criticism ("looks clean" is filler). If the ask is short mode, stop there and end with
one line: "Want the full breakdown?"

**Score anchors.** 10 honours clarity, deference, consistency, accessibility and PACE across
the board. 5 has real structural issues but is not broken. Below 4 means the screen does not
communicate its purpose or has systemic failures. Do not inflate.

## 3. Deep mode — this exact section order

2–4 one-sentence bullets per section, never paragraphs. **Every point names its principle**
in the same bullet; if you cannot name the principle, drop the point.

1. First impression & clarity of purpose
2. Layout, hierarchy & spacing
3. Typography
4. Colour & contrast (incl. accessibility — 4.5:1 body, 3:1 large)
5. Components & interaction patterns
6. Copywriting
7. Psychology (cognitive load, affordance, trust, friction)
8. Desktop/web vs mobile
9. Verdict — fix these first (highest leverage first; end with the one change if they do one thing)

**Principle vocabulary:** clarity · deference · depth · consistency · affordance · feedback ·
Gestalt proximity/similarity/common region · Fitts's law (≥44 px targets) · Hick's law ·
Miller's ~7±2 · recognition over recall · error prevention · PACE (Purpose, Anticipation,
Context, Empathy).

**Copy rule.** Buttons are verb phrases naming the outcome. Quote the weak string and rewrite
it on the same bullet ("Turn on phone notifications" → "One message a day, when the week's
question is ready").

## 4. Funnel — start from product value, not activity

- **Define the value event first.** An "active user" is someone who did the value-bearing
  event (an artifact created, a task completed), not someone who opened the app. If there is
  no definition, give both a broad and a core definition and label them.
- **Never use an ambiguous metric without defining it** — "D7 retention" has four meanings.
- **Always preserve the denominator:** numerator, denominator, time window, entity counted,
  qualifying event, filters, cohort.
- **Funnel table, one row per step:**

| # | Step | What the user does | Taps | Where it leaks | Fix |
| --- | --- | --- | --- | --- | --- |

  Read tap counts and field counts from the code, not from a guess. Report step conversion,
  overall conversion, drop-off, time to convert, segment comparison.
- Retention: name the type (N-day, rolling, unbounded) and the cohort definition.
- If nothing is instrumented, say so as the top finding and propose local counters (define
  the activation, list the five numbers to read weekly).

## 5. Deep dive — decompose before you conclude

1. **Frame** — exact metric definition (sum, rate or average); equal-length complete periods;
   WoW for short moves, YoY when seasonality matters; list 3–5 hypotheses so each cut tests one.
2. **Rule out the data** — partial latest period, renamed event, backfill, one source only.
   Many "drops" are instrumentation.
3. **Decompose** the identity (revenue = users × conversion × orders × AOV; actives = new +
   retained + resurrected − churned) and say which driver moved, with its share.
4. **Segment** — platform, version, geography, channel, new vs returning, language, cohort.
   Rates: separate the rate effect from the mix effect (Simpson's paradox). Segment on
   pre-treatment attributes, never outcomes. Distinct users are not additive across days.
5. **Uncertainty** — two-proportion test and CI for rates; median and bootstrap CI for skewed
   numbers; a lone-segment finding is a hypothesis.
6. **Anomalies** — rolling median/MAD, 7-day averages, same-weekday comparison; drop the
   incomplete period; a step change on a date → release, campaign or tracking.
7. **The insight** — what would surprise the reader: a segment against the trend, a
   concentration, a leading indicator, an under-served high-converting segment.

## 6. Root cause — the test that could kill the hypothesis

```
Observed change → quantify → change point → decompose → candidate dimensions → hypotheses
→ rank (likelihood × impact × testability) → run the test that would KILL the top hypothesis
→ reject/support → competing explanation → validate → confidence + next action
```

Each hypothesis names its predicted evidence, its killing query and a complementary slice.
Bad: "maybe tracking broke." Good: "`event.sent` dropped while the database row count did not
→ client tracking, not real traffic." Always try the competing explanations: seasonality or a
bad baseline, mix shift, tracking change, one large tenant, denominator collapse, release /
error / latency. Never call the first confirming chart a root cause.

## 7. The collective report — one document, eight parts

1. **Scope and method** — what was reviewed, which lens per domain, what was NOT checked.
2. **Scorecard** — domain | score /10 | verdict | High | Medium | Low.
3. **What works** — with the principle named for each.
4. **Findings register** — `ID | severity | finding → fix + principle | evidence`.
5. **The funnel, step by step** — the table above.
6. **Follow-ups** — P0 (this week) / P1 (next) / P2 (then), each with the finding ID and effort.
7. **Measurement plan** — activation definition and the five numbers, with where they live.
8. **Evidence index** — every file and screenshot the review read.

**Severity:** High = a real loss of trust or a broken promise · Medium = a clear fix with
bounded cost · Low = hygiene · Pass = a control that works (list it, so the report is not
only a list of faults).

**Finding IDs:** domain prefix + number — UX (UI/UX design), PR (design principles),
FN (funnel & refinement smoothness), VC (visual clarity), LG (design lag),
BG (design bugs & anomalies), CF (consumer funnel).

## Evidence rules

- Every finding names a `file:line` or a screenshot. If you cannot point at it, do not claim it.
- Counts (taps, fields, ms, bytes) come from the code or a measurement, never from memory.
- Say what was not checked — live services, a screen reader, a production build.
- One finding, one fix, one principle. No essays; no generic praise.

## Anti-patterns

- A long prose critique instead of bullets.
- Naming a law in the Quick read, or a point with no principle.
- Scoring high to be kind; scoring without the anchors.
- A "leak" with no step count; a "cause" with no change point.
- Two sections that say the same thing; a summary that restates the tables.
- Fixing the polish before the clarity, accessibility or trust problem.

## Optional outputs

- **A deck** — `skills/sarvam-slides` (1920×1080 HTML, Sarvam design systems).
- **An illustration** — `skills/svg-3d-design` (labelled SVG of something with a visible form).
- **A PDF** — render the report as HTML → PDF; keep the eight parts and the tables.

## Source packs (read for depth)

`skills/ui-design-critique` · `skills/product-analytics` · `skills/deep-dive-analysis` ·
`skills/root-cause-analysis` · `skills/sarvam-slides` · `skills/svg-3d-design`

This file is the operating procedure; those packs hold the vocabulary, examples and scripts.
