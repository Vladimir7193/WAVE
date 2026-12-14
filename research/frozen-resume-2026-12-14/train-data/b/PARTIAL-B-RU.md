> HISTORICAL FIRST ADAPTER INCREMENT. Current status/remaining gates: ../../NEXT-SESSION-RU.md and SYNTHETIC-B-CHECKPOINT-RU.md. The earlier “six variants missing” and sizing-pending statements below are historical, not current aggregate status.

# WAVE — PARTIAL B / NOT COMPLETE

Coordinator accepted structural data gate with stated funding/source limitations. Only a minimum B increment was authorized under remaining budget; C remains blocked.

## Implemented and actually run
- Exact PR7 Engine downloaded through GitHub connection at8a125b00e0541bc169fadef2903f7532b7067011. Git blob verified4e1c5c8a7a598b11f8aab1918c0fc82fb26c574b. Syntax check PASS, Nodev26.12.1. No source changes/parameter tuning.
- Isolated input adapter verifies exact Engine before import and saved dataset manifest+component hashes against independent data gate; numeric CSV parser preserves decimal strings before Number conversion at Engine boundary.
- Closed UTC bar/END guards; complete15m constituent presence and knownAt; closed-bar schedule with availability2000ms+processing100ms; signal eligibility cutoff; strictly-later delayed-open index; continuous per-TF state/no reset at TRAIN boundary. No invented historical tickSize/instrument constraints.
- 10/10 tests PASS, zero skips: pinned import/tamper rejection, hard dataset cutoff/OHLC,15m constituent/knownAt, gap/duplicate/reversal, signal eligibility/EARLY15 exclusion, strict delayed-fill/equality, actual PR7 flat synthetic trajectory across TRAIN boundary+restore parity, independent engine hard cutoff, existing saved-data cryptographic gate. The last case checks saved bytes only, never pushes market bars into Engine.
- No market replay, TRAIN metrics, signal quality or improvement computed. No market acquisition or OOS access in this step.

## NOT COMPLETE — missing full B acceptance gates
1. B0 exact original extraction/integration and six actual stateful variants; B+L events/state parity with B0 and selective ATR/NET ablations. Existing PR7 pin/import is NOT proof of these.
2. Metadata lifecycle coverage: candidate replacement/supersession, pre-entry invalidation/expiry, crossings/rejections, entry/lifecycle, config revisions and immutable original risk. Flat synthetic input does NOT cover these.
3. Common shadow execution integration: invalid delayed levels/NO_FILL; originalSL vs nativeBE; entry-bar exit; SL+TP pessimistic/optimistic bounds; stop gaps/TP no improvement; timeout250/index0; censoring and signal-to-exit information interval guards. Delayed-open index primitive alone is NOT a fill/exits implementation.
4. Historical funding/accounting integration and scenario re-cost without signal regating, actual-fill fees/slippage once, immutable executedR0, uncertainty ranges and exact-net null safeguards, tie-exit shadowDD.
5. Explicit reviewed missing historical instrument/rounding policy for runnable execution. Absence of a tick field in this input adapter is not a new approved fill convention.
6. Full dataset-to-six-trajectory/report integration. Independent data gate owns exact decimal15m aggregate verification; this scheduler checks availability/constituents only and does not independently reconstruct15m OHLC.

No B-complete PASS claim. C is NOT authorized until full B acceptance and coordinator budget confirmation. Do not shrink this fixture set or substitute postfiltered B0 entries.

## Reproduce only this partial synthetic increment
```sh
node --check b/pr7-engine.mjs
node --test b/input-adapter.test.mjs
```
`b/input-adapter-tests.txt` is actual current output, `b/manifest.json` pins source/test artifacts. For the saved-data hash test the existing dataset+independent gate must be present at parent project root; raw bytes intentionally are NOT in Git. Do not rerun downloader to satisfy it.

Next: coordinator budget review; if another session is needed, agree explicit new budget then use existing preserved dataset/source checkpoint. Do NOT start C with this partial adapter. No main/merge/Telegram/trading/tuning/validation/final/D or new author research.
