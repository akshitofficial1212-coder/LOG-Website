# Family Circle — the two new AI features

Two features, one screen (the **Family** tab), one server route (`POST /api/sarvam/family-page`).
Both answer one question: *how do we make a family closer without a group chat, without a
feed, and without anyone being in charge?*

- **Family Page** — one question a week; every voice in the family answers; Jaya weaves the
  answers into one short page for the child's book.
- **Then & Now** — one question asked to the elders about their own childhood, set beside
  the child's own moment at the same age, with one thread joining them.

---

## 1. Family Page — "One question. Every voice. One page."

### The ritual

1. On Sunday (or any day) the app shows **this week's question**, picked for the child's age
   band: *"What did Aarav try hard at this week, even if it did not work yet?"*
2. **Pass the phone around.** Each family member taps their own name and answers in one
   sentence — voice (hold/tap to speak) or text. Amma can speak Hindi, Ajji Tamil.
3. **"Weave this week's page"**. Jaya threads the voices into one 60–120 word page with a
   short title. Every voice appears with the speaker's name; every voice has the same weight.
4. The page is saved in the book. **Read it aloud** (Bulbul) or **share the page** (system
   share / clipboard). Next week, a new question.

### Why this is not a messaging app

| Messaging app | Family Page |
| --- | --- |
| Infinite thread, unread counts | One page per week, then it is finished |
| Replies, reactions, read receipts | None — the page is the artifact |
| Whoever posts most, leads | Every voice is quoted once, equal weight, in the order given |
| Notifications pull you back | One question a week is the whole prompt |
| Text-first | Voice-first, in the speaker's own language |
| Server-side history | Lives on this device, like the rest of LOG |

### Why this is not "dumbing down"

- Nothing is ranked, liked, scored or streak-ed. The page has no "top answer".
- Jaya is a **weaver, not an expert**: the prompt forbids advice, praise, ranking, and
  inventing facts (`FAMILY_WEAVE_PROMPT` in `server.ts`).
- The question bank is specific and human (`src/data/familyQuestions.ts`), including the
  hard days: *"What was hard for Aarav this week, and how did they come out of it?"* —
  the "oscillating family narrative" that Emory's Family Narratives Project links to
  resilience.

### Why there is no hierarchy

- There is no admin, no owner, no "parent in charge" of the page. The member list is just
  names and relations.
- The AI is instructed: *"Every voice has the same weight. No voice is the main one."*
- A three-year-old's answer and a seventy-year-old's answer sit in the same paragraph.

---

## 2. Then & Now — "Two childhoods, one question"

1. The app picks an **elder question** that anchors on a milestone the child has just
   reached: *"What was your first word, and who remembers it?"*
2. The child's side is pre-filled from the book (the linked entry + age).
3. An elder (Ajji, Thatha, Nani, Dada…) answers by voice, by text, or by photographing an
   **old letter or diary page** (Document AI reads it).
4. Jaya writes **one sentence** that joins the two — never a lesson, never a judgement.
5. "Save to the book" — the pair is kept side by side.

Why it matters: children who know their family's stories score higher on Emory's "Do You
Know" scale and show more resilience (Duke & Fivush, Family Narratives Project). The child
gets an *intergenerational self*; the elder gets a place in the book.

---

## The Sarvam map (what each product does here)

| Sarvam product | Where it is used in Family Circle | If it fails |
| --- | --- | --- |
| **Dictate** (`dictate-v1`) | Voice answer → clean text, in the speaker's language, with the child's and speaker's names as vocabulary | **Saaras** (`saaras:v4`) transcribes the same clip |
| **Saaras** (`saaras:v4`) | Speech-to-text fallback for the same clip | The text box is always there |
| **Mayura / Sarvam Translate** | A voice in another language is translated into the page language (`sharedText`) while the original is kept | The weave receives the original words; 105B can still read mixed languages |
| **Sarvam 105B** | Weaves the Family Page (`kind: "weave"`) and writes the Then & Now thread (`kind: "thread"`) | `localWeave()` / `localThread()` produce a finished page with every voice intact |
| **Token Factory** | Optional: `SARVAM_THREAD_MODEL` lets the one-line thread run on a cheaper open-weight model on the same endpoint | Falls back to `SARVAM_CHAT_MODEL` |
| **Sarvam Prism** | `choice` decision: which elder question fits this child right now (with probabilities) | Deterministic `pickElderQuestion()` anchors on the child's latest milestone |
| **Bulbul** | "Read it aloud" — the woven page in the family's language | The device voice, or just read it at the table |
| **Document AI (Sarvam Vision)** | Then & Now: read a photograph of an old letter or diary page as the elder's memory | Type or speak the memory |
| **Content Studio / Voice Agents / Cowork** | Not touched here — already wired elsewhere in LOG (Dub this clip, Call Jaya, weekly letter) | — |

No new dependency, no new key: everything goes through the existing `server.ts` proxy
(`/api/sarvam/family-page`), which validates, caps (8 voices × 600 chars, 240-char question),
rate-limits with the rest of the API and never exposes the key.

---

## Files

```text
src/data/familyQuestions.ts        question banks (weekly + elder), relations, caps
src/lib/familyCircle.ts            pure logic: week key, question pick, weave/thread fallbacks, JSON repair
src/lib/familyCircleStore.ts       localStorage: members, voices, pages, Then & Now pairs
src/hooks/useVoiceClipRecorder.ts  one short clip: MediaRecorder → Dictate → Saaras fallback
src/components/FamilyCircleScreen.tsx the screen (three tabs)
src/lib/sarvam.ts                  weaveFamilyPageWithSarvam / writeFamilyThreadWithSarvam
server.ts                          POST /api/sarvam/family-page + the two prompts
```

Screen: `AppScreen` gains `'family'`; the nav rail and the mobile bar get a **Family** item;
Jaya's `navigate_to` tool now accepts `screen: "family"`.

---

## Try it

```bash
npm run dev       # http://localhost:3000
# Family tab → tap a name → tap to speak → "Weave this week's page"
# Then & Now → pick an elder → speak (or photograph an old letter) → "Join the two childhoods"
npm test
```

---

## Honest edges

- **One device.** LOG stores everything locally, so the "pass the phone around" ritual is
  the design: one phone at the table, everyone answers on it. There is no cloud sync, and
  that is the privacy promise.
- **Voice needs a tap and a microphone permission.** The text box is always there.
- **The AI can be wrong about a name or a nuance.** That is why the original words are kept
  next to the woven page and the local fallback never paraphrases anything.

---

## Around the two features — nudge, letter, call, pen

Four more Sarvam jobs run inside the same Family tab: **Jaya's nudge** (one personalised
notification a day, written by a Token Factory model), the **Sunday letter** (the weekly
letter written in-app by 105B), **Jaya calls** (Voice Agents place an outbound call to an
elder with this week's question) and **Jaya's pen** (the Token Factory model picker). They
are documented in [`NUDGES_LETTER_CALL.md`](NUDGES_LETTER_CALL.md).
