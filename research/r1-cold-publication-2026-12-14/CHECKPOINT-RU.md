# WAVE — R1 transactional cold Engine: выполнено локально

Дата: 2026-12-14. PR12 остаётся open draft, head дважды проверен: `ff8387a16d355489d1a3e44c64cc2c9770a0c97c`, ветка `docs/native-synthetic-replay-2026-12-14`. Runtime/source baseline PR11: `a7de024b30f7219cda60c5ac96776b9814f8867b`. В PR12 runtime не изменён. Исходный пользовательский RESUME прочитан первым, затем опубликованный checkpoint PR12. Старые локальные материалы отсутствовали; необходимые 38 Git blobs восстановлены через GitHub connection по immutable head. Git blob SHA1 проверен у каждого; source pins и SHA256 сохранены.

## Объём патча

`waves/src/scanner.mjs`: новый cold Engine остаётся локальной переменной; ранний `engines.set` удалён. Публикация происходит после полного прохода batch, проверки непустоты и существующей границы здоровья `lag <= step + 30000`. Пустой, malformed, gap или rejected fetch не оставляют опубликованного cold Engine. Stale cold batch сохраняет существующую health error, но не публикует engine. Следующий sync поэтому снова cold и подавляет исторические события.

В исходнике stale health лишь записывается, а не выбрасывает исключение. Это раскрыто явно: добавлен gate публикации по тому же уже существующему порогу, без изменения sync error policy, warm path или signal calculation. Полнота означает завершение всего полученного cold batch с существующим continuity guard; это не новое требование количества свечей/ATR seed и не доказательство полноты upstream истории. После await fetch cold loop синхронен, между обработкой batch и публикацией нет async boundary. Не добавлялась защита от произвольных прямых concurrent sync calls; штатный tick уже сериализован busy-флагом.

Термин transactional относится только к публикации Engine, не к rollback clockOffset/log/health side effects. Узкое независимое ревью patch/tests blocker не обнаружило; focused after test независимо повторён в net namespace: 19/19.

Engine, стратегия/DEFAULTS/ATR/body, R2/R3 не изменены. Никакого merge/deploy/Bybit/Telegram/реальных сделок. Telegram eligibility и API — in-memory mocks, delivery не импортирована. persist/tick/configure/load/save не вызываются.

## Один и тот же regression test до/после

`waves/test/r1-cold-publication.test.mjs` в обеих копиях побайтово одинаков. До исправления он завершился exit **1**; после exit **0**.

| Suite | Before | After |
|---|---|---|
| Новый R1 node:test | 10 pass / 9 fail, exit1 | 19 pass / 0 fail, exit0 |
| Прежний native engine.test.mjs | 17/17, exit0 | 17/17, exit0 |
| Прежняя synthetic replay matrix | 48/48 checks, 11 сценариев, exit0 | 48/48 checks, 11 сценариев, exit0 |

19 — число node:test, включая 7 верхнеуровневых тестов и 12 подтестов; 9 before failures включают 2 родительских failed tests. Это не 19 независимых сценариев и не полная suite репозитория. HTTP/system/safeguards suite здесь не запускалась.

Новые проверки: empty/malformed/gap/fetch failure → отсутствие engine в Map; retry без start/end → полноценный cold; нет исторических events/outbox; здоровый completed cold сохраняется и подавляет историю; настоящий incremental ENTRY остаётся `delivery:live` и создаёт ровно один mock outbox; stale cold не публикуется и повторяется как cold. До патча empty/malformed нарушают все три ожидания, stale тоже публикуется; gap/fetch и здоровые controls уже проходили.

Сохранённые PR12 probes: empty retention/finding true→false; malformed retained idx66 + live historical ENTRY + 1 outbox → отсутствует retained engine, retry cold, **0 events / 0 outbox**. Healthy incremental control по-прежнему даёт один native ENTRY и один mock outbox. Это не реальное отправленное сообщение.

## Прежняя матрица — без подмены ожиданий

В исходном replay было assertion `outbox.length === 1`, намеренно подтверждавшее уязвимость. Оно **одинаково на обеих сторонах** преобразовано в observation, иначе устранение бага выглядело бы как regression failure. `harness.diff` показывает единственное изменение. Значения finding/retained/calls/events/outbox остаются в raw JSON. Ожидания нового R1 regression не меняются между before/after.

Все прежние 48 engine checks сохранены. Побайтовое равенство JSON-значений полных секций `config`, `checks`, `scenarios` (включая все events, traces, состояния), `fixtures`, `robust` проверено между before/after. Поэтому стратегия и прежние R2 conflicting duplicates / R3 nonpositive OHLC observations не изменились. 11 направленных synthetic сценариев — не historical/OOS выборка, не прибыльность и не полный сертификат Elliott/repaint; прежние ограничения PR12 продолжают действовать. FULL B NOT ACCEPTED / C NOT RUN.

## Исполнение и изоляция

Node `/usr/bin/node` **v26.12.1**, SHA256 `08f12d42fb304468e8ee86247fe686aae5b225836ea65e9d6566c11ae6ba2e8e`. Package engines >=22; Node24 parity не проверялась.

Воспроизведение из каталога evidence: `/bin/sh execution/RUN.sh before`, затем `/bin/sh execution/RUN.sh after`. Launcher вычисляет свой root и сохраняет полные команды, stdout/stderr, exit codes, runtime hash и pre/post hashes. Before exit1 в R1 — ожидаемое выявление бага; launcher отдельно сохраняет exit каждого suite, не маскирует его общим статусом. Проверять `*.exit.txt`, а не только shell exit.

Каждый процесс: `unshare --user --map-root-user --net`, `env -i`, timeout 90s, Node `--permission --allow-fs-read=<side>`. Нет fs-write/child/worker/addon grants, сетевого fallback или project network imports. Внешний shell создаёт outputs; Node получает только read-only package grant. OS namespace исключает внешнюю сеть; полного syscall-аудита не проводилось. Pre/post hashes source/tests/harness совпали, Engine hash неизменён, runtime scanner и replay scanner соответствующей стороны одинаковы.

Сохранены две неуспешные launcher-попытки: Node `--test` discovery под ограниченным fs grant сообщил `Could not find` (exit1), с `--test-isolation=none --test` также. Это не тестовые результаты runtime. Финальный launcher запускает просмотренные node:test modules напрямую (`--test-reporter=tap <file>`), без child grants и без ослабления network/fs isolation. Оба набора реально исполнились и выдали TAP с counts выше. Raw failure attempts сохранены, никакой ошибки Scanner ими не объявляется.

## Артефакты и публикация

`runtime.diff`, `harness.diff`, `SUMMARY.json`, `SOURCE-PINS.json`, `MANIFEST.json`; полные runnable before/after copies и raw results в `execution/`. Исходный RESUME сохранён как `RESUME-INPUT-RU.md`; актуальный следующий шаг — `RESUME-R1-RU.md`.

На момент подготовки этого checkpoint новая ветка/PR **ещё не опубликованы**. Подготовлен отдельный draft PR `fix/r1-transactional-cold-engine-2026-12-14` с base PR12. Требуется новый exact GitHub write approval; не использовать старый approval PR12. После approval перед вызовом повторно проверить PR12 head, исполнить только одобренный точный call и сохранить выданные PR URL/commit. Не merge/deploy.

Локальный durable пакет: `/tasklet/drive/projects/wave/r1-2026-12-14/`. Бюджет новой сессии считается с 2026-12-14T11:18:33Z; последняя доступная промежуточная метрика 142 credits (включая координатора). Прошлая фаза уже >400 и к новой не прибавляется. Checkpoint сохранён до порога новой сессии.
