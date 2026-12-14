# P1 — точный diff и bounded offline fixtures на согласование

2026-12-14. **PREPARED / UNEXECUTED. P1 НЕ ПРИМЕНЁН. НИ ОДНА КОМАНДА ПРОЕКТНОГО КОДА ИЛИ ТЕСТА НЕ ВЫПОЛНЕНА. GITHUB НЕ ИЗМЕНЁН.**

Подготовка выполнена в пределах порученного этапа «diff до 30» нового общего бюджета 250. Распределение 30/50/120/50 утверждено, но сейчас разрешена только подготовка до 30; офлайн исполнение, historical adapter/pilot и публикация автоматически не разрешены. Точный фактический расход этого этапа данным документом не измеряется. Прежний аудит не вычитать повторно из нового лимита.

## Что просмотреть

1. **`P1-IMPLEMENTATION-EXACT.patch`** — byte-for-byte копия исходного `R/P1-BRANCH-TARGETED-22e9e0d.patch`, без редактирования: **3 implementation files, 4 hunks, +19/−8, 85 строк, 6455 bytes**; SHA256 `4156239937cccfe360c06c18be87bf84fba0ff69cc81b35b868c2f27a59f838f`.
2. **`P1-FIXTURES-PROPOSED.patch`** — отдельный предлагаемый test-code diff: **2 test files, +191/−1, 204 строки, 13957 bytes**; SHA256 `5146629a138c3d30bd02e009676357c2c98f3af54eb606a5c5d8a2083efc6291`.
   - Новый `B/p1-boundary-regression.test.mjs`: 190 строк, реальные assertions, планируемые **24 tests**, из них 12 — все 6 variants×2 TF.
   - Одна замена строки в `B/input-adapter.test.mjs:9`: positive boundary assertion заменён допустимым predecessor + явным rejection equality. Сам старый test module **не запускается**, поскольку содержит unrelated imports/writes и real-data gate; правка лишь устраняет явно устаревшее ожидание для будущего отдельно согласованного общего набора.
3. `proposed/` — новые/изменённые test files целиком для чтения. Это **отдельный каталог предложения, не применённый source tree**.
4. `PINNED-INPUTS.json`, `pinned-inputs/` — 8 точных файлов source, достаточных для ограниченного standalone набора; 68489 bytes исходных inputs. Manifest содержит размер, SHA256 и Git blob каждого. Это текстовые source files, не market dataset и не ZIP.
5. `RUN-PROPOSED.sh` — точные будущие команды с fail-closed изоляцией. **Не запускался**, включая syntax check. `PACKAGE-MANIFEST.json` и `SHA256SUMS` фиксируют артефакты; manifest не включает собственный hash, а SHA256SUMS включает manifest и исключает только себя.

Здесь B/=`research/frozen-resume-2026-12-14/train-data/b/`, R/=`research/frozen-resume-2026-12-14/review-b-2026-12-14/`.

## Версии и неизменяемая база

- Repo `Vladimir7193/WAVE`, подготовленные preimages: **`0b9decee66e9c8893fd4d031df5e2bc80bc47a1c`**. Исходный P1 адресован `22e9e0d997aac2d8745114cb099e8a5e957d00c5`; статический предыдущий аудит подтвердил, что все 4 hunks на этой базе совпадают с 0b9decee…, между версиями только docs additions. Fresh branch HEAD здесь заново не запрашивался: пакет привязан к immutable SHA, а не плавающей ветке.
- До нового apply необходимо проверить hashes pinned preimages; при выборе другого HEAD — повторный source/path review и новое разрешение, не автоматический перенос.
- Frozen engines: B0 blob `702332d86324f1f0967192b56f1c61f2f3f47ecd`; PR7 blob `4e1c5c8a7a598b11f8aab1918c0fc82fb26c574b`. Последний совпадает с внешним live Engine в source, но B0 и абляции не выдаются за точный Scanner/runtime.
- Предыдущий **docs-only** checkpoint опубликован отдельно: [draft PR #10](https://github.com/Vladimir7193/WAVE/pull/10), commit `aaf92d0652b496834c91f244a2e4c45e68bceb16`. Он не является реализацией P1 и его прежнее разрешение записи не распространяется на этот пакет.

## Состав bounded assertions

| Группа | Tests | Что проверяется |
|---|---:|---|
| Constants/pins | 1 | TRAIN bounds, 21h reserve, six mapping names, accounting SHA256; `sources()` дополнительно проверяет frozen engine pins |
| Adapter | 2 | 5m/15m допустимый predecessor, equality до/после P1, outside/grid/OHLC/knownAt |
| Schedule | 1 | Полные 6×5m+2×15m raw rows, before=8/after=6 emitted, timestamps/order, неизменность rows; boundary malformed OHLC/missing constituent/duplicate/gap/reversal не скрываются filtering |
| Runner | 2 | Независимый computed-close/timing guard, valid push, equality; after — forged close/availability/decision/TF/unsafe timestamps, rejected item не вызывает push; первый valid item batch не откатывается |
| Trajectory wrappers | 12 | Все 6×2: valid existing state, before equality мутирует состояние (характеризация дефекта); after equality/after/unsafe/wrong TF отвергаются до native push, engine serialize и serializable own wrapper fields неизменны |
| Interior/warmup | 1 | 24 синтетических бара через TRAIN, whole vs split/restore events+state, B0/B+L native parity, eligibility bounds; **не доказательство natural ENTRY lifecycle** |
| ENTRY selection | 2 | 5m/15m equality до PURGE, after-range invalid, WARMUP/selected/PURGE boundaries, off-grid |
| EARLY15 | 1 | alert-only/null metrics, eligibility и after strict causal guard для equality/outside/grid/NaN |
| Fill helper | 1 | Open строго >close+2100, decision equality, execution close cutoff, отсутствие индекса, invalid close |
| Existing shadow controls | 1 | Pending≠open censoring≠NO_FILL≠closed, strict boundary при пустом stream, timeout250 от actual delayed fill, immutable stream; netR остаётся null |
| **Всего** | **24** | **Без test skips/todos; old modules не импортируются** |

### Before/after — что означает PASS

Файл получает обязательный `WAVE_P1_EXPECT=before|after` только как **выбор ожидаемого контракта assertions**, не как изменение стратегии/engine. Before берётся из точных pinned inputs и получает только тот же новый standalone fixture. After получает P1 и отдельный fixture diff. Synthetic inputs/engine mapping/cost controls одинаковы; некоторые adversarial checks, относящиеся только к новым guards, выполняются лишь after. Это **не два идентичных набора ожиданий и не статистический backtest**.

- Before должен явно характеризовать известные разрывы: допускаются engine equality/runner push/wrapper state mutation, 8 scheduled rows, equality ENTRY скрывается PURGE, malformed alerts проходят, fill helper допускает execution-close equality. **Его зелёный статус означает воспроизведение дефекта**, не исправность границы.
- After должен отвергать forbidden input до мутации; valid interior controls должны проходить. Отсутствие новых ENTRY на плоском synthetic stream не является доказательством отсутствия влияния на реальные торговые setups.
- Критерий bounded PASS: оба exit=0; ровно 24 tests/24 pass/0 fail/0 skipped/0 todo в каждом TAP; все guards и controls в указанном режиме; pre/post file hashes неизменны; isolation без fallback; нет неожиданных writes/сетевых обращений/генерации modules. Запуск завершился — ещё не acceptance: нужно прочитать TAP и сверить численность.
- Любое несовпадение/timeout/ошибка среды — **STOP**, сохранить logs, не автоматически ослаблять sandbox/менять fixtures/добавлять зависимости и не расходовать следующий этап без решения.

## Почему запуск ограничен и безопаснее старой матрицы

- Новый fixture импортирует только перечисленные offline implementation modules и Node builtins. Не импортирует server/scanner/network/Telegram/старые test modules. **`loadVariants()` не вызывается**: он пишет generated modules. Вместо этого exact mapping из `sources()` импортируется как in-memory `data:` modules; source transformations берутся из самого pinned variants, не переписаны вручную.
- Existing standalone dependencies прочитаны статически. B0/PR7 не имеют imports; accounting — offline primitive. Это source review, не запуск и не сертификат sandbox.
- Future script создаёт только disposable `/tmp/wave-p1-approved-*`, копирует минимальные inputs и применяет оба diff **только там**. Оригиналы source/proposal/GitHub не трогает. Before не получает legacy test assertion amendment; after получает оба согласуемых diff.
- Обязателен rootless OS network namespace `unshare --user --map-root-user --net`. Если среда его не разрешает — остановиться; нужна новая согласованная альтернатива изоляции, **не запуск без защиты**.
- Node 24.x, `env -i` очищает NODE_OPTIONS/credentials/сетевые переменные; Node permission model даёт только filesystem read соответствующей копии. Нет grants на fs-write/child/worker/addon. Сеть Node permission model здесь не считается защитой: IP-изоляция обеспечивается ОС. Точная установленная версия/исполняемый Node SHA256 фиксируются при будущем запуске; сейчас runtime **не выбран/не запускался**. Установки/скачивания runtime нет.
- `node:test` файл запускается напрямую как script, **без `--test` discovery**, чтобы не поднимать child process и не импортировать соседние tests. 90s wall timeout на каждый режим, без повтора; stdout/stderr/exit/runtime/pre-post hashes сохраняются. После approval logs следует скопировать в persistent результаты до окончания сессии; никакой автоматической публикации или clean-up исходников.

## Точная будущая команда — НЕ выполнять без разрешения

На Linux с уже установленными Node 24.x/git/unshare/timeout/sha256sum после отдельного утверждения **этого content-hashed пакета**:

```sh
/bin/sh /ABSOLUTE/APPROVED/PACKAGE/RUN-PROPOSED.sh
```

Полные команды apply/check/копирования/изолированного Node содержатся в приложенном `RUN-PROPOSED.sh`; это reviewable часть разрешения, а не скрытый автоматический шаг. Нужны разрешения **и на применение P1 в disposable copies, и на исполнение именно этих fixtures/команд**. Никакой команды в этом разделе или скрипте на этапе подготовки не выполнялось. Даже `git apply --check`, `node --check`, shell syntax/lint/import/tests не запускались.

## Чего пакет не доказывает и не делает

- Нет historical adapter, market dataset/gate, full matrix, data acquisition, стратегии body/ATR, financial statistics, post-stop результатов, tuning, deploy или merge.
- Нет natural/default lifecycle полноты B-R2, общего linkage/config/legacy/schema/property аудита B-R4, upstream inventory/aggregation F2/F3. Seeded journals явно synthetic; presence constituents не aggregation identity.
- Нет whole candidate report enhancements/single-symbol guard/runtime provenance fixes из иных старых snapshots. P1 остаётся точным original diff; report selection не превращается в universal schema verifier.
- Нет exact Scanner/runtime notification reconstruction; existing shadow TP1-only/delayed fill/no BE не объявлен native 3TP execution. Никакого вывода о прибыльности и OOS.
- Новые fixtures, shell-команды и patch apply пока не проверены исполнением. Возможна ошибка самого fixture или ограничения runtime: такой исход должен быть зафиксирован как blocker, а не назван regression strategy или автоматически исправлен.

## Следующее разрешение

Рекомендуемый запрос: **разрешить до 50 из уже утверждённых 250 кредитов на fresh hash/preimage review, применение ровно P1+fixture diff в disposable offline copies и выполнение только RUN-PROPOSED.sh/24 standalone tests в режимах before/after при обязательной изоляции, с сохранением сырых logs и остановкой при ошибке**. Разрешение не включает GitHub write, историю, новые исправления вне предъявленного diff или снятие sandbox.

GitHub сохранение данного пакета — отдельно: до записи показать точный список файлов/ветку/base SHA и получить новый exact tool approval. PR10 не менять автоматически. Если разрешается лишь выполнение, результаты остаются локальными до отдельного решения о публикации.

**Текущая точка остановки: подготовка завершена, UNEXECUTED / UNAPPLIED / NOT PUBLISHED. FULL B NOT ACCEPTED / C NOT RUN.**
