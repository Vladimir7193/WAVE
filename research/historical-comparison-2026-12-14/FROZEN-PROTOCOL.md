# WAVE — approved A–C protocol freeze, 2026-12-14

Status: APPROVED SCOPE / DATA RECOVERY BLOCKED / NO MARKET RESULTS.
This is a protocol checkpoint, not a runnable backtest, profitability finding, merge request or deployment.

## Authorization and stop boundaries
Vladimir explicitly confirmed the proposed limited stage on 2026-12-14 ("Подтверждаю предложенный этап"). Authorized work: (A) freeze protocol in a separate new GitHub branch, recover/hash-verify the preserved BTC dataset; (B) minimal reviewed adapter and synthetic tests; (C) bounded TRAIN-only run/report, then STOP. If bounded recovery does not find the original archive, STOP and request it; do not redownload. That data gate is reached in this checkpoint, so B/C have not started.

Validation/final outcomes must not be opened or computed now. D requires separate approval. No main changes, merges, live collection, Telegram, trading, tuning, new filters or additional author-rule research. Stage ceiling 400 credits including 80 reserve; no requirement to spend it. GitHub actions also require tool permission. Preserve small reviewable staged commits, no secrets or full raw market archives in ordinary Git history.

## Immutable reference versions
- Repository: https://github.com/Vladimir7193/WAVE
- B0: original `Bybit-Wave-Scanner (2).zip` at main `c85efc59a2de44f519701caa2c841d24282dc3ef`.
- B0 archive Git blob: `2aabea983d390b95d19725385c8336334c1ff9fa`.
- B0 extracted Engine SHA256: `6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5`.
- New implementation: PR7 `implementation/signal-safeguards-2026-12-14` at `8a125b00e0541bc169fadef2903f7532b7067011`. Engine blob `4e1c5c8a7a598b11f8aab1918c0fc82fb26c574b`, Scanner blob `c3771c5f59353388eca2aad28a788eb3d3d9cae9`.
- PR7 base/merge-base is B0, ahead by one commit; original archive unchanged. Source handover/Engine/Scanner from reviewed user archive match PR7 Git blobs.
- Existing causal replay foundation: PR1 `8ace9544ba17b616d08a735a55649bc9f2904392`; replay blob `f57b5c98a6efd22132ad2dbcea6d4e75b83c866e`; reference Engine blob `702332d86324f1f0967192b56f1c61f2f3f47ecd`.
- Existing settlement/accounting/protocol docs inspected at `b40452894cb4624fa5c84709f2e635ce8d63b58e`, including `docs/audit-2026-12-13/{DECISIONS.md,ADAPTER-CHECKPOINT-RU.md,DATASET-REPORT.md,DATA-PROTOCOL.md}`. These branches are reusable reference work, not production baseline or automatically merged code.

## Dataset gate and scope
Fixed BTCUSDT Bybit USDT linear perpetual study only, not the top100 scanner universe. Recover the already preserved `bybit-linear-BTCUSDT-20251101-20261201.zip`. Verify compressed component SHA256 against the committed manifest/checksum inventory before parsing evaluation inputs. Preserve decimals and provenance; validate grids, duplicate/gap/conflict/positive OHLC/volume constraints, raw-to-normalized correspondence, causal 15m aggregation and funding/mark coverage. Missing data fails closed, never zero-filled. Whole-file cryptographic integrity checks do not authorize computing validation/final outcomes.

Documented acquisition: 113760 trade5m rows, 37920 derived15m rows, 113760 auxiliary mark5m rows, 1185 historical funding settlements. Current instrument snapshot is retrieval-time metadata, not historical tick/qty/min-notional constraints. Full CSV/raw data are not committed in GitHub. Existence of their report is not proof that the complete files are accessible now. No verified historical hourly top100 turnover membership/listing/delisting universe is available for this stage. Do not use today's universe retrospectively.

Expected component SHA256:
- `trade-5m.csv.gz`: `d2c94305f06c3fe994667af1f59a023522df18252f386ac29bb491275a9bc329`
- `trade-15m.csv.gz`: `45e333c1bf20200ab5b27611897af3757cefed0b024fc8b042352739d80f2941`
- `mark-5m.csv.gz`: `bf145d97265ded440f9cff03a17eac4bc6e8c305c00a8782ccdc95ccf135dcca`
- `funding.csv.gz`: `dfd5cb375b21260d5075a4f90e831dcad9e5cf6713c4f1a1b5292290fd72ae34`

## Time segmentation and hard TRAIN guard
All windows half-open UTC, fixed by prior elapsed-time 60/20/20 protocol, not outcome-selected:

| Purpose | Start inclusive | End exclusive |
|---|---|---|
| Warmup only | 2025-11-01 00:00Z | 2025-12-01 00:00Z |
| TRAIN | 2025-12-01 00:00Z | 2026-07-08 00:00Z |
| Validation — NOT AUTHORIZED | 2026-07-08 00:00Z | 2026-09-19 00:00Z |
| Final — NOT AUTHORIZED | 2026-09-19 00:00Z | 2026-12-01 00:00Z |

Continuous per-version causal Engine state from warmup; no reset/reseed on splits. Warmup entries excluded from evaluation but their state effects persist. Assign opportunities by signal close time. Exclude signals in `[boundary−21h,boundary+21h)` at each split, independent of eventual exits. For this TRAIN run, evaluation signals stop at `2026-07-07T03:00:00Z` exclusive (train/validation boundary minus21h). No bar whose open is at/after `2026-07-08T00:00:00Z` may be pushed into any Engine/execution evaluator. Assert every included signal-to-exit-information interval remains inside TRAIN. Censor unresolved/pending trades at the permitted cutoff; do not fetch future outcomes or turn them into zeros. 21h covers delayed5m +250 timeout bars +exit-bar close. EARLY15 is alert-only, not a 15m trade with an invented horizon.

Future final untouched status must be verified before separately approved D; it is not assumed by this TRAIN protocol. Current stage cannot establish OOS superiority and must say validation/final NOT RUN.

## Frozen ablation matrix
Keep native S1/S2 priority, geometry, virtual active/candidate/seen state and per-engine daily limits, except the named change. Run each stateful variant on the same chronological input:
1. B0 byte-exact original.
2. B+L: metadata/linkage only; events/state/entries must match B0 after removing the added metadata.
3. B+ATR+L: readiness gate only, no new netRR gate.
4. B+NET+L: netRR gate only with original readiness, diagnostic not production recommendation.
5. B+ATR+NET+L: full safeguards, fee6/slippage3 bps per side in signal gate, minNetRR=1.
6. N0: actual PR7 compatibility defaults fee0/slippage0/minNetRR0; uncalibrated control, not a free-trading claim.

Synthetic parity tests precede market work. Do not postfilter B0 ENTRY events and call it stateful replay: a rejection changes active/candidate/seen/limits and later signals. No parameter search. No F2T/EMA/RSI/volume/HTF/FLAG additions. Hypothetical Low/Stress executions re-cost the same frozen signal stream; do not recompute signal gate costs by scenario or call a different gate trajectory mere cost sensitivity. Metadata tests cover linkage, candidate supersession, invalidation/expiry, entry/lifecycle, restore/config revisions and immutable risk. Never fabricate legacy setup IDs or old configs.

## Causal timing and common shadow execution
Sequential fully closed trade-price5m bars only; derived15m from all three completed constituents. Pivot usable only when right confirming bar closes; preserve as-of versions, not final ZigZag. AvailableAt=signalClose+2000ms, decisionAt=availableAt+100ms. Open at first candle opening STRICTLY later than decisionAt; on 5m this commonly skips the open at signal close. It is not a tick fill 2.1 seconds later. Signal close is never retrospectively filled.

Freeze original SL and TP1. Invalid delayed levels/size -> NO_FILL. Do not silently add a second RR test at delayed fill. Independent modeled notional1000USDT each signal, unlimited overlaps; no portfolio capital/exposure guarantee. Fees/slippage applied to actual modeled fills. Hypothetical instrument rounding/quantity constraints must be labeled as such; no historical filter certainty from current metadata. Missing specification policy must be explicit before a runnable adapter is accepted.

Common 5m shadow exit: 100% at TP1 or originalSL, timeout250 bars after actual fill, entry bar index0; no BE/partials/TP2/3. Native Engine virtual lifecycle remains unchanged to produce later opportunities. Shadow results are not exact trade results of the native lifecycle. Allow entry-bar exit after open. Stops gap to worse open; TP gets no favorable gap improvement. Primary intrabar SL+TP rule is SL-first; additionally report optimistic bound and ambiguous count. Exact intrabar ordering is unknown, not selected after results. 15m wick signal is only available at bar close in OHLC-only mode.

## Costs, funding, initial R and drawdown
Scenarios per side in bps: Low fee4/slip1, Base fee6/slip3 (primary), Stress fee10/slip5. Hypothetical assumptions, not verified account tariffs. Fees use actual entry/exit notional; adverse slippage only once in fills. Historical funding settlements/rates required, sampled corresponding5m mark-open explicitly approximate. Entry/exit-vs-settlement and intrabar exit exposure remain sensitivity ranges/unknown. Missing coverage blocks fully costed-net summaries, never becomes zero. Existing accounting adapter's exact-net null safeguards must not be bypassed.

R0=q*abs(actual entry fill−originalSL0), positive and immutable. NetR=(gross realized modeled PnL−fees−funding)/R0. Do not reuse signal distance with delayed fill or current BE stop. Planned gate netRR=(reward−winCosts)/(risk+lossCosts) is a separate metric with a different denominator; do not equate it with realized netR.

Drawdown: chronological closed-trade cumulative netR shadow/sequence drawdown in R, never portfolio percent DD. For exact tie exits, aggregate all exits at the same modeled exit timestamp into one increment; deterministic setupId ordering is for logs only, not tie-driven drawdown. Report sensitivity to funding/intrabar uncertainty, not false exactness. PortfolioDD=null: independent overlapping1000USDT ideas have no capital-constrained equity, global allocation/exposure/margin/risk contract or mark-to-market portfolio model. Native max3/day/riskPct is per symbol/TF Engine, not global capital management.

## Report contract
Separate S1/S2 under native combined Engine priority; disabling a family would be a new strategy. EARLY15 alert counts/timing only; trade winrate/expectancy/DD=N/A, no invented TP/SL. Count candidates, replacements, pre-entry invalidations/expiry, crossings/rejection reasons, ENTRY signals, actual modeled fills, NO_FILL, closed/censored and ambiguity. Cancelled pre-entry are not losing trades. Winrate denominator=closed actual modeled fills; funding uncertainty -> definitely-positive/negative/uncertain counts and winrate interval. Report expectancy mean netR/range, median/PF if defined, costs, delay, retention/common-resolved-opportunity results and honest shadow DD units/limits.

Paired calendar-week differences/block-bootstrap CI with fixed seed20261214 and 2000 resamples are planned if data/sample permits; avoid iid trade independence claims and report small/clustered sample limitations. This specifies inference, not a tuning budget. No regime-derived filters. Descriptive regimes can wait; do not expand implementation to block a minimal bounded train report. Save all tested variants/negative results and exact source/input/config/implementation hashes, commands/runtime/test logs. No claim of improvement without OOS; validation/final remain blocked.

## Reuse and next gate
Do not rerun a full audit. PR1 harness pins B0/defaults and uses independent shadow accounting; existing settlement adapter pins PR1 and rejects exact-net claims. Extend minimally and explicitly with synthetic tests rather than bypassing pin checks. Required execution fixtures: strict availability/delayed fill, entry bar, invalid levels/NO_FILL, originalSL frozen vs native BE, SL+TP, gaps, timeout250, censoring, continuous state, split hard guard and scenario re-cost without signal regating.

No B/C implementation or TRAIN command exists in this checkpoint because recovery failed. Resume only after the preserved archive is supplied/recovered and verified; no new approval is needed for already authorized A–C solely because the archive arrives, but enforce this protocol and tool permissions. D/redownload always remain separate.
