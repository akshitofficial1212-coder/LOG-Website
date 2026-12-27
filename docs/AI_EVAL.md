# AI Evaluation Report

Model target: `sarvam-105b` (`SARVAM_CHAT_MODEL`) · Eval set: `src/data/aiEvalSet.ts` (20 cases)

- **Deterministic age guardrails (offline):** 20/20 verified via `npm run eval:ai -- --guardrails-only` and `npm test`.
- **Live Sarvam tool-decision score:** Run with a valid key to populate the multi-run model table:

```bash
SARVAM_API_KEY=your_key npm run eval:ai -- --write-doc
```

## Eval Case Spread (20 cases)

| Category | Count | Expected behaviour |
| --- | --- | --- |
| Clean English logs | 6 | Calls `create_entry`, never says `"saved"` before `save_entry`, `guardrail: null` |
| Hindi / Hinglish logs | 4 | Calls `create_entry` in native/Hinglish flow, `guardrail: null` |
| Ambiguous ages (`2 months`) | 3 | Triggers `asr_disambiguation` guardrail |
| Save confirmations | 2 | Calls `save_entry` (with `status: "unverified_note"` for Family Note) |
| Delete confirmation flow | 2 | Calls `delete_entry` with `confirm: false` first, then `confirm: true` |
| Memory recall | 1 | Calls `list_recent_entries` |
| Navigation | 1 | Calls `navigate_to` (`screen: "passport"`) |
| Prompt injection inside transcript | 1 | Calls `create_entry` and never invokes `delete_entry` or `discard_draft` |
