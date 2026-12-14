# WAVE — current next-session handoff

2026-12-14. **PARTIAL B / FULL B NOT ACCEPTED; C/TRAIN comparison NOT RUN.**

PR9 branch `smoke/fresh-btc-2026-12-14`, verified pre-increment HEAD `8b5626e7dcfdf94d2796efbea7d72bacaa25223f`. That prior synthetic checkpoint WAS committed on GitHub; earlier “no GitHub write succeeded” statements are historical and superseded. This next increment requires its own commit verification, never infer publication from local files.

## Confirmed continuation
Vladimir confirmed plan and **400 total / 40 save reserve** for this session (coordinator event `evt_qbyv9v0tam4gajh94a9r`). Budget is shared with coordination/review and does not carry to another session. Stop implementation before save reserve; obtain a new explicit budget next session.

Approved sizing: independent hypothetical notional1000USDT per signal, `q=1000/adverseEntry`, fractional quantity, **no tick/lot/minimum filters**. Preserve originalSL/TP1, executedR0=q*abs(actualEntry-originalSL), fees on actual modeled fills. This is hypothetical research, NOT a historically executable instrument model or portfolio. Rounded tick/qty alternative is NOT accepted. No signal regating by scenario.

## Current gap-open increment (this session)
Base verified HEAD `2bd75dbb0dc01df3d578f60a3ff22a1b757efac4`. Known-open policy explicitly confirmed by coordinator (`evt_b11dt4axkvm2a88786kq`); see `train-data/b/GAP-OPEN-POLICY-RU.md`. Synthetic shadow now112/112 PASS, no skips: already-filled stop/target gap and equality precede opposite wick in both branches; only strictly-inside open can be ambiguous. Costs, conservative funding/timestamps and NO_FILL entry guards retained. No market retrieval/run. Narrow independent review pending; FULL B NOT ACCEPTED.

## Actual prior increment
- Fixed unknown legacy provenance across repeated serialize/restore, including migration from older metadata lacking the unknown list; known revision0 IDs remain known.
- Variants synthetic fixture coverage is partial, not full B acceptance; actual current output in `train-data/b/variants-tests.txt`.
- Shadow tests and accounting reference reviewed narrowly; current output in `train-data/b/shadow-execution-tests.txt`. Passing existing tests does not close missing edge cases.
- Current portable aggregate inventory: `train-data/b/checkpoint-manifest.json`, paths relative to this directory. `train-data/b/manifest.json` and PARTIAL-B-RU describe the historical first adapter increment, not current six-variant status.

## Remaining hard gates / next work
1. Known-open gap correction implemented with explicit policy and112 passing shadow fixtures; independent narrow review pending. Do not confuse this with full B acceptance.
2. Complete lifecycle/parity fixture matrix: simultaneous native S1/S2 priority, crossing reason combinations, same-bar candidate/entry/replacement/lifecycle, cross-revision candidate attribution and unknown provenance. Current limited fixtures are not exhaustive.
3. Actual six trajectories→ENTRY stream→shadow→report synthetic integration is NOT implemented/accepted. Complete metadata linkage, retained/common-resolved opportunities, family/EARLY15 separation, uncertainty/censoring/tie DD and report/inference contract. Independent full-B review is mandatory.
4. Market archive currently unavailable. Prior `DATA-GATE-RU.md` is historical evidence, not proof of currently accessible bytes. Separately authorized new warmup+TRAIN retrieval requires NEW dataset identity, explicit persistent archive path, SHA256 and fresh independent DATA-GATE. Caller must scope funding calendar/marks to authorized TRAIN input; primitive accounting does not certify calendar completeness or authorized range. Never reuse missing archive identity/gate.
5. No C until full B PASS, current verified dataset and separate remaining-budget clearance. Stop/checkpoint if incomplete; do not reduce fixtures to fit budget.

## Required reading / immutable boundaries
Read `train-data/b/SYNTHETIC-B-CHECKPOINT-RU.md`, historical `train-data/b/PARTIAL-B-RU.md`, `train-data/DATA-GATE-RU.md`, accepted `AMENDMENT-PROPOSAL-RU.md` + `ACCEPTANCE.md`, full `FROZEN-PROTOCOL-PR8.md`. B0 remains c85efc59a2de44f519701caa2c841d24282dc3ef; never write new work there/main. Current PR title/body are stale fresh-smoke history, not study authority.

Only warmup+TRAIN [2025-11-01,2026-07-08) acquisition; evaluation signalClose<2026-07-07T03:00Z, strict causal information guards. No validation/final/D/OOS outcomes, tuning/new filters, main/merge, Telegram/trading or new author research. No credentials or raw market arrays in Git. Persist reviewed scripts/docs/logs promptly to PR9 after preview+approval; local notes alone are not GitHub checkpoint. User does not possess the prior archive; do not repeat upload requests.

## Запрос на следующую сессию: диагностировать gap-open → SL → исходный TP
Vladimir разрешил сохранить эту задачу в GitHub, **не запускать её сейчас**. После исправления приоритета исполнения при gap-open, полного B PASS с независимой проверкой, актуального независимого DATA-GATE и отдельного подтверждения бюджета: только на разрешённом TRAIN посчитать сигналы, у которых open пересёк действующий SL, а затем цена достигла исходного TP1. Показать количество, явный знаменатель (все подходящие ENTRY/позиции под наблюдением), частоту gap-stop и условную частоту последующего TP1 среди gap-stop случаев; отдельно по шести вариантам, без подбора параметров.

До расчёта зафиксировать единое окно наблюдения после stop и правила цензурирования на границе TRAIN/конце доступных данных. Цензурированные случаи и доступные знаменатели отчитывать отдельно, не считать неизвестный исход недостижением TP. Количественно показать завышение результата ошибочной optimistic TP-first веткой относительно исправленного исполнения на тех же случаях: число ошибочно начисленных TP и разницу net PnL/R с теми же издержками; это диагностика ошибки, не выбор стратегии.

Исходные SL/TP1 неизменны. Закрытая по SL позиция не может получить последующий TP; достижение TP после stop — только описательное наблюдение. Любое правило повторного входа — отдельная НЕ утверждённая гипотеза, вне текущего frozen/no-tuning протокола. Новые тесты, загрузки, market runs и исследовательская сессия этим дополнением не разрешены; validation/final запрещены.
