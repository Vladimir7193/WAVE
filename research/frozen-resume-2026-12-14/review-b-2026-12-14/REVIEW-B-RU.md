# WAVE — независимый review B, 14.12.2026

## Решение

**PARTIAL INDEPENDENT REVIEW / FULL B NOT ACCEPTED / C NOT RUN.**

Есть независимо воспроизведённый boundary defect и остаются обязательные NOT VERIFIED criteria. Поэтому ни положительный итог существующих synthetic tests, ни этот документ не разрешают FULL-B acceptance, рынок, C, HTML deployment или заявления об улучшении стратегии/доходности/OOS.

Проверка охватила протокол и реальные bytes frozen B0/PR7, variants, metadata/report/shadow и существующие synthetic fixtures; отдельная узкая проверка input/accounting выполнялась reviewer a_gym80bqpgpfp2ax25mqy. Не завершена исчерпывающая независимая проверка всех контрактов/достижимости/edge cases. Основной review остановлен по согласованному ограничению ресурсов, а не потому, что непроверенное признано безопасным.

## Объект, независимость и разрешения

- Автор реализации в этом review не участвовал. Задание от Владимира через main: evt_ktxcc7tmpr80q4pqyknh, затем evt_csd72h2y0y3yvb6pdw5f.
- Повторно подтверждён GitHub PR9 HEAD `0fd76162d7f118dfe651b137e485a53d626c2028` перед стартом. Read-only; текущий HEAD при будущей записи обязательно проверить заново.
- Candidate — **58 emergency snapshot files + 2 unchanged GitHub cycle-0732 docs**, не всё дерево GitHub и не dataset. Точные bytes/SHA256 в `candidate-inventory.json`. Emergency имеет приоритет для пяти отличающихся файлов и шести отсутствующих в GitHub; cycle0732 не перезаписывался. Состав/хеши до тестов закреплены.
- Источники: ZIP во вложениях `WAVE-B-emergency-2026-12-14.zip`, SHA256 `7a2aa335b9188727aaafc13b1c61dd1412b2c6e826a00dac85627d320952240a`; предыдущая сверка `../reconciliation-2026-12-14/RECONCILIATION-RU.md`. Actual source pins исполняются в `variants.mjs:9–19`: B0 SHA256 `6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5`, PR7 blob `4e1c5c8a7a598b11f8aab1918c0fc82fb26c574b`.
- Все прогоны — в `/tmp/wave-b-review/`; исходные ZIP неизменны. Existing tests создают `generated-*.mjs` и перезаписывают примеры/логи только в этой копии. Implementation fixes, новые постоянные tests/filters, GitHub writes, merge, network/market/API/proxy/C не выполнялись. Ad hoc review script — evidence, не добавлен в стратегию или постоянную test suite.

## Воспроизводимость и результаты

Node **v26.12.1**. Из candidate `research/frozen-resume-2026-12-14/train-data/b`:

```sh
node --test --test-reporter=tap shadow-execution.test.mjs variants.test.mjs entry-shadow-integration.test.mjs synthetic-report.test.mjs lifecycle-matrix.test.mjs native-e2e.test.mjs
node --test --test-reporter=tap input-adapter.test.mjs
```

1. `review-regression.tap`: **1113 tests,1113 pass,0fail,0skip**. Это новый независимый запуск СУЩЕСТВУЮЩИХ author tests; не независимая разработка полного тестового оракула.
2. `input-adapter-review.tap`: **10 tests,9pass,1fail**. Test10 `saved real dataset cryptographic gate only; NO market Engine push` падает ENOENT: `train-data/dataset/manifest.json`. Emergency не содержит этого слоя; dataset components также не предоставлены. Это BLOCKED data gate, не рыночный FAIL и не допустимый skip/обход. Старые GitHub manifests не восстанавливают missing components.
3. `review-probes.mjs` и `review-probes.json`: отдельный read-only behavioral oracle. Для запуска положить script в root копии candidate (рядом с research), выполнить `node review-probes.mjs`. Script не патчит исходники, но `loadVariants` создаёт generated modules внутри копии.
4. Ad hoc default-config chronological stream:240 bars, без state/seed/journal mutation или config override. Все шесть native trajectories:3CANDIDATE,2ENTRY,2TP1,1STOP,2CROSS_REJECTED,1SUPERSEDED,1TP2. B0 и B+L native serialized states строго равны на каждом из240баров. Это расширяет доказательство за пределы новых nondefault native fixtures, но не покрывает все lifecycle/default branches, mirrored short/TF15 или market readiness.

## Findings

### B-R1 — P1 / FAIL: несовместимая граница информации TRAIN_END

**Места:** `train-data/b/variants.mjs:45`; `input-adapter.mjs:36–38,69–70`; `shadow-execution.mjs:80–82,112–113`; `synthetic-report.mjs:22`.

**Ожидалось:** единый явно согласованный half-open information cutoff. Frozen protocol:33–42 задаёт half-open окна и информацию включённой сделки внутри TRAIN; shadow прямо определяет close==TRAIN_END как запрещённый. У amendment:20 последняя open23:55 присутствует в acquisition scope, поэтому нужно отдельно различать наличие последней raw candle в dataset и право подавать её закрытие в Engine/evaluator.

**Факт / repro:** ad hoc `review-probes.mjs` создаёт корректную5m candle с `open=TRAIN_END−300000`, `closeTime=TRAIN_END`. **Все6 Trajectory.push принимают**, тогда как `executeShadow(freezeSignalStream([]),[sameBar],fractionalSizing)` отвергает `Hard TRAIN closed-information guard` даже без signals. Wrapper использует `> END`, shadow `>= TRAIN_END`. Selection также допускает event time==TRAIN_END до purge exclusion.

**Impact:** одинаковый permitted input нельзя последовательно обработать всеми слоями; последний бар может менять native state при запрете его информации в shadow. Это не доказательство фактической OOS цены/сделки, но неустранённый boundary-contract defect, блокирующий единый reviewed B adapter. Исправление здесь НЕ делалось. Сначала решить контракт, затем отдельно согласовать точную минимальную правку и regression для5m/15m/equality±one-grid-step/ENTRY/purge/censoring.

### B-R2 — P1 acceptance gap / NOT VERIFIED: неполная natural/default lifecycle доказательность

**Места:** `native-e2e.test.mjs:8,14–18,30–46`; `lifecycle-matrix.test.mjs:64–133`; `pr7-engine.mjs:57–96`; `variants.mjs:46–68`.

**Ожидалось:** для необходимых контрактов отделены естественно достижимые default empty-state ветки, осознанные nondefault fixtures и restore-only legacy cases; полнота независимого review не выводится из суммы seeded комбинаций.

**Факт:** native suite действительно строит OHLC chronological streams без mutation, но общая geometry left1/right1/swingATR0/atrLen2/breakoutATR0; recross ещё stopATR0, simultaneous priority allowTruncation=true. Широкая matrix намеренно восстанавливает states. Наш дополнительный default240bar probe подтверждает часть normal-state lifecycle, однако default natural expiry/invalidation/timeout/daily-budget exhaustion, все terminal combinations и EARLY15 natural alert недоказаны независимо. Легенда restore/legacy в исходниках честная; это не «найденная подделка тестов».

**Impact:** нельзя принять FULL B на основании1113 PASS, ни объявить normal reachable все restored active+candidate scenarios. Требуется следующий bounded independent pass только по оставшимся обязательным branches, без ослабления acceptance. Новые постоянные тесты/разработка потребуют отдельного согласования.

### B-R3 — P1 gate / BLOCKED: доступных реальных bytes нет

**Места:** `input-adapter.test.mjs:16`, `input-adapter.mjs:18–27`, `DATA-GATE-RU.md`; протокол:21–30; amendment:18–24.

**Ожидалось:** новые независимо проверенные raw+normalized durable bytes, identity/hashes/coverage перед C. **Факт:** saved-gate test падает ENOENT; текущий candidate — synthetic research implementation snapshot. **Impact:** C и real-data acceptance BLOCKED. Это не требует скачивания в рамках текущего review и не разрешает заменить missing archive фиктивным пустым календарём. Пустой CALLER_VERIFIED calendar из synthetic fixtures не является историческим funding evidence.

### B-R4 — P2 review completeness / NOT VERIFIED

Самостоятельные adversarial/property checks всех linkage collisions/config-revision/legacy migration комбинаций, calendar certification trust boundary, полного report schema и robustness на полном разрешённом TRAIN dataset не завершены. Source read + author regression дают bounded evidence, но не общий независимый PASS. Точные узкие input/accounting findings должны читаться в `ADAPTER-ACCOUNTING-REVIEW.md`, когда файл получен; этот основной отчёт не выдаёт незавершённый delegated scope за проверенный.

## Acceptance matrix

PASS ниже означает **только указанное bounded synthetic/source свойство**, не FULL B. FAIL — воспроизведённое несовпадение. BLOCKED — нужны отсутствующие inputs/решение. NOT VERIFIED — не хватает независимого доказательства; не скрытый PASS.

| Критерий | Статус | Evidence / предел |
|---|---|---|
| Exact candidate provenance, emergency priority, cycle0732 preservation | PASS | candidate-inventory60; прежняя hash сверка58/58,57/57; immutable ZIP |
| B0/PR7 pins и exact six variant sources | PASS | variants:9–26; sources pins выполнены regression/probes, generated source hashes в probes |
| B0↔B+L native event/state parity bounded | PASS | native suite + независимые240 default bars serialized state equality; не exhaustive proof всех inputs |
| ATR-only/NET-only/N0 distinction, stateful не postfilter | PASS | sources:15–19,configFor:26,independent Engines:32; selective author tests passed; arbitrary sequence equivalence NOT VERIFIED |
| Native combined S1/S2 priority | PASS bounded | PR7:70–75 S2 first; existing native nondefault priority fixture passes |
| Simultaneous S2+trailing S1 при default allowTruncation=false | PASS algebraic exclusion | impulse:17: S2 first6 требует d*(p5−p3)>0; trailing6 direction−d требует −d*(p5−p3)>0 через second retracement. Одновременно невозможно при alternating pivots; не требовать невозможный default fixture |
| Native continuous multi-opportunity/family/TF end-to-end | PASS bounded | native-e2e:21–29 actual push S1/S2+causal15m, no trades15m; synthetic overrides disclosed |
| Default normal-state ENTRY/TP1/STOP/SUPERSEDED reachability | PASS bounded | independent default240bar probe; не все families/branches отдельно asserted |
| Natural delayed recross same structural ID без journal edits | PASS bounded | native-e2e:30–33 stopATR0; реальные pushes, sameID,+2bars; full default equivalent NOT VERIFIED |
| Pairing structural IDs, not entry-time equality | PASS bounded | variants:42–43 structural+origin revision, report:64–71; native recross; arbitrary revisions/collision adversarial NOT VERIFIED |
| Common-resolved selection и separate unmatched/noFill/censored | PASS bounded | report:65–71 explicitly intersection closed+ranges; exclusions labelled, not losses |
| Retention denominator baseline opportunities | PASS bounded | report:71 baseline a.size, variant-only separately; existing retention test passed |
| Weekly paired inference, fixed seed2000 resamples | PASS bounded | report:35–50,baseline week anchoring:70–71; fixed seed20261214, small/clustered labels. Statistical calibration beyond source/test NOT VERIFIED |
| Continuous warmup, no Engine reset, state persists | PASS bounded | input runSynthetic loop; native-e2e:39–41; warmup exclusions only report stage |
| Evaluation signalClose<SIGNAL_END; purge not outcome-selected | PASS bounded | report:22–29,shadow:42; native purge equality test passed |
| Uniform strict TRAIN_END information equality | **FAIL** | B-R1,6wrappers accept/shadow rejects samebar |
| First fill strictly>signalClose+2100ms; no retrospective close fill | PASS bounded | shadow:48,92–95,123; existing execution tests passed |
| Original SL/TP1/executed R0 immutable; gate RR≠realized netR | PASS bounded | shadow allowlist:46–49,geometry:128,r0:133; metadata initial:56–57; native TP1→BE→STOP test passed |
| Entry-bar exit, SL-first ambiguity+optimistic; gap worse stop/no favourable TP | PASS bounded | shadow:136–158; existing synthetic tests passed; intrabar truth unknown by design |
| Timeout250 after actual fill,index0; pending/open censor not zero | PASS bounded | shadow:124,150,160,184–198; existing tests passed |
| Native terminal/no revival, supersession, expiry/invalidation/daily/legacy | NOT VERIFIED as full criterion | code PR7:57–96 + extensive restored suite pass; natural/default exhaustive coverage not established (B-R2) |
| EARLY15 alert-only/trade metrics null | PASS bounded | engine15 emits BREAKOUT_15,report:17,33; no native15 ENTRY path; natural default15 event reachability NOT VERIFIED |
| Denominator balances and S1/S2 family splits | PASS bounded | shadow summary:184–198,report diagnostics:58–63; native2signal eachvariant/scenario balances pass; full dataset aggregation BLOCKED |
| Three recost scenarios use same frozen signals, no regating | PASS bounded | report:80–84,shadow:222–227 no Engine import; hashes equal in native suite; fills may legitimately differ |
| Fractional1000 independent overlapping ideas,no portfolio claim | PASS bounded | shadow:65–74,125–135; report:81,87–88; portfolioDD=null; not production/executable acceptance |
| Fees/slippage/funding conditional exact-net safeguards | NOT VERIFIED end-to-end | shadow source reads once adverse fill,fees actual fills,missing ranges null; narrow delegated report controls detailed evidence |
| Winrate closed-fill denominator, missing funding not zero | PASS bounded | shadow:184–198,report:53–63; missing-calendar regression passes; certification trust boundary deferred |
| Median/PF, conditional shadow DD,timestamp ties | PASS source/test bounded | report:52–57; shadow:163–198 tie aggregate before maxDD; pathological numerical/property robustness NOT VERIFIED |
| Input structural/raw-normalized/15m/funding completeness | BLOCKED / NOT VERIFIED | no dataset; adapter/accounting narrow review separate. schedule checks presence not independent historical provenance |
| Full report field schema,negative evidence,all mandatory lifecycle completeness | NOT VERIFIED | artifacts preserved; no exhaustive independent schema/property proof |
| Real data gate/current archive | **BLOCKED** | input suite9/10,ENOENT; historical manifest≠bytes |
| Quality of HTML signals / Igor Andreev fidelity / market/OOS superiority | NOT VERIFIED,not claimed | no new author research/tuning/market; TRAIN/validation/final/C NOT RUN |
| FULL B acceptance | **NOT ACCEPTED** | FAIL B-R1 + NOT VERIFIED mandatory criteria + missing data gate; next scope must distinguish B-only review vs future C gate |

## Бюджет и остановка

Baseline get_credit_status при старте: agent used237, org remaining257. После этапа1 org176, после ad hoc/preservation org113: recorded delta144, включающий параллельную работу/возможные другие расходы, не точная стоимость конкретного oracle. Учёт округляется/может запаздывать. Согласованная рабочая цель ~150 дополнительных включая Luna, резерв60–80. Поэтому дальнейшее расширение probes остановлено; итог честно PARTIAL REVIEW. Нельзя повторно трактовать старые «400» из исторических файлов как доступный новый остаток.

## Короткий NEXT

1. Прочитать этот verdict, узкий ADAPTER-ACCOUNTING report и manifest artifacts; не публиковать FULL PASS. Сохранить PARTIAL B/FULL B NOT ACCEPTED/C NOT RUN.
2. Отдельно решить единый TRAIN_END contract и классификацию acquisition-last-bar vs information availability. Затем согласовать только bounded fixes и их точные файлы/хеши; reviewer не исправлял реализацию.
3. Отдельно согласовать остаточный независимый review NOT VERIFIED criteria (в первую очередь natural/default lifecycle и adapter/data trust boundaries), бюджет и checkpoint. Не повторять весь1113suite ради красивого числа.
4. Любая GitHub публикация — отдельный exact approval плюс fresh HEAD, сохранение cycle0732/чужих изменений. Candidate emergency всё ещё local; отчёт в drive не commit и не запись GitHub.
5. C остаётся запрещён без independent FULL-B acceptance, отдельного доступного durable warmup+TRAIN dataset/new identity/hashes/fresh independent DATA-GATE и отдельно разрешённого scope/budget. Нет API/proxy/download/tuning/newfilters/merge в результате этого review.


## Финальное дополнение
Узкий ADAPTER-ACCOUNTING-REVIEW.md получен: run124/123pass/1missing-manifest FAIL. Его дополнительный probes script UNEXECUTED. Funding/calendar/marks missing fail-closed, actual-fill R0, fractional1000, fees/slippage и same-stream recost — PASS bounded local synthetic; не market certification.

**B-R5 P2, static standalone/upstream dependency:** input-adapter.mjs:18–27 не требует mandatory inventory/schema (self-consistent files:{} проходит структуру функции); :52–54 проверяет наличие constituents, не15m OHLC/volume aggregation identity. Не было динамического запуска этих новых probes и не доказан malformed реальный dataset. Trusted upstream independent verifier мог покрывать зависимости, но свежие bytes недоступны: structural completeness/aggregation NOT VERIFIED/BLOCKED. Подробные expected/actual/impact в узком report F2/F3.

**Бюджетный blocker:** финальный get_credit_status org23 после baseline257 и промежуточного113. Резерв60–80 сохранить не удалось; main немедленно уведомлён. Учёт включает параллельные/возможные другие расходы/задержки, не точная attribution отдельного шага. Новых исследований нет, только финальное сохранение. PARTIAL REVIEW, не FULL PASS.
