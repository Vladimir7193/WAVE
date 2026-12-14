> SUPERSEDED: пользователь уточнил цель frozen comparison, не fresh smoke. Свечи не загружены; scanner не запускался. См. ../frozen-resume-2026-12-14/AMENDMENT-PROPOSAL-RU.md.

# Fresh scanner bounded smoke (not frozen TRAIN)

User authorization via coordinator 2026-12-14: download public fresh candles if absent and run scanner. New total ceiling 400 credits with early saving/reserve; target stop no later than 300–320. This does not unlock frozen historical comparison, validation/final or parameter tuning.

Source: B0 c85efc59a2de44f519701caa2c841d24282dc3ef, archive `Bybit-Wave-Scanner (2).zip`, blob 2aabea983d390b95d19725385c8336334c1ff9fa. Runnable improved code pinned at PR8 ede87b4b5ef0bab81981f867c4beded1e0bfd8f0, inherited PR7 implementation 8a125b00e0541bc169fadef2903f7532b7067011. Full known PR8 tree and baseline ZIP have no candle dataset. No broad recovery repeated.

Plan: BTCUSDT USDT-linear perpetual, native 5m and15m; bounded up to1000 closed candles each. Public API only; stop on access/geo restriction, do not rotate endpoints/proxies to evade it. One cold Scanner.tick and one deterministic follow-up using saved bytes; no scheduling, server startup, Telegram module or trades. Read code before execution; disabled Telegram stub. Save raw responses, normalized bars, SHA256 and manifest outside Git history. Save reproducible runner and honest report in checkpoint branch based on implementation branch (not main). No raw candles, credentials, trades, tuning or profitability claims.

Status: code inspection and public-access probe in progress; no run results yet.
