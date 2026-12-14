> HISTORICAL DATA GATE ONLY. Current archive bytes are unavailable. This PASS must NOT be reused for new retrieval or treated as current saved-byte verification. New retrieval needs a new identity/path/hashes and independent fresh gate; no market retrieval/comparison in current synthetic increment.

# WAVE TRAIN-only data gate — 2026-12-14

Status: independent STRUCTURAL DATA GATE PASS. B/C/market replay NOT RUN. Validation/final NOT RUN.

New budget approved at 05:46:43Z: total400, reserve50, working stop350. Check budget with coordinator BEFORE B. Prior PR9 amendment remains accepted; all frozen PR8 guards unchanged except accepted new subset/provenance gate.

## Dataset
- New ID: `bybit-linear-BTCUSDT-warmup-TRAIN-20251101-20260708-retrieved-20261214`; not recovered original, old full-archive hashes remain historical.
- Window [2025-11-01T00:00Z,2026-07-08T00:00Z); warmup8640, TRAIN63072 5m bars.
- Trade5m71712, mark5m71712, derived15m23904, funding747; zero candle gaps/duplicates/conflicts.
- Fixed bounded requests and pre-persistence response guards; no OOS/current ticker/universe/instrument request.
- 9 boundary probes + clock passed; completed acquisition: clock1/trade72/mark72/funding5 requests.
- Earlier background acquisition disappeared after logging120 pages, without an API refusal or completed dataset. Its exact final request count is unknown. Successful rerun added immediate validated page persistence. Manifest request_counts describe successful completed run ONLY, not cumulative network usage.
- Credential format was initially rejected locally before any request. Two verifier invocations occurred before manifest existed; neither was a data failure. Final independent verifier PASS.
- Manifest SHA256: `6bd45aa44a9a945ad67bc1b1ee8c57a7f6f63d0e6fe4747aaa57898b804ac498`
- Independent verifier SHA256: `fae548d811fcc4a1cfaf9988a6176e4e176208814f8eb56315a4447d824ed59f`
- Persistent archive SHA256: `942a29d015670b9e1f86797f1e66ad03738e3647e9399cf4a466dba39f3118f6`; 6848974 bytes. Arrays/archive kept outside Git.

## Components
- `clock-raw.jsonl.gz`: SHA256 `95e1bdd6806789b00a15f22fe70a7b75c93c5080d55a3061ee3808b505809555`, 228 bytes
- `funding-raw.jsonl.gz`: SHA256 `72c35a7697bb5e9f37d93a9912e803c26054e20d84d7f0505f2b3f375dec1d02`, 6460 bytes
- `funding.csv.gz`: SHA256 `2d4bc17a263e26feb78808f36a0bac78d8bef0dd6826f6abefc5b59dc254db82`, 4850 bytes
- `mark-5m.csv.gz`: SHA256 `5a0fd3e1a5d9a44e2a41eaea00d5a7635cb4479ce8c184c1aed1dbce7f6cba11`, 1107173 bytes
- `mark-raw.jsonl.gz`: SHA256 `90200862673a3df0987341af74851b6ac886f88e4417ea63ad576704c68767e5`, 1137039 bytes
- `trade-15m.csv.gz`: SHA256 `0ba197f19990f079b5f5baf633063cd5887fdbc8686f6d7e0613da3c654f7a55`, 736420 bytes
- `trade-5m.csv.gz`: SHA256 `a9f3ed3dcdc21638bcec41b0e7519f1737f94e7485ac1e6f1d0d567156767627`, 1859207 bytes
- `trade-raw.jsonl.gz`: SHA256 `9fc33156fcf6bf1dee970100bba78f548ea46f3365b83c96dd43478a45f4d19c`, 1955571 bytes

## Independent verification
Separate offline implementation (no import of downloader): compressed inventory+SHA256SUMS; complete disjoint request pages; UTC grids/bounds/closed bars; finite positive consistent OHLC and nonnegative volume/turnover; exact raw→CSV decimal strings; independent Decimal15m aggregation/known_at; full funding calendar diagnostic+mark-open coverage; repeated probe/acquisition response consistency. This is independent code, NOT an independent exchange source. Historical8h schedule is not certified; sampled marks/settlement ordering remain approximate/sensitivity.

## Reproduction
Requires Python3 with requests, pinned source copy and credential source supplied transiently from verified member event; never put credentials in args/env/logs/files. Saved acquisition script uses a local source-event path (not portable without adaptation). No credentials are in these artifacts.
```sh
python scripts/acquire_train.py --phase probes
python scripts/acquire_train.py --phase acquire
python scripts/verify_dataset.py
```
Observed environment Python3.15.1. Do NOT rerun acquisition into nonempty dataset; use saved validated bytes. Independent verifier is safe offline.

## Next gate
Coordinator reviews this data gate and remaining budget before B. Then only minimal B synthetic fixtures/adapter; six frozen stateful TRAIN variants under guards, report and STOP if authorized within budget. Do not extend scope or tune. No main/merge, Telegram/trading, validation/final/D, additional author research or raw market arrays in Git. TRAIN does not prove OOS improvement.
