# Dataset-stage protocol freeze — 2026-12-13

This document is a **pre-PnL implementation proposal**, not a claim that all details were individually approved. Approved high-level decisions remain in DECISIONS.md. No replay, signal generation or PnL has been run for this dataset checkpoint.

## Fixed dataset / boundaries

Bybit mainnet `linear`, `BTCUSDT` USDT perpetual. Trade-price 5m OHLCV and turnover, historical funding settlements, current instrument snapshot. Auxiliary historical mark-price 5m OHLC supports funding valuation checks; mark prices are NOT signal/execution prices. No API key or private account endpoints.

All windows half-open, UTC:

| Segment | Start inclusive | End exclusive | 5m bars |
|---|---|---|---:|
| Past warmup only | 2025-11-01 00:00 | 2025-12-01 00:00 | 8640 |
| Train, 60% | 2025-12-01 00:00 | 2026-07-08 00:00 | 63072 |
| Validation, 20% | 2026-07-08 00:00 | 2026-09-19 00:00 | 21024 |
| Untouched final test, 20% | 2026-09-19 00:00 | 2026-12-01 00:00 | 21024 |

These dates are the exact elapsed-time 60/20/20 split, not dates selected after looking at results. Requested total 113760 5m bars, 105120 evaluation bars. Runtime UTC and Bybit server clock must both be after the requested cutoff; downloader fails otherwise. No substitution of missing periods. Validate grid, boundaries, finite positive OHLC, high/low consistency, nonnegative volume/turnover, duplicates and full page coverage. Fail closed on structural incompleteness.

15m is derived exclusively from each complete UTC-aligned group of three 5m bars. Open=first, high=max, low=min, close=last, volumes/turnover summed with decimal arithmetic. `known_at_ms = start_ms+900000+2000`; processing adds 100ms. Neither a partially closed 15m bar nor future constituents may be used. Preserve source decimals; do not round prices using today's tick size.

## Proposed split/purge/embargo semantics (not yet separately approved)

- Maintain one causal Engine/state trajectory through warmup and evaluation; do not reset state at split boundaries. Warmup signals are not evaluation trades, but their Engine lifecycle effects persist.
- Assign opportunities by signal-close time in `[segment_start,segment_end)`. Do not tune on test. An event exactly at a boundary belongs to the later segment, subject to the following conservative early-segment embargo.
- Freeze 252×5m = 21h exclusion on each side of the train/validation and validation/test boundaries. Rationale measured FROM SIGNAL CLOSE: delayed entry is one 5m interval later, then timeout index 250, then the timeout candle's full OHLC closes one interval later: (1+250+1)×5m = 21h. Thus this covers the full signal-to-last-exit-information interval, including timeout-bar OHLC (253 intervals from the signal candle's opening timestamp).
- Exclude earlier-segment signals in `[boundary-21h,boundary)` and later-segment signals in `[boundary,boundary+21h)`, independent of observed profitable/losing exits. Additionally assert no included trade's actual signal-to-exit information interval crosses a segment boundary; report any exceptions and exclude, never trim prices or zero-fill exits.
- Do not impose a pre-evaluation 21h embargo at 2025-12-01: prior warmup is legitimate past information. At final dataset end do not fetch extra outcome history silently: trades not fully observed are CENSORED and excluded from closed-trade win rate/PnL denominator, with counts reported. The conservative purge loss will be reported.

## Proposed causal regime labels (not signal filters)

At each opportunity use only available closed 15m bars; labels remain research slices, never alter scanner entry rules. Let `C_t` be last known closed 15m close. Trailing 96-return (24h) log realized volatility `v_t=sqrt(sum(r_i^2))`. Trend score `z_t=log(C_t/C_(t-96))/v_t`: up if >1, down if <-1, otherwise sideways; zero volatility or insufficient history => UNKNOWN, not zero substitution. Volatility threshold = median `v_t` over all complete available 15m timestamps in the TRAIN segment outside the proposed boundary purge, not selected trade outcomes/opportunities, frozen before validation/test; <=median low, >median high. Use exactly six trend×volatility slices plus UNKNOWN and report all. Exact threshold is not computed in dataset stage. No threshold, QT=4, window, exit, lag or fee selection from holdout.

## Funding / metadata limitations (gates before fully costed claims)

Funding history provides rates and settlement timestamps, not position-level paid amounts or certified settlement mark snapshots. Collect historical mark-price OHLC separately; at a settlement timestamp, that 5m candle's open is a **sampled mark proxy**, not proof of exact exchange funding valuation. Never replace historical funding with constant pro-rata rate or zero. Exact funding calculation still needs an explicit valuation/ordering policy before replay; trades entering/exiting exactly at settlement have ordering ambiguity and must be flagged/sensitivity-bounded. Missing rates/marks block fully costed-net claims. A continuous 8h grid and current metadata fundingInterval are a diagnostic, not proof that no historical schedule change ever occurred.

`instruments-info` is a retrieval-time snapshot, NOT historical as-of tick/qty/min-notional/liquidity filters. Preserve it and retrieval time; do not retrospectively apply these as verified historical constraints. Current-filter sensitivity is permissible only with a conspicuous hypothetical label and approval if needed. No order-book/tick fills, liquidity/slippage calibration, actual user fee tier, or historical metadata archive are claimed.

## Storage and reproducibility

Downloader: `audit/2026-12-13/scripts/download_bybit_dataset.py` (Python 3 + requests). Optional proxy comes ONLY from `WAVE_HTTPS_PROXY` environment; never put it in source, CLI arguments, logs or commits. Error output is sanitized. The present run used a member-authorized proxy after direct public endpoints returned HTTP403. No credentials are included in dataset/manifests.

Save raw successful API response bodies and public request parameters in deterministic `.jsonl.gz`; save normalized CSV.gz; manifest includes source URLs, request counts, time coverage, gaps, invalid/duplicate rows, retention/truncation diagnostics, and SHA-256/size of every data file. Raw JSON bodies preserve Bybit decimal strings. Normalized content is reproducible for unchanged API history; raw retrieval timestamps/server time and manifest hash naturally change on redownload. No replay performance results are stored here.

Do not put full market datasets into ordinary Git history by default. Commit downloader, tests, protocol, small public instrument snapshot, manifest/checksum inventory and dataset report. Preserve immutable compressed raw/normalized archives outside Git (Tasklet artifact now; release attachment or external object store only after separate approval). Manifest hashes identify exact files, with access instructions in dataset report. GitHub writes require exact approval, existing PR #2 branch only, no merge/main/scanner-rule changes.

## Public API documentation

- https://bybit-exchange.github.io/docs/v5/market/kline (reverse start-time order, max1000)
- https://bybit-exchange.github.io/docs/v5/market/history-fund-rate (max200; startTime requires endTime)
- https://bybit-exchange.github.io/docs/v5/market/instrument (current instrument snapshot, not historical archive)
- https://bybit-exchange.github.io/docs/v5/market/mark-kline (auxiliary mark price candles)
