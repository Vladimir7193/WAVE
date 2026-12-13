# WAVE — протокол наблюдения baseline S1/S2 v0.1

13.12.2026. **Документ подготовлен по согласованию «Да, подготовь протокол S1/S2». Разрешена подготовка, не запуск.** Ниже факты кода отделены от предложений будущего наблюдения. Код, стратегия и конфигурация не изменены; тесты, сервер, рынок, новые данные, видео, прокси и ордера не запускались. Это не результат качества и не обещание роста precision/прибыли. FLAG — самостоятельный отдельный проект; EARLY15 — отдельная гипотеза, не S1/S2.

## 1. Pin и объект наблюдения

- Baseline: `main@c85efc59a2de44f519701caa2c841d24282dc3ef`, исходный `Bybit-Wave-Scanner (2).zip`, Git blob `2aabea983d390b95d19725385c8336334c1ff9fa`, SHA-256 `55c1fd24e5f84f978ae7c201b3a09e14e10fdc0097b254c61ce4c30f60587dd0`.
- Прочитан `waves/src/engine.mjs` SHA-256 `6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5`; `scanner.mjs` `e7b6216bc262cf04f0667fb2f227bf483956ec13e3b43242eff962ed26c0f956`; `network.mjs` `f3b0c265ad0d5676b4f4546ba91899364d9b630b7c3a4c3af7399287d5a98612`.
- Docs snapshot: `audit/revalidation-2026-12-13@31993ace5aabac89ac12984eb6f03ab9fa7d4ee4`. Источники: recovery checkpoint; `docs/audit-2026-12-13/{DECISIONS.md,DATA-PROTOCOL.md,ADAPTER-CHECKPOINT-RU.md}`. Даты/статусы старых checkpoint исторические; нынешнее согласование разрешает только этот документ.
- Предлагаемая единица: native baseline Engine/Scanner, одна причинная последовательность на symbol:TF. S1/S2 генерируются на **5m trade-price OHLC**, не mark. Native Scanner также получает отдельные 15m; EARLY15 хранить отдельно и не включать в denominator S1/S2. Не заменять native 15m молча historical-агрегацией.
- До запуска frozen run manifest: `run_id`, UTC `[start,end)`, предельный бюджет/длительность, ответственный, место архива/retention, среда/runtime/dependency lock/hash, source hashes, полный effective config+hash, scanner revision, стартовое состояние+hash/способ прогрева, universe policy и snapshots. Фактические deployment/config/revision/окно/порог достаточности N — **TBD**, не объявлять defaults фактическими настройками пользователя.
- Native universe (`network:18`, `scanner:29`): USDT linear perpetual, Trading, не prelisting, turnover24h>0; top по turnover24h с symbol tie-break, default top=100; обновление раз в час, при ошибке сохраняется старый список. Для baseline предлагается сохранить эту политику, архивировать каждый список/rank/tickSize/время/неудачу refresh и входы/выходы symbol. Реальный top и согласие на такую политику — TBD; нельзя выбрать задним числом только выжившие/удачные монеты. Если выбран фиксированный список, назвать это отдельно зафиксированной конфигурацией, не идентичной динамическому default-run.

Полные **source defaults**, только справка (`engine:2`):
```json
{"left":4,"right":3,"atrLen":14,"swingATR":0.6,"strictOverlap":true,"allowTruncation":false,"maxPatternBars":600,"useS1":true,"useS2":true,"s1Trigger":"line","minRetrace":0.236,"maxRetrace":0.886,"breakoutATR":0.05,"stopATR":0.1,"minRR":1,"expireBars":80,"tradeTimeout":250,"breakEven":true,"early15":true,"earlyTrigger":"close","side":"both","dailyLimit":true,"maxDayEntries":3,"riskPct":0.5,"dayRiskBudget":1.5}
```
Изменение любого effective поля/revision/кода/источника/политики состояния начинает новый run/сегмент и требует согласования, а не перезаписи manifest.

## 2. Время, причинность и native lifecycle (факты кода)

Все времена — UTC epoch ms; сохранять clock domain. `bar.t` — open; `close_ms=t+tf*60000`; Engine `event.time=close_ms`, `candleTime=t`, `price=close`, `pivotTime` — время последней точки, **не время доступности** (`engine:50`).

- `network:21` принимает закрытую свечу при exchange serverTime≥close+2000ms, сортирует и dedup по open. Engine сам часы/закрытость не гарантирует. Отдельно фиксировать close, earliest eligible, response serverTime, host receive, Engine processing, Scanner observedAt, archive write и notification time. `known_at` в логе = фактический момент, когда конкретные входы/состояние стали доступны данной системе, с указанием часов; не подменять его pivotTime/close. Из OHLC нельзя восстановить точное раннее exchange publication time. Сохранять offset/clock uncertainty; не вычитать разные часы без коррекции.
- Pivot с right=3 подтверждается после трёх правых 5m баров: номинально 15 минут после закрытия pivot-бара, плюс доступность/обработка; `confirmedAt` в коде — close подтверждающего бара. left=4, ATR14/swing0.6ATR — defaults. Последний однотипный pivot может заменяться новым более экстремальным; сохранять версии/known_at, не переписывать старые события (`engine:32–36,58–62`).
- S1: последние 6 pivot, против impulse, линия точек 2–4 (либо level4/both по config). S2: 9 pivot с ABC, по impulse, линия 5–B; при одновременной возможности S2 проверяется раньше S1 (`:14–31,64–69`). Не считать S1, не выпущенный из-за S2, наблюдаемой проигранной/пропущенной сделкой. Active lifecycle и terminal-бар также ограничивают новые candidates. Один native Engine не моделирует независимые одновременно открытые S1/S2.
- Arm = `armedIdx` создания CANDIDATE на подтверждающем баре. Сохранить полные points/line/ATR/SL/targets и предыдущего candidate: новый может заменить старый **без отдельного cancel-события**. Новый candidate не равен новой ENTRY. `seenS1/seenS2` и side gate влияют на дальнейшее состояние.
- Candidate проверяется в том же баре; SL-touch отменяет раньше crossing, затем expiry при `i-armedIdx>=expireBars` (default80), иначе close-crossing с текущим и предыдущим ATR-buffer (default0.05). Arm-bar ENTRY кодом не запрещена. Нельзя добавить такой запрет под видом наблюдения (`:71–79`).
- ENTRY только при positive risk/reward, risk>tickSize, reference reward/risk≥minRR, day-budget gate. Default дневные лимиты 3/0.5%/1.5% — условные счётчики Engine на symbol:TF, сброс по UTC-дате bar open, не фактический портфельный риск. Отказ crossing не обязательно закрывает candidate. В текущем event stream нет структурированных reject reasons — это отдельное требование к будущей instrumentation.
- ENTRY reference=close; frozen candidate SL/targets и `rr` на этом close — **не fill, не достигнутый R и не гарантия исполнимости**. SL/targets фиксируются на arm; trigger меняется с линией/ATR. Начальный SL надо хранить отдельно от later BE SL.
- Native active management начинается только с бара **после ENTRY** (`:52`). На нём SL проверяется раньше целей; stop+любая ещё не hit цель даёт AMBIGUOUS_SL_TP. При отсутствии stop могут фиксироваться несколько TP в одном баре; TP3 завершает; иначе timeout при `i-entryIdx>=tradeTimeout`; иначе после TP1 BE переносит SL в reference entry, если включён. Это виртуальный lifecycle без quantities/долей fill. TP1 не тождественна закрытой прибыльной сделке; последующий BE/STOP не превращать в однозначный PnL. Результат entry-бара native Engine не исследует — явно маркировать этот blind spot, не менять код молча.

## 3. Два разных execution-контракта

| Слой | Статус/назначение | Что допустимо утверждать |
|---|---|---|
| Native S1/S2 observation | Предложение на отдельное согласование запуска; сохраняет baseline события/состояние | Геометрия, выпуск ENTRY, задержки, coverage и native lifecycle; не реальная торговля |
| Historical B/F2T shadow replay | Решения уже приняты **для B/F2T historical research**, рынок не replayed | Условия ниже подтверждены в своём контексте; не разрешение на live |
| Будущий live-paper execution overlay | **Не согласован**, значения TBD | Только после отдельного выбора entry/size/exit/cost/funding/horizon; не брать исторические решения автоматически |

Historical DECISIONS подтверждают для B/F2T: fill на open первой свечи с open timestamp **строго позже signal-close+2100ms** (не tick ровно через2.1s, не immediate next-open); independent notional1000USDT без concurrent caps; 100%TP1 либо original SL, timeout250 после modeled fill, entry bar index0, без BE/partials. Это отдельная shadow-модель, baseline lifecycle она не меняет. Исторический рынок BTCUSDT, окно [2025-12-01,2026-12-01), 30 дней burn-in; 5m и causal15m — контекст dataset, **не выбранные параметры live-run**.

Historical hypothetical fee/slippage per side: low0.04%/0.01%, base0.06%/0.03%, stress0.10%/0.05%; все три с base primary, fees обе стороны, exit fee по actual exit notional, adverse slippage в fills ровно один раз. Это не проверенный тариф/ликвидность. Sampled5m mark-open funding разрешён только как явно approximate sensitivity без exact net claim. Funding entry/exit/settlement ordering остаётся UNKNOWN/sensitivity; current instrument filters не исторические as-of факты. Детальные split/purge/embargo/regime правила DATA-PROTOCOL — proposed, не полностью согласованы.

Live overlay, если позже выбран: до начала заморозить executable data source/availability/latency, цену/время/тип входа, entry deadline, gap/slippage/rounding/liquidity rules, position sizing/exposure, SL/TP/BE/timeout/entry-bar и same-bar policy, funding и fees. Нельзя считать ENTRY.price доступным fill. Если на согласованное время нет пригодной цены/бара/спецификации — NO_FILL либо MISSING_ENTRY по причине, не поздний удобный вход. Неизвестный outcome — UNKNOWN/CENSORED, не zero/win/loss.

## 4. Полнота и архив — до оценки сигналов

Native cold sync прогревает последним API окном (default limit1000), проводит Engine через бары, но **не record события** (`scanner:14–23`). Историческая активная идея из warmup может влиять на будущие события: не сбрасывать её ради чистого результата. Warmup — отдельный interval, не доказательство полноты старой истории. Повторный warmup после gap/долгого простоя/нового universe-member/config reset начинает state epoch; outcomes пересекающих разрыв идей — missing/censored, а не успешные.

Catchup record есть, но при serverTime-event.time>120s нет уведомления; fresh/live в коде — проверка возраста, **не executable fill**. Нельзя фильтровать статистику только по Telegram. Gap удаляет Engine; pagination bounded10 страниц/~10000баров, потом rewarm. Stale health threshold — lag>TF+30000ms; сохраним его как baseline diagnostic, не новое правило стратегии. Ошибки HTTP/паузы/clock drift/старый universe должны быть интервалами с причинами.

Текущие ограничения: events≤5000, UI≤500, logs≤300/UI≤100, outbox ограничен; сохранённый state/UI/Telegram не immutable полный архив. **Без отдельного согласованного надёжного capture/logger нельзя начинать обещанную оценку coverage/rejects/outcomes.** Ниже schema — проект, не существующая реализация. Observer не должен менять Engine input/order/state или слать уведомления/ордера; instrumentation и его offline проверки потребуют отдельного разрешения.

Архивировать append-only raw/normalized bars и manifests, входные ответы с public parameters без credentials, state snapshots/checkpoints и полную event/reject/health ленту до truncation. Checksums/sequence/counts/atomic checkpoints; после restart непрерывность и dedup сверять. Не восстанавливать пропавшую историю искусственно как «было live». Поздний backfill/исправленная свеча — отдельная версия с available_at и пометкой, не замена исходной записи. Секреты/прокси/token/chat credentials исключить из raw/log/manifests. Архив outside ordinary Git; Git только docs/small manifests после отдельного согласования.

## 5. Минимальная schema будущего logger (без реализации)

Все записи: `schema_version,run_id,record_type,record_id,seq,previous_record_hash,record_hash,source_revision,config_hash,state_epoch,symbol,tf,recorded_at_utc_ms,clock_domain,quality_flags,source_refs`. Неприменимые поля null с reason; decimal prices/qty сохранять без потери точности. Обязательные типы:

| record_type | Поля сверх envelope |
|---|---|
| RUN/CONFIG | code/ZIP/dependency hashes, runtime, full effective config, scanner revision, UTC window/budget, universe rule/top, warmup/state policy, enabled setups, execution model/status, archive locations/retention; STOP/end reason |
| UNIVERSE | effective interval, full ordered symbols/rank/turnover/tickSize/spec as_of/source, snapshot hash, added/removed, refresh error/stale-age |
| BAR/INGEST | source exchange/category/endpoint/public params, raw-ref/hash, open/close/TF, OHLCV, serverTime/received/eligible/processed/archived times, availability evidence, tickSize as_of, duplicate/conflict/gap/malformed/late flags, accepted/rejected reason |
| STATE/PIVOT | pre/post snapshot hash+ref, bar-index mapping, ATR, pivots IDs/kind/price/open-time/index/confirmedAt/actual known_at/version/replaced-ID, seen keys, candidate/active/early, UTC day counters, reset/warmup/gap reason |
| CANDIDATE/GATE | stable observer candidate_id/version, native setup/direction, points snapshot/IDs, arm index/time/known_at, line anchors/formula/config, current+previous trigger/ATR-buffer, frozen SL/targets, replacement link; on each relevant evaluation: crossing/SL/expiry/side/active/terminal/RR/day-budget/tick gates, gate inputs/result/reason or UNKNOWN when not instrumented |
| EVENT/DELIVERY | native raw event+native id, observer id, candidate_id/entry_id, type/setup/direction, candleTime/event.time/pivotTime/observedAt/serverTime, reference price/RR/SL/targets, native live/catchup, eligible/filter/outbox/attempt/sent/fail times/reasons; native fields never overwritten |
| HEALTH/COVERAGE | symbol-TF interval, expected/received/accepted/processed counts, cold/catchup/live/stale/outage/reset states, pages/errors/pause, lag/offset/clock uncertainty, archive-loss counters and recovery boundary |
| EXECUTION/OUTCOME | model_id/version (native vs optional shadow), entry status/reference/executable modeled fill and price-source/time/quantity/rounding, original/current SL/targets, hit/exit windows+reason, timeout anchor/horizon, gross/fees/slippage/funding inputs/coverage/scenarios, ambiguity flags/bounds, censored/missing/no-fill reasons, denominators-eligibility |

Native ID (`scanner:9`) = truncated hash of revision|symbol|TF|type|setup|time|pivotTime; нет run/config hash/dir. Сохранять его **вместе** с raw payload; observer id обязан namespacе run/state epoch, различать conflicting payload и точный повтор. Exact duplicate не увеличивает count, но ingestion attempt хранится; same-ID different-payload — collision/conflict, не молчаливый dedup. Bar duplicates/conflicts аналогично. Стабильные candidate/pivot links — новые observer metadata, не существующий native API.

## 6. Outcomes, неопределённость и метрики до результатов

Native labels: CANDIDATE/ENTRY/INVALIDATED/EXPIRED/TP1/2/3/STOP/AMBIGUOUS_SL_TP/TIMEOUT плюс observer REPLACED/RESET/CENSORED; последние не выдавать за native events. Один candidate и одна ENTRY считаются один раз, lifecycle-события — не дополнительные сделки. Candidate без ENTRY — не loss.

OHLC не задаёт intrabar path: SL+TP same-bar оставлять ambiguous либо заранее согласованные bounds; не выбирать TP-first по результату. Native stop-first code label описывать, но не выдавать за доказанный порядок fill. Время TP/SL внутри бара — interval, особенно важно для funding. End-window, archive loss, universe removal, restart/gap до полного outcome — CENSORED/MISSING, с отдельными причинами. Для active native timeout anchor=ENTRY index, default250; это не historical shadow timeout от delayed fill. Deadline наблюдения/хвост для outcomes — TBD до старта; без разрешения не продлевать рынок ради закрытия выгодной выборки.

Предлагаемые заранее фиксированные отчёты отдельно S1/S2/ALL, long/short, native live/catchup, полные/неполные интервалы; показать ALL, не только красивый subset. EARLY15/FLAG вне этих totals. Минимальный набор:

| Метрика | Явный знаменатель / ограничение |
|---|---|
| Coverage | processed eligible5m symbol-bars / expected5m symbol-bars в фактических заранее заданных universe intervals и окне; отдельно warmup/catchup/healthy/stale/missing. Не включать symbol до включения в universe. Неизвестный universe/archive ⇒ coverage UNKNOWN, не100% |
| Pipeline completeness | counts expected/received/accepted/processed/archived, duplicate/conflict/gap/reset counts; ноль ENTRY при полном ряде ≠ outage |
| Candidates/entries | уникальные candidates, replaced/invalidated/expired, ENTRY; candidate→ENTRY = ENTRY/candidates соответствующей cohort при полном followup; отдельно pending/censored и причины gate отказов. Native state suppression/priority не даёт контрфактического полного denominator всех геометрий |
| Latency | p50/p95/max и N для close→observed, eligible→processed, processed→archive, observed→delivery; отдельно live/catchup/clock-unknown. Delivery success / eligible deliveries, не /все сигналы |
| Abstain/missing | gate-reject counts с определённым denominator проверенных eligible crossing attempts; data-unavailable intervals / planned intervals; UNKNOWN/missing fields /required records. Не склеивать «нет паттерна», strategy reject и missing data |
| Followup | ENTRY cohort = not-yet-entered-model/NO_FILL + filled closed + filled open/censored + missing-entry/outcome по выбранной модели, взаимоисключающие статусы; native отдельно. Показывать размеры и причины, не убирать неизвестные |
| Native lifecycle | TP1-touch/TP2/TP3/STOP/ambiguous/timeout counts по ENTRY cohort и completeness; TP-hit rate с явным denominator, **не trade win rate**; несколько TP-событий одной идеи не три wins |
| Win rate | Только для отдельно frozen execution/exit model: wins/(wins+losses+breakevens) среди closed с однозначным выбранным gross либо cost-aware outcome; breakevens отдельно, ambiguous/no-fill/censored/missing вне denominator, но рядом их N и доля. Gross vs net не смешивать; confidence interval и clustered dependence caveat. Nmin/целевую точность/метод CI согласовать до старта; до этого descriptive only |
| R/доходность | `R0=abs(modeled_fill-original_SL)*qty` при positive/valid risk; realized grossR=grossPnL/R0, netR только с полными согласованными costs. Native minRR/reference rr — entry gate, **не achieved R**. Slippage может изменить R/R. При отсутствующем fill/qty/exit R=null. Independent overlapping shadows не portfolio drawdown/return |
| Net | Fees both sides, adverse slippage once, complete funding calendar/exposure/mark/ordering и instrument/liq assumptions. Missing≠0. Sampled mark/неизвестный ordering ⇒ только явно approximate sensitivity/bounds и coverage, не exact netPnL/netWinRate. Нет достаточных входов ⇒ null, не сумма известной части как итог всех |

Precision/recall по «верности стратегии автора» требуют независимых causal ground-truth labels с unknown/abstain и правил совпадения. Их нет; win rate/TP-touch/coverage не заменяют precision. Не объявлять улучшение на малой/отобранной выборке. Regime slices — только заранее определённые past-only labels; historical proposed regimes не считаются автоматически одобренными.

## 7. Freeze, readiness и STOP

**Следующий безопасный шаг после принятия протокола:** согласовать небольшой план instrumentation/архива и его offline verification, не начинать рынок. До запуска нужны отдельные решения: effective config/revision+state policy, universe/top и окно/длительность/Nmin/бюджет; public data access и архив/retention; logger implementation/проверки; запускаемый источник/native processing; нужны ли уведомления; native-only наблюдение или отдельный live-paper overlay со всеми execution/cost/horizon/ambiguity условиями. TBD не блокируют подготовку этого документа, но блокируют соответствующий запуск/метрики. Реальные ордера не входят ни в одну фазу.

Readiness: проверены hashes/effective manifest, неизменность Engine trajectory от observer, idempotent restart/dedup и no-secret logging; закрытые бары/clock/known_at; архив до truncation, gaps/resets/outcomes корректно помечены; согласованы TTL/хвост/censoring, denominators и loss/ambiguity policy. Предлагаемые offline checks — synthetic/prefix-invariance, pivot replacement, arm-bar crossing, S2-priority, warmup/catchup/reset, same-bar/entry-bar/timeout/BE, archive restart/conflict. Здесь они **не выполнялись** и не объявляются PASS.

STOP collection/оценки и checkpoint: отсутствие разрешения/достигнут срок или бюджет; code/config/universe-policy drift; незаметная потеря архива, конфликт IDs/свечей, unresolved clock/closed-bar failure, неучтённый reset/gap; запрос приватных credentials/торговых действий. Локальный дефект ряда quarantines затронутый интервал/символ; продолжение незатронутых рядов только по заранее согласованной policy (сейчас TBD). Порог технического abort не выбирать после PnL. Сохранить manifest/неизвестные/последний целый seq, не чинить историю задним числом.

Baseline run не останавливать рано по хорошему win rate и не менять фильтры по текущим исходам. Для followup — **одна заранее названная change**, отдельный pin/config/model_id, исходный baseline сохранён, те же причинные входы и покрытие; paired comparison без изменения baseline состояния. Новую гипотезу/порог на exploratory данных → отдельное будущее untouched окно; no lookahead, no holdout tuning, no winner-only selection. Purge/embargo для overlapping outcomes заморозить до сравнений, не считать старый proposed historical вариант автоматически разрешённым.

**Итог статуса:** протокол подготовлен и вычитан по source; никаких observations/market tests/results нет. Публикация — отдельный docs-only approval в audit, без code/main/merge и без разрешения запуска. Продолжать после выбора и согласования перечисленных gates.
