# WAVE — план регистратора baseline S1/S2 v0.1

**Дата: 13.12.2026. Статус: проект для согласования, не реализация и не разрешение запуска.**

## 1. Цель и границы

Создать воспроизводимый append-only архив причинных входов, решений и native lifecycle существующего S1/S2. Регистратор измеряет полноту и объяснимость работы baseline, **сам не улучшает сигналы**. Приоритет S2, геометрия, параметры, порядок обработки, вход/отмена/SL/TP/BE/timeout и лимиты остаются прежними. Измеримая дополнительная задержка регистратора допустима только как явно зафиксированное свойство будущей системы; нулевая задержка не обещается.

Сейчас выполнены только чтение GitHub, загрузка исходного ZIP из GitHub, его распаковка и статический анализ текста/хешей. Не устанавливались зависимости, не запускались исходное приложение, его скрипты, тесты, replay, рынок, наблюдение, уведомления или торговля. Запросов к бирже не было. Код репозитория не изменён. Публикация этого плана требует отдельного docs-only разрешения.

Последовательность разрешений:
1. Согласовать этот план и документацию.
2. Отдельно разрешить реализацию в **новой отдельной ветке**, без изменения сигналов, и только офлайн-тесты.
3. После проверки результатов отдельно разрешить ограниченное наблюдение **без сделок**. Оно сейчас запрещено; native ENTRY — виртуальная reference-точка, не fill.
4. Затем отдельно согласовать **одно** улучшение против сохранённого baseline и самостоятельный протокол сравнения. Не подбирать фильтры в процессе регистрации.

«Флаг» — отдельный паттерн, не S2; остаётся на паузе. EARLY15 архивируется отдельно для сохранения native состояния, не включается в totals S1/S2. Видео/YouTube не источник новых правил этого плана. Historical B/F2T delayed-open/1000 USDT/TP1-SL-250/noBE/costs не переносятся автоматически на native S1/S2.

## 2. Проверенные источники и актуальность STOP

Репозиторий: https://github.com/Vladimir7193/WAVE . Ветка документации: `audit/revalidation-2026-12-13`.

| Источник | Pin / факт |
|---|---|
| Переданный checkpoint | `5c441d3cbd6dd12775937022a4b1f7aaf436c1a9` |
| Фактический проверенный HEAD ветки | `fab594c3b3c933ae22e8926e3cbfaadd5291d834`; на 1 commit впереди checkpoint, без отставания; единственное изменение — добавлен SESSION-STOP |
| Дополнительный reference и проверенный main | `c85efc59a2de44f519701caa2c841d24282dc3ef`; только AUDIT-RU.md и исходный ZIP |
| S1/S2-протокол | `docs/audit-2026-12-13/S1-S2-OBSERVATION-PROTOCOL-2026-12-13-RU.md` @ `5c441d…`; blob `d1442432f0df8a5cc4e1928d9941de5f77edc2e4` |
| Последний STOP | `docs/audit-2026-12-13/SESSION-STOP-2026-12-13-RU.md` @ `fab594…`; blob `841f6589165ca54e361ea15a366f9fc0f1031e63` |
| Предыдущий research STOP | `docs/strategy-research-2026-12-13/STOP-2026-12-13-1639Z-RU.md` @ `5c441d…`; blob `d1e88fd4478a15d94b139252b701e21bb91b27eb` |
| Recovery / контекст | `docs/audit-2026-12-13/REVALIDATION-CONTINUE-1626Z-RU.md` @ `5c441d…`; blob `e6baca15982ddb3b5be7a1deab57b0dc0c271709` |
| Historical execution boundaries | `docs/audit-2026-12-13/DECISIONS.md`, `ADAPTER-CHECKPOINT-RU.md`, `audit/2026-12-13/CHECKPOINT-RU.md` @ `5c441d…` |

Во входящем поручении **нет вложенного STOP-файла**; найдены и прочитаны оба STOP в репозитории. Последний SESSION-STOP соответствует продолжению именно с планом регистратора; более раннее указание продолжать видео не исполняется: актуальное поручение ограничено регистратором, «Флаг» на паузе. Ссылку SESSION-STOP на `README.md` нельзя считать подтверждением существования README в GitHub: в проверенном полном дереве такой файл отсутствует. Старый recovery содержит устаревшее «второго текста нет»; research STOP уже снимает этот блокер. Для регистратора возвращаться к транскриптам не требуется.

Исходники находятся **внутри** `Bybit-Wave-Scanner (2).zip`, не в распакованном каталоге репозитория. ZIP blob `2aabea983d390b95d19725385c8336334c1ff9fa`, SHA-256 `55c1fd24e5f84f978ae7c201b3a09e14e10fdc0097b254c61ce4c30f60587dd0`; одинаков в reference, checkpoint и проверенном HEAD.

| Внутренний путь ZIP | SHA-256 |
|---|---|
| `waves/src/engine.mjs` | `6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5` |
| `waves/src/scanner.mjs` | `e7b6216bc262cf04f0667fb2f227bf483956ec13e3b43242eff962ed26c0f956` |
| `waves/src/network.mjs` | `f3b0c265ad0d5676b4f4546ba91899364d9b630b7c3a4c3af7399287d5a98612` |
| `waves/src/store.mjs` | `3c37ce7a2f2dedf22073c1168642ddad3a79253335657dbdb10aaa0454ae5ead` |
| `waves/src/telegram.mjs` | `0d5ad09d8cf3041acc4ecd2ebc5425590e8c39ac7e5d13e818176f3c35334ecc` |
| `waves/server.mjs` | `2948fff092774766eceeeef64da9b9b7dc1852ec41f7a8288f9bb206c861fbcd` |

## 3. Реальная архитектура и точки будущей регистрации

Ниже — **предлагаемая instrumentation**, которой в baseline пока нет. Номера строк относятся к указанным хешам файлов внутри ZIP.

| Компонент / точки | Существующее поведение | Что регистрировать и где |
|---|---|---|
| `server.mjs:15–18,40–45` | Загружает state; создаёт Bybit/Telegram/Scanner; при listen и каждые 30с может запускать tick; Telegram drain каждые 1.5с | RUN/RESUME/STOP, sanitized runtime manifest, стартовый checkpoint, startup/shutdown/crash boundaries. **Не импортировать server для тестов.** WORKER_DISABLED не отключает Telegram drain и сам по себе не достаточен для offline safety |
| `network.mjs:7–15`, `Bybit.get:19` | HTTP buffering/JSON; последовательная очередь запросов, pacing, 403/429/10006 pause | Request attempt/queued/start/end/error, whitelist public endpoint+params, response raw bytes/hash до JSON/нормализации, status/retCode/serverTime, безопасная причина parse/timeout/oversize failure. При оборванном ответе — неполный capture с длиной/hash доступных bytes, не притворяться полным JSON |
| `network.mjs:20–23` | universe из instruments/tickers; candles; normalize фильтрует незакрытые/нечисловые/неaligned, Map скрывает дубли одного open, сортирует | Архивировать каждый публичный page **до** filter/Map; raw decimal strings и отдельно точные Number-значения baseline; результат normalization, причины отсева, выбранную baseline версию при конфликте. Не вводить новый validator, меняющий поступившие в Engine бары |
| `Scanner.constructor/configure:5–8` | Восстановление Engine из series; configure повышает revision, очищает engines/health, отменяет pending | Full effective config, revision, top, state origin/hash; неизменяемый CONFIG_CHANGE/RESET и связь старых кандидатов. Не вызывать configure «для регистрации» |
| `Scanner.sync:14–27` | Cold warmup без Scanner.record; forward catchup, early-return scheduler, gap/delete/re-warm, bounded pagination | Sync start/end/skip, cold flag, pages, serverTime, запланированный интервал, причины skipped/empty/error/reset; для **каждого реального push** вход и pre/post state+trace, в том числе suppressed warmup emissions |
| `Engine.push:42–92` | Один последовательный переход состояния на бар | Read-only trace фактических ветвей/emit в их исходном порядке; см. §4. Не запускать вторую логику параллельно для создания «настоящих» событий |
| `Scanner.record:9–13` | native ID, dedup, freshness, events trim≤5000, outbox pruning | Сначала получить Engine emission в архив; затем archive outcome Scanner.record **до раннего duplicate return и trim**, observedAt/native ID/delivery/filter/outbox. Оригинальные payload не переписывать |
| `Scanner.tick:28–33` | Refresh universe ежечасно; old universe fallback; удаляет engines ушедших symbols; persist после цикла | Упорядоченный universe со всеми rank/turnover/tickSize; added/removed, stale age, refresh errors, retirement состояния, tick begin/end/error, order symbol:TF. Не менять порядок top/universe/5m→15m |
| `store.mjs:3–5`; `Scanner.persist:7` | state.json через tmp/write/fsync/rename; PID lock; нет полного append-only архива/транзакционной связи с ним | Архивный checkpoint+committed cursor+hash с отдельным lock и integrity manifest; связь с native state.json. Не объявлять существующий rename достаточной гарантией всего архива |
| `telegram.mjs:4–10`; `Scanner.overview:34` | eligible/drain/retry/expire; UI показывает только ограниченные окна | Если отправка когда-либо отдельно разрешена — decision/attempt/result без token/chat/URL. Сейчас уведомления отключены; offline fake transport. UI/export/Telegram не источник полноты |

## 4. Контракт: baseline не меняется

### 4.1. Read-only trace вместо новой стратегии

Предпочтение — минимальные observer hooks в фактически исполняемых ветвях с примитивными значениями/защитными копиями, не ссылками для обратной мутации. Метаданные наблюдателя держать в sidecar, не добавлять ID в native candidate/active/pivots/serialize. Hook не принимает решений и не изменяет вход, config, очередность или возвращаемые native events. Дополнительные вычисления не должны вызывать native функции с побочными эффектами. Исключение/ошибка архиватора не должно превращаться в штатный Scanner gap/reset: после текущей атомарной единицы остановить capture; незавершённость явно восстановить по §8.

Одного pre/post snapshot недостаточно: CANDIDATE и ENTRY/INVALIDATED могут случиться в одном push, промежуточный candidate исчезнет. Поэтому trace должен содержать момент установки candidate и **каждый emit** с полным snapshot связанной идеи; для этого нужна отдельно разрешённая instrumentation, а не изменение signal predicates. Пока hooks не реализованы, неизвестные reject reasons имеют статус UNKNOWN, не угадываются по status-строке.

### 4.2. Обязательные branch facts

- Pivot: до/после addPivot, append/replace/reject и причина фактической ветви, старый/новый ID, confirmedAt, actual known_at. Однотипный более экстремальный pivot может заменить последний (`engine:32–36,58–62`); прошлые версии не стирать.
- S2 рассматривается до S1 (`64–69`), одна active на symbol:TF. Сохранять changed/active/terminal/seen/config/side branch statuses. Если S1 не вычислялся из-за выбранного S2, писать `NOT_EVALUATED_S2_PRIORITY`, **не** «S1 rejected» и не создавать контрфактическую сделку. Аналогично ACTIVE/TERMINAL/NO_PIVOT_CHANGE.
- Новый candidate может заменить старый без native cancel: observer REPLACED со ссылками, отдельно от native type. Сохранять точки, индексы, line anchors, armedIdx, frozen SL/targets; candidate→ENTRY одним observer ID даже на том же баре.
- Candidate evaluation: SL-touch раньше expiry/crossing; при обоих факторах native label INVALIDATED. Crossing использует текущий/предыдущий ATR и trigger. Arm-bar ENTRY разрешена существующим кодом. Архивировать фактические результаты и значения; не добавлять запрет.
- ENTRY gate: signed risk/reward, tickSize, rr/minRR, budgetOK, UTC day/dayEntries/dayRiskUsed до/после. Точные ложные условия можно сохранять вместе; primary branch reason не выдавать за единственную причину. Неуспешный crossing gate может оставить candidate активным.
- Active: управление только **после** entry-бара; stop-first, ambiguous SL+неhit TP; несколько TP одного бара; TP3/timeout/BE порядок без изменения. Начальный SL хранить отдельно от later current SL. BE — state transition, не обязательно native event. TP1 не равно выигрышу/закрытию, reference rr не achieved R.
- EARLY15 trace/raw events — отдельный namespace. Не превращать EARLY15 или «Флаг» в S2.

## 5. Модель времени

Хранить UTC epoch ms с именем clock domain; длительности локальных операций дополнительно на monotonic clock с process/boot ID. Числа разных часов без оценки offset/uncertainty не вычитать.

| Поле | Значение |
|---|---|
| bar_open_ms / bar_close_ms | Native bar.t и t+tf×60000 |
| eligible_exchange_ms | close+2000 по текущему normalize; не фактическое раннее время публикации |
| response_server_ms | j.time конкретного response, а не последнее общее clockOffset |
| request_started / response_received | Host wall+monotonic, отдельно queued/pacing time |
| input_available_at / known_at | Реальная доступность полного ответа/требуемого состояния здесь; для event — момент фактического emit/обработки, с refs всех причинных входов. Это не pivotTime и не backdated close |
| processing_started/ended | Фактический push/ветвь; ordinal разрешает одинаковые ms |
| native event.time/candleTime/pivotTime | Сохранить неизменно: close / open / время последней точки. Pivot.confirmedAt — close подтверждающего бара, не host receive |
| scanner_observed_at | Исходный observedAt только для действительно вызванного Scanner.record; warmup emission не получает выдуманный observedAt |
| archive_appended / durable_at | Локальная запись и завершённый durability barrier — разные моменты |
| recovery_at / delivery_at | Время восстановления/попыток, никогда не заменяет оригинальную доступность |

Сохранять исходную оценку Scanner.clockOffset и отдельное измерение request-window uncertainty; serverTime−host now — диагностическая оценка, не доказательство точной синхронизации. Исторический warmup известен системе сейчас, не в прошлом. Late response/backfill/revision получают новый availability timestamp. Если время/закрытость/порядок не доказуемы — quality flag CLOCK_UNKNOWN/CLOSEDNESS_UNKNOWN и остановка/карантин по frozen policy; не улучшать timestamps задним числом.

## 6. Append-only архив и schema

### 6.1. Хранилище

Предлагается отдельный каталог/том на один run, **вне обычного Git**, один writer, immutable закрытые сегменты JSONL плюс content-addressed raw blobs и state checkpoints. В Git — план, schema/manifest samples без рыночного архива и секретов. Архив содержит всю наблюдённую историю, а не «всю историю рынка до запуска».

Логическая структура: run manifest; последовательные ledger segments; raw response objects; нормализованные входы; Engine trace/native events/scanner decisions; universe/control transitions; snapshots; checksums/index; итоговый coverage/STOP report. Конкретное размещение, квота, retention, резервная копия, частота checkpoint/segment rotation и допустимый overhead — **TBD до реализации/запуска**, без молчаливого defaults deployment. Удаление/компактация архивных событий ради квоты запрещены; nearing quota → заранее заданный STOP. Восстановимые индексы не источник истины.

Envelope каждой ledger-записи: `schema_version, run_id, process_id, record_id, seq, previous_record_hash, record_hash, record_type, source_revision, config_hash, state_epoch, symbol, tf, recorded_at_utc_ms, monotonic_ns, clock_domain, quality_flags, source_refs`. Неприменимое — null с reason. run_id не переиспользуется; state_epoch отдельный на symbol:TF при rewarm/reset. Один глобальный seq writer отражает **порядок capture**, не хронологию рынка. Внутри push — transition_id и emit ordinal.

Hash вычислять над каноническими UTF-8 bytes без собственного record_hash; правила сериализации/schema/hash-algorithm зафиксировать до реализации. Raw blobs — hash точных безопасных bytes; native normalized Number-значения отдельно от исходных строк OHLCV/turnover/tickSize. Hash-chain+counts обнаруживают повреждение относительно доверенного terminal manifest; без внешней защищённой копии это **не** криптографическое доказательство отсутствия умышленной полной переписи/усечения. Итоговый manifest и последний seq/hash копировать в согласованное независимое хранилище.

### 6.2. Семейства записей

| Типы | Обязательное содержимое |
|---|---|
| RUN / CONFIG / RESUME / STOP | Source ZIP/files/lockfile/runtime hashes, effective config полностью, Scanner.revision, top/universe/state policy, mode/capabilities, окно/бюджет, archive/retention, причина начала/остановки. Секреты отсутствуют; env dump запрещён |
| REQUEST / RESPONSE / INGEST | Public allowlisted params, attempt/page/cursor, timing/status/retCode, raw ref+hash+length/completeness, rows accepted/rejected/duplicate/conflict/selected; exact Engine input с tickSize и provenance |
| UNIVERSE / RETIRE / REFRESH_ERROR | Ordered snapshots и interval effective-from/to, rank/turnover/spec/tickSize as_of; source pages; diff; stale-age/fallback; retired state hash и censor links |
| TRANSITION_BEGIN / TRACE / TRANSITION_COMMIT | Bar/source refs, pre-state hash/ref/cursor, actual branch facts, полный упорядоченный список emits, post-state hash/ref/cursor, exception если был; связь с checkpoint |
| PIVOT / CANDIDATE / ENTRY_LINK / STATE_CHANGE | Sidecar стабильные IDs/versions/replaced links, точки/линия/ATR/SL/targets/entry/hits/BE, day counters, idx↔bar mapping; исходные native данные неизменны |
| SCANNER_EVENT / DEDUP / DELIVERY_DECISION | Raw emission и native ID, observer event ID, warmup suppressed/native-recorded distinction, fresh/catchup calculation, duplicate outcome, trim/outbox filter/queue decision. Delivery attempts только если потом отдельно разрешены |
| HEALTH / GAP / RESET / COVERAGE | Интервалы и причины, expected/received/accepted/processed/committed counts, skip/stale/error/pause/pages; old/new epoch; loss/unknown/censored links |
| CHECKPOINT / RECOVERY / CORRUPTION | Verified boundary seq/hash, state/config/universe/series hashes, committed input cursors, recovery actions, unresolved tail/interval, previous checkpoint |
| OUTCOME_SUMMARY | Только производная native lifecycle, reference-only/no execution model; missing/ambiguous/censored причины. Fill/qty/PnL/netR остаются null/NOT_MODELED |

Полный сериализуемый Engine state включает bars (с idx/atr/tickSize), pivots, idx/last, ATR/trSum/trCount, candidate/active/early, seenS1/S2/Early, lastEvent, day/dayEntries/dayRiskUsed/status. `snapshot()` не заменяет `serialize()`: он не содержит всего состояния. Сохранять материализованные checkpoints плюс точные входы/контрольные переходы и хеш каждого post-state, чтобы восстановить **любой** переход; при желании state deltas должны проходить эквивалентность полной сериализации. Полные per-bar snapshots не обязательны, их стоимость нужно измерить офлайн до выбора cadence.

### 6.3. IDs и дубли

- Native ID Scanner = первые 24 hex SHA256 от revision|symbol|TF|type|setup|time|pivotTime. В нём нет run/config/dir; хранить raw native ID, но не делать единственным archive primary key.
- Observer event ID — namespace run+series epoch+transition+emit ordinal, плюс payload hash. Переигрывание **той же** transition сохраняет логический ID; новый ingestion attempt имеет отдельный attempt ID. Same logical ID+different payload = CONFLICT, не overwrite.
- Pivot/candidate IDs назначаются sidecar при фактическом создании; replacement — новый version/ID с replaced_ref. Entry ID связан с candidate, не новый candidate. Восстановление sidecar входит в checkpoint; иначе связи на restart могут распасться.
- Raw duplicates не выбрасывать из ledger: каждый запрос/row/attempt сохранён, а unique logical processing counts не увеличиваются. Bar key = source/category/price-type/symbol/tf/open; payload hash различает версии.
- Исходный normalize Map при одинаковом open выбирает последнюю строку в полученном списке. Сохранить этот baseline выбор; не навязывать «самую новую» свечу. При конфликте карантинировать качество затронутого интервала/остановить до разрешения, не менять принятую baseline историю.
- Старые бар-версии после обработки не заменяют вход уже выполненного transition. Позднее исправление — новая запись revision/backfill с actual available_at и отдельным аналитическим статусом; перерасчёт возможен только отдельно согласованной offline процедурой, не как будто исходная live история была иной.

## 7. Warmup, catchup, gaps и полнота

1. **Cold:** последнее API окно (default limit1000) обрабатывается Engine; Scanner.record не вызывается (`scanner:16,20`). Архивируем реальные входы/trace/emissions, помеченные WARMUP_SUPPRESSED. Они не становятся live entries или прошлыми доступными сигналами. Active/candidate от прогрева сохраняются как есть и могут влиять на дальнейшие бары; их provenance WARMUP_ORIGIN. Период до первого полученного бара UNKNOWN, не полный backtest.
2. **Catchup:** forward страницы и фактический order сохраняются. Native fresh — `0≤serverTime−event.time≤120000`; это delivery классификатор, не доказательство real-time/executable fill. Не фильтровать архив по fresh/Telegram.
3. **Gap:** несмежный bar после existing idx приводит к delete Engine и error. Зафиксировать last processed, attempted bar, missing open interval, прежний state и reset. На следующем cold — новый state_epoch; цепочки candidate/entry, пересекающие разрыв, CENSORED/MISSING. Частично обработанные до ошибки страницы не терять.
4. **Long outage:** bounded pagination при ++pages≥10 удаляет Engine и назначает rewarm; архивировать фактические страницы/counts, а не полагаться на округлённое сообщение «>10000». Empty response/«не вернул следующую»/scheduler skip различать с gap; они не обязаны сразу означать reset.
5. **Universe removal/re-addition:** native удаляет соответствующие engines при refresh; сохранить retirement/censor, а при re-add — cold новый epoch, не продолжать старую active. Refresh failure с прежним universe — отдельный stale-universe интервал, не новый успешный snapshot.
6. **Stale/HTTP/pause:** native diagnostic lag>TF+30000 сохраняется; HTTP403/429/10006/timeout/неполный ответ/clock uncertainty образуют intervals. Отсутствие события не равно отсутствию данных; отсутствие данных не равно strategy reject.

Coverage задаётся для каждой symbol:TF и фактических заранее фиксированных universe intervals. Expected closed-eligible grid в UTC окне строится **на freeze watermark**, с endpoint eligibility+2000 и известными universe границами, а не по числу пришедших свечей. Для каждой grid cell: not-yet-eligible / warmup / received / selected-normalized / processed / archive-committed / missing / unknown. Catchup может заполнить доступные bars, но не сделать прошлую задержку healthy-live. Отдельно отображать counts дублей/conflicts/rejected rows, resets, warmup-origin outcomes и excluded intervals. Неизвестный universe/archive ⇒ coverage UNKNOWN, не 100%.

Полнота pipeline проверяется reconciliations: принятый в Scanner bar → ровно один committed transition либо явный skip/failure/unresolved; committed native emits → ровно соответствующие scanner decisions либо cold suppression; каждый candidate/entry имеет chain links и текущий terminal/open/censored status. Ноль ENTRY при непрерывном полном ряде допустим. FULL относится только к определённому окну/слою; full raw capture не гарантирует full outcome followup.

## 8. Durability, crash и восстановление

**Предлагаемый контракт, подлежащий offline fault-injection проверке:** write-ahead input + transition commit + согласованный checkpoint. Не обещать exactly-once внешнюю доставку.

1. Один writer держит archive lock. RUN/RESUME с verified config/source/state; raw response и выбранный input получают durable refs **до** продвижения курсора обработки. TRANSITION_BEGIN связывает input, pre-state и epoch.
2. Один native push выполняется ровно один раз в обычном ходе; его trace/emits буферизуются только в пределах текущей единицы. Post-state/hash и все emissions+scanner routing facts пишутся единым логическим COMMIT с counts/hash. Archive flush/fsync policy должна обеспечивать заявленный durability point; часть до durable_at может быть потеряна и не объявляется сохранённой.
3. Каждая контрольная мутация Scanner (universe/config/remove) также имеет ordered commit. Native state.json сохраняется только с известной архивной границей/companion checkpoint; manifests/checkpoints пишутся tmp→fsync→rename и fsync каталога на поддерживаемом FS. Условия durability underlying volume должны быть проверены, не предполагаться.
4. Checkpoint связывает full Scanner/Engine и observer sidecar state, committed seq/hash/input cursors, universe/config/revision и archive schema. Native bounded UI/event/outbox state остаётся совместимым; его trim не удаляет архив. In-flight transport/health/clock после restart помечаются unknown/reset, если они не восстановимы, не выдаются за непрерывные measurements.
5. Startup сначала проверяет hashes/chain/segment counts/commit markers/checkpoint compatibility, без сети. Использует последний целый согласованный checkpoint, не самый свежий state.json вслепую. Две запущенные копии не могут писать один run.
6. Torn tail сохраняется как forensic artifact и изолируется; не перезаписывать повреждённый файл. Восстановленный проверенный prefix можно продолжить новым сегментом с recovery boundary только при однозначности; повреждение середины/нестыковка committed state/hash — STOP, ручное решение. Не делать «автосброс» чистого run.
7. BEGIN без COMMIT означает UNKNOWN была ли обработка завершена в памяти. Восстановить из предыдущего checkpoint и durable входов **офлайн**, с disabled network/notifications, сверить уже committed states/events, восстановить недостающий transition детерминированно в recovery записи. Recovered event имеет исходные input availability refs, original processing time UNKNOWN если потерян, actual recovery_at и NOT_LIVE_RECOVERED. Нельзя повторно отправлять уведомление или выдавать его за старый observedAt.
8. Если post-state/trace невозможно однозначно восстановить (нет durable input, несоответствие revision/config, conflict), сохранить missing interval и CENSORED crossing ideas; новый epoch только по разрешённой reset policy. Невосстановимый период не замазывать backfill.
9. Disk-full/permission/flush-failure/queue-overflow: не молча drop, не продолжать обещанный capture после обнаруженного нарушения. Остановить до следующей processing unit, по возможности сохранить STOP и последний целый seq во вторичное заранее выбранное место; если запись уже невозможна, не обещать durable STOP, отметить при восстановлении. Ограниченная очередь/квота/порог backpressure заранее frozen.

Это локальная доказуемая идемпотентность архива/повторной обработки, не exactly-once Telegram: crash после send до persist допускает неизвестность доставки. Сейчас transport вообще не разрешён. «Restart continuity» означает проверенные входы/состояние и явные разрывы, не непрерывность рынка во время простоя.

## 9. Offline verification — только после отдельного разрешения

Изолированный harness с синтетическими fixtures, fake clock/bybit/telegram и временным data-dir. OS/container deny-all egress плюс fail-on-any-network sentinel; не импортировать `server.mjs`, не выполнять START-SCANNER.bat/npm start/download_bybit_dataset.py/старый market replay. Не загружать реальные .env/state/outbox. Установка зависимостей и любые разрешённые registry downloads оговариваются отдельно; тесты runtime не имеют сетевого fallback. Здесь **ни один** из нижеперечисленных тестов не запускался.

| Проверка | Проверяемое условие приёмки |
|---|---|
| Baseline differential | На одинаковой причинной ленте stock Engine vs instrumented: deep equality возвращаемых native events и полного serialize после **каждого** bar; одинаковые Scanner decisions/revision/config/universe order при одинаковом clock schedule; sidecar исключён из native state |
| Branch fixtures | Pivot right-confirmation/replacement, S2 priority и NOT_EVALUATED S1, active/terminal suppression, candidate replacement, same-bar candidate+entry, SL-before-crossing, expiry boundary, RR/tick/day gates, seen keys/UTC day boundary — без новых правил |
| Lifecycle | Entry-bar blind spot сохранён; следующие bars stop/ambiguous/multiple TP/TP3/timeout/BE исходного порядка; immutable original SL; связи всех emits одной идеи |
| Prefix invariance | На каждом prefix outputs/state/trace не зависят от будущего suffix; timestamps/points known_at не backdated; right-confirmation не прикрепляется как доступность pivot-open |
| Ingest | Unsorted/identical duplicate/conflicting duplicate/invalid/unclosed rows; baseline normalize selected values совпадают; raw captures и rejection reasons полны, decimals не потеряны в raw |
| Scanner modes | Cold emissions archived but not native-recorded/delivered; warmup active survives; catchup/fresh границы 0/120s, clock skew, skip/empty/page limit/gap и частично обработанные страницы; universe remove/re-add/fallback; new epoch/censor корректны |
| Truncation | Более 5000 events/300 logs/outbox pruning и UI limits не уменьшают archive counts; export/UI не используются как oracle completeness |
| Idempotence / collision | Duplicate attempt не увеличивает unique events; same ID different payload/bar hash вызывает conflict; duplicate restart возвращает те же logical IDs/links; native hash collision не скрывает raw emit |
| Restart matrix | Прерывание до/после raw durability, BEGIN, push, commit bytes/fsync, native persist, checkpoint rename/dir sync/rotation; восстановленные state/events равны непрерванному oracle либо явный STOP/UNKNOWN, ни одного молча потерянного/удвоенного logical event |
| Corruption / pressure | Torn line, missing blob, bad hash, middle corruption, stale checkpoint, wrong source/config/schema, disk full/permission/lock/queue overflow: проверяемый отказ, отсутствие тихого reset/drop |
| Time / coverage | Host backward/forward jumps, monotonic discontinuity, response-time uncertainty, eligibility watermark, missing universe; coverage не становится 100% при unknown, no-signal не confusion с outage |
| Security / no effects | Canary secrets в fake env/errors/headers/proxy/Telegram URL не появляются ни в raw/log/docs/manifests; ноль network/send/order calls; observer не мутирует native objects; никаких source imports с startup side effects |
| Performance | Размер/скорость записи, max bounded memory/lag/flush cost на synthetic top×2TF нагрузке; заранее выбранные пределы и STOP при нарушении, не замена latency доказательством «не влияет» |

Артефакты будущей приёмки: pin baseline и implementation branch SHAs, source/config/dependency hashes, fixtures+expected outputs, runner/env/egress policy, counts и report каждой проверки, fault-injection matrix, differential mismatches (должно быть 0), schema samples и verified archive reconstruction report. Исторические PASS из старых checkpoint не являются PASS нового регистратора.

## 10. Критерии согласования и STOP

**План можно принять**, если согласованы: пассивный native-only scope; append-only raw+state+trace до native trimming; точные часы и ID semantics; warmup/catchup/unknown/censor policy; WAL/recovery contract; независимость от сигналов; offline safety/test matrix. Это ещё не разрешает запуск.

До реализации нужно выбрать layout распакованных исходников в отдельной ветке (сейчас они только в ZIP), archive backend/filesystem/durability и backup, допустимые overhead/квоты/checkpoint cadence, primary writer/owner и error policy. Не изменять исходный ZIP или main под видом документации. Предлагаемые будущие функциональные области: отдельный recorder/sidecar module; минимальные trace points Engine/Scanner/network/store; synthetic test harness. Это **не** утверждённые diff или готовая реализация.

До наблюдения дополнительно frozen: deployment/effective config+revision/source; universe/top; UTC окно/хвост followup/лимит времени и бюджета; место/retention архива; public access; notifications policy (предлагается OFF); режим native-only; достаточность N и допустимые completeness thresholds. Эти значения не выбирать после результатов. Не просить заново historical B/F2T решения — они просто неприменимы к native без отдельного overlay.

STOP: нет разрешения/достигнут лимит; signal/config/source drift; архивная потеря/conflict/clock failure/неучтённый reset; неизвестная continuity; запрос секретов/реальных сделок. Default предложенного плана — остановка capture при нарушении integrity. Продолжение незатронутых series возможно только по заранее отдельно принятой quarantine policy. Сохранить последний проверенный seq/hash/manifest/неизвестные, не чинить историю как live.

Выход регистратора — проверяемая лента и отчёт полноты, не win-rate/PnL/precision. ENTRY reference/SL/TP не исполняемые fills. Неизвестные outcomes не становятся нулём, win или loss. Будущая оценка native TP-touch имеет явный denominator и uncertainty; торговые метрики требуют отдельной заранее frozen execution/cost модели.

## 11. Предлагаемое сохранение в GitHub — только документация

Один новый файл: `docs/audit-2026-12-13/RECORDER-PLAN-2026-12-13-RU.md` — этот документ без замены прежних протоколов/STOP. Дополнительно предлагается новый `docs/audit-2026-12-13/RECORDER-CONTINUE-2026-12-13-RU.md` с кратким статусом/ссылками, чтобы следующий сеанс не принял план за реализацию. Существующие файлы/ZIP/main/workflows не менять, PR/merge/dispatch не делать. Полный архив не коммитить.

Проверка CI: у проверенных `main@c85efc…` и audit HEAD `fab594…` полные деревья без `.github/workflows`; GitHub list_workflows вернул `totalCount=0`. Внутри ZIP workflows также отсутствуют. Поэтому обнаруженного GitHub Actions push-trigger рынка нет. **Это не гарантия отсутствия внешних webhooks/GitHub Apps/deployment hooks**, их настройки этой read-only проверкой не установлены. Перед docs push повторить head/tree/workflows; при новых workflow проверить все push/path/branch triggers и вызываемые действия. `[skip ci]` в message можно использовать как дополнительную осторожность, но не как гарантию и не вместо этой проверки.

Публикация этого проекта не равна согласованию содержимого/следующей стадии. Разрешение на push одноразовое; предыдущие approvals не переиспользовать. До нового commit URL документ считать локальным проектом. Требование сохранять всю рабочую документацию в GitHub выполняется через предложенный docs-only commit после разрешения; сейчас публикация не выполнена.
