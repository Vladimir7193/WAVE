# WAVE evaluation decisions

## SAVE ONLY — направление следующей сессии (13.12.2026)

Пользователь попросил **только сохранить и сообщить, откуда продолжить**. Источник: запрос участника, переданный координирующей веткой в событии `evt_ny1acb02pzydzhtp5w8h`, 2026-12-13T14:09:23.940Z. Исследование, новая реализация и live-наблюдение сейчас не запускались.

**Последний порядок чтения на commit этого checkpoint:** `DECISIONS.md` → `ADAPTER-CHECKPOINT-RU.md` → `DATASET-REPORT.md` → `DATA-PROTOCOL.md` (все в `docs/audit-2026-12-13/`). Этот порядок заменяет старые next-session указания ниже; исторические решения и lineage сохранены. Предыдущий кодовый checkpoint: `2f04146b0ce286aa82dfb7e58d395805e5f340b4`; settlement checkpoint: `631b5d5c5da3aeabb02078249467a6a4eed187e4`; исходный обязательный набор документов был прочитан на `7a8ada38c7c6c9a9bb46626336b013b5a26b5c09`.

Новое желаемое направление — максимально полный, насколько источники доступны, разбор материалов Игоря Андреева https://www.youtube.com/@igor_kripta **именно по стратегии, реализованной в сканере**, поиск пропущенных правил; затем согласованные исправления и отдельно согласованная проверка на live-свечах (winrate, стопы, прибыль и другие метрики). Исчерпывающий охват всех материалов не обещан: фиксировать доступный корпус, пробелы и ограничения.

Предложенная последовательность, **пока не разрешение на исполнение**:
1. Источники с URL/таймкодами, цитатами/краткими свидетельствами, противоречиями и недоступными фрагментами.
2. Целевая матрица «правило из источника → существующий код → расхождение/неясность»; это сравнение стратегии, **не повторный технический аудит**.
3. Явное согласование неоднозначных правил до изменений; сохранение baseline и synthetic tests для будущих согласованных исправлений.
4. Только после отдельного согласования — live **paper** observation, без реальных ордеров, repaint/lookahead; cost-aware метрики с размером выборки и оговорками неопределённости, без обещания прибыли.

**Открытый gate:** сначала подтвердить отдельный бюджет и запуск фазы research + mapping. Координатор предлагал новый лимит до 400 Tasklet credits только для неё, но пользователь вместо одобрения попросил сохранить. Новый бюджет/исследование **не одобрены**. Прежние ~346 recorded credits — последнее измерение предыдущей задачи и могут запаздывать; бюджет не сброшен этим checkpoint. Правки стратегии и live-run требуют отдельных разрешений. Существующие split/purge/embargo/regime детали остаются нерешёнными, ordering — UNKNOWN/sensitivity; sampled-mark approval не расширять. Не повторять аудит, не скачивать историю заново, не запускать replay/holdout tuning, не merge.

### Готовый запрос для следующей сессии

> Продолжим WAVE с последнего SAVE ONLY checkpoint в PR #2 (ветка `audit/revalidation-2026-12-13`). Прочитай на этом checkpoint `docs/audit-2026-12-13/DECISIONS.md` → `ADAPTER-CHECKPOINT-RU.md` → `DATASET-REPORT.md` → `DATA-PROTOCOL.md`. Сначала подтверди со мной новый отдельный бюджет (предлагалось до 400 Tasklet credits) и границы фазы исследования/сопоставления. После моего явного OK изучай доступные материалы Игоря Андреева @igor_kripta, относящиеся именно к реализованной стратегии: источники с URL/таймкодами, противоречия/пробелы, матрица правил к коду и пропущенных условий. Полный охват не обещать. Пока не меняй стратегию, не запускай live/paper или рыночный replay, не скачивай историю заново и не повторяй аудит. Неясные правила, исправления и будущий live paper-тест согласуем отдельно. Сохраняй промежуточные результаты и checkpoint в GitHub до исчерпания согласованного бюджета; без merge и реальных ордеров.


## 2026-12-13T13:58:18Z — sampled 5m mark-open funding approximation APPROVED

Vladimir explicitly approved using the corresponding 5-minute mark candle **open as a conspicuously labeled approximation**, with uncertainty analysis and **no exact net profitability claim**. Source: member decision relayed by coordinating thread in event `evt_b6hmqtn549kcn6fq0ryb` at 2026-12-13T13:58:27.198Z. This approval does not resolve entry/exit-vs-settlement ordering, approve split/purge/embargo/regime details, authorize market replay/redownload, or make current instrument filters historical facts.

A small synthetic-tested post-replay adapter for the pinned existing PR #1 harness and a safe non-numeric-exact-net summary are now saved. **Latest checkpoint: [ADAPTER-CHECKPOINT-RU.md](ADAPTER-CHECKPOINT-RU.md)**. It supersedes the sampled-mark approval question in the older CONTINUATION checkpoint, but does not claim a completed market backtest. Funding ordering stays sensitivity/unknown where unresolved; exact netPnL/win-rate claims remain blocked.

## Latest continuation — 2026-12-13, offline settlement contract

Vladimir approved continuation from commit `7a8ada3` with no repeat audit or market-history download. Read this file, DATASET-REPORT.md, DATA-PROTOCOL.md, then **[CONTINUATION-2026-12-13-RU.md](CONTINUATION-2026-12-13-RU.md)** for the latest implementation status and next-session gate. The older budget/download/publication wording below is historical stage status, not evidence that acquisition is still pending: the dataset report records completed acquisition.

This increment adds an isolated, synthetic-tested historical-settlement/cost accounting primitive. It does NOT integrate/enable replay, approve a sampled-mark valuation or same-timestamp ordering convention, approve purge/regime details, or change scanner rules. Conditional sensitivity ranges are not fully costed net results; exact net PnL/win classification remains blocked. Original approved high-level decisions below are unchanged. No new dataset, quality metric or performance claim.

## 2026-12-13 — common research exit APPROVED

Vladimir explicitly chose: «Принять 100% TP1, SL, 250 свечей» (relayed by coordinating thread `a_mhz7312jpa9gzqrjk85j`, event `evt_d9r955kjv37vf5hgcrkq`). Approved interpretation: same exit for B/F2T, 100% position at TP1 or original frozen SL, timeout at 250 bars after actual fill (entry bar index 0), no BE or partial exits. Baseline Engine signal/state/lifecycle remains unchanged; this is common shadow research execution.

This does NOT approve new market downloads, missing data substitution, fee/funding/slippage/size values or portfolio exposure rules. No quality calculation until remaining execution/data decisions are settled.

GitHub checkpoint PR #2 https://github.com/Vladimir7193/WAVE/pull/2 was created from an earlier exact approved payload, commit `a89ee2ba543ff7230b223a81e1b041823fb1e237`; it correctly reflects the pre-decision checkpoint but its question about TP1/SL/250 is now answered. Do not alter the already approved payload or claim this decision is already in GitHub. Publish this decision with a separately approved future documentation update.

## 2026-12-13 — common delayed-open entry APPROVED

Vladimir explicitly chose: «Да, принять задержку 2,1 секунды» (relayed by coordinating thread `a_mhz7312jpa9gzqrjk85j`, event `evt_q5q0t2v26mxm8w8j6kbn`). For both B/F2T shadow evaluation, fill at the open of the first candle whose opening timestamp is strictly later than signal close timestamp + 2100 ms. This is the existing research delayed-open model, not a tick fill exactly 2.1 seconds later; on 5m bars it can skip the nearest opening. Do not substitute immediate next-open execution.

Costs, data and any new downloads remain pending. No quality calculations or market downloads authorized by the entry decision. This decision is local and requires a separately approved GitHub documentation update; do not modify prior approval payloads.

## 2026-12-13 — independent shadow sizing APPROVED

Vladimir answered «да» to independent evaluation of each signal at fixed notional 1000 USDT with no concurrent-position caps; main explicitly confirmed this interpretation (coordinating thread `a_mhz7312jpa9gzqrjk85j`, event `evt_mnrsfbhebrxgd26f4px1`). Apply the same shadow sizing to B/F2T. This is NOT a capital-constrained portfolio simulation; do not report portfolio drawdown from these independent overlapping trades.

Pending: actual taker fee per side (or separately agreed conditional scenarios), instrument/market, funding, slippage, data and any new market download. No calculations or downloads yet. Accumulate decisions for one combined, separately approved GitHub documentation update rather than one approval per answer.

## 2026-12-13 — hypothetical cost scenarios APPROVED

User does not know the actual fee tier and asked main to propose scenarios (event `evt_f55wv8dcgs0bfzxe2x7e`); subsequently APPROVED all three (coordinating thread `a_mhz7312jpa9gzqrjk85j`, event `evt_g13e5mbvpft31m5ppfzh`).

| Scenario | Taker fee per side | Adverse slippage per side |
| --- | --- | --- |
| Low | 0.04% | 0.01% |
| Base (primary) | 0.06% | 0.03% |
| Stress | 0.10% | 0.05% |

Approved: report all three with base primary; taker fees both sides, exit fee on actual exit notional, adverse slippage per side. Approximate flat-price 1000 USDT round-trip costs are 1 / 1.8 / 3 USDT excluding funding. These are hypothetical sensitivity scenarios, NOT verified Bybit tariffs. For perpetuals, actual historical funding and position exposure at each funding timestamp remain required; missing funding prevents any claim of fully costed net PnL. This approval grants no permission for new market downloads; dataset/instrument approval remains pending.

## 2026-12-13 — dataset and validation APPROVED

Vladimir approved «Разрешаю загрузку по этому плану» (main user message `msg_7c5vwjdtq1akx768casw`, relayed event `evt_kdnpcsybkd20md9n480n`): Bybit USDT linear perpetual BTCUSDT; evaluation window [2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z), plus 30 preceding days for burn-in; 5m bars with causal 15m aggregation from closed constituent bars; historical funding and available instrument specifications. Flag unavailable historical execution constraints instead of implying current specifications held historically. Chronological 60/20/20 split, purge overlapping trades, no final holdout tuning, report by regime. This is NEW history, not replay of the missing old 200 candles. Public API download is authorized but has NOT started because of the budget checkpoint. Cost approval user message: `msg_npmv5yxkemxszaw9q0vh`.

## Continuation gate and budget checkpoint

Recorded agent usage from 2026-12-13T12:06:00Z to 12:19:10Z: 383 credits against approximately 400 for this task. No market API access, dataset download or protocol implementation attempted. Stop after saving decisions; agree next-stage budget before substantive continuation. Next: freeze exact split/purge/regime rules without final-data tuning; verify API access and completeness; save source/window/count/gap/funding/specification manifest and SHA-256 hashes; implement agreed common execution and actual funding with synthetic tests; only then calculate quality. Preserve scanner rules and main; no merge. Resolve prior checkpoint findings and do not reuse old research success/cost definitions unchanged.
