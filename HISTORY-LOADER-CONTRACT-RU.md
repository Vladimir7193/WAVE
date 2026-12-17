# История: выбранный конечный контракт, этап реализации

Владелец17.12.2026 разрешил исправление. База `d732e3a6f063446b442fb0279b123e761053b6b9`. Этот ранний checkpoint фиксирует контракт, **не готовое исправление**.

Для каждого symbol:tf требуется N=`atrLen+left+right+maxPatternBars+expireBars+tradeTimeout+ceil(1440/tf)` непрерывных закрытых свечей до последней доступной на first-page serverTime, с задержкой close+2с. Это определение конечной reset-seed политики, НЕ доказанная достаточная граница для совпадения со всей историей. Начальное состояние Engine пустое; ATR seed и весь replay от начала окна тихие. Никакая конечная сумма не устраняет бесконечную память Wilder ATR/зависимость активных идей от старта. Успех называется `ready-limited`, `fullHistoryEquivalent=false`; показываются seed, required/received, asOf и версия policy. Геометрия, ATR formula и остальные торговые правила не меняются.

Short listing/пусто/open-only/пропуск/конфликт/устаревший latest/page failure/нет progress/cap: not-ready, не публиковать engine/events/outbox. Не считать короткую страницу доказательством начала листинга: попытки продолжаются до N/пустого ответа/cap. Повторная попытка после backoff опять latest, не forward от last=0.

Backward loader: <=1000 на страницу, fixed first as-of, end=earliest-1, сортировка/идентичный dedupe/конфликт reject, continuity, bounded pages/bars/wall time. Replay только после полной проверки. Старые snapshots без версии/coverage должны пройти quiet reload; перед миграцией сохранить отдельный state backup вне GitHub, pending старой истории отменить. Same-version verified state не reset на каждом рестарте. Смена config пересчитывает N.

При нехватке бюджета будет сохранён законченный безопасный подэтап с явным WIP; до новых прогонов/независимого review исправление не считается завершённым. Никакого live/Telegram/credentials/merge.
