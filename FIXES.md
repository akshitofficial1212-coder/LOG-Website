# Fix pass - what changed, and why

One entry per finding from `LOG_review_and_RCA.pdf`. Nothing new was added to the product:
every change makes an existing path behave the way it was already supposed to.

Run `npm install` (no flags needed now), `npm run lint`, `npm test`, `npm run dev`.

## P0 - these were breaking the demo

| # | Finding | What changed |
|---|---------|--------------|
| F1 | TTS sent a field Sarvam does not accept | `server.ts` now sends `language_code` (required) instead of `target_language_code`. The proxy also accepts either name from the browser. |
| F3 | A failed call and a good call looked identical | New `src/lib/sarvamError.ts`: every failure is reported with scope, HTTP status, code and detail. `speakWithJaya()` returns `'sarvam' | 'device' | 'none'`, and the capture screen shows "Sarvam voice" or "Device voice". |
| F6 | The milestone check re-asked on every turn | The gate asks once per draft state (`verificationAskedKeyRef`). A clear spoken "yes / early bloomer / family note" is handled in code, so confirmation never depends on the model picking the right tool argument. |
| F7 | A refused tool call ended the turn | Rejected calls (unknown name, unparseable args) are now answered with an error tool result the model can read, and one cheap JSON repair (code fence, truncated brace, trailing comma) runs first. `repairJsonArguments()` in `src/lib/sarvam.ts`. |
| F9 | 6,573-character system prompt with contradicting rules | Cut to ~2,800 characters, 12 rules, 3 worked examples. The milestone list moved into the `create_entry` tool description. Chat endpoint and model are now env vars: `SARVAM_CHAT_ENDPOINT` (`/v2/chat/completions`), `SARVAM_CHAT_MODEL` (`sarvam-105b-conversations`). |
| F16 | One sentence for every failure, no log | The capture screen shows the plain reason ("Sarvam rejected the key (401)..."), a dismiss button, and the build stamp. The last ten errors stay in memory (`getRecentSarvamErrors()`, `formatSarvamErrorForClipboard()`). |

## P1

| # | Finding | What changed |
|---|---------|--------------|
| F2 | No barge-in | The speaking caption now has an **Interrupt** button (`engine.interruptSpeaking()`), and a thinking cue plays when the model starts working. |
| F4 | STT pinned to the profile language, no keyterms | `transcribeWithSarvam(..., { mode: 'codemix', keyterms })` - the child and parent names are sent as keyterms, and the first utterance of a session uses `language_code: 'unknown'` to learn the language actually spoken, then pins it. Server validates both. |
| F5 | Silent browser-transcript fallback | The failure is reported through the error bus, and the voice line on screen shows which source spoke. |
| F8 | Turn cut at 5 steps | `MAX_TOOL_STEPS` is 8. |
| F10 | Keyword matcher overrode the model's milestone | Precedence is now model id, then the draft's existing id, then the matcher. The matcher's answer comes back as `suggestedMilestoneId` instead of silently winning. |
| F11 | Transcript merger duplicated short corrections | `mergeTranscriptSafely` only guards the empty case and honours `merge_mode`. The regex guess is gone. |
| F13 | 8-18 seconds of silence | Gallery status is read once per turn (cached, invalidated after a media tool); a thinking cue plays immediately; the reply still streams chunk by chunk. |
| F14 | Delete happened on one word | `delete_entry` takes `confirm`. The first call returns `needs_confirmation` and nothing is deleted; a spoken yes/no is also handled in code. |
| F15 | The prompt promised hands-free photos on phones | The gallery context sent to the model now says, on a device without folder access, that photos need one tap and hands-free must not be promised. |
| F17 | `npm install` failed on a clean clone | The stale `esbuild` devDependency is removed. `npm install` now succeeds with no flags (verified). |

## P2

| # | Finding | What changed |
|---|---------|--------------|
| F12 | "thanks" ended the session | Removed from the goodbye regex, and the goodbye now requires no open draft and no pending action. |

## Also

- `scripts/agent-smoke.ts` + `npm test` - 15 assertions over the logic changed in this pass
  (merge, confirmations, JSON repair, the guardrail still firing, age maths, speech chunking).
- `src/lib/buildInfo.ts` - `BUILD_STAMP`, shown at the bottom of the capture screen.
- `src/types/log.ts` - `JayaRejectedToolCall`, `rejectedToolCalls`, `error` on the reasoning
  result, `confirm` on the tool args, the two new tool result variants.

---

# Pass 2 — the Sarvam stack, and the build

## Four more Sarvam models, inside flows that already existed

No new screen, no new button. Each one replaces or extends an existing step and
falls back to the previous local path on any failure.

| Step | Model | Fallback if it fails |
| --- | --- | --- |
| Voice note → text | **Dictate** `POST /v2/dictate` — finished text, punctuation, names spelled the family's way, `codemix`, `style: clean` | `saaras:v4` (`/api/sarvam/speech-to-text`), then the browser transcript |
| Which milestone is this | **Sarvam Prism** `POST /v2/systemone` (choice over the 18 quests, confidence ≥ 0.5) | the deterministic keyword matcher |
| Find a saved memory | **EmbeddingGemma 2** `POST /v2/embeddings` (semantic rank, score ≥ 0.3) | the literal substring filter |
| Speak another language | **Mayura** `POST /translate` (transcript → profile language) | the spoken text, untouched |

New routes: `/api/sarvam/dictate`, `/api/sarvam/decide`, `/api/sarvam/embeddings`,
`/api/sarvam/translate` — each validates its input, is time-boxed (6–22 s), and
returns a coded error instead of a 200.

## Reliability work

- **No choke points.** Every optional call returns null/`ok:false`; the caller keeps its
  local path. Dictate failure → saaras. Prism failure → matcher. Embedding failure → substring.
  Translate failure → original text.
- **Bounded spend.** `/api/sarvam/*` is rate limited per IP (90 requests a minute),
  with an optional `API_ALLOWED_ORIGINS` allow-list.
- **Hallucination guards.** Prism answers must be a real option id *and* clear the
  confidence/probability floor; anything else is discarded. Milestone ids are still
  checked against the catalog. The guardrail stays deterministic — Prism only fills a gap.
- **Context rot.** `trimLoopMessages()` keeps the opening turn and the newest tail,
  never starting on an orphan tool result; the Context block stays the authority.
- **Optional-call noise.** Prism / embedding / translate failures are marked `optional`
  in the error bus and never replace the banner the parent sees.

## Build and submission

- `.aistudio/` is out of the zip (was 15.83 MB of AI Studio artifacts).
- `vite.config.ts` uses `import.meta.dirname` — the Vite 8 native-config warning is gone.
- Heavy views are lazy: QuestMapScreen, PassportScreen, SignInScreen, SplashScreen and
  TeethArchTracker. Main JS chunk 641 kB → **480 kB** (under the 500 kB warning).
- `npm test` now runs both suites: 15 logic checks + 23 server-route checks
  (`scripts/server-smoke.ts` mounts the real Express app with a mocked Sarvam upstream,
  including a 3-step tool loop).
- `server.ts` exports `createApp()` so routes can be tested without a listener.
- README + `.env.example`: the new env vars, `npm run lint` / `npm test`, the model
  table, three real screenshots and a 90-second demo shot list (`docs/DEMO_SCRIPT.md`).

---

# Pass 2b — save picked files into the local gallery vault

- `src/hooks/useJayaVoiceEngine.ts`: `attachMediaFiles` now also calls `importFilesToGalleryVault(blobs as File[])` (fire-and-forget) whenever files are chosen from the system picker, so future "add the latest photo" voice requests can attach them hands-free from the local vault without reopening the picker.
- `src/lib/buildInfo.ts`: bumped `BUILD_STAMP` to `build 2026-12-25.4`.

---

# Pass 3 — phone gallery approval & focus-race fixes

- `server.ts`: reordered `galleryContextLine` so `galleryReady` is checked before `!gallerySupported || galleryBlockedInIframe`; phones with photos saved in the local vault now tell Jaya to call `scan_and_attach_gallery_photo` directly instead of `ONE TAP`.
- `src/context/LogContext.tsx`: `approvePhotosOnce()` now tries `jayaEngine.resumePendingGalleryScan()` first and checks live `getConnectedGalleryStatus()` before opening the OS picker. Focus cancellation waits `PICKER_CANCEL_MIN_WAIT_MS` (1200 ms), re-arms on `pageshow` / `visibilitychange`, and checks that inputs have zero selected files via `shouldCancelPendingPicker()`.
- `src/hooks/useJayaVoiceEngine.ts`: `request_photo_picker` redirects to `vault_ready_use_scan` when the vault already has photos; `attachMediaFiles` notifies `onVaultImported(total)` and waits for the vault write before `handlePostMediaAttach`; `notifyMediaPickerCancelled` leaves `pendingGoalRef` intact when a draft already has media.
- `scripts/server-smoke.ts` & `scripts/agent-smoke.ts`: added regression checks for phone vault-ready vs empty-vault prompts and `shouldCancelPendingPicker()`.
- `src/lib/buildInfo.ts`: bumped `BUILD_STAMP` to `build 2026-12-25.5`.

---

# Pass 3b — session photo cache, fallback vault resume, and UI count

- `src/lib/galleryScanner.ts`: added Tier 3 in-memory session photo cache (`rememberSessionPhotos` / `scanSessionPickedImages`, max 24 photos) used when IndexedDB storage fails or is unavailable; bumped `PICKER_CANCEL_MIN_WAIT_MS` to `1500` ms.
- `src/context/LogContext.tsx`: `approvePhotosOnce()` reads `getGalleryVaultCount()` directly (avoiding stale React state) and calls `jayaEngine.resumePendingGalleryScan({ pickLatest: true, count: 1 })` when photos exist, only opening the picker if nothing attaches.
- `src/hooks/useJayaVoiceEngine.ts`: `request_photo_picker` checks `pickerGalleryStatus.ready` and returns `{ ok: false, reason: 'use_vault', hint }`; `attachMediaFiles` calls `rememberSessionPhotos`; `notifyMediaPickerCancelled` returns before clearing `waitingForMediaSourceRef` when a draft already has media; `resumePendingGalleryScan(fallbackOptions?)` accepts fallback scan options.
- `src/components/CaptureScreen.tsx`: added `N saved` / `no saved photos` indicator next to the build stamp.
- `src/types/log.ts`: added the `use_vault` tool result variant with `hint`.
- `src/lib/buildInfo.ts`: bumped `BUILD_STAMP` to `build 2026-12-25.6`.

---

# Pass 4 — bug cleanup & consistency pass

- `src/hooks/useJayaVoiceEngine.ts`:
  - Ignored `detail.optional` errors in the `log-sarvam-error` listener so optional helper failures (`dictate`, `decide`, `embed`, `translate`) never hijack the error banner.
  - Guarded `affirmativeStatusFromUtterance()` against negated replies (*"no, that's too early"*, *"don't save as early bloomer"*) and removed bare `early` / `too early` false positives.
  - Replaced substring goodbye matching with `shouldSayGoodbyeUtterance()` so sentences containing *"stop"* don't exit the conversation.
  - Cleared `pendingDeleteRef`, `verificationAskedKeyRef`, and `pendingGalleryScanRef` in `discard_draft` and `cancelInFlightSessionWork()` so stale confirmations never leak across sessions.
  - Defaulted `scan_and_attach_gallery_photo` `pickLatest` to `false` when a filename `query`, `index`, `indices`, or `order: 'oldest'` is provided.
  - Stopped pinning `sttLanguageRef` when `dictateWithSarvam` returns `ok: false`.
  - Guarded `attachMediaFiles`'s post-import callback with `activeSessionTokenRef` and only passed image files into the vault import.
- `src/lib/galleryScanner.ts`: `getGalleryVaultCount()` now falls back to `sessionPickedPhotos.length` when IndexedDB is empty or errors; `importFilesToGalleryVault()` populates the Tier 3 session cache for valid images so all import paths benefit.
- `src/context/LogContext.tsx` & `src/components/CaptureScreen.tsx`: typed `commitEntryRef` strictly (removed `any`), and split `approvePhotosOnce({ attachIfReady })` so the inline Capture banner attaches immediately while the Chat History **Add** button opens the picker when nothing is pending.
- `src/lib/sarvam.ts`: sent `language_code` (not `target_language_code`) to `/api/sarvam/text-to-speech`.
- `server.ts`: omitted `0 saved locally` when a live desktop folder handle is granted before vault sync finishes.
- Removed unused `src/assets/images/milestone_wooden_tower_1798099825391.jpg` (700 KB).
- `scripts/agent-smoke.ts` & `scripts/server-smoke.ts`: added regression checks for negated confirmations, goodbye false positives, session vault count fallback, and live-folder wording.
- `README.md`: synced test counts with the actual suite.
- `src/lib/buildInfo.ts`: bumped `BUILD_STAMP` to `build 2026-12-25.7`.
