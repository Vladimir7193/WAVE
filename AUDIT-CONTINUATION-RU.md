# WAVE — независимый offline-аудит продолжения PR #15

Дата: 17.12.2026. Проверенный исходник: [`fb2f3cc5a5bcfa033fc5cd488a7728a59909db22`](https://github.com/Vladimir7193/WAVE/commit/fb2f3cc5a5bcfa033fc5cd488a7728a59909db22). При начале проверки PR #15 оставался open/draft, без reviews; HEAD не сдвинулся относительно HANDOFF. Сравнение correctness выполнено с чистой распаковкой [`4a3c7dec9e6488fa3bada356db6beaecb2b1825e`](https://github.com/Vladimir7193/WAVE/commit/4a3c7dec9e6488fa3bada356db6beaecb2b1825e), не со всем ZIP diff относительно main.

**Итог:** локальные инварианты воспроизводятся; новая критическая lookahead-регрессия на рассмотренном пути не найдена. Это не доказательство отсутствия всех ошибок, прибыльности или соответствия стратегии Андреева. Подтверждено ограничение cold start, способное менять набор кандидатов. Торговые правила и production-код этим аудитом не изменялись.

## Безопасность и воспроизводимость

Сначала просмотрены package.json, lockfile, сервер и все тесты. Установлены только 8 lockfile-зависимостей через `npm ci --ignore-scripts --no-audit --no-fund`; lifecycle-скрипты не выполнялись. Среда: Linux, Node v26.12.1, npm 11.20.0. Переменные окружения очищены через `env -i`, `.env` не создавался. Тесты Bybit/Telegram используют заглушки, HTTP smoke запускает только loopback-сервер с `WORKER_DISABLED=true TG_ENABLED=false`. Дополнительный preload запрещает `https.request/get` и внешний fetch. Это защита рассмотренных путей, не системная изоляция всех возможных сокетов. Реальных запросов к бирже/Telegram, торговли и использования секретов не было. npm registry использован только для установки зависимостей.

17 полученных файлов HEAD сверены с Git blob SHA-1 из дерева API; SHA-256 перечислены в [source-manifest.json](evidence/offline-audit-2026-12-17/source-manifest.json). Исходники baseline получены отдельно; package/lock одинаковы, при прогоне baseline использовано то же установленное дерево зависимостей.

## Независимые результаты

| Проверка | Результат | Свидетельство |
|---|---|---|
| Чистая распаковка, исходный npm test | 28/28, 0 failed | [tests-baseline.txt](evidence/offline-audit-2026-12-17/tests-baseline.txt) |
| HEAD PR #15, npm test | 39/39, 0 failed | [tests-reproduced.txt](evidence/offline-audit-2026-12-17/tests-reproduced.txt) |
| HEAD npm run check | успешно | [syntax.txt](evidence/offline-audit-2026-12-17/syntax.txt) |
| Новые диагностические проверки | 6/6, 0 failed | [diagnostic-tests.txt](evidence/offline-audit-2026-12-17/diagnostic-tests.txt) |

6 диагностик: (1) prefix consistency на 2200 синтетических свечах, confirmedAt не позже текущего close, checkpoint/restart replay; (2) S1 invalidation/expiry раньше ENTRY и budget block; (3) S2 ENTRY — close-marker, без зачёта TP той же свечи; (4) EARLY15 не использует дневной риск S1/S2 и не создаёт SL/TP; (5) воспроизводимый cold-start пропуск длинного паттерна; (6) копия points кандидата не переписывается при замене объекта последнего pivot. Последняя проверка — узкий aliasing-инвариант, не полное доказательство корректности frozen/dynamic lifecycle. Часть lifecycle-сценариев задаёт состояние напрямую, что явно видно в тесте.

Первая версия cold-start фикстуры наблюдала кандидат уже после default expiry; это была ошибка тестового ожидания, не дефект приложения. В окончательной фикстуре задан разрешённый `expireBars=300`; production-код не менялся. Все результаты таблицы — финальные прогоны.

## Приоритетные выводы с местами кода

### P1 — блокер заявления о качестве, не найденная авария: нет проверенной торговой спецификации и OOS

`waves/src/engine.mjs:14–29,64–89`: S1 — контримпульс после пяти pivot-волн, S2 — продолжение после простого ABC, EARLY15 — отдельный пробой 0–1–2. W2/W4 Фибо-диапазоны, вложенная структура и неправильная 3–3–5 не проверяются. Это не автоматически баги: без урока/таймкода и выбранной спецификации нельзя определять, что именно требуется воспроизвести. Ранее собранные источники — в STRATEGY-SOURCES-RU.md; их визуальные якоря этим этапом не перепроверялись.

Нет реального датасета, frozen train/validation/test, комиссий, спреда, slippage и исполнения. `engine.mjs:50,75–78` ставит ENTRY по текущему close после получения закрытой свечи; `52–55` начинает проверку выхода со следующей свечи. Это причинная модель виртуальной идеи, **не исполнение по доступной цене close**. Для оценки требуется отдельная цена входа после availableAt и издержек; нельзя считать её текущий RR/net-PnL реалистичным backtest.

### P2 — подтверждённая функциональная неполнота: cold start не покрывает разрешённую историю

`waves/src/engine.mjs:6` разрешает `maxPatternBars=1500`; `waves/src/network.mjs:19` по умолчанию запрашивает 1000 свечей; `waves/src/scanner.mjs:23,29` делает один cold-запрос и всегда прекращает пагинацию при `cold`.

Новая детерминированная фикстура: `left=2,right=3,atrLen=5,swingATR=0,maxPatternBars=1500,expireBars=300`. На 1500 свечах Engine находит S1 с span 1250; Scanner на последних 1000 свечах делает ровно один запрос и не имеет кандидата. Это пропущенная допустимая структура/зависимость от старта, не доказательство ухудшения прибыли. На default 600-барах этот конкретный длинный паттерн не применим; даже большой конечный прогрев сам по себе не доказывает равенство бесконечной истории ATR/активных идей.

Следующий diff: сначала определить ограниченную спецификацию warmup/readiness, затем bounded backward pagination с dedupe, continuity, safety delay, page cap и диагностикой недостатка истории. На всём cold-прогреве по-прежнему запрещать ретроуведомления. Тестировать длину >1000, page-boundary pivot/ATR, gap/duplicate, короткую историю листинга и restart отдельно.

### P2 — риск ограничен рядом, а EARLY15 не является рискованной сделкой в этой модели

`engine.mjs:39,49,77–78`: dayEntries/dayRiskUsed принадлежат одному Engine; `scanner.mjs:22` ключует Engine как symbol:tf. Это не портфельный лимит. `engine.mjs:83–89` EARLY15 не проверяет budgetOK и не создаёт active/SL/TP. Новая диагностика подтверждает BREAKOUT_15 даже при dayEntries=3/dayRiskUsed=1.5. Это согласуется с отдельной гипотезой, но ошибочно трактовать общий параметр dayRiskBudget как ограничение всех уведомлений или суммарного счёта. Не добавлять риск EARLY15 без его спецификации.

### P2 — lifecycle/журнал недостаточны для статистики сетапов

`engine.mjs:66–69`: новый подходящий кандидат может заменить существующий, без отдельного события superseded; `84–87` EARLY15 очищается/пересоздаётся без событий отмены/истечения. `scanner.mjs:17–18`: есть event id, но нет стабильного setupId/tradeId, журнал обрезается до 5000. Сохранённые points являются снимком, однако линия/ATR-порог меняются по текущему бару (`engine.mjs:72,75`). Поэтому «frozen candidate» нужно определить точнее: снимок геометрии не равен замороженному trigger.

Следующий diff только после выбора frozen/dynamic политики: setupId, явная причина replacement/cancel, связь ENTRY/terminal, диагностическое availableAt, append-only export. Не менять геометрию и условия входа под видом логирования.

### P3 — ограничение покрытия окружений

Node 22/24, Windows/BAT, визуальный browser E2E, live Bybit и реальные Telegram, Pine и историческая статистика не проверялись. Existing HTTP smoke проверяет API/Host/Origin, не визуализацию. По этим тестам нельзя объявлять приложение готовым к реальной торговле.

## Причинность: что действительно проверено

`network.mjs:28` отбрасывает свечу до close+2с; `engine.mjs:59–62` подтверждает pivot только после rightBars и сохраняет confirmedAt; ATR seed допускает pivot лишь при готовом ATR. Prefix/restart диагностика прошла, существующие SL-first/BE-next-bar тесты тоже. Прямого доступа к будущим свечам в рассмотренном engine-path нет. Но это не верификация всех данных провайдера, всех разметок волн и всех комбинаций параметров.

## Команды повторения

Из checkout проверенного HEAD (после добавления этих evidence-файлов); POSIX shell. Не выполнять обычный `npm start` для offline проверки.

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
```

Baseline: отдельный checkout `4a3c7dec9e6488fa3bada356db6beaecb2b1825e`, те же зависимости и `env -i ... NODE_OPTIONS="--require=<абсолютный путь к guard>" npm test` из его `waves/`. Логи содержат точные имена выполненных тестов; время выполнения зависит от среды.

## Предлагаемый следующий небольшой этап

1. Согласовать с владельцем выбранный сценарий/источник, frozen/dynamic, правила входа/отмены и отдельный статус EARLY15.
2. Исправить только прогрев/готовность истории, с targeted tests и ruleset migration review; не подгонять Фибо/RR/фильтры.
3. Отдельно усилить причинный lifecycle-журнал без изменения сигналов.
4. Подготовить воспроизводимый исторический runner и frozen OOS с издержками. Лишь потом сравнивать ограниченное число гипотез по net-expectancy/drawdown/stability, а не по числу зелёных unit-тестов.

Этот checkpoint содержит документацию и диагностические свидетельства; production logic не изменяется, merge не запрашивается.
