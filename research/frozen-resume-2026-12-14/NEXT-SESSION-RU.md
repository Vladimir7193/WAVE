# WAVE — latest continuation 2026-12-14

## Current checkpoint
Original resume checkpoint2965b982; accepted amendment unchanged. New400-credit session approved05:46:43Z (evt_4wr8s5273tsbf6938fbf), reserve50, working stop350, coordinator monitors. Historical budget STOP in prior NEXT is superseded by this new budget, not silently reset.

TRAIN-only acquisition and separate offline verification are now COMPLETE: structural data gate PASS. See `train-data/DATA-GATE-RU.md`, `train-data/evidence/independent-gate.json`, `train-data/dataset/manifest.json` and SHA256SUMS. Arrays/archive are preserved outside Git on restricted project storage; ask coordinator for the existing archive, do not repeat recovery/redownload.

Dataset is NEW `bybit-linear-BTCUSDT-warmup-TRAIN-20251101-20260708-retrieved-20261214`, not original recovered archive. Trade5m71712, mark5m71712, derived15m23904, funding747. Bounds [2025-11-01T00:00Z,2026-07-08T00:00Z). SignalClose<07-07 03:00Z; no Engine/evaluator barOpen>=07-08. All PR8 frozen execution/state/metrics guards remain mandatory.

PARTIAL B now saved under `train-data/b/`: pinned PR7 input adapter and10/10 narrow synthetic checks PASS. FULL B NOT COMPLETE. Read `train-data/b/PARTIAL-B-RU.md` for mandatory missing gates; do not treat these10 tests as full B approval. C/market replay/TRAIN metrics NOT RUN. Next: coordinator budget review before any further B; complete full B fixtures then separately confirm C budget. Never start market replay with partial B. No promise whole stage fits remaining budget or produces improvement. If resuming another session, obtain a new explicit budget rather than carrying this400 forward.

Funding8h grid remains diagnostic, historical schedule uncertified; sampled5m mark-open approximate, ordering/intrabar uncertainty remains. Missing coverage never zero. No exact-net/OOS improvement claim.

Read accepted AMENDMENT-PROPOSAL-RU.md and full FROZEN-PROTOCOL.md at PR8 ede87b4b5ef0bab81981f867c4beded1e0bfd8f0, then latest data gate. Old no-redownload recovery STOP is superseded only by accepted subset gate, not by general permission. Do not repeat broad audit/recovery.

No validation/final/D/OOS access/outcomes, tuning/new filters, main/merge, Telegram/trading or author/YouTube research. Save scripts/manifests/docs/results only to authorized working branch; no raw market arrays in Git.
