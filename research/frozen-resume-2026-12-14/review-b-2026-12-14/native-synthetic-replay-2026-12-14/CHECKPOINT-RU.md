# WAVE — выполненный synthetic native replay

2026-12-14. База PR11 повторно проверена: `docs/p1-tested-runtime-review-2026-12-14` @ `a7de024b30f7219cda60c5ac96776b9814f8867b`. Нативные `waves/src/{engine,scanner,store,network}.mjs` получены через GitHub connection по этому immutable SHA. Их Git blobs и SHA256 проверены при упаковке, см. `SOURCE-PINS.json`. **Runtime source не изменён. P1 не применялся.**

Владимир отдельно разрешил «запускай replay и анализ». Выполнен не очередной план, а candle-by-candle replay **неизменённого полного native Engine с DEFAULTS**, начиная с пустого состояния. Реальные рынки/история/биржа/Telegram/сделки не вызывались; API и eligibility Telegram в Scanner заменены in-memory mocks, реальная доставка не импортировалась.

## Фактический результат

- 11 синтетических сценариев, 1093 входных свечи в основных траекториях; дополнительно каждый префикс воспроизводился с нуля, выполнялся split/serialize/restore и отдельные scanner robustness probes.
- **48/48 именованных harness checks прошли**. Это custom assertions, не TAP/node:test suite и не полный набор тестов репозитория.
- 5 Scanner probes: 3 healthy/gap controls и 2 воспроизведения R1. Финальный launcher exit=0; stderr пуст; pre/post hashes source+harness совпали.
- S1 short и long: естественный CANDIDATE → ENTRY → TP1 → TP2 → TP3 без ручной установки candidate/active/pivots. S2 long/short: естественный ENTRY → TP1, к концу записи остаются активными; TP2/TP3 для S2 не доказаны.
- Monotone trend, равный range и незавершённая шестая вершина: нет CANDIDATE/ENTRY. Wick-only crossing: CANDIDATE затем INVALIDATED, ENTRY отсутствует. Close crossing с последующим разворотом: **настоящий ENTRY → STOP** — не скрыт как «шум».
- EARLY15: естественные BREAKOUT_15 alerts; торговых ENTRY на 15m нет. Это отдельная ранняя гипотеза, не завершённая третья волна.

## Конкретные сигналы (UTC, искусственная дата 2026-01-01)

| Сценарий | Событие | Время закрытия | Entry | Initial SL | Targets | Gross RR |
|---|---|---|---:|---:|---|---:|
| S1 short | ENTRY, idx68 | 05:45 | 125.2 | 130.217283 | 118.5636 / 115 / 111.4364 | 1.322708 |
| S1 long | ENTRY, idx68 | 05:45 | 174.8 | 169.782717 | 181.4364 / 185 / 188.5636 | 1.322708 |
| S2 long | ENTRY, idx97 | 08:10 | 122 | 114.797314 | 130.1 / 145.1 / 163.7636 | 1.124580 |
| S2 short | ENTRY, idx97 | 08:10 | 178 | 185.202686 | 169.9 / 154.9 / 136.2364 | 1.124580 |
| Close breakout failure | ENTRY → STOP | 05:45 → 05:55 | 125.2 | 130.217283 | те же S1 short | 1.322708 |
| EARLY15 native | BREAKOUT_15 long | 10:00 | нет торгового входа | нет | нет | нет |

У S1 candidate в 05:20 (idx63) после правого подтверждения последнего pivot idx60. Затем closing crossover в idx68. У S2 candidate idx93 после pivot idx90, ENTRY idx97. В сценарии S2 ранний S1 candidate не превращается во вход: история статусов/ATR/trigger сохранена, но никаких порогов ради успеха не снижали. Приоритет S2 не заменяет потребность в авторской спецификации стратегии.

`EVENTS.jsonl` содержит **каждое** фактическое событие с setupId, направлением, временем, исходными уровнями и диагностикой before/current candidate, active, предыдущего close/ATR и статуса. `results/replay.json` дополнительно содержит все свечи, состояния на каждом шаге, pivots/confirmedAt, state hashes, fixture definitions и результаты проверок. TP event `price` — close свечи, не заявленная цена исполнения; `target` может быть затронут high/low даже если close ещё не пересёк цель. ENTRY/TP/STOP здесь — виртуальные native labels, не биржевые fills.

## Почему ожидания не являются полностью круговой проверкой

Форма входов объявлена явно в `replay.mjs` и полностью материализована в `FIXTURES.json`: линейная интерполяция между ценовыми якорями, OHLC вокруг close ±0.1, 5m/15m closed bars; зеркальные сценарии преобразуют цену относительно 300. Engine получает только текущую свечу, будущего массива в его API нет. Native config не меняли. Сначала отдельный `explore.mjs` проверил достижимость естественных S1/S2 на purpose-built геометрии; он и полный лог сохранены. Поэтому это **directed contract examples, а не независимый blind sample** и не оценка частоты распознавания.

Не круговые относительно самого результата инварианты: отсутствие торгового ENTRY на15m; отсутствие ENTRY до шестого подтверждённого pivot в специально обрезанном потоке; отсутствие входа от одной тени при close-trigger; событие только на текущем close; все видимые pivots подтверждены не позже текущего close; уникальный ENTRY setupId; дубликат/старый bar не меняет состояние; одно и то же состояние префикса при replay с нуля и точное восстановление через serialize/restore. При этом prefix equality — тест детерминизма и интерфейса причинной подачи, а **не независимый oracle правильности Elliott-разметки**. Ошибка общего native расчёта может воспроизводиться одинаково в обеих ветвях.

Ни одна сохранённая event-object не изменилась после последующих свечей. В этих 11 траекториях не наблюдалась замена уже хранящегося same-type pivot (counter=0); это не сертификат отсутствия repaint на любых данных. Нативный addPivot разрешает замену последнего same-type extremum, отдельная расширенная equal-extreme/repainting матрица здесь не проводилась. Future-suffix mutation, все legacy/config/schema/property combinations и полный natural lifecycle S2 также не покрыты. Нельзя объявлять «future leak/repaint полностью исключены».

## Воспроизведённые проблемы надёжности

### R1: failed cold warmup оставляет engine и меняет режим retry

1. Empty cold response → ошибка «Нет закрытых свечей», но engine остаётся в Map. Retry зовёт `candles(...,{start:300000,end:300000000})`, то есть warm request от epoch вместо нового cold request. Это выполненный probe, не прежняя статическая догадка.
2. Cold batch с malformed OHLC на idx67 → ошибка, но принятый префикс до idx66 и candidate остаются. После продвижения mock clock и healthy retry Scanner публикует native ENTRY в 05:45 как `delivery:live` и создаёт **1 pending mock outbox**. Контрольный healthy cold warmup той же истории не публикует ни events, ни outbox. То есть неуспешный прогрев способен превратить хвост прогрева в live notification. Это доказательство на mocks, не сообщение, реально отправленное в Telegram.
3. Healthy warmup + отдельная incremental candle корректно публикуют один ENTRY; gap в warm continuity удаляет engine и не принимает будущую свечу. Gap guard находится в Scanner, не в Engine: прямой Engine.push через пропуск принимает bar — это разделение контрактов, не самостоятельное доказательство engine bug.

Рекомендуемое первое исправление **после отдельного согласования**: transactional cold Engine (публиковать только после успешного полного warmup) и повтор этих же regression probes. Не менять warm-state error policy и сигналовые параметры попутно. Runtime здесь не исправлялся.

### R2: conflicting duplicate OHLC выбирается порядком массива

Исполнен **точный текст native normalizeKlines**, извлечённый из скачанного network.mjs в in-memory module. Полный network module не импортирован, чтобы не импортировать proxy dependencies. Hash извлечённой функции есть в SUMMARY/results; это function-level replay, не HTTP integration test.

Для одного timestamp и двух допустимых close=100 / 100.05 порядок [A,B] даёт100.05, [B,A] даёт100. Identical duplicate схлопывается в одну свечу. Поэтому конфликтующая upstream история может менять ATR/pivots/signals до Scanner. Политику fail-closed для конфликта следует предъявить отдельным diff.

### R3: недопустимая для crypto цена проходит boundary

Свеча o=c=0,h=1,l=-1 проходит normalizeKlines и native Engine.push; idx становится0. Это выполненный adversarial probe, **не утверждение о реальном ответе Bybit**. Нужен контракт положительных OHLC на market boundary с явной ошибкой, а не тихим скрытием свечи. Этот replay не проверял все TF/safe-timestamp/nonfinite комбинации.

## Протокол исполнения и сохранённый неудачный harness attempt

Системный `/usr/bin/node` **v26.12.1**, SHA256 `08f12d42fb304468e8ee86247fe686aae5b225836ea65e9d6566c11ae6ba2e8e`. Package engines — `>=22`; новый replay не использует старый точный P1 launcher с Node24-only requirement, поэтому Node не скачивался и не адаптировался. Версия раскрыта; Node24 cross-runtime parity не проверялась.

Команда: `/bin/sh /ABSOLUTE/PACKAGE/RUN.sh`. Прочитанный launcher запускает `unshare --user --map-root-user --net`, `env -i`, 90s timeout, Node permission с read-only filesystem grant только package root. Ни fs-write/child/worker/addon grants, ни сетевого fallback нет. JSON stdout и stderr перенаправляет внешний shell, а не project code. `store.mjs` импортирован Scanner, но persist/tick/configure/loadState/saveState не вызываются. Весь процесс находится в OS network namespace. Pre/post source+harness hashes совпали; полного syscall-аудита нет.

`attempt1/`: первый harness завершился exit1. Все48 engine checks уже прошли; два Scanner probes не дошли до retry, поскольку mock clock не продвинулся с учётом clockOffset/cadence. Это **ошибка условий harness**, не исправление scanner и не стратегия regression. Перед вторым запуском изменены только mock-clock progression и assertion наличия outbox. Первый harness и raw JSON сохранены; окончательный `replay.mjs` — реально выполненная исправленная версия, exit0. Нет сокрытия неудачи или ослабления изоляции. Сырые JSON — не TAP/SPEC.

## Что это означает для качества сигналов

Теперь есть исполняемые естественные позитивные и негативные lifecycle examples, а R1–R3 перешли из static findings в конкретные synthetic reproductions. Но успешная handcrafted геометрия **не измеряет precision, winrate или прибыльность**. Один продемонстрированный STOP после допустимого breakout прямо показывает, что causal correctness ≠ отсутствие ложных рыночных входов. Defaults fee/slippage=0; реальной модели исполнения/funding/OOS нет. Числа RR — native contract diagnostics, не net performance.

Следующий малый шаг: согласовать R1 fix + эти offline regression probes и negative retry controls. Затем отдельно объявленный real-history acquisition/replay/OOS протокол, realistic costs и авторская спецификация. Ссылка @igor_kripta и прежний `STRATEGY-PUBLIC-SOURCES.md` не задают точных программируемых TF/entry/stop/indicator rules; неизвестные правила здесь не выдумывались.

**FULL B NOT ACCEPTED / C NOT RUN. Runtime fixes NOT APPLIED. До exact approval эти файлы сохранены локально, не в GitHub.** Предлагается новая draft ветка `docs/native-synthetic-replay-2026-12-14` от текущего PR11 head с только docs/harness/fixtures/results и pinned source copies внутри research folder; PR11/PR10 и `waves/src/` не менять, auto-merge запрещён.
