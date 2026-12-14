# WAVE — bounded offline semantic review Scanner checkpoint

Дата: 13.12.2026. База публикации: PR #5, `639cb0a4705ad0f5d5acede7776213a3a4d9d6f1`; код наследован из PR #4 `0ab4ba0e415319ba47fca466d49a32009908dfb4`.

## Метод и границы

Прочитаны README, STOP-CHECKPOINT-2, baseline Scanner/Engine/normalizer, allocation adapter, pipeline/archive, generator, исходники differential tests и сохранённый tests-stage2 log. Выполнено только текстовое сопоставление Scanner и чтение. **Тесты, генераторы и код проекта не запускались.** Ни рынок/HTTP/биржа/прокси/YouTube, ни уведомления/торговля не использовались. Никаких изменений кода, конфигурации, сигналов, README/STOP. Это review диагностического synthetic harness, не сертификация Recorder или стратегии.

Все пути ниже относительно `implementation/recorder-offline/`; номера строк относятся к указанной базе. В этой фазе не оценивалось соответствие стратегии видео/Pine и не исследовались фильтры.

## 1. Соответствие stock логике — что подтверждено чтением

- `tools/generate-scanner-offline.py:5–10`, `src/scanner-offline.mjs:1–6,16`: ровно шесть заявленных замен — два import, аргумент/поле factory, две аллокации. Текстовый diff не обнаружил иных изменений stock Scanner. Генератор проверяет единственность замен, но здесь не исполнялся.
- `src/scanner-offline.mjs:15–27`: cold подавляет Scanner.record, catchup сохраняет native pagination/gap/scheduler/freshness решения. Случай разрыва удаляет engine и бросает ошибку. Это намеренное stock поведение, не новое исправление.
- `src/offline-pipeline.mjs:49–55`: фабрика создаёт **baseline Engine**, не instrumented Engine; push — non-enumerable own method, поэтому не попадает в stock serialize (`baseline/engine.mjs:39–40`). Перехватывается фактический native push, до/после него считаются state hashes, сохраняются native events; возвращается исходный events.
- `baseline/normalize.mjs:1` и `src/offline-pipeline.mjs:7–20,37–38`: одинаковые условия finite/closed+2000/aligned и last eligible duplicate wins. Нормализатор не проверяет взаимное положение OHLC: это проверяет native Engine (`baseline/engine.mjs:43`); диагностика `eligible/selected` означает пригодность **нормализации**, а не успешный Engine commit.
- Native freshness: `src/scanner-offline.mjs:10–13` — 0..120000ms включительно; будущее/старое — catchup. Wrapper `src/offline-pipeline.mjs:60–68` реально вызывает этот метод. `enabled:false, eligible:false` исключает outbox в данном harness, но не доказывает поведение enabled routing.

**Вывод:** изменение native signal predicates в adapter не обнаружено. Это ограниченный вывод по тексту, не новая runtime differential проверка и не доказательство универсальной эквивалентности под faults/другими входами.

## 2. Диагностическая схема: смысл, полнота и потери

| Слой / строки `src/offline-pipeline.mjs` | Что сохраняется | Что не следует из записи |
|---|---|---|
| RAW 25–35 | intent path/params, fixture index, lossless base64 ref, length, synthetic availability | Не HTTP capture; нет status/headers/stream truncation/latency. `complete:true` означает целую fixture, не транспортную полноту |
| NORMALIZED 7–20,37–38 | response_id, serverTime, все row indices/reasons/selected/duplicate/conflict, numeric bars | Нет отдельного raw row в каждой записи, но он восстанавливается через raw ref/index; Number теряет десятичную точность и lexical различия, raw bytes их сохраняют |
| ENGINE_CREATED 49–51 | key, local epoch, adopted, initial state hash | Нет полного принятого состояния/config payload; hash не заменяет snapshot и trusted source/config bytes |
| PUSH 52–54 | begin_id, key/epoch, bar с tickSize, cold, pre/post hashes, events | Нет response_id/row index/sync_id в push. Связь выводится из последовательности в строго serial harness, не является явным внешним ключом |
| RECORD 60–68 | native input event, symbol/tf/serverTime/observed_at, result и enriched native_event | Это фактический record/dedup, не доставка. Нет связи с push begin/epoch/lifecycle sidecar; DUPLICATE — identity suppression, не доказательство полного равенства payload |
| SYNC 70–75 | key/cold, COMPLETE/FAILED_UNKNOWN, final state hash | COMPLETE включает scheduler no-op; нет явного SKIPPED reason/engine epoch/end.begin_id/error details |
| coverage 79–88 | bounded cells, push commits, caller universeKnown, conservative UNKNOWN | Не lifecycle/archive/outcome coverage; universeKnown — утверждение caller, не доказанная история состава |

`rowAudit.conflict` сравнивает raw JSON array values с предыдущей eligible строкой того же t (`:15–17`), а не numeric OHLC equality и не все попарные варианты. Например строки `"1"`/`"1.0"` могут конфликтовать при одинаковых нормализованных числах. Это допустимый **raw-value conflict**, не доказательство рыночного конфликта.

Общая оболочка (`src/archive.mjs:53–59`) имеет schema_version=1, run/source/config hashes, seq/hash-chain, host-wall recorded_at; формат `OFFLINE_*` не имеет специализированной валидации типов/ссылок. `inspectArchive:12–23` проверяет byte/hash/seq/blob integrity, но не смысл pairing begin/commit/epoch, известные record_type или завершённость run. Поэтому integrity success не является semantic validation. STOP уже запрещает смешивание с Recorder.restore; это ограничение обоснованно.

## 3. Доказанные по исходникам локальные дефекты/разрывы контракта

Ниже **статические выводы**, без воспроизведения тестом. Не установлено, что они затронули сохранённые финальные fixtures. Код не исправлялся.

### D1 — `null` JSON обходится без диагностической записи parse/schema failure

`src/offline-pipeline.mjs:33` успешно парсит JSON `null`; на `:34` обращение `j.retCode` бросит TypeError до append `OFFLINE_PARSE_FAILURE` в `:35`. В `OfflinePipeline.sync` будет outer FAILED_UNKNOWN и fail-stop (`:75`), raw bytes сохраняются, но reason schema failure отсутствует. Таким образом заявленная диагностическая классификация ошибок неполна для валидного JSON неверного top-level типа. Тест `test/offline-pipeline.test.mjs:74–78` проверяет лишь невалидный JSON, не `null`. Это дефект error evidence, не изменение сигналов и не потеря raw capture.

### D2 — watermark не является as-of границей доказательств

`frozenCoverage:81–86` выбирает все records/commits по key и candle time; не фильтрует по seq freeze или available/recorded time, не получает frozen terminal boundary. `watermark` используется только для candle eligibility `t+step+2000`. Если передать позднее дополненный ledger с тем же watermark, поздний commit может заменить MISSING на COMMITTED; поздний failed sync может, наоборот, изменить старое окно на UNKNOWN. Следовательно функция не гарантирует неизменяемый отчёт «что было известно к watermark».

Это не доказанный ложный результат текущего synthetic теста: там records и watermark подобраны совместно (`test/offline-pipeline.test.mjs:55–57`). Если контракт только «eligibility watermark + отдельно замороженный records prefix», алгоритм допустим, но freeze prefix обязателен извне и в возвращаемом результате не идентифицирован. До будущей оценки качества нельзя читать название frozenCoverage как доказательство causal availability или terminal completeness.

## 4. Риски/вопросы, НЕ объявленные доказанными signal bugs

- Дополнительные now()/fsync/serialize вызовы observer меняют timing и могут бросать ошибки; stock behavior equivalence относится к успешным synthetic сценариям с фиксированными часами, не ко всем wall-clock/fault executions (`pipeline:31–32,51–54,62`; `archive:56–58`). При ошибке hash/append после native push state мог уже измениться, COMMIT отсутствовать: STOP честно fail-stops, resume отсутствует.
- Raw NORMALIZED и PUSH связываются неявно; при нескольких страницах восстановление возможно по serial order, но для полноценной схемы нужны явные refs и проверка cardinality. Сейчас concurrency и прямые tick/configure запрещены; не считать это уже поддержанными APIs.
- `frozenCoverage:80–88` не сверяет key с tf, порядок/парность begins/ends или уникальность commits; Map берёт последний bar_t. Текущий producer в ограниченном happy path дисциплинирован, произвольный integrity-valid ledger может пройти без этих свойств. Это риск использования consumer вне контракта, не доказательство повреждения текущего архива.
- Стабильная идея/эпоха, full state/config payload, universe interval/control history, warmup/forward lifecycle linkage, terminal manifest и crash-resume отсутствуют или вне этой схемы. Нельзя оценивать outcomes/цензурирование только по event list/hashes. Не проектировать здесь WAL/sidecar реализацию.

## 5. Differential evidence — точная сила существующих доказательств

1. `test/offline-pipeline.test.mjs:19–26` проверяет adapter bytes и pinned Scanner; normalization assertion проверяет лишь фрагмент функции. Независимая свежая byte-проверка normalize из ZIP сохранена в предыдущем checkpoint, не заменять её regex assertion.
2. `:40–60` — 2 TF × 4 seeds: 400 cold +25 catchup bars. NativeView сравнивает state/engine serialize/health/clockOffset после sync, scheduler no-op и catchup. Per-push прямой oracle сравнивает **cold** emissions и post_hash (`:49–52`); нет явных per-push catchup/pre_hash assertions, request args stock stub не проверяет. Суммарно 3200 cold per-push comparisons, 3400 harness pushes при этих 8 сценариях, не 24000 Scanner comparisons.
3. `:63–71` — direct Scanner.record с синтетическим ENTRY для freshness/dedup. Это полезная boundary проверка, но не доказательство связанного Engine→record lifecycle для всех событий.
4. `:81–84` — gap проверяет удаление engine/fail-stop/UNKNOWN только у pipeline. Название говорит «exactly as stock», однако отдельный StockScanner в этом тесте не создаётся. Stock deletion подтверждается чтением `scanner-offline:21`, не новым runtime differential gap comparison.
5. `test/recorder.test.mjs:18,35–43` — 24000 сравнений instrumented Engine vs stock, 24 seeds ×2 TF ×500. Они не идут через Scanner adapter. Отдельные controlled states проверяют приоритет S2/S1, arm-bar, RR/budget, ambiguity/BE и timeout (`:45–87`), но не являются рыночной валидацией.
6. `evidence/tests-stage2.txt:19–28,48–55` содержит исторический 46/46 PASS и seccomp denial. В этой фазе логи только прочитаны: ни новый PASS, ни свежее исполнение в данной среде не заявляются. Tests удаляют свои temp archive (`offline-pipeline.test:16`); log не содержит полного per-push artifact. Самостоятельно перепроверить значения каждого исторического state hash по одному summary log нельзя.

**Итог по evidence:** убедительная bounded regression опора для неизменности happy-path stock semantics, но не exhaustive equivalence, не production fault evidence, не исторический рынок, не доказательство качества/доходности/соответствия видео стратегии. В этой фазе явных новых native signal defects не доказано.

## 6. Готовность к будущей оценке качества

Сейчас годится для synthetic аудита нормализации/маршрута и подготовки спецификации наблюдений. Не годится для win-rate/PnL, отбора фильтров или сравнения вариантов стратегии: нет утверждённого representatively frozen causal dataset, проверенного состава universe/доступности, full lifecycle censoring и operational coverage. Native ENTRY — виртуальная ссылка, не fill; warmup emissions не доставляются, 15m EARLY15 — отдельная гипотеза, а не S1/S2 outcome.

## 7. Минимальный следующий этап — только отдельное согласование

Предложение: ещё один ограниченный **docs-only** schema-contract review: определить (а) eligibility watermark отдельно от frozen evidence prefix/hash, (б) enum/значения error и SKIPPED, (в) явные raw→normalized→push→record refs и допустимые незавершённые пары, (г) проверяемую acceptance matrix для D1/D2, catchup per-push и gap-stock comparison. Без реализации и без запуска тестов. Если позже разрешат исправления/тесты — отдельный маленький offline regression checkpoint, без изменения stock сигналов. WAL/sidecar/control/universe дизайн и тем более observation остаются отдельными решениями.

Этот отчёт разрешает только своё сохранение после точного согласования; не расширяет README/STOP или разрешения на следующую фазу.
