# WAVE — checkpoint read-only аудита P1 / live

2026-12-14. **АУДИТ ЗАВЕРШЁН / P1 НЕ ПРИМЕНЁН / ТЕСТЫ И ИСТОРИЯ НЕ ЗАПУСКАЛИСЬ / FULL B NOT ACCEPTED / C NOT RUN.** Документ подготовлен локально; его публикация требует отдельного разрешения.

## Проверенная версия и предел

Репозиторий `Vladimir7193/WAVE`, source `0b9decee66e9c8893fd4d031df5e2bc80bc47a1c`, внешняя `waves/`. Прочитаны live Engine/Scanner/network/store/server, целевые P1 paths, контракт и shadow. Вложенный старый ZIP не открывался. Проектные модули не исполнялись; биржа/прокси/Telegram/YouTube не использовались. Никаких новых статистических результатов нет.

Сокращения: B/=`research/frozen-resume-2026-12-14/train-data/b/`; R/=`research/frozen-resume-2026-12-14/review-b-2026-12-14/`. Номера строк относятся к указанному source.

## Установленные факты

- TRAIN_END — исследовательский cutoff `2026-07-08T00:00:00Z`; eligibility сигналов заканчивается за 21h до него, warmup начинается 2025-11-01, оценка — 2025-12-01 (`B/input-adapter.mjs:6–9`, `B/shadow-execution.mjs:8–11`). Это не live-фильтр. Контракт требует computed close<END до state mutation, хотя raw может иметь close==END (`R/HANDOFF-APPROVED-CONTRACT-RU.md:13–18`).
- Исходные adapter/wrapper/report equality guards нарушают этот контракт (`B/input-adapter.mjs:35–68`, `B/variants.mjs:44–47`, `B/synthetic-report.mjs:16–25`). P1 исправляет их, проверяет timing и execution cutoff. Patch — только три research implementation paths, 19+/8−; **ни одного waves/ path**, никаких body>=30%/stop<=3ATR фильтров. Это не «второй улучшенный live».
- Proposal адресован `22e9e0d997aac2d8745114cb099e8a5e957d00c5`; source на два документационных коммита впереди, implementation не менялся. Все четыре old/context hunk точно совпали с source на заявленных строках. Это статическая совместимость текста, **не apply/check/test PASS**; P1 всё ещё не применён.
- Preimage SHA256: input-adapter `1a37db6139852bc8c63d27c3d649fa63162baf79eec97434e8355852e3451f0f`; variants `489b25bb33d38d532b6ef0e3acdb5f14a358a7a7cfbd0809f4d1d3b649b7e05b`; synthetic-report `5906de36bcb40c1f2a5bc232e1b420919179392ce465830acce501641efd927b`.
- В source live `waves/src/engine.mjs` и frozen `B/pr7-engine.mjs` имеют один Git blob `4e1c5c8a7a598b11f8aab1918c0fc82fb26c574b`. B0 — другой engine. N0 mapping использует pr7/defaults, NET-ablation config отличается (`B/variants.mjs:7–26`). Byte identity Engine не означает одинаковые Scanner/config/state/execution.

## Критичные ограничения исторического воспроизведения

- event.time=close, pivotTime не время знания; pivot подтверждается правыми барами. Bar доступен не раньше close+2000, реальный Scanner опрашивает последовательно с 30s cycle/задержками (`waves/src/engine.mjs:56,64–68`, `waves/src/network.mjs:19–21`, `waves/server.mjs:40–42`). Вход на signal close нельзя выдавать за доказанное исполнение после получения сигнала.
- Нужны непрерывный warmup/state/config/revisions и исторические universe/tickSize; текущий top100 создаёт survivorship/lookahead. Cold-start мутирует Engine, но не записывает события; gaps вызывают повторный прогрев (`waves/src/scanner.mjs:5–10,14–30`). Без фактических runtime snapshots допустим только replay pinned Engine при явных предположениях, не точная реконструкция реальных уведомлений.
- Native virtual entry по close, три TP, BE после TP1, ambiguous SL/TP и timeout — `waves/src/engine.mjs:26–29,58–61,77–85`. Доли позиции не заданы; единого реализованного PnL трёх TP нет. Defaults издержек нулевые, не оценка реального рынка.
- Existing shadow — отдельная модель: delayed open строго >signalClose+2100, original SL/TP1, без native BE, sizing 1000 USDT, entry-candle exits, timeout от delayed fill (`B/shadow-execution.mjs:33–49,65–74,92–95,122–160`). Не выдавать за точный native lifecycle/все три TP.
- Post-stop вести отдельно, без изменения native state/уровней: original-SL-before-first-TP, BE-stop и ambiguous отдельно; для каждого TP — доля от stop-событий с полным горизонтом, время, дальнейшее неблагоприятное движение. Касание OHLC не подтверждает fill; TP после стопа не прибыль сделки. SL+TP в одном bar — мелкие данные либо неопределённость, не выгодный порядок.

## Смысл c85efc59… и сохранение

На момент чтения main=`c85efc59a2de44f519701caa2c841d24282dc3ef` («Add files via upload», 2026-12-13). Source — его потомок на 22 коммита впереди, без отставания; внешняя waves/ появилась после c85. c85 — исторический reference, **не место записи и не подходящая база текущего P1** (`R/P1-BRANCH-TARGETED-PROPOSAL-RU.md:7`).

Предлагаемая база docs: `smoke/fresh-btc-2026-12-14` с pinned `0b9decee…` после fresh HEAD check. Новая ветка `docs/p1-live-readonly-audit-2026-12-14`, единственный новый файл `research/frozen-resume-2026-12-14/review-b-2026-12-14/P1-LIVE-READONLY-CHECKPOINT-RU.md` (этот текст). Не перезаписывать main/smoke/старые handoff. Отдельное exact approval до любой записи. `.github/workflows/` в source не найдено; внешние Apps/webhooks/CI не исключены, обещания нулевого auto-run риска нет.

Будущую implementation-ветку согласовать отдельно, например `research/p1-train-end-boundary-2026-12-14`, от свежепроверенного baseline. Этот checkpoint её создание/патч/исполнение не разрешает.

## Рекомендуемый следующий этап и сравнение

1. Отдельно утвердить новый общий бюджет/резерв/контрольные лимиты, immutable baseline, exact P1 diff и границы offline implementation. Прежние 400 не считать доступными заново.
2. Сначала показать exact fixture-code diff и команды. Затем, только после разрешения, применить только P1 в disposable offline copy и запустить bounded boundary regressions: before/equal/after, raw-vs-engine, forged timing, no-mutation 6×2, continuous warmup/restore, selection/purge/alerts, strict delayed fill и pending/open censoring. Старые test results не новый PASS; тестовые top-level writes учитывать. Основа: `R/P1-TARGETED-REGRESSIONS-PROPOSAL-RU.md:13–88`.
3. P1 before/after: один frozen raw dataset/config/state/engine/runtime, before=source, after=source+только P1. Одинаковые costs/sizing/SL/TP/latency. Сравнить emitted/rejected inputs, native journals/states, selected IDs/time, fills/no-fill/censored/outcomes; показать full denominators и unmatched. Внутри допустимого окна ожидать parity; на cutoff — intentional reject до mutation. Boundary defect не означает автоматически искажение всех eligible trades, рост доходности не ожидается как критерий успеха. Не заменять P1 comparison сравнением B0/N0.
4. До historical market runs отдельно подтвердить durable archive/manifest/components и независимый gate, семантику live-replay adapter и параметры. Старый contract сообщает BLOCKED market archive/full acceptance (`:40–45`); текущие новые данные не проверялись. Затем ограниченный pilot с отдельным approval до расширения scope. B-R2/B-R4/F2/F3 и candidate-wide enhancements P1 не закрывает.

Открытые решения: native или recorded-live события; доступность config/state/history/universe snapshots; инструменты/период/TF/warmup/data provenance и 15m aggregation; tickSize; execution/costs/funding/sizing; TP allocations/BE/timeout/успех и R; original-stop definition/post-stop horizon/мелкие данные/ambiguity policy; бюджет/ветки/допустимость внешнего CI.

**До этих решений остановка: нет патча, запуска истории, рынка, Telegram, tuning, deploy или merge.**
