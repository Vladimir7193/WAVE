# P1 — targeted regressions: предложение, НЕ выполнено

2026-12-14. База implementation diff: PR9 HEAD `22e9e0d997aac2d8745114cb099e8a5e957d00c5`. **Все случаи ниже UNEXECUTED; test-code diff пока не создан. FULL B NOT ACCEPTED / C NOT RUN.**

## Scope будущего разрешения

Сначала exact fixture diff на согласование, затем отдельно разрешённое выполнение. Рекомендуется небольшой отдельный `p1-boundary-regression.test.mjs` и одна правка устаревшего positive boundary assertion в `input-adapter.test.mjs:9`. Отдельный файл позволяет не исполнять wholesale matrix или unrelated report-save tests. Точные пути/код/команды ещё требуют согласования, это не скрытое разрешение их написать/запустить.

Существующие source anchors: adapter test9 положительно принимает forbidden equality; test10 проверяет 15m constituents/knownAt; test13 strict delayed; test14 continuity; test15 независимый guard; test16 real gate отсутствующего архива. `variants.test.mjs:39` не покрывает close equality. Report fixtures `:8–12` seeded/nondefault, `:27–43` warmup/purge/alerts/censor. Shadow `:58,77–83,182–195` strict fill/closed-information/censor/timeout. Их прежние результаты не становятся новыми PASS.

Обозначения: `E=END=TRAIN_END`, `T=TRAIN=TRAIN_START`, `S=SIGNAL_END`, `D5=300000`, `D15=900000`. t — open, close=t+duration. Для positive rows использовать корректные decimal-string fields, UTC grid, positive OHLC; row15 knownAt=close+2000. Для pure guard tests spies; для wrapper tests actual pinned Engines, все 6×2 сочетания. Negative malformed inputs — намеренно adversarial, не заявление о реальном dataset.

## A. Raw acquisition и engine-facing adapter

| ID | Вход / изоляция | Ожидаемый исход после P1 |
|---|---|---|
| A1 | engineBar 5m t=E−2D5; 15m t=E−2D15 | accept; computed close<E, object frozen |
| A2 | engineBar 5m t=E−D5; 15m t=E−D15 | throw hard TRAIN guard (равенство close запрещено) |
| A3 | t=E и t=E+duration, START−duration, off-grid, NaN/unsafe t, invalid OHLC/row width/tf | reject без изменения исходных rows; сохранить прежний structural contract |
| A4 | schedule: последние 6 contiguous 5m opens E−6D5…E−D5 и последние 2 contiguous 15m opens E−2D15,E−D15 | raw boundary rows структурно приняты, output только 5 items 5m + 1 item 15m; нет close==E/availableAt>=E; последний emitted 5m open E−2D5, 15m open E−2D15 |
| A5 | A4 с bad OHLC именно на исключаемом boundary row; duplicate/reversal/gap в raw suffix | throw ДО filtering, не молчаливое удаление плохих rows |
| A6 | A4, удалить нужный 5m constituent последнего boundary 15m (выбрать случай без иной причины ошибки) | missing constituent reject до boundary filtering; наличие raw boundary не даёт права engine push |
| A7 | complete 3×5m + 1×15m внутри окна; knownAt=close+2000 против close/close+2001 | только exact knownAt принимается; incomplete triple reject; порядок output chronological availableAt, при tie 5m затем 15m |
| A8 | допустимые suffix/early window rows прогнать через schedule→spy runner после разрешения | push count равен emitted items; boundary rows не достигают spies; output timestamp triplets exact |

A4 проверяет batch model уже закрытых rows, не исторический фактический receipt time. A7 не доказывает OHLC/volume aggregation identity: F3 остаётся отдельно NOT VERIFIED.

## B. Независимый runSynthetic guard / непрерывность

Для каждого rejected item взять свежие spies либо snapshot до его push. Отдельно проверить 5m/15m.

| ID | Вход | Ожидаемый исход |
|---|---|---|
| B1 | корректный bar/согласованные signalClose, availableAt=close+2000, decisionAt=close+2100, всё<E | ровно один push в engine соответствующего tf |
| B2 | actual close==E либо >E, signalClose подделан на ранний допустимый | throw до push, count0; guard вычисляет close самого bar |
| B3 | допустимый bar, signalClose≠computed close | throw/count0 |
| B4 | допустимый bar, forged availableAt=E или иной неравный close+2000; отдельно decisionAt≠close+2100 | throw/count0; ложный early/late timing нельзя перенести назад |
| B5 | unsafe/fractional/NaN timestamp либо tf вне5/15 | throw/count0 |
| B6 | valid item, затем rejected item | первый push сохраняется; второй не меняет state. Нет обещания rollback всего batch |
| B7 | continuous warmup→T, actual Engine replay split/restore control | нет reset на T; тот же итог state и те же допустимые events, eligibility только T<=event.time<S; 15m не становится trade |

Runner guard не заявляется новым полным структурным OHLC/lower-bound/grid validator для произвольных handcrafted items; каноническая подготовка остаётся обязанностью raw adapter. Не раздувать P1 до hardening всех APIs.

## C. Все шесть Trajectory wrappers × два TF

1. Для каждого `VARIANTS` и tf5/15: valid before-cutoff bar (t=E−2duration) проходит; equal (t=E−duration), after (t=E), fractional/unsafe t и wrong tf отвергаются. Использовать полноценный корректный bar, чтобы случай тестировал guard, а не unrelated error.
2. До каждого rejected push snapshot всего `serialize()` и значимых wrapper fields; после throw exact deep equality engine state, metadata.origins/setups/configHistory/journal и legacyUnknown. При наличии уже существующего допустимого состояния повторить rejection: state не меняется именно rejected item.
3. Убедиться, что reject происходит до native Engine.push (spy отдельно либо instrumented fixture в test-only copy); никаких edits frozen source. Не измерять только отсутствие ENTRY: OHLC не должен менять и pivots/ATR/idx/daily counters.
4. Узкий parity control B0/B+L на одном допустимом short continuous stream: native events/serialized engine state равны; metadata не меняет strategy. Exact engine pins и six source mapping проверять только в отдельно разрешённом regression scope. `loadVariants()` создаёт files: выполнять лишь в disposable working copy после approval, не при подготовке.

Это boundary coverage 6×2, не natural/default lifecycle полнота B-R2 и не повтор 1113.

## D. Selection/report: validate before excluding

Использовать minimal serialize fixture с корректной linkage/original risk, чтобы boundary case не падал раньше по unrelated provenance. Это намеренная synthetic/adversarial journal construction, НЕ natural reachability proof. Native continuous fixture — отдельный control, не заменять его скрытой mutation.

| ID | Вход | Ожидаемый исход |
|---|---|---|
| D1 | ENTRY close=E−duration, E, E+duration, отдельно tf5/15 | before находится в PURGE/excluded, equality/after THROW до PURGE; не превращать forbidden row в безобидный excluded |
| D2 | ENTRY warmup T−D5; T; S−D5; S; S+D5 (все causal<E), distinct setup IDs | WARMUP; selected; selected; PURGE; PURGE соответственно. Eligibility не расширяется |
| D3 | ENTRY timestamp invalid/non-safe/off-grid/row.at mismatch или broken linkage даже в warmup/purge | throw, не скрыть exclusion; serialize fixture неизменна |
| D4 | BREAKOUT_15 at=E−D15, E, E+D15 на trajectory.tf=15; invalid/non-safe/off-grid/at<START | before alert присутствует, evaluationEligible=false; equal/after/invalid THROW до alerts/early15 metrics |
| D5 | valid BREAKOUT_15 at=T−D15,T,S−D15,S | alerts сохраняются; eligibility false,true,true,false; trade signals/denominators не растут, early15 winrate/expectancy/DD null |
| D6 | report/selection на valid continuous journal до/после P1 | original risk/levels и state не меняются; selected IDs/stream, eligibility и family trade denominators прежние вне cutoff |

Не восстанавливать в этом diff missing candidate single-symbol guard/runtime hashes; эти HEAD discrepancies явно остаются отдельными. Проверять branch-targeted P1, не выдавать old candidate-wide report PASS за HEAD PASS.

## E. Delayed fill, execution cutoff и отсутствие выдуманных исходов

| ID | Вход | Ожидаемый исход |
|---|---|---|
| E1 | strictFillIndex(c,[{t:c},{t:c+2100},{t:c+D5}]) внутри окна | index2; signal-close/equality open не подходит; API по-прежнему принимает {t}, tf не требуется |
| E2 | strictFillIndex с permitted 5m open E−2D5, затем E−D5,E | первый допустим, boundary-close и after не выбираются; если остались только последние два — −1; invalid close reject |
| E3 | executeShadow валидный frozen signal, bars prefix заканчивается в signal-close open (нет next permissible open) | CENSORED/previousStatus=PENDING, actualFills0, closed0, accounting/netR null, no fabricated entryFill; НЕ NO_FILL-invalid-geometry |
| E4 | actual delayed fill был, no exit до permitted bars end | CENSORED/previousStatus=OPEN, actualFills1, closed0, accounting/netR null; не closed zero-PnL |
| E5 | bars содержит open E−D5 (OHLC close==E), также при empty signal stream | existing shadow guard THROW до принятия OHLC; не ослаблять ради pending/censoring |
| E6 | существующий последний permitted signal S−D5, contiguous permitted bars через timeout index250 | existing maximum horizon остаётся внутри E (exit E−D5 по текущему fixture); timeout от actual fill, entry index0, не signal index |
| E7 | узкий adapter→Trajectory→selection→shadow integration внутри допустимого окна | signal фиксируется без будущей свечи; delayed fill только на first permitted later open; selection/native state не мутируются shadow; pending/open/closed/NO_FILL denominators раздельны |

Strict-fill equality helper допускает искусственные off-grid `{t:c+2100}` только для проверки строгого сравнения; это НЕ рыночная свеча и не разрешение shadow принимать off-grid data. В корректном execution series raw boundary OHLC должно быть отфильтровано ДО shadow, не игнорировано после валидации. Для accepted S cutoff обычно оставляет 21h reserve; near-E helper cases — adversarial safety coverage, не evaluated opportunities.

## Протокол будущего исполнения и результата

- Только после разрешения: отдельная disposable копия branch-targeted HEAD с согласованным P1; immutable recovered candidate/preimages оставить неизменными. Не смешивать candidate report enhancements и HEAD.
- Показать exact fixture diff и ограниченные команды до запуска. Не импортировать старые test modules ради helpers: у них top-level loadVariants и запись report examples. Выделить минимальные test-local helpers.
- Выполнять только согласованный boundary файл/выбранные named tests. Не обещать, что name filter отключает top-level side effects существующих modules. Не запускать весь adapter test с отсутствующим реальным gate, не превращать отсутствие архива в skip/PASS.
- Сохранить pre/post hashes, runtime, точные команды и raw logs, положительные и отрицательные outcomes; несовпадение остановить и сообщить, не автоматически чинить до нового scope approval.
- Даже все эти будущие PASS подтвердят лишь bounded P1. B-R2/B-R4/F2/F3 не закрываются, full TRAIN/data gate BLOCKED, FULL B NOT ACCEPTED / C NOT RUN.
