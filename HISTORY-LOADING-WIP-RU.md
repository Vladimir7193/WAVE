# WAVE: загрузка истории — незавершённый этап, контрольная точка

## CURRENT STATUS — 17.12.2026

**Реализация уже опубликована:** [adb30fa235f848abf9d4771f87924310594ca2ce](https://github.com/Vladimir7193/WAVE/commit/adb30fa235f848abf9d4771f87924310594ca2ce), PR15 open/draft. finite-seed-v1 loader/readiness/migration и targeted tests реализованы;58/58 tests, syntax и5/5 selected diagnostics прошли. **Независимый offline review завершён: блокирующих замечаний и подтверждённых P1/P2 не найдено.** Самостоятельно58/58, syntax/check и дополнительные adapter edge cases прошли; [отчёт](evidence/independent-history-review/REVIEW-RU.md). Production/live готовность этим не доказана. См. [HISTORY-LOADER-CONTRACT-RU.md](HISTORY-LOADER-CONTRACT-RU.md). Торговый engine не изменён; merge запрещён. Standing push permission предоставлен владельцем.

**Все нижележащие прежние checkpoint-секции исторические:** фразы «не реализовано», «production не менялся», «требуется отдельный approval» описывают соответствующий старый этап и не заменяют этот CURRENT STATUS. Актуализация реализации находится также в конце документа.

---

17.12.2026. Владелец разрешил «Исправь загрузку истории». Исходный HEAD PR #15 повторно проверен: `148cdd924d0b6002ec2045bf97f802c78f5db63f` (open/draft). Это уже сохранённый checkpoint независимого аудита. Production-код, конфигурация торговых правил и тесты после этого HEAD **не изменены**. Исправление не реализовано и не проверено; cold-start дефект остаётся.

Этап остановлен на безопасной документационной точке до приближения к запрошенному владельцем порогу 400 credits. Никаких новых live-запросов к бирже/Telegram, секретов, торговли или merge не было. Проверки 28/28, 39/39 и 6/6 относятся к **предыдущему аудиту**, а не к исправлению.

## Подтверждённый дефект и ссылки

На исходном коде `waves/src/scanner.mjs:23,29` cold start загружает только одну страницу; `waves/src/network.mjs:19` — лимит 1000. `waves/src/engine.mjs:6` допускает `maxPatternBars=1500`. Тест в `evidence/offline-audit-2026-12-17/audit.test.mjs` воспроизводит S1 span1250 на полной1500-барной истории и отсутствие кандидата на cold1000. Полный исторический отчёт — [AUDIT-CONTINUATION-RU.md](AUDIT-CONTINUATION-RU.md); он не заменяется этим планом.

## Ограниченный план реализации для следующего продолжения

### 1. Явно определить warmup/readiness

- Покрытие должно учитывать ATR seed (`atrLen`), левое/правое окно pivot (`left/right`), `maxPatternBars`, жизнь кандидата (`expireBars`), активную идею (`tradeTimeout`), и дневной сброс счётчиков по close-date UTC. Для 5m в сутках288 свечей, для15m96. Логика входа/геометрии при этом не меняется.
- Недостаточно просто заменить1000 на1500: нужен контекст до первого возможного pivot и жизненного цикла идеи, а также отдельная политика короткой истории листинга.
- **Предварительная, ещё не утверждённая и не доказанная граница покрытия:** `atrLen + left + right + maxPatternBars + expireBars + tradeTimeout + ceil(1440/tf) + safety`. Следующий исполнитель обязан проверить её на фактической причинной модели, а не объявить достаточной по этому документу. Допустимые максимальные настройки дают несколько тысяч свечей и требуют нескольких страниц.
- У Wilder ATR бесконечная рекурсивная память; последовательность active/candidate/budget тоже зависит от стартового состояния. Никакое конечное число свечей само по себе не доказывает равенство бесконечной истории. Readiness означает только явно документированный контракт покрытия/прогрева, не «полный backtest» и не гарантированное отсутствие пропущенных сетапов. Не вводить скрытый новый epsilon/ATR-правило под видом исправления загрузки.

### 2. Bounded backward loader, без частичного ready

- Отдельный небольшой loader/helper; первая страница latest, последующие с `end < earliestTimestamp` и ограничением1000. Фиксировать as-of/serverTime первой страницы; не включать новые свечи, появившиеся в ходе backward запроса.
- Сортировать по времени, дедуплицировать идентичные свечи, отвергать конфликтующие дубли/невалидные OHLCV/tf. Не включать незакрытые свечи: сохранить close+2с контракт normalizer.
- Явно проверять уменьшение earliest, отсутствие gaps, page cap и общий лимит количества/времени. Повторённая или пустая страница не должна приводить к бесконечному циклу.
- Сначала собрать и проверить историю; только затем replay в новый Engine по возрастанию времени. Весь replay тихий, без record/outbox. Не публиковать частично прогретый engine как ready при ошибке второй страницы.
- Для пустой/короткой истории, API error, rate-limit, stale newest bar — понятный health/error и fail-closed readiness. Не трактовать одну короткую страницу как доказательство полноценного покрытия. Задать повторную попытку без агрессивного повторного скачивания всего universe.

### 3. Restart/configuration

- Текущие сохранённые engine snapshots могли быть созданы с1000-барами; простое изменение cold-path их не исправляет. Нужна versioned history-loader/readiness migration с сохранением журнала/конфига и тихим reload. Дать backup/rollback инструкцию.
- Не смешивать версию истории с геометрическими правилами без объяснения. Явно привязать экспорт/health к новой loader policy/version; отменить устаревшие pending при вынужденном reload, не рассылать исторические ENTRY.
- `configure()` уже очищает engines; проверить, что новая величина требуемой истории вычисляется по новой config и reload остаётся тихим. Same-version restart готового engine не должен каждый раз заново скачивать историю или дублировать уведомления.
- Уточнить поведение forward catchup/gap recovery: недогруженный/ошибочный ряд нельзя случайно вернуть в ready через существующий ранний return.

### 4. Минимальный набор регрессий до публикации исправления

1. Красный тест старого cold1000 и зелёный fix на длинном паттерне; не менять торговую геометрию для прохождения.
2. Граница страницы пересекает ATR seed и подтверждение pivot; корректные абсолютные idx/confirmedAt и порядок replay.
3. Descending/overlapping pages, одинаковые и конфликтующие дубли, open candle, changing serverTime/as-of.
4. Короткая/пустая история, gap, repeated page/no progress, malformed response, отказ второй страницы, page cap. Не ready, нет событий/outbox, повтор не зацикливается.
5. Старый persisted state → однократный тихий reload; новый state → restart без replay-alerts; configure меняет необходимую глубину и отменяет pending.
6. Полный `npm test`, syntax check и диагностические проверки под offline guard. Старую audit-фикстуру, утверждающую наличие дефекта, не «перекрасить» молча: оставить исторической в старом commit; дать отдельную актуальную fixed-версию теста/отчёта с пояснением.

## Что не делать в этом исправлении

Не менять Фибо, RR, SL/TP, ATR-период/формулу, wave geometry, S1/S2/EARLY15 semantics, portfolio risk, candidate frozen/dynamic policy и статистику доходности. Не выполнять live smoke, Telegram sends и merge. Lifecycle/append-only журнал — отдельный последующий scope.

## Приёмка и независимая проверка

После реализации сравнить diff с `148cdd924d0b6002ec2045bf97f802c78f5db63f`, затем независимому проверяющему передать loader/migration/tests, точные команды и логи, а также source SHA/хеши. До этой проверки не заявлять, что история исправлена, что finite warmup даёт точное равенство полной истории, или что улучшена прибыльность. Следующий GitHub push кода требует отдельного точного approval; этот checkpoint содержит только план и HANDOFF.


## Повторный аудит текущего checkpoint 909c3bd

Продолжение 17.12.2026: проверен PR15 open/draft с head `909c3bdd4f56db75c3bbdce06a2b5af3ffc1d87a`; это docs-only коммит поверх148cdd9. См. [SESSION-AUDIT-2026-12-17-RU.md](SESSION-AUDIT-2026-12-17-RU.md): свежие39/39, syntax,6/6 diagnostics; production и штатные тесты не менялись, cold1000 всё ещё НЕ исправлен. Новые диагностики: пустой cold-ответ оставляет пустой engine, и последующие retry ошибочно идут в forward-диапазон1970; одна свежая свеча выглядит неустаревшей/без ошибки при неготовом ATR, coverage/readiness не выделены.

Следующий ограниченный diff: explicit finite history contract + bounded backward loader с фиксированным as-of + transactional quiet replay/retry + versioned snapshot reload + fail-closed targeted tests. Подробные6 приоритетов, ссылки на код, команды и ограничения — в отчёте. Нужен OK владельца на план перед правками кода. Геометрию/Фибо/RR/ATR formula/риск не менять. Прибыльность и соответствие стратегии не доказаны. Этот checkpoint — документация и audit evidence, не исправление истории и не merge.


## Реализация history loader — ожидает независимого review

17.12.2026 после явного OK владельца реализован finite-seed-v1 по [HISTORY-LOADER-CONTRACT-RU.md](HISTORY-LOADER-CONTRACT-RU.md). Статус ready-limited означает только конечный reset-seed контракт, fullHistoryEquivalent=false. Короткая история fail closed. Добавлены backward pagination/fixed asOf/dedupe/continuity/progress/12-page cap/180s loader wait; atomic quiet warmup,60s retry latest; backup старого state и versioned snapshot reload/pending cancellation; metadata export/UI. Engine geometry/ATR formula/Fibo/RR/risk/EARLY15 не менялись, engine.mjs побайтово прежний.

Свежие offline результаты:58/58 npm test, syntax server/src/public app/test успешно,5/5 прежних причинных/lifecycle диагностик. Историческая6-я диагностика ожидает cold1000 дефект и больше не применима: старый файл не переписан; новый long1250 pagination regression проходит. Логи [evidence/history-fix-2026-12-17/](evidence/history-fix-2026-12-17/). Два прежних system fixtures обновлены под строгий coverage/OHLCV контракт, не удалены.

Backup: до загрузки остановить старый процесс, отдельно сохранить state.json и.env вне репо. Автомиграция до изменения state дополнительно пишет data/state.before-history-v1.json (0600, не перезаписывает существующий). При ошибке backup запуск fail closed. Откат: старый код + соответствующий backup state; не один код. Новый verified same-policy snapshot перезапускается без cold reload.

Ограничения: конечный seed не равен всей истории, live API/Telegram/Windows/Node22/24 не проверены. Promise.race ограничивает ожидание loader, но не отменяет уже начатый HTTP/queued request; его поздний результат не публикует engine. Независимый review ещё не завершён; не объявлять production-ready/точность/прибыльность. Геометрия не исправлялась, merge запрещён.


## Финальный checkpoint — независимый offline review завершён

Проверена реализация `adb30fa235f848abf9d4771f87924310594ca2ce`: no blocking findings, подтверждённых P1/P2 не найдено. Независимо58/58, check/src syntax; adapter edge cases inclusive end/open first-page/close+1999,+2000,+2001/short first-page continuation прошли. [REVIEW-RU.md](evidence/independent-history-review/REVIEW-RU.md), рядом команды/логи/скрипт/SHA256.

**Offline-only:** live Bybit/Telegram/credentials/торговли не было. `fullHistoryEquivalent=false`; статус ready-limited не гарантирует полноту сетапов/прибыльность/соответствие стратегии. Произвольные повреждения snapshots и crash-injection не исследованы. PR15 остаётся open/draft, merge не выполняется. Следующая сессия начинает с этого checkpoint и отдельного решения владельца; не повторять старое незавершённое исправление из исторических секций.
