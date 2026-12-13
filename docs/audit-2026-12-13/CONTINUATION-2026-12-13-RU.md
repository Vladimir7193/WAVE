# WAVE: следующий инженерный checkpoint — funding/cost contract

**13.12.2026. Только офлайн-контракт и синтетические тесты. Ни market replay, ни генерация сигналов, ни результат качества/доходности не выполнялись. Scanner, ZIP, main и PR #1 не изменены. PR #2 — WIP, НЕ MERGE.**

## Точка продолжения и выполненный шаг

Прочитаны по указанию Владимира, строго в порядке: DECISIONS.md → DATASET-REPORT.md → DATA-PROTOCOL.md из `7a8ada38c7c6c9a9bb46626336b013b5a26b5c09`. Датасет уже загружен и проверен на предыдущем этапе; повторного аудита/загрузки истории нет. Полные CSV/raw не требовались и не читались. Все расчёты ниже в тестах — искусственные числа.

Предыдущий `research/src/replay.mjs` в `8ace9544ba17b616d08a735a55649bc9f2904392` уже имеет delayed-open/TP1/SL/250, но считает funding постоянной pro-rata ставкой и выдаёт числовой `netPnL`. Это **не подходит** для согласованной оценки исторического perpetual. Не следует заново создавать второй harness или принимать старый summary за готовый отчёт.

В `audit/2026-12-13/scripts/settlement-accounting.mjs` добавлен небольшой независимый модуль для будущего адаптера, без импортов Engine/сервера/сети:

- Неизменяемые согласованные **гипотетические** low/base/stress: fee 0.04/0.06/0.10% за сторону, adverse slippage 0.01/0.03/0.05% за сторону. Base — основной сценарий, не установленный тариф Bybit.
- `adverseFill` применяет slippage ровно один раз к сырой цене входа/выхода, зеркально для long/short. Исторические tick/qty/min-notional/ликвидность не выдумываются. Это не утверждение о реальном исполнении.
- `settlementFunding` суммирует `direction × quantity × settlementMark × historicalRate`; положительное — расход, отрицательное — получение. **Нет** constant/pro-rata fallback. Календарь settlement передаётся явно, без вшитого предположения 8h.
- Вход: точное время моделируемого open; выход: `[earliest, latest]`, например весь интервал OHLC exit-бара, если точный момент неизвестен. Settlement строго после entry и строго до earliest exit включён. Равенство entry или попадание в возможное окно выхода (включая границы) даёт optional exposure: min/max из 0 и суммы. Это консервативная чувствительность, **не одобренная биржевая очередность**.
- Отсутствующая ожидаемая ставка/mark или недостаточное покрытие календаря → `INCOMPLETE`, диапазон `null`, никогда не 0. Календарь и полноту обязан независимо подтвердить caller (`CALLER_VERIFIED`); функция не может обнаружить событие, которое caller вообще не внёс в expected calendar. Неправильные числа/дубликаты/неявный valuation/overflow отклоняются.
- Mark обязательно помечен `SAMPLED_5M_OPEN` либо `EXACT_SETTLEMENT_MARK`. Первая метка соответствует доступному датасету и **не доказывает** точную биржевую цену funding. Диапазоны условны на supplied marks: они **не являются границами фактически уплаченного funding**. Вторая метка поддерживается контрактом, но существующий датасет не объявляется exact.
- `accountFilledTrade` принимает уже slipped entry/exit fills, не добавляет slippage повторно; fee = `quantity × (entryFill + exitFill) × feePerSide`, т.е. exit fee на реальном модельном exit notional. Возвращает `pnlAfterFeesBeforeFunding` и условный sensitivity range при полных inputs. Funding direction/quantity обязаны совпадать; timing basis сохраняется. Caller обязан использовать funding именно этой сделки, включая времена, а не переиспользовать чужой расчёт.
- **`actualFunding`, `netPnL`, `netWin` = null; `fullyCostedNetEligible=false` даже при одинаковых концах sensitivity range или exact-mark label.** Данный шаг не снимает policy gate. Числа синтетических тестов не являются рыночным PnL.

## Тесты / воспроизведение

Node.js v26.12.1; сторонних зависимостей нет:

```sh
node --test audit/2026-12-13/scripts/settlement-accounting.test.mjs
node --check audit/2026-12-13/scripts/settlement-accounting.mjs
node --check audit/2026-12-13/scripts/settlement-accounting.test.mjs
```

20/20 PASS, оба syntax checks PASS. Лог: `audit/2026-12-13/evidence/settlement-accounting-tests.txt`; среда/команды/SHA-256: `settlement-accounting-manifest.json` в той же папке.

Покрыты: знаки long/short/negative/zero funding, settlement mark вместо entry notional, обе стороны slippage, три сценария и приблизительная цена round trip, actual-exit-notional fee, entry equality, весь exit-window/его границы, отрицательные optional amounts, не-8h календарь, missing record/mark/coverage, явный пустой подтверждённый календарь, invalid/duplicate/nonfinite/overflow, неизменность input/порядок records, mismatch размера/направления. Перебор всех optional exposure сочетаний в 18 комбинациях direction/rates независимо подтверждает крайние значения диапазона.

Арифметика модуля — finite IEEE-754 Number, не точный decimal exchange ledger; нормализованные исходные decimal-строки не заменяются и не округляются этим шагом.

Это не интеграционные тесты старого harness и не проверка рыночной эффективности. Baseline/research audit suites повторно не запускались: их код не менялся.

## Следующая сессия: точный порядок

1. Начать с DECISIONS → DATASET-REPORT → DATA-PROTOCOL → этого checkpoint. Не загружать историю и не повторять аудит. Проверить актуальный head PR #2 (`audit/revalidation-2026-12-13`); baseline/main остаётся reference. Не merge.
2. До replay согласовать **явную исследовательскую policy**: можно ли использовать sampled mark-open как приближение с обязательной маркировкой и exposure sensitivity; как представлять funding/PnL range и неопределённый netWin. Не выдавать это за точное фактическое списание. Точные funding valuation и внутрибара ordering из 5m OHLC восстановить нельзя. Подтвердить предложенные split/purge/embargo/regime детали DATA-PROTOCOL, не называть их уже утверждёнными.
3. Интеграция пока НЕ сделана: отдельный адаптер существующего pinned PR #1 harness должен заменить constant funding, пропустить новый typed accounting result в новый summary (не старый `summarize`, который ожидает число), сохранить те же causal Engine events/defaults/F2T. Перед включением — синтетические integration tests delayed-open/fill-index250/SL+TP/gap/censoring; отсутствие fees/funding не превращать в 0, PnL-победа только по допустимому net. Никакого round-to-current-filter как исторического факта.
4. Использовать уже сохранённый архив датасета по manifest/SHA256SUMS и получить доступ у координатора, если отсутствует локальная копия. Не скачивать рынок заново. Сначала implementation tests и проверка согласований/бюджета; затем отдельно ограниченный train-only replay. Final holdout не открывать для настройки, QT=4 не оптимизировать.
5. После каждого малого шага — commit в существующую ветку PR #2 с checkpoint. Нет оснований менять торговые правила до корректной общей оценки B/F2T. Не заявлять улучшение качества без результатов.

## Не сделано / границы

Не изменены торговые правила, HTML/Engine, F2T/порог 4, delayed entry, размер/выход, baseline defaults. Не запущены сервер/Telegram/API/market replay. Не рассмотрены новые видео Андреева; приписывать F2T≤4 его подтверждённой стратегии по-прежнему нельзя. Нет market results, MAE/MFE, CI, портфельной DD, split/regime реализации или полномасштабного report. Шаг устраняет часть инженерной неопределённости перед достоверным сравнением, но **не доказывает улучшение сигналов**.
