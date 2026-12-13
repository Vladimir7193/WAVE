# WAVE — срочное сохранение, 13.12.2026, checkpoint 1

## Разрешения и запреты
Владимир согласовал план регистратора и затем разрешил реализацию (13.12.2026 17:52:56 UTC, сообщение `msg_jdxedn6zhwdq33ze9495`). Только отдельная новая ветка, неизменные правила сигналов, офлайн-тесты. Наблюдение, рынок, уведомления, торговля не разрешены. «Флаг» на паузе. Секреты и прокси не использовать/не сохранять.

## Где остановились
Последний опубликованный GitHub checkpoint: `e9b831883f2d5480aab33b36c8eea5a26a16c88e`, ветка `audit/revalidation-2026-12-13`. Он содержит согласованный впоследствии план, но не реализацию. Исходный ZIP и main не изменялись. Реализация checkpoint 1 сохранена в этом каталоге отдельно от исходного ZIP. На момент подготовки этого STOP её публикация в GitHub ещё не выполнена.

Работа прервалась из-за исчерпания кредитов. Implementation worker: `a_yz14hctt4zf7yde10xxt`; coordinating thread: `a_q0v5aqqbykw6a0eqqsqs`. Независимая проверка и публикационный набор не завершены.

## Что реализовано по отчёту исполнителя
Отдельный инструментированный Engine и stock oracle; recorder JSONL/WAL, hash/state/recovery, read-only trace и синтетический harness. Baseline Engine сохранён отдельно. Evidence: `evidence/tests-checkpoint-1.txt`, `evidence/engine-instrumentation.patch`; исходники `src/`, тесты `test/`, защитные инструменты `tools/`.

По отчёту исполнителя: PASS 35/35 тестов и 24 000 пошаговых сравнений полного Engine.serialize и native events с oracle; проверки S2 priority, same-arm-bar ENTRY/replacement, entry-bar blind spot, BE/ambiguous/timeout, restart state/IDs, fault cuts, corruption/lock/config. Запуск через OS seccomp deny-network и JS sentinel, без server/transport и установки зависимостей. Это заявленные результаты исполнителя с сохранённым логом, не завершённое независимое заключение.

## Чего ещё НЕТ
Это частичная реализация ядра, НЕ готовый полный регистратор. Нет завершённой Scanner/network/normalization интеграции, raw capture, coverage, segment rotation/storage pressure и расширенной fault matrix. Routing помечен `OFFLINE_ROUTING_MODEL_NOT_SCANNER_INTEGRATION`, observedAt=null. Production durability/backup/retention/quota/cadence/overhead и deployment layout не согласованы. Полнота архива и готовность к наблюдению не заявляются.

Тестовые допущения: новый локальный каталог, один writer, sync append+fsync на transition и atomic checkpoint. Они не являются одобренными production defaults.

## С чего продолжить
1. Прочитать этот STOP, согласованный RECORDER-PLAN и S1/S2/SESSION-STOP в audit-ветке; проверить актуальные GitHub HEAD и не затереть чужие изменения.
2. Проверить хеши сохранённых файлов и происхождение baseline из исходного ZIP. Прочитать инструменты no-egress до запуска. Не импортировать server.
3. Провести независимый review `src/archive.mjs`, `src/recorder.mjs`, инструментирования Engine и тестового harness; сверить claims с логом. Повторить только изолированные synthetic offline tests с OS network deny. Исправить найденное, записать доказательства.
4. Сохранить проверенный checkpoint в отдельную новую ветку, рекомендуемое имя `implementation/recorder-offline-2026-12-13`. Все GitHub writes требуют нового точного approval. Не merge, не dispatch, не запускать приложение. Если доступный инструмент создаёт ветку только вместе с PR — явно согласовать draft PR без merge.
5. Следующий ограниченный этап: Scanner/network raw capture/normalization и coverage в offline harness, без изменения сигналов; затем недостающие recovery/rotation/storage pressure tests. Сохранять инкрементально.
6. До реального наблюдения согласовать production storage/backup/retention/quota/overhead, frozen config/universe/window/followup и отдельно получить разрешение наблюдения без сделок.

Регистратор сам не улучшает сигналы. Сначала доказать полноту и эквивалентность, затем с отдельным разрешением собирать наблюдения; лишь после этого выбирать одно улучшение против baseline.
