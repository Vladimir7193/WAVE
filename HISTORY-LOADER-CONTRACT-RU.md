# История: выбранный конечный контракт, этап реализации

Владелец17.12.2026 разрешил исправление. База `d732e3a6f063446b442fb0279b123e761053b6b9`. Этот ранний checkpoint фиксирует контракт, **не готовое исправление**.

Для каждого symbol:tf требуется N=`atrLen+left+right+maxPatternBars+expireBars+tradeTimeout+ceil(1440/tf)` непрерывных закрытых свечей до последней доступной на first-page serverTime, с задержкой close+2с. Это определение конечной reset-seed политики, НЕ доказанная достаточная граница для совпадения со всей историей. Начальное состояние Engine пустое; ATR seed и весь replay от начала окна тихие. Никакая конечная сумма не устраняет бесконечную память Wilder ATR/зависимость активных идей от старта. Успех называется `ready-limited`, `fullHistoryEquivalent=false`; показываются seed, required/received, asOf и версия policy. Геометрия, ATR formula и остальные торговые правила не меняются.

Short listing/пусто/open-only/пропуск/конфликт/устаревший latest/page failure/нет progress/cap: not-ready, не публиковать engine/events/outbox. Не считать короткую страницу доказательством начала листинга: попытки продолжаются до N/пустого ответа/cap. Повторная попытка после backoff опять latest, не forward от last=0.

Backward loader: <=1000 на страницу, fixed first as-of, end=earliest-1, сортировка/идентичный dedupe/конфликт reject, continuity, bounded pages/bars/wall time. Replay только после полной проверки. Старые snapshots без версии/coverage должны пройти quiet reload; перед миграцией сохранить отдельный state backup вне GitHub, pending старой истории отменить. Same-version verified state не reset на каждом рестарте. Смена config пересчитывает N.

При нехватке бюджета будет сохранён законченный безопасный подэтап с явным WIP; до новых прогонов/независимого review исправление не считается завершённым. Никакого live/Telegram/credentials/merge.


## Реализация history loader — ожидает независимого review

17.12.2026 после явного OK владельца реализован finite-seed-v1 по [HISTORY-LOADER-CONTRACT-RU.md](HISTORY-LOADER-CONTRACT-RU.md). Статус ready-limited означает только конечный reset-seed контракт, fullHistoryEquivalent=false. Короткая история fail closed. Добавлены backward pagination/fixed asOf/dedupe/continuity/progress/12-page cap/180s loader wait; atomic quiet warmup,60s retry latest; backup старого state и versioned snapshot reload/pending cancellation; metadata export/UI. Engine geometry/ATR formula/Fibo/RR/risk/EARLY15 не менялись, engine.mjs побайтово прежний.

Свежие offline результаты:58/58 npm test, syntax server/src/public app/test успешно,5/5 прежних причинных/lifecycle диагностик. Историческая6-я диагностика ожидает cold1000 дефект и больше не применима: старый файл не переписан; новый long1250 pagination regression проходит. Логи [evidence/history-fix-2026-12-17/](evidence/history-fix-2026-12-17/). Два прежних system fixtures обновлены под строгий coverage/OHLCV контракт, не удалены.

Backup: до загрузки остановить старый процесс, отдельно сохранить state.json и.env вне репо. Автомиграция до изменения state дополнительно пишет data/state.before-history-v1.json (0600, не перезаписывает существующий). При ошибке backup запуск fail closed. Откат: старый код + соответствующий backup state; не один код. Новый verified same-policy snapshot перезапускается без cold reload.

Ограничения: конечный seed не равен всей истории, live API/Telegram/Windows/Node22/24 не проверены. Promise.race ограничивает ожидание loader, но не отменяет уже начатый HTTP/queued request; его поздний результат не публикует engine. Независимый review ещё не завершён; не объявлять production-ready/точность/прибыльность. Геометрия не исправлялась, merge запрещён.


## Финальный checkpoint — независимый offline review завершён

Проверена реализация `adb30fa235f848abf9d4771f87924310594ca2ce`: no blocking findings, подтверждённых P1/P2 не найдено. Независимо58/58, check/src syntax; adapter edge cases inclusive end/open first-page/close+1999,+2000,+2001/short first-page continuation прошли. [REVIEW-RU.md](evidence/independent-history-review/REVIEW-RU.md), рядом команды/логи/скрипт/SHA256.

**Offline-only:** live Bybit/Telegram/credentials/торговли не было. `fullHistoryEquivalent=false`; статус ready-limited не гарантирует полноту сетапов/прибыльность/соответствие стратегии. Произвольные повреждения snapshots и crash-injection не исследованы. PR15 остаётся open/draft, merge не выполняется. Следующая сессия начинает с этого checkpoint и отдельного решения владельца; не повторять старое незавершённое исправление из исторических секций.
