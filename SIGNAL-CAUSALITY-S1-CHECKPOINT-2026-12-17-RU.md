# WAVE — offline S1 checkpoint и передача следующей сессии

17.12.2026. Часть согласованного [плана](SIGNAL-CAUSALITY-TEST-PLAN-2026-12-17-RU.md), **не завершение всего покрытия**. Исходный head и production snapshot: `e79baa57c2438912bcc0e13b2738441ac31a84a8` (сам head сохранял только план; Engine не менялся). PR #15 не сливать.

## Разрешение и состав

Менеджер разрешил «реализуй только offline-тесты». Подготовлены только четыре JSON-фикстуры, новый Engine-only test suite, test-only offline preload, shell runner и документация/evidence. Production `waves/src/engine.mjs`, HTML/JS интерфейса, штатные тесты, package/dependencies и торговые правила **не изменены**. Каждый push — отдельное однократное разрешение. Биржа/Telegram/прокси/внешние рыночные данные не использовались; установки зависимостей не было.

## Реально запущено

Окружение: Linux, Node **v26.12.1**, только стандартные модули. Из корня репозитория:

```sh
cd waves
node --import ./test/support/causality-offline-guard.mjs --test test/signal-causality-s1.test.mjs
# 25 tests, 25 pass, 0 fail/skip/todo
cd ..
sh waves/test/run-signal-causality-s1.sh
# Engine baseline 17 + новый suite 25 = 42 tests, 42 pass, 0 fail/skip/todo
node --check waves/test/signal-causality-s1.test.mjs
node --check waves/test/support/causality-offline-guard.mjs
# обе syntax проверки exit 0
```

Полные логи: `evidence/signal-causality-s1-2026-12-17/s1-tests.txt` и `combined-tests.txt`. Это свежие результаты указанного узкого запуска, **не повторный запуск всех прежних 58 тестов** и не 42 независимых торговых сценария.

## Непустые исходы

| Case | Сторона | Config | CANDIDATE | ENTRY | TP1 | TP2 | TP3 |
|---|---|---|---:|---:|---:|---:|---:|
| s1-long-defaults | long | точный DEFAULTS | 1 | 1 | 1 | 1 | 1 |
| s1-short-defaults | short | точный DEFAULTS | 1 | 1 | 1 | 1 | 1 |
| s1-long-diagnostic | long | left=2/right=3/atrLen=5/swingATR=0/minRR=0/breakoutATR=0, остальное DEFAULTS | 1 | 1 | 1 | 1 | 1 |
| s1-short-diagnostic | short | тот же diagnostic | 1 | 1 | 1 | 1 | 1 |

Всего 4 ENTRY; это 2 геометрических направления на 2 конфигурациях, **не 4 независимые рыночные сделки**. S2 и EARLY15 не покрыты новым suite; нельзя записывать им положительные counts или считать нулевые события подтверждением причинности.

Все события получены из явных массивов OHLCV немодифицированным `Engine.push`; присвоения candidate/active/pivots/ATR нет. Значения синтетические, не биржевые. У каждой JSON-фикстуры полный config, seed, bars и статический manifest. Long отражает OHLC short вокруг K=300 (high/low меняются местами), поэтому симметрия направлений проверяется на известном геометрическом случае, а не на разных рынках.

### Как проверялся oracle

На short-стороне узлы close: `(0,105),(30,100),(45,110),(60,105),(75,125),(90,120),(105,130),(145,105)`. Между ними линейная интерполяция; o=c, high=c+0.1, low=c−0.1. Это даёт pivot prices `[99.9,110.1,104.9,125.1,119.9,130.1]` на индексах 30/45/60/75/90/105. ATR прогревается обычными свечами. Наклон линии p2–p4 равен 0.5 на бар, и на индексе 108 её уровень 128.9; close 128.125 пересекает её вниз после close 128.75 предыдущего бара. Последний pivot подтверждается на 108 (right=3), там же возникают CANDIDATE и ENTRY — это допустимая семантика текущего кода, не ошибка задержки.

Длина импульса 30.2; S1 short targets вручную фиксированы как `130.1−30.2×[.382,.5,.618] = [118.5636,115,111.4364]`. Они достигаются high/low на индексах 124/129/135. Для SL/rr в тесте используется отдельная простая Wilder ATR recurrence по OHLCV и формула стопа, не чтение готового Engine ATR. Небольшой tolerance 1e−9 применяется только к ценам/rr oracle; prefix/state сравниваются строго.

При построении фикстур сначала выполнен короткий локальный exploratory replay, чтобы проверить достижимость. Ожидания затем зафиксированы и проверены геометрией выше; они не регенерируются из тестируемого Engine на каждом запуске. Это regression oracle с независимой арифметикой уровней, не независимая реализация всей стратегии.

## Что действительно проверяет suite

- На каждом из 146 разрезов каждой фикстуры: независимый replay от того же seed/config, точное совпадение emitted events и состояния **на разрезе**, обязательный непустой manifest полного пути. Всего 584 prefix replays.
- На разрезах после фактических ENTRY, TP1 и TP2 — по четыре разных valid suffix: рост, падение, flat, oscillation. Всего 48 suffix runs. Прошлые события/снимок совпадают; assert требует, чтобы хотя бы одно будущее реально отличалось. Нет требования одинакового будущего outcome при разных ценах.
- Pivot index/confirmedAt и отсутствие подтверждения до правого окна; points действующего состояния не подтверждены позже текущего close. На 107 событий ещё нет, на 108 есть active S1. Это **Engine-time** проверка, не свидетельство доступности свечи от сервера через close+2s.
- Restart из настоящего active после ENTRY и после TP1/переноса BE: будущие события и конечное состояние совпадают с непрерывным replay. Всего 8 checkpoint restarts.
- Парные негативные случаи: противоположный side, useS1=false, нарушение strict overlap изменением участка OHLC. Положительная версия отдельно обязана выдавать пять ожидаемых событий. Дубли/out-of-order после реального ENTRY не меняют состояние и не выдают события.
- Runner-mutation контроли: oracle действительно отвергает удалённый ENTRY и backdated event.time. Это post-output mutations, **не source-code mutation testing right-window**.
- Offline preload блокирует net/TLS/HTTP(S)/DNS/UDP/fetch/WebSocket; отдельный тест реально вызывает net.connect, https.get, fetch и требует OFFLINE_GUARD. Это предохранитель штатного Node тестового процесса, не OS/network sandbox и не защита от злонамеренного обхода другими процессами.

## Хеши и изменения

`source-and-fixture-sha256.txt` фиксирует SHA256 production Engine, неизменённого Engine baseline test и raw fixture-файлов. Строки COUNTS в логах содержат **другой** явно обозначенный хеш канонического `JSON.stringify(parsedFixture)` (не raw bytes). При readback сравнивать raw hashes из manifest с соответствующими файлами. Изменения production отсутствуют; baseline production SHA256: `5c66bae5985d74507d19f55ec31fe385b4ed3af22165e6a8f009c3a7e1615878`.

## Ограничения / дальше

Первый checkpoint намеренно узкий из-за сохранения прогресса до заданного менеджером порога расхода. До следующего большого блока сначала сохранить/проверить этот checkpoint и сверить текущий head; push не означает новый merge или разрешение менять production.

Осталось реализовать из плана: S2/EARLY15 long/short; normalizer close+2s и Scanner quiet warmup с непустыми внутренними событиями/observedAt; изоляцию 5m/15m; equal-high/equal-low ATR-ready ties; intrabar STOP/AMBIGUOUS/expiry/timeout ветки и candidate checkpoint, которого в этой фикстуре нет (CANDIDATE и ENTRY на одном баре); другие режимы S1 trigger/EARLY15; бюджет/RR/tickSize; Scanner restart/coverage; lifecycle replacement; isolated source mutation right-window. Тесты не доказывают общий no-repaint, соответствие всей стратегии Андреева, реальное исполнение, OOS или доходность. Windows/Node22/24 и полный suite с сетевыми stubs не запускались.

Если дальнейшие тесты выявят баг, сохранить воспроизводимую failing fixture/лог и запросить отдельное решение. Не ослаблять assertions или production правила ради зелёного результата. Существующие audit/handoff/evidence не заменять. Продолжать с этого документа и полного плана, а не со старого cold1000 ограничения.
