# WAVE — проверка базы, результаты bounded before/after и runtime риски

Дата: 2026-12-14.

## Краткий результат

**BOUNDED BEFORE 24/24 PASS; AFTER 24/24 PASS. P1 применён только в disposable after copy. Live/GitHub не изменены.**
Первый точный launcher остановился на Node major prerequisite. После отдельного указания пользователя адаптировать runtime установлен изолированный официальный Node24 и выполнен один адаптированный before/after прогон с сохранением OS network namespace. Ниже явно описаны отклонения протокола. Реальные scanner-риски R1–R3 остаются статическими, они не проверены P1 fixtures.

## Базы и разные продукты

- Пользовательский SHA `c85efc59a2de44f519701caa2c841d24282dc3ef` совпадает с текущим `main`. В корне только `AUDIT-RU.md` и `Bybit-Wave-Scanner (2).zip`.
- `smoke/fresh-btc-2026-12-14` имеет HEAD `0b9decee66e9c8893fd4d031df5e2bc80bc47a1c`: на 22 commit впереди main, без divergence. Compare вернул 113 changed files, без truncation. В этой линии уже есть распакованный `waves/` и research harness.
- Исходный адресат P1 `22e9e0d997aac2d8745114cb099e8a5e957d00c5` — предок pinned HEAD на 2 docs-only commits. Различия: 6 добавленных docs/proposal файлов, implementation не изменялся.
- Draft PR10 открыт: head `docs/p1-live-readonly-audit-2026-12-14` / `aaf92d0652b496834c91f244a2e4c45e68bceb16`, base smoke / pinned HEAD; ровно один checkpoint +44 строки. Это не реализация P1 и не тестовый PASS.
- Исходный ZIP содержит готовый Node backend + HTML/JS UI: `waves/public/{index.html,app.js,style.css}`, `src/{engine,scanner,network,store,telegram}.mjs`, server, package/lock, tests, Windows launcher и README. Архив только перечислен/прочитан, не запускался.
- Оригинальный engine в ZIP — B0: 9539 bytes, SHA256 `6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5`. Pinned live `waves/src/engine.mjs` — 10426 bytes, Git blob `4e1c5c8a7a598b11f8aab1918c0fc82fb26c574b`, совпадает с research PR7 engine. Но равенство Engine не означает равенство Scanner/runtime/research wrapper.
- P1 меняет только 3 файла `research/.../train-data/b/`. Он не меняет `waves/src/`, HTML или реальную Telegram доставку. Применение P1 само по себе не улучшает live scanner.

## Проверка приложенного пакета

Без project execution проверены все строки `SHA256SUMS`, все 8 pinned input sizes/SHA256/Git blob hashes; GitHub directory listings на immutable SHA подтвердили все 8 blob SHA. Отдельные приложенные patches byte-identical ZIP copies. ZIP paths проверены на absolute/parent traversal и symlink перед распаковкой в disposable review directory.

- Implementation patch SHA256: `4156239937cccfe360c06c18be87bf84fba0ff69cc81b35b868c2f27a59f838f`.
- Fixtures patch SHA256: `5146629a138c3d30bd02e009676357c2c98f3af54eb606a5c5d8a2083efc6291`.
- Launcher SHA256: `884074144cbdaf82e9f47cb9f1a87ef592bfb59e87aed7051b79c83d39a49805`.

Fixture выполнил 24 named test cases в каждом режиме: все 24 прошли, что проверено по case lines и counters фактического spec reporter (не TAP). Before PASS воспроизводит известные дефекты, а не подтверждает качество стратегии. After PASS подтверждает более строгие предъявленные guard assertions. Это не одинаковые ожидания, не historical backtest и не natural ENTRY lifecycle доказательство.

## Первая попытка: точный launcher, остановка до project execution

После подтверждения плана пользователем выполнена ОС-проверка:

```sh
unshare --user --map-root-user --net -- /usr/bin/env -i PATH=/usr/local/bin:/usr/bin:/bin /bin/true
```

Exit 0. Затем один раз выполнен без изменения утвержденный content-hashed `RUN-PROPOSED.sh` через `/bin/sh` из распакованного пакета. Его stdout/stderr сохранены в `launcher.log`, exit в `launcher.exit`.

Все checksums OK; затем `STOP: reviewed command requires Node 24.x`, exit 1. Системный `/usr/bin/node` имеет **v26.12.1**, executable SHA256 `08f12d42fb304468e8ee86247fe686aae5b225836ea65e9d6566c11ae6ba2e8e`.

**В первой попытке не было**: mktemp run tree, patch apply/check, project imports, fixture execution, TAP, historical data access, exchange/proxy/Telegram, dependency/runtime install, повторной попытки или смены Node-major requirement. Node permission model не проверен исполнением project code. Нельзя обозначать результат как 0/24 fail или как PASS: tests не стартовали.

## Разрешенная адаптация и фактические результаты

Затем пользователь отдельно потребовал адаптировать ограничения для получения тестов; это разрешение получено до адаптированного запуска. Скачан официальный `https://nodejs.org/dist/latest-v24.x/node-v24.24.0-linux-x64.tar.xz`; архив проверен по опубликованному там же `SHASUMS256.txt` (TLS + matching checksum; отдельная GPG signature проверка не выполнялась). Runtime распакован вне project tree. Никаких npm dependencies не ставилось.

Создан **отдельный** `RUN-ADAPTED-NODE24.sh`: единственное изменение исходного launcher — `SAFE_PATH` с prepend пути временного Node24. Исходный `RUN-PROPOSED.sh` и его SHA256 не менялись. Adapted runner и archive hashes сохранены в `adaptation-hashes.txt`; полный официальный checksum manifest — `NODE24-SHASUMS256.txt`.

Runtime v24.24.0, binary SHA256 `33a44002e9325102d5c6b62ded489d780fa5de598991538bc3c83187718ce48f`. Все package hashes повторно OK; git apply/check implementation и fixture выполнены только в disposable after tree. Before получил только новый standalone fixture. `unshare --user --map-root-user --net`, `env -i`, Node filesystem-read-only permission и 90s timeout сохранены без fallback.

| Режим | exit | tests | pass | fail | cancelled | skipped | todo | pre/post hashes |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| before | 0 | 24 | 24 | 0 | 0 | 0 | 0 | identical |
| after | 0 | 24 | 24 | 0 | 0 | 0 | 0 | identical |

Проверены все 24 success case lines и итоговые counters в обоих сырых logs, а не только exit code. **Обнаружено второе отклонение от буквального acceptance протокола:** launcher не задает reporter; Node24 direct script выбрал **spec**, а не TAP, хотя исходные filenames оканчиваются `.tap`. Поэтому архивируем этот raw output как `before.spec.txt`/`after.spec.txt`, без конвертации и без заявления TAP compliance. Не было повторного прогона для сокрытия отличия. Это bounded assertion PASS с двумя раскрытыми protocol deviations, **не безоговорочное принятие исходного exact-run протокола**.

Неожиданных project writes не наблюдалось; все перечисленные pre/post source hashes совпали, fs-write grants не выдавались. Полного syscall-аудита не проводилось. После успешного прогона не исправлялись fixtures/guards, не запускались исторические данные/сеть/биржа/Telegram, не менялся runtime scanner.

Before PASS означает воспроизведение разрешавшейся boundary equality и других известных gaps. After PASS — подтверждение предъявленных строгих guards и synthetic controls, не прибыльность, не natural ENTRY lifecycle и не FULL B acceptance.

## Статическая цепочка реального сигнала

Все ссылки ниже относятся к immutable `0b9decee66e9c8893fd4d031df5e2bc80bc47a1c`.

1. `waves/src/network.mjs:18–21`: top turnover USDT perpetual universe, 5m/15m klines, закрытость с 2s задержкой, finite/grid filter, Map dedup.
2. `waves/src/scanner.mjs:14–26`: initial warmup, sequential gap check, forward pagination, Engine push; исторические события cold пути не record-ятся.
3. `waves/src/engine.mjs:49–75`: OHLC, ATR seed, right-confirmed pivots, impulse/ABC geometry; S2 priority над S1; actual candidates/entries только 5m. Rightmost equal extreme handling прямо не сертифицирован как TradingView-equivalent.
4. `engine.mjs:77–85`: stop invalidation, expiry, close crossover, gross/net RR, per-engine daily budget. Defaults fee/slippage=0 и minNetRR=0, поэтому cost-aware gate существует, но default не моделирует реальные расходы.
5. `engine.mjs:88–96`: независимый EARLY15 alert — не завершенная третья волна и не торговый ENTRY.
6. `scanner.mjs:9–12`: свежесть <=120s относительно времени API, дедуп и Telegram eligible/outbox; catchup не рассылается. Live network/delivery здесь не проверялись.

## Три конкретных риска для следующего исправления

### R1 — неуспешный cold warmup оставляет опубликованный engine (высокий приоритет)

`scanner.mjs:15` кладет новый Engine в `this.engines` **до** обработки bars. При пустом cold response `:25` бросает ошибку, но Engine с `idx=-1,last=0` остается. Следующий sync вычислит `cold=false`, пойдет в `:16` и запросит `start=last+step` от epoch, вместо fresh cold request. При malformed OHLC посреди warmup `Engine.push` бросает, ранее принятый префикс тоже остается; следующий вызов уже не подавляет warmup events через `if(!cold)` в `:20`. Gap-ветка явно удаляет Engine, но остальные ошибки нет.

Предлагаемое исправление: cold Engine строить в локальной переменной и публиковать только после успешного полного warmup/validation; либо гарантированно удалять cold engine при любом провале. Не трогать успешно сохраненное warm state без отдельной политики. Тесты: empty cold then healthy response должен снова быть cold; malformed middle then retry не должен выдавать warmup notifications; успешный warmup сохраняет текущую семантику. **Пока только static finding, не выполненный reproduction.**

### R2 — конфликтующие дубликаты OHLC silently last-wins

`network.mjs:21` использует `map.set(t,bar)` для одинакового timestamp без проверки равенства содержимого. Два закрытых ряда с одним `t`, но разными OHLC дают разный выбранный bar при перестановке входного массива. Scanner после Map уже не видит конфликта; состояние pivots/ATR/signals может зависеть от порядка ответа.

Предлагаемое исправление: exact identical duplicate допускается по явно описанной политике, conflicting duplicate приводит к fail-closed error до изменения Engine; permutation tests и state-unchanged assertions. Не выбирать произвольно наиболее выгодную свечу. **Статически доказуемая order-dependence, но новый executable test не запускался.**

### R3 — граница market OHLC не требует положительных цен

`network.mjs:21` проверяет finite и timestamp grid, а `engine.mjs:49` только конечность и OHLC ordering. Например корректно упорядоченная свеча с `o=c=0,h=1,l=-1` проходит эти проверки (это ручной разбор условий, не выполненный тест). В perpetual crypto отрицательные/нулевые OHLC должны отклоняться до ATR/pivot мутации. Это не утверждение, что биржа присылает такие данные, а недостающая проверка контракта входа.

Предлагаемое исправление: положительные finite OHLC, safe integer nonnegative/grid timestamps и поддерживаемый TF на market boundary; строгий separate Engine contract проверить на совместимость со всеми synthetic fixtures. Не заменять malformed bar тихим пропуском: это должно быть явным data error, чтобы не скрыть gap.

Эти изменения исправляют надежность/детерминизм входа и warmup, не доказывают снижение статистических false positives. Параметры body/ATR/объемов/trend filter не менять без заранее объявленного historical/OOS протокола и подтверждения смысла правил трейдера.

## Следующий ограниченный шаг

1. Зафиксировать docs/logs-only checkpoint на новой ветке от pinned smoke HEAD; PR10 не менять, auto-merge запрещен. Сохранены исходный failed launcher log, adapted success log, оба raw spec outputs, exits, source pre/post hashes, runtime/checksum provenance, exact patches и runner.
2. Если нужен буквальный TAP acceptance, отдельно согласовать минимальную reporter-only адаптацию и один повтор при той же изоляции; текущий результат не переименовывать в TAP PASS.
3. R1–R3 вынести в отдельный runtime fix diff и новые offline fixtures с явным review/approval. Не смешивать с оригинальным P1 и не выдавать подготовленный patch за испытанный.
4. FULL B NOT ACCEPTED / C NOT RUN; profitability/OOS claims отсутствуют. Источники трейдера проверяются отдельно: широкие Elliott/3-3-5/flag описания не устанавливают точные TF/entry/stop rules.
