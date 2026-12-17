# WAVE — повторный аудит PR15, 17.12.2026

## Ранний checkpoint: проверенные факты

- PR https://github.com/Vladimir7193/WAVE/pull/15 открыт, draft, не слит.
- Head: `909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a`, ветка `improve/scanner-correctness-2026-12-17`.
- Base `main`: `c85efc59a2de44f519701caa2c841d24282dc3ef`.
- Сравнение `148cdd924d0b6002ec2045bf97f802c78f5db63f...909c3bd` показывает ровно один docs-only коммит: изменён HANDOFF-RU.md, добавлен HISTORY-LOADING-WIP-RU.md; production/test изменений нет.
- В GitHub check runs для head: 0. Это отсутствие проверок, а не зелёный CI.
- Прочитаны HANDOFF-RU.md и HISTORY-LOADING-WIP-RU.md с закреплённого SHA. Документация явно говорит: cold1000 ещё не исправлен. Старые 39/39 и 6/6 — предыдущий аудит, не проверка исправления.

## Текущий scope

Менеджер подтвердил аудит. Сейчас — проверка кода и план изменений/валидации. До одобрения плана не менять production-код/тесты. Не менять геометрию, Фибо/RR и семантику риска под видом загрузки истории. Не merge. Не отправлять Telegram, не торговать, не использовать credentials прокси. Correspondence стратегии Андреева не подтверждена.

## Продолжение

Аудит завершён на стадии плана. Исходники и штатные тесты не менялись. Подготовлен разрешённый docs-only GitHub checkpoint; merge не выполняется.

## Свежая проверка на 909c3bd

33 скачанных файла сверены с Git blob SHA-1 дерева; SHA-256 — в `evidence/session-audit-2026-12-17/source-manifest.json` при публикации. Среда Node v26.12.1 / npm 11.20.0. Установка lockfile через `npm ci --ignore-scripts --no-audit --no-fund`. Тесты с очищенным окружением, `WORKER_DISABLED=true`, `TG_ENABLED=false` и существующим offline guard: production HTTPS запрещён, внешний fetch запрещён; HTTP smoke только loopback. Это защита проверенных путей, не ОС-песочница. npm registry использован для зависимостей; Bybit/Telegram live не вызывались.

| Проверка этой сессии | Результат |
|---|---|
| Штатный `npm test` | 39/39 |
| `npm run check` | успешно; этот script проверяет server, engine, app, не все файлы проекта |
| Исторические audit diagnostics, повторный запуск | 6/6; cold1000 дефект снова воспроизведён |
| Новые recovery diagnostics | 2 сценария подтверждены, см. ниже |

Логи лежат в `evidence/session-audit-2026-12-17/` при публикации. Успех диагностик, фиксирующих дефект, НЕ означает успешное исправление.

## Шесть приоритетов с привязкой к неизменному исходнику

Все ссылки закреплены на проверенном SHA, не на изменяемой ветке.

### 1. P1: неполная история и отсутствие явного readiness

[`scanner.mjs:22–34`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/scanner.mjs#L22-L34), [`network.mjs:19–33`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/network.mjs#L19-L33), [`engine.mjs:6`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/engine.mjs#L6).

Cold берёт максимум одну страницу 1000, хотя разрешён `maxPatternBars=1500`. Повторена фикстура: full1500 даёт S1 span1250, cold1000 — нет кандидата. **Новая диагностика:** одна свежая закрытая свеча принимается без ошибки; в overview `stale=false,error=null`, хотя `atrReady=false`. Это не ранний ложный ENTRY (ATR-gate его запрещает), но статус свежести не равен готовности/покрытию, пользователь не видит достаточность истории. Простая замена 1000 на1500 недостаточна.

### 2. P1: пустой cold-ответ ломает маршрут повторной попытки

[`scanner.mjs:23–24,33`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/scanner.mjs#L23-L33).

Engine помещается в map до проверки результата. При `bars=[]` sync выбрасывает «Нет закрытых свечей», но оставляет `idx=-1,last=0`. Следующий sync уже не cold: запрашивает `{start:300000,end:300000000}` для5m, то есть январь1970, вместо latest. Три последовательные попытки воспроизведены заглушкой; две последние повторяют один диапазон. Это дефект recovery независимо от размера history-policy; вероятность такого ответа от live API не оценивалась. При публикации теста он должен оставаться диагностикой старого дефекта, не «зелёным fix-тестом».

### 3. P2: исправление только cold-path не исправит сохранённые короткие snapshots

[`scanner.mjs:9–11,15–16`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/scanner.mjs#L9-L16).

Сброс engine зависит от RULESET_VERSION; отдельной loader-policy/readiness версии нет. Existing snapshots восстанавливаются без подтверждения покрытия. При новом loader старые cold1000 состояния могут продолжать жить. Нужен однократный versioned quiet reload с сохранением журнала/конфигов и отменой устаревших pending, а не reset на каждом рестарте. Это вывод по коду; новая миграция пока не написана и не тестировалась.

### 4. P2: lifecycle не позволяет надёжно считать исходы сетапов

[`engine.mjs:64–89`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/engine.mjs#L64-L89), [`scanner.mjs:17–20`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/scanner.mjs#L17-L20).

Новый кандидат заменяет старый без SUPERSEDED; EARLY15 сбрасывается/истекает без terminal event. Event ID не заменяет stable setupId/tradeId, журнал обрезается до5000. Points кандидата — снимок, но trigger/ATR threshold динамические. Это не само по себе доказательство плохого входа; это блокер корректной статистики и формальной frozen/dynamic спецификации. Работы отдельным этапом после истории.

### 5. P2: дневной риск — на ряд, не портфель и не EARLY15

[`engine.mjs:39,49,77–89`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/engine.mjs#L39-L89), [`scanner.mjs:22`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/scanner.mjs#L22).

Счётчики принадлежат Engine `symbol:tf`; BREAKOUT_15 не списывает риск и не создаёт SL/TP. 6/6 diagnostics снова подтверждают это. Если UI/пользователь понимает dayRiskBudget как лимит всего счёта — это опасное расхождение ожиданий; текущая реализация явно отдельная гипотеза, не портфельная система. Не «чинить» добавлением риска без решения владельца.

### 6. P1 для любых заявлений о качестве: нет критерия истины и реалистичного OOS

[`engine.mjs:14–29,50–55,75–78`](https://github.com/Vladimir7193/WAVE/blob/909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a/waves/src/engine.mjs#L14-L78).

ENTRY — виртуальный marker на close уже полученной закрытой свечи; availableAt/цена следующего доступного исполнения/издержки не моделируются. S1 контримпульс, S2 простой ABC, EARLY15 отдельная гипотеза: общий процент «точности» смешивает разные задачи. Конкретный урок/таймкод Андреева и формальная спецификация не получены. STRATEGY-SOURCES-RU.md прочитан как прежний отчёт; его видео/визуальные якоря заново не проверялись. Нового публичного исследования в этой сессии не было. Соответствие стратегии, снижение ложных входов и прибыльность не установлены.

## План для одобрения — следующий diff только про историю

1. **Зафиксировать finite-coverage контракт.** История загружается до заданного seed начала по конфигу/TF, replay оттуда тихий; readiness означает выполнение этого конечного контракта, не совпадение с бесконечной историей. Учесть ATR seed, left/right, pattern span, candidate expiry, trade timeout и close-date дневного бюджета. Предварительную сумму из WIP не объявлять математически достаточной: Wilder ATR имеет бесконечную память, а цепочки активных идей/подавленных кандидатов зависят от начала. Предложить владельцу консервативный bounded seed и явно показывать его в health/export. Для новой короткой истории до отдельной политики — fail closed (`insufficient-history`), не тихое признание ready.
2. **Транзакционный bounded backward helper.** Получить latest с as-of первой страницы, идти `end=earliest-1`, page size<=1000, страницы сортировать/сливать, cross-page идентичные дубли схлопывать, конфликт/невалидность/gap отвергать. Фильтровать закрытость по фиксированному as-of и +2с. Доказать progress, ограничить pages/bar count/время, понятные причины ошибки. После rate limit подчиняться существующей паузе; retry/backoff не скачивает весь universe в тесном цикле.
3. **Публиковать только проверенный прогрев.** До полной загрузки/валидации держать Engine локальным, не в map ready. Replay в новый Engine; на всём cold пути не record/outbox. Пустой/короткий ответ, stale newest, ошибка страницы2, gap или cap не оставляют обычный noncold Engine. Следующая retry снова начинает с latest. Развести health `loading/ready/insufficient/error`, required/received/first/last/asOf/policyVersion и свежесть отдельно. Forward catchup не должен обходить readiness ранним return.
4. **Миграция snapshots.** Отдельная версия loader policy; старые/неподтверждённые snapshots тихо reload один раз, журнал/configHistory сохранить, pending старого engine отменить с причиной. Same-version подтверждённый snapshot не грузить заново при каждом старте; configure пересчитывает глубину. Backup `state.json`/`.env` вне репо; rollback — старый код вместе с backup state. Не менять RULESET/геометрию молча.
5. **Сначала красные targeted regression, затем implementation и зелёная проверка.** Long-span fixture full1500 vs загруженный cold; empty-first→retry latest→recovery; short/open-only/empty; overlaps/duplicates/conflicts/gaps; descending page boundaries ATR/pivot; changing serverTime и фиксированный as-of; repeated/no-progress/cap/timeout/429/page2 failure; quiet replay без events/outbox; migration/restart/configure/pending cancel. Полный 39-test suite + diagnostics + syntax всех затронутых модулей. Историческую фикстуру cold1000 не переписывать молча — новый фикс-тест и отдельный отчёт.
6. **Независимая проверка diff и docs checkpoint.** Сверить неизменность geometry/Fibo/RR/ATR formula/риска/EARLY15, source SHA и команды/логи. До исправления проверить актуальный head повторно. Не merge. Только после отдельного разрешения и внешнего review публиковать код; docs checkpoint можно публиковать сейчас при наличии permission.

После этого, отдельными решениями: спецификация источника и lifecycle → causal append-only журнал → frozen train/validation/test с as-of universe, данными/хешами, availableAt, комиссиями/спредом/slippage и неоднозначными OHLC-выходами → сравнение ограниченных гипотез на net expectancy/drawdown/stability. Не добавлять RSI/EMA/volume-фильтры и не подгонять Фибо до этой проверки.

## Что не проверено / ограничения

- Baseline28 этой сессией не перезапускался: повторены только текущие39 и прежние6 diagnostics.
- Live API semantics/лимиты/короткие листинги, Telegram, Windows/BAT, Node22/24 и визуальный E2E не проверялись.
- Нет реального OHLCV датасета, PnL/OOS, полной формальной проверки coverage bound, миграции или исправленного loader.
- Credentials не использовались; нет торговли и внешних уведомлений. Ошибка recovery найдена синтетической заглушкой, не live инцидентом.

## Повторение

Из checkout `909c3bd` с опубликованным evidence directory:

```sh
cd waves
env -i PATH="$PATH" HOME=/tmp npm ci --ignore-scripts --no-audit --no-fund
env -i PATH="$PATH" HOME=/tmp WORKER_DISABLED=true TG_ENABLED=false \
  NODE_OPTIONS="--require=$PWD/../evidence/offline-audit-2026-12-17/offline-guard.cjs" npm test
env -i PATH="$PATH" HOME=/tmp npm run check
cd ..
env -i PATH="$PATH" HOME=/tmp WORKER_DISABLED=true TG_ENABLED=false \
  NODE_OPTIONS="--require=$PWD/evidence/offline-audit-2026-12-17/offline-guard.cjs" \
  node --test evidence/offline-audit-2026-12-17/audit.test.mjs
env -i PATH="$PATH" HOME=/tmp WORKER_DISABLED=true TG_ENABLED=false \
  NODE_OPTIONS="--require=$PWD/evidence/offline-audit-2026-12-17/offline-guard.cjs" \
  node --input-type=module -e "$(sed 's@../../waves/src/scanner.mjs@./waves/src/scanner.mjs@' evidence/session-audit-2026-12-17/recovery-diagnostics.source.txt)"
```
