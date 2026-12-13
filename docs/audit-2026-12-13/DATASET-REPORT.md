# Bybit BTCUSDT dataset checkpoint — 2026-12-13

**Dataset acquisition complete; no strategy replay, signal generation, PnL or improvement claim. GitHub source/scanner rules/main unchanged.**

## Acquisition and coverage

Mainnet public Bybit V5, `category=linear`, `symbol=BTCUSDT`, USDT perpetual. Runtime UTC checked at 2026-12-13T12:43:12Z; Bybit server time also after the requested end. Actual download 2026-12-13T12:45:35.308Z–12:46:35.065Z. Direct public API returned HTTP403; authorized proxy succeeded. No API keys, private account calls or proxy credentials in this payload.

Window `[2025-11-01T00:00:00Z,2026-12-01T00:00:00Z)`, including exactly 30 preceding warmup days. Evaluation starts 2025-12-01T00:00:00Z. Last 5m candle opens 2026-11-30T23:55:00Z and is fully closed before cutoff.

| Artifact | Rows | Validation |
|---|---:|---|
| Trade-price 5m OHLCV+turnover | 113760 | exact expected grid, zero missing/invalid/duplicate rows |
| Evaluation subset | 105120 | separate from 8640 warmup bars |
| Closed-constituent derived 15m | 37920 | 35040 evaluation +2880 warmup, all groups of three complete |
| Auxiliary historical mark-price 5m OHLC | 113760 | exact expected grid, zero missing/invalid/duplicate rows |
| Historical funding settlements | 1185 | 2025-11-01 00:00 through 2026-11-30 16:00 UTC, exact observed 8h spacing, zero missing on 8h diagnostic grid |
| Current instrument snapshot | 1 | BTCUSDT LinearPerpetual, settleCoin USDT; retrieved 2026-12-13T12:46:31.881Z |

Successful acquisition requests: trade114 + mark114 + funding7 + instrument1 + server-clock1 =237. Funding windows are 60 days (maximum180 scheduled records) below the API200 limit, with zero saturated pages. All114 trade and114 mark pages match their fixed disjoint requested coverage; no retention truncation detected. This certifies completeness against the requested timestamp grid and returned API history, not exchange correctness/absence of later historical revisions.

## Validation and reproducibility

- Downloader rejects incomplete/future windows, invalid finite/positive OHLC, off-grid timestamps, duplicate/conflicting rows, gaps, and wrong instrument identity. It writes manifest and returns nonzero if candle completeness or the funding-grid diagnostic fails. No missing data converted to zero.
- 16 offline validator unit tests PASS; syntax compilation PASS. These test data handling, not trading efficacy or strategy execution.
- Separate post-acquisition check recomputed every SHA-256, compared all raw trade/mark rows to normalized CSV with exact decimal-string equality, and independently recomputed all37920 OHLCV/turnover aggregates and `known_at_ms`.
- Every1185 funding timestamp has a corresponding auxiliary mark candle. This does NOT certify exact funding valuation.
- Raw successful response bodies and public query parameters preserved. CSV decimal strings are not rounded by current instrument filters. Derived15m `known_at_ms=start+900000+2000`; decision processing adds100ms separately.

Small Git payload contains downloader/tests, this report, pre-PnL protocol, acquisition manifest/checksums, current instrument snapshot, and test evidence. It does NOT contain full market CSV/raw archives. Commit only after separate exact approval, only existing PR#2 head branch; no merge/main changes.

### Reproduce (outside scanner/runtime)

```sh
python -m pip install 'requests>=2.31,<3'
python audit/2026-12-13/scripts/test_download_bybit_dataset.py
python audit/2026-12-13/scripts/download_bybit_dataset.py --out /absolute/new-empty/dataset-directory
# If network policy requires an authorized proxy, inject WAVE_HTTPS_PROXY securely
# into the process environment; never paste credentials into commands or files.
cd /absolute/new-empty/dataset-directory
sha256sum -c SHA256SUMS
```

API history may be revised. Compare normalized data hashes to identify a changed dataset; raw retrieval timestamps/server clocks necessarily differ on subsequent downloads. Pin the recorded downloader SHA-256 and preserve the original archive for exact reproducibility. Downloading does not execute research/scanner/Telegram/server code.

## Preserved archive / Git storage recommendation

The original full dataset is preserved durably with the coordinating agent and as `bybit-linear-BTCUSDT-20251101-20261201.zip`; its root contains the exact files listed in the committed manifest and SHA256SUMS. The coordinating agent can deliver it as a restricted Tasklet file attachment/link. No externally hosted/public dataset URL has been created by this checkpoint. Do not treat an uncreated download link as available.

Recommendation: keep large raw/CSV files outside ordinary Git history; commit the small reproducibility payload now. If non-Tasklet access is required, separately approve a GitHub release asset/object-store upload and then append its immutable URL and archive SHA-256. Data is not discarded while that storage decision is pending. File-level hashes below are independent of ZIP packaging.

| File | SHA-256 |
|---|---|
| manifest.json | `bb9652a5d47df1ff45020923db88596fb386cdc4001c734ca1d1e02b4d141dd5` |
| trade-5m.csv.gz | `d2c94305f06c3fe994667af1f59a023522df18252f386ac29bb491275a9bc329` |
| trade-15m.csv.gz | `45e333c1bf20200ab5b27611897af3757cefed0b024fc8b042352739d80f2941` |
| mark-5m.csv.gz | `bf145d97265ded440f9cff03a17eac4bc6e8c305c00a8782ccdc95ccf135dcca` |
| funding.csv.gz | `dfd5cb375b21260d5075a4f90e831dcad9e5cf6713c4f1a1b5292290fd72ae34` |

Complete inventory in `audit/2026-12-13/dataset/SHA256SUMS`; raw/body, snapshot and normalized hashes in `manifest.json`.

## Gates before replay / net results

See DATA-PROTOCOL.md for exact mathematical 60/20/20 dates and explicitly proposed purge/embargo/regime assumptions. These were fixed before looking at PnL but are not falsely labelled individually approved user choices. No threshold has been fitted yet.

Historical funding rates/timestamps are available, but exact settlement mark valuation and same-timestamp position ordering need an explicit model. Historical mark5m open is only a sampled proxy; missing/ambiguous funding cannot be called zero or exact paid funding. The current instrument snapshot is NOT historical as-of filters; no current tick/qty/min-notional rules should be silently represented as historical fact. Actual user fee tier remains unknown; approved fee/slippage scenarios are hypothetical.

Existing replay harness must be adapted/tested for agreed common execution, actual settlement rates, reporting, splits and these limitations. Dataset availability is not evidence of improvement or a finished backtest. **Stop at this checkpoint and obtain coordinator go-ahead after budget review before replay.**
