# WAVE stage A — bounded data recovery STOP, 2026-12-14

Status: original dataset not recovered. Protocol frozen before any market result. NO backtest, signal generation, TRAIN metrics, validation or final outcomes computed. B/C not started because explicit authorization says STOP if bounded recovery cannot find the original archive.

## Known evidence versus available bytes
The GitHub checkpoint at `b40452894cb4624fa5c84709f2e635ce8d63b58e` contains the dataset report, component manifest/checksums and downloader source, not the full market CSV/raw files. It reports a completed prior BTCUSDT download and durable archive `bybit-linear-BTCUSDT-20251101-20261201.zip` held by the prior coordinating agent. The current user handover/reviewed source ZIP contains software/sanitized launch evidence, not this market archive. Their existence does not establish access to the full dataset now.

Bounded recovery performed:
1. Agent-wide history search for the exact archive name, including archived history. No historical acquisition/delivery path/link found; matches only this task's discussion of the missing archive.
2. Agent-wide pre-2026-12-14 history search for dataset/BTCUSDT, including archived history: no entries.
3. Accessible thread inventory: only current coordinator, current worker and an email classic thread; no prior data-acquisition coordinator thread surfaced.
4. Parallel32-worker filename-only filesystem search across accessible persistent drive, thread work and chat attachments for Bybit ZIP/GZ, trade5m/trade15m CSV.GZ, funding CSV.GZ and SHA256SUMS: no matches. No market rows/outcomes were read.

The earlier acquisition belongs to source-repository history/materials and has not been found in the current agent's accessible history/files. This report does not assert the archive is deleted; only that current access/path is missing. Full archive component hashes therefore have NOT been independently revalidated in this stage. The hashes in FROZEN-PROTOCOL are expected values copied from the pinned committed manifest, not newly computed data checks.

## Outcome and request
Please supply the preserved archive (Tasklet attachment or accessible restricted file link) or its exact recoverable location. Prefer the complete original ZIP, including trade5m, derived15m, mark5m, historical funding, raw response archives, manifest and checksums. Do not substitute the reviewed scanner source ZIP. An isolated source-code ZIP or journal of500 events cannot replace complete causal market input.

No market redownload authorized or attempted. No claim of winrate, expectancy, drawdown or strategy improvement. No missing data treated as zero. No external network market calls, orders, Telegram, live process, research-code execution or dependency installation in this recovery checkpoint. Validation/final NOT RUN. Synthetic tests NOT RUN (implementation intentionally deferred at data STOP). Historical28/37/29/27 test evidence is not a new result.

Reproducibility inventory: proposed exact reference versions, expected component hashes, causal execution, variants, costs, splits and strict TRAIN guard are in FROZEN-PROTOCOL.md. This docs-only checkpoint adds no runnable loader/adapter or invented commands claiming results. After the original archive arrives: verify full component hashes first; implement/run only targeted synthetic fixtures and bounded TRAIN under the frozen contract; preserve code/test/train checkpoint and STOP for review. No redownload or D without separate permission.
