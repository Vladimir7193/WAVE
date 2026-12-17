# WAVE PR15: независимая проверка тестов и пути загрузки истории

17.12.2026. Проверяемая предоставленная копия: `snapshot-38c6bdf/`, заявленный HEAD `38c6bdf7d2e88547355e9183603bcb8921c3412e`. Это локальная независимая проверка snapshot, не повторная проверка актуального HEAD через GitHub. Исходники snapshot не изменялись; source/copy SHA256 совпали для 18 файлов source/test/server/package/public. GitHub writes, merge, live Bybit/Telegram, секреты и реальные proxy не использовались.

## Результат

- **58/58 штатных тестов подтверждены заново**, 0 fail/skip/cancel, на Node **v26.12.1**, npm **11.20.0**, Linux x86_64.
- `npm run check` и `node --check` всех `src/*.mjs`, `test/*.mjs` прошли.
- Отдельные **6/6 дополнительных диагностик** прошли. Пять проверяют ожидаемую корректность, шестая намеренно подтверждает ограничение валидации повреждённого snapshot; её зелёный статус не означает исправление этого ограничения.
- **Новых блокирующих дефектов или подтверждённых P1/P2 в обычном history-loading пути не обнаружено.** Это не заключение о торговой стратегии, прибыли, production/live готовности или полноте штатных тестов.

## Что проверено по коду

Прочитаны `waves/src/history.mjs`, `network.mjs`, `scanner.mjs`, restore/persist в `engine.mjs` и `store.mjs`, запуск/HTTP/Telegram scheduling в `server.mjs`; все пять штатных test-файлов, `HISTORY-LOADING-WIP-RU.md`, `HISTORY-LOADER-CONTRACT-RU.md` и предыдущий независимый review.

1. Cold path собирает все страницы до публикации Engine: `scanner.mjs:30–33`. Replay тихий, без `record()`; ошибка не оставляет частично прогретый engine.
2. `history.mjs:11–24`: fixed first-page asOf, нормализация/закрытость, общий timeout, <=1000 входных свечей на страницу, конфликтующие дубли, progress/continuity/latest и точное finite N. 12 страниц/180с ограничивают ожидание загрузчика; они не доказывают эквивалентность бесконечной истории.
3. `scanner.mjs:29,33`: 60с backoff и повтор cold от latest. Legacy/missing coverage reset и pending cancellation присутствуют; same-policy ready state после нормального forward append сохраняется/восстанавливается без reset.
4. `network.mjs:19,21–33`: Bybit adapter нормализует по first asOf, сортирует/дедуплицирует и применяет close+2с. Проверено через реальный класс Bybit со stub `get()`, а не только прямой mock готовых bars.
5. `HISTORY-LOADING-WIP-RU.md` явно маркирует прежние checkpoint-секции историческими. Старые фразы «не исправлено» и старые failed diagnostics нельзя переносить на этот HEAD. Текущий тест `long1250 ... old cold1000 regression` прошёл в свежем штатном прогоне. Старые diagnostic-файлы с ожиданием cold1000 дефекта не перезаписывались и не объявляются свежими падениями.

## Остаточное ограничение: содержательная целостность same-policy snapshot (низкий приоритет hardening)

**Места:** `waves/src/scanner.mjs:6,15–16`, `waves/src/engine.mjs:39`, `waves/src/store.mjs:3`.

`covered()` проверяет policy/coverage и минимум idx/last, но не согласованность сериализованного engine с этим coverage. Engine принимает state через `Object.assign`, а store в основном проверяет JSON и верхнеуровневую оболочку. Если в корректном ready snapshot оставить idx/last/coverage, но заменить `bars=[]`, `atr=null`, `trCount=0`, новый Scanner всё равно публикует engine и оставляет `ready-limited`. Это воспроизведено шестой независимой диагностикой.

**Квалификация:** нужен parseable, но внутренне повреждённый/вручную изменённый state. Не обнаружен обычный штатный путь, который создаёт такую комбинацию; это **не доказанная регрессия loader, не P1/P2 и не блокер текущего ограниченного исправления**. Предыдущий review прямо исключал произвольные повреждения snapshots. Тем не менее readiness не является проверкой содержательной целостности state. Будущая отдельная задача: schema/invariant validation сериализованного engine, при несогласованности backup + quiet reload + отмена pending согласно политике. Не менять ATR/торговые правила ради этой проверки.

## Дополнительные свежие сценарии

- Реальный Bybit adapter со stub raw API: inclusive `end`, descending raw list, open candle первой страницы, увеличивающийся serverTime последующих ответов, fixed asOf и точное N — прошёл.
- close+1999/2000/2001мс — соответственно exclude/include/include.
- Время второй страницы ниже первого asOf и неправильный tf — reject.
- Поздний ответ page promise после общего timeout не превращает уже отклонённую загрузку в успех.
- Обычный forward append после ready, затем persist/restart — engine полностью совпадает и исходный history seed сохранён.
- Описанное повреждение same-policy JSON snapshot воспроизведено отдельно, без изменения snapshot проекта.

Штатные negative-тесты также прошли: short/empty/page2 failure/repeated page/gap/conflict/malformed/stale/open-only/page cap/timeout, atomic publication, migration, max-config 15m, long1250, restart/configure. Штатный test suite не равен полному доказательству причинности/журнала/стратегии: сигнальные и статистические замечания рассматриваются отдельно основным аудитом.

## Безопасность и воспроизведение

Тесты запускались в `/tmp/wave-independent/waves`, не в исходном snapshot. До исполнения прочитаны package/scripts/tests; package содержит только `start`, `test: node --test`, `check`, зависимости двух proxy agents с 8 locked transitive packages. Сначала `npm ci --ignore-scripts --offline --no-audit --no-fund` не прошёл из-за отсутствующего cache. Только установка была повторена с доступом к npm registry: `npm ci --ignore-scripts --no-audit --no-fund`; установлено 8 packages. Никакие package lifecycle scripts не выполнялись.

Перед **всеми тестами** установлен `NODE_OPTIONS=--require=.../offline-guard.cjs`: запрет внешних соединений через Node net/TLS/DNS/fetch; разрешён только loopback. Guard наследуется worker-процессами node:test и дочерним server в HTTP smoke; тот запускается с WORKER_DISABLED=true/TG_ENABLED=false. Это программный guard проверенных Node-каналов, **не системная network namespace/firewall изоляция** и не обещание sandbox для произвольного вредоносного native-кода. Прочитанные тесты такого кода/обходов не содержат.

Повторяемая последовательность — `evidence/audit-2026-12-17/independent/reproduce.sh`; переменная `WAVE_ROOT` должна указывать только на изолированную копию waves. Исторические diagnostics в автоматический test discovery этой копии не включались.

## Доказательства

Каталог: `evidence/audit-2026-12-17/independent/`:

- `tests.txt` — свежие 58/58;
- `syntax.txt`, `environment.txt`;
- `npm-ci.txt` — ожидаемый offline-cache miss; `npm-ci-online-fallback.txt` — успешная безопасная установка;
- `independent-diagnostics.mjs`, `diagnostics.txt` — 6 дополнительных сценариев и результаты;
- `offline-guard.cjs`, `guard-self-check.txt`, `reproduce.sh`;
- `source-manifest.json` — 18 SHA256 и равенство snapshot/исполнявшейся копии.

Ограничения: проверено только на установленном Node26/Linux; Node22/24, Windows, live semantics/latency/rate limits Bybit, Telegram delivery, crash/power-loss и реальный proxy не проверялись. Promise.race не отменяет underlying HTTP/queued request — это уже явно описанное в текущей документации ограничение, не новая находка. `ready-limited`/`fullHistoryEquivalent=false` не являются гарантией отсутствия пропущенных сетапов или соответствия авторской стратегии.
