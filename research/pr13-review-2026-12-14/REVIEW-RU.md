# PR13 — ревью R1 и следующий приоритет

Дата: 2026-12-14. Ревью относится к **`bf2808aa36b451905448cadc821e7a162564ab75`**, base **`ff8387a16d355489d1a3e44c64cc2c9770a0c97c`**.

PR: https://github.com/Vladimir7193/WAVE/pull/13 — опубликован, open draft. Это не разрешение merge/deploy и не формальный GitHub APPROVE.

## Вывод

**Блокирующего дефекта в узком R1 patch не найдено.** Перенос публикации cold Engine корректно устраняет сохранение частично прогретого состояния и последующую выдачу исторического ENTRY как live при штатном последовательном `tick()`. Сохранённые тесты достаточны для этого конкретного regression claim, но не для допуска системы к эксплуатации или сертификации стратегии.

Из 64 изменённых относительно base путей только `waves/src/scanner.mjs` меняет runtime; второй путь вне evidence — новый `waves/test/r1-cold-publication.test.mjs`. Engine, network adapter, DEFAULTS, ATR/body и правила S1/S2 не менялись. Проверены полные деревья base/head без truncation.

## Замечания по важности

| Важность / статус | Место в reviewed head | Вывод |
|---|---|---|
| R1: исправлено, blocker не найден | `waves/src/scanner.mjs:14–28` | До обработки batch cold Engine больше не помещается в Map. При rejected fetch, empty, malformed или gap успешной публикации нет; следующий запрос остаётся cold. На cold пути `record()` не вызывается (`:20`), поэтому промежуточные исторические события не уходят в events/outbox. |
| R1: корректный узкий health gate | `waves/src/scanner.mjs:25–28` | Публикуется только непустой batch с `lag <= step + 30000`; stale остаётся health error без публикации. Это использует существующую границу, но меняет retention stale cold Engine — намеренно и проверено. |
| Средняя, существующий технический дефект R2; вне R1 | `waves/src/network.mjs:21` | `Map.set(t, ...)` молча выбирает последний конфликтующий duplicate. Перестановка двух строк одного timestamp меняет close 100 ↔ 100.05. Это доказанный order-dependent input, а не доказанный ложный торговый сигнал. Рекомендуемый следующий приоритет. |
| Средняя, существующий технический дефект R3; вне R1 | `waves/src/network.mjs:21`, `waves/src/engine.mjs:48–50` | Проверки finite/диапазона OHLC пропускают согласованную свечу с нулевыми/отрицательными ценами. Сохранённый probe `{o:0,h:1,l:-1,c:0}` принимают normalizer и Engine. Для положительных цен USDT perpetual это нарушение входного контракта; реальная частота и влияние на сигналы не измерены. |
| Низкая, пробел целевых тестов, не blocker | `waves/test/r1-cold-publication.test.mjs:5,31–36` | Сценарии используют только 5m и не закрепляют точную границу `step+30000` / `+1 ms`; stale-проверка не подтверждает успешную публикацию второго healthy Engine. Полезные будущие узкие assertions, не основание повторять весь replay. |
| Низкая, документация | `research/r1-cold-publication-2026-12-14/CHECKPOINT-RU.md`, `SUMMARY.json` | «Ещё не опубликовано» — исторический pre-publication текст; `SUMMARY.head` — старый source/base pin, не текущий PR head. `PUBLICATION.json` в reviewed commit отсутствует. Актуальные PR/head/base установлены отдельно по PR и деревьям; отсутствие файла не означает отсутствие PR. |

### Почему перенос публикации безопасен в заявленной области

После `await candles()` cold batch проходит синхронно до `engines.set()`. Ошибка до последней строки не оставляет новый Engine в Map. `tick()` сериализован `busy` и ожидает каждый `sync()` (`scanner.mjs:30–34`). Warm path, bounded pagination и расчёт событий не изменены. Поэтому retained-prefix → warm retry → historical live notification больше не возникает в покрытом пути.

«Transactional» означает **только публикацию Engine**, не rollback `clockOffset`, logs или health. Полнота означает обработку всего **полученного** batch с существующими guards, а не доказательство полноты upstream history, минимального ATR seed или качества свечей по ещё не исправленным R2/R3. Произвольные concurrent direct `sync()` не защищены и в этом ревью не сертифицированы. Сам `sync()` по-прежнему не бросает исключение на stale: об ошибке сообщает health, что согласуется с `tick()/overview()`.

## Проверенная доказательная база — без нового запуска

В этой сессии выполнялись только чтение и статическая обработка сохранённых артефактов. **Тесты/replay заново не запускались.**

* У 38 прочитанных source/evidence blobs вычисленный Git blob SHA совпал с immutable tree; у 37 доступных записей исходного manifest также совпал SHA256. Это проверка прочитанного подмножества, не повтор прежней полной 64-blob publication verification.
* Сохранённый before scanner совпадает с base blob; after scanner — с runtime reviewed head. Сгенерированный из них diff побайтово равен `runtime.diff`.
* Новый R1 test в runtime, before и after побайтово одинаков. В сохранённых TAP: before exit1, **10 pass / 9 fail**, after exit0, **19 pass / 0 fail**. Счёт включает 7 родителей и 12 подтестов, а не 19 независимых сценариев.
* Empty/malformed tests проверяют отсутствие опубликованного Engine, cold retry без start/end и отсутствие исторических events/outbox (`r1-cold-publication.test.mjs:10–21`). Gap/fetch — отрицательные controls; здоровая cold и настоящий incremental live ENTRY — положительные (`:23–29`). Stale отдельно проверен (`:31–36`).
* Native engine: сохранённые **17/17, exit0** на обеих сторонах. Replay: **48/48 checks, 11 synthetic scenarios, exit0** на обеих сторонах. Проверено равенство полных JSON-значений `config`, `checks`, `robust`, `scenarios` (events/traces/states) и `fixtures`.
* R1 malformed probe: before retained idx66 + 1 historical `delivery:live` ENTRY + 1 mock outbox; after cold retry + 0 events / 0 outbox. Healthy incremental control по-прежнему даёт 1 native live ENTRY + 1 mock outbox. Это не реальная доставка.
* `harness.diff` раскрывает замену assertion, требовавшего утечку, на observation. Это честное изменение исследовательского harness, одинаковое before/after; фиксированные ожидания нового regression test не ослаблены.

Ссылки на raw evidence, относительно `research/r1-cold-publication-2026-12-14/`:

* `execution/before/results/r1.stdout.txt:275–278`, `execution/after/results/r1.stdout.txt:125–128` — TAP counts; exit — рядом в `r1.exit.txt`.
* `execution/{before,after}/results/engine.stdout.txt:105–108` — native counts; exit — `engine.exit.txt`.
* `execution/after/results/replay.stdout.txt:229–393` — Scanner cases; `:394–459` — R2/R3 observations (`orderDependent:true` на `:437`, `engineAccepted:true` на `:452`).
* `execution/after/replay/replay.mjs:55–72` — assertions, probes и критерий exit; R2/R3 — observations, не 48 passing assertions об их безопасности.
* `execution/RUN.sh:11–20` — сохранённая схема команд: network namespace, чистое окружение, timeout, Node read-only permission, отдельные exits. Текущая проверка не является независимым syscall-аудитом прошлого запуска.

## Пределы уверенности

Не запускались полная HTTP/system/safeguards suite, новая Node24 parity или интеграция persistence/delivery. Сохранённый runtime — Node v26.12.1; наличие raw команд и exit codes не доказывает окружение production. Нет historical/OOS статистики, PnL, полного author-strategy oracle или полной Elliott/repaint certification. **FULL B NOT ACCEPTED / C NOT RUN.** Нельзя переносить результат synthetic regression на доходность.

## Следующий приоритет — сначала качество входа, не тюнинг стратегии

Предлагаю **R2: fail-closed контракт конфликтующих duplicate candles** как следующий отдельный согласованный технический шаг. Цель — исключить зависимость входных OHLC от порядка ответа API до любых экспериментов с качеством сигналов.

Предлагаемый план, **только после согласия Владимира**:

1. Зафиксировать контракт: identical duplicates допустимо сворачивать; различающиеся OHLCV одного timestamp — отклонять весь ответ явной ошибкой до передачи свечей Scanner, без произвольного выбора first/last/min/max. Уточнить политику volume-only conflicts отдельно в этом же контракте.
2. Добавить узкие offline fixtures AB/BA, identical duplicates, cold retry и warm existing-state preservation. Успешный valid input должен сохранять прежний нормализованный результат; conflict — одинаково не давать новый Engine/event/outbox на cold и не мутировать warm Engine до разбора всего ответа.
3. Минимальный adapter-only patch + review доказательств. R3 — следующим небольшим контрактным шагом с positive-price fixtures, отдельно от сигналов.

Смена ATR/body, swing thresholds, правил S1/S2, stops/targets или RR — **не доказанное исправление** и не входит в этот план. Для неё нужны отдельная гипотеза, frozen protocol, независимая historical/OOS оценка и явное согласие; текущие артефакты преимущества не доказывают.

Ни один пункт плана не реализован. Нет merge/deploy, Bybit/Telegram live access, proxy use или сделок. Дальше — решение Владимира о R2, не автоматическое продолжение.
