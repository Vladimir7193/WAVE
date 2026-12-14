# WAVE — продолжение frozen сравнения: решение до загрузки/запуска

14.12.2026. **ACCEPTED 2026-12-14T05:33:01Z (evt_cxd382jfkk21cb3a4pq2), см. ACCEPTANCE.md. TRAIN/validation/final NOT RUN.**

## Текущая цель и выполненное
Пользователь уточнил цель: продолжить frozen-сравнение и проверить улучшение качества, не отдельный fresh smoke. Разрешение скачивать свечи уже дано; повторное разрешение на само скачивание не требуется. Нужна явная фиксация замены утраченного dataset/hash gate, а не подмена эксперимента свежими свечами. Улучшение заранее не обещается; TRAIN сам по себе не доказывает OOS superiority. D остаётся отдельным решением.

Скачан и прочитан baseline code ZIP из B0 c85efc59a2de44f519701caa2c841d24282dc3ef; Engine SHA256 подтверждён: 6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5. Прочитаны pinned PR8 Engine/Scanner/network/store; code/source сохранён. В известном полном PR8 tree и baseline ZIP candle dataset отсутствует. Старый manifest/report не заменяет байты. Никаких свечей, scanner, tests, adapter или TRAIN не запускалось. Fresh smoke остановлен; PR9 — только документационный checkpoint.

## Исходный контракт
- B0 и PR7/8 версии остаются pinned; полный frozen protocol в PR8 ede87b4b5ef0bab81981f867c4beded1e0bfd8f0.
- Источник Bybit V5 mainnet https://api.bybit.com, category=linear, BTCUSDT USDT perpetual.
- Исходный полный архив [2025-11-01T00:00Z,2026-12-01T00:00Z): trade5m и mark5m по113760 строк, derived15m37920; funding1185 по прежнему отчёту.
- Исходные SHA256 compressed компонентов: trade5m d2c94305f06c3fe994667af1f59a023522df18252f386ac29bb491275a9bc329; derived15m 45e333c1bf20200ab5b27611897af3757cefed0b024fc8b042352739d80f2941; mark5m bf145d97265ded440f9cff03a17eac4bc6e8c305c00a8782ccdc95ccf135dcca; funding dfd5cb375b21260d5075a4f90e831dcad9e5cf6713c4f1a1b5292290fd72ae34. Ни один не проверен на утраченном архиве.
- Warmup [2025-11-01,2025-12-01), TRAIN [2025-12-01,2026-07-08); evaluation signalClose <2026-07-07T03:00Z; Engine/evaluator barOpen <2026-07-08T00:00Z. Validation [2026-07-08,2026-09-19), final [2026-09-19,2026-12-01) закрыты.

## Рекомендуемый минимальный amendment
Принять **новый, отдельно идентифицированный TRAIN-only dataset**, не утверждать точное восстановление старого. Заменяется только требование совпадения с compressed SHA старого полного архива: gate нового dataset — pinned raw+normalized provenance, воспроизводимая нормализация, новые SHA256, полный структурный контроль и независимая перепроверка. Исторические expected hashes сохраняются для аудита, не перезаписываются.

Скачать только [2025-11-01T00:00Z,2026-07-08T00:00Z), без нового OOS: trade5m71712, mark5m71712, derived15m23904 (8640/63072 warmup/TRAIN5m). Последняя5m open2026-07-07T23:55Z; funding settlement timestamps строго внутри окна, с проверкой покрытия всех нужных экспозиций. При прежней8h сетке ожидается747, но это диагностическое ожидание, не доказательство неизменного исторического расписания. Исключить/не сохранять ответы с OOS ценами: фиксированные start/end каждой страницы, end не позднее cutoff−1ms, отклонять out-of-window rows. Без запроса текущих tickers/universe; instrument snapshot при необходимости — явно retrieval-time, не исторический фильтр.

Почему не весь исходный период: для разрешённых A–C достаточно warmup+TRAIN; полный redownload снова получает запрещённые OOS данные без нужды. Строгий cutoff сохраняет data minimization и guards. Это намеренное изменение acquisition scope/hash gate, требующее явного принятия, не переименование полного старого архива. Полные old hashes для subset неприменимы; raw server-time и gzip packaging могут отличаться даже при одинаковых исторических строках. Сравнить каноническое содержимое со старым сейчас невозможно — исходных байт нет. Любая пересмотренная история становится свойством нового dataset и ограничением выводов.

Все остальные frozen guards БЕЗ изменений: causal closed5m/derived15m, continuous state, S1/S2 priority, EARLY15 alert-only, шесть variants, costs/delay/funding uncertainty, synthetic parity до market replay, оригинальные SL/TP1/R0, censoring, shadow-only DD. Никакого tuning/новых фильтров/main/merge/Telegram/trading. После bounded TRAIN/report — STOP; validation/final/D не открывать. Для доказательства устойчивого улучшения позже нужен отдельно одобренный OOS этап, без гарантии положительного результата.

## Доступность и блокер
Архивный DATASET-REPORT/manifest при b40452894cb4624fa5c84709f2e635ce8d63b58e документирует успешное получение ВСЕГО исходного периода13.12.2026 без retention truncation. Это свидетельство вчерашней доступности по прежнему отчёту, не сегодняшняя проверка и не гарантия Bybit. В прочитанных источниках нет установленного rolling-history horizon, который исключал бы эти даты; актуальные API retention limits заново не проверялись. Endpoint references: /v5/market/kline (до1000/page), /v5/market/mark-price-kline, /v5/market/funding/history (до200/page, startTime требует endTime). Не путать page size с retention horizon.

Единственная новая API попытка: прямой GET /v5/market/time14.12.2026 05:29:14GMT → HTTP403 CloudFront, тело `The Amazon CloudFront distribution is configured to block access from your country`. Это лишь факт отказа данной sandbox-среде, не вывод о правовом статусе пользователя. После уточнения координатора выполнен ОДИН bounded time probe через явно предоставленный пользователем proxy: HTTP200, retCode0, serverTime1797226276242. Значения proxy прочитаны программно из user event только в память; не выводились в команды/env/logs/docs. Это подтверждает только работоспособность time endpoint, НЕ наличие исторических candles/marks/funding. Credentials не сохранялись. Direct403 exact body/headers и SHA256 рядом в evidence; proxy probe сохраняет только разрешённые public response fields.

## Точный next step
1. Зафиксировать принятие/отклонение предложенного нового TRAIN-only provenance/hash gate; само разрешение скачать уже есть.
2. После принятия amendment минимально проверить доступность начала/конца разрешённого TRAIN-only периода через пользовательский proxy (time endpoint работает); никаких гарантий полной historical coverage до её проверки. Proxy credentials исключительно transient memory из исходного user event, без env/process args/logs/docs. При новом access отказе остановиться и сообщить, без ротации endpoint/proxy.
3. После gate и доступных bytes: completeness/hash/raw↔normalized/15m/funding checks, fail-closed. Далее минимальный adapter+synthetic fixtures и шесть bounded TRAIN variants; report и STOP. Не обещать, что оставшийся бюджет покроет весь этап: новый общий потолок400 credits, целевой stop300–320 с резервом80, checkpoint заранее.

Источники: PR8 frozen protocol; при b40452894cb4624fa5c84709f2e635ce8d63b58e `docs/audit-2026-12-13/{DATA-PROTOCOL.md,DATASET-REPORT.md}`, `audit/2026-12-13/dataset/manifest.json`. External docs/market-data проверки не выполнялись; после403 разрешён и выполнен только один proxy time probe.
