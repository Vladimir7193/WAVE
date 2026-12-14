# R2 — контракт duplicate candles: этап 1

2026-12-14. Владимир согласовал **план R2**, но не runtime implementation. Исходная точка: PR13 https://github.com/Vladimir7193/WAVE/pull/13, open draft, docs head `19cd077622eaba58b38d008ede99368c2ea46fff`, base `ff8387a16d355489d1a3e44c64cc2c9770a0c97c`. Последний reviewed runtime commit — `bf2808aa36b451905448cadc821e7a162564ab75`; docs commit runtime не менял.

## Подтверждённая часть плана

* Identical duplicates одного timestamp можно сворачивать в одну свечу.
* При разных OHLC одного timestamp ответ должен быть отклонён целиком с явной ошибкой до передачи свечей Scanner. Нельзя произвольно выбирать first/last/min/max.
* Valid input без конфликтов должен сохранить прежний результат. Стратегия/Engine/ATR/body/S1/S2 не меняются.
* Сначала согласование контракта и узких regression cases; runtime patch требует отдельного разрешения.

## Предлагаемая детализация контракта

Граница R2 — `normalizeKlines()` (`waves/src/network.mjs:21`). Сначала сохраняются существующие eligibility filters: закрытость с +2000 ms, finite числовые t/OHLCV и timestamp alignment. Конфликты проверяются среди строк, прошедших эти фильтры; открытая/отфильтрованная строка не должна менять результат закрытых свечей. R3 positivity и политика malformed input не переопределяются этим patch.

Сравнение предлагается делать по нормализованным числам, без epsilon: `100` и `100.0` — одинаковые значения, разные числа OHLC — conflict. Это сохраняет существующее числовое преобразование, а не вводит округление цен. Выход остаётся отсортированным по t и не мутирует входные строки.

При conflict normalizer бросает диагностируемую ошибку без возврата частичного массива. Точный error code/message следует закрепить вместе с разрешённым implementation patch. Не включать в сообщение ответ API целиком или credentials.

### Отдельное решение: volume-only duplicate

**Ещё не согласовано. Рекомендация: reject также при разном нормализованном volume**, даже если OHLC совпадают. Причина: volume входит в возвращаемую свечу; last-write-wins сохранял бы зависимость результата от порядка и скрывал upstream disagreement. Доказательства влияния volume на текущие сигналы нет; это предложение контракта данных, не улучшение PnL.

Альтернатива — разрешить volume-only conflict, но тогда нужна явная детерминированная политика volume и отдельное обоснование. Не выбирать sum: дубликаты не доказаны как непересекающиеся части объёма. Не выбирать first/last. До решения пользователя executable acceptance для volume-only случая не фиксировать.

## Узкая regression-матрица, ещё не реализована и не запускалась

Все fixtures — синтетические положительные OHLC, без API и без настройки стратегии. Пример закрытой строки A: `[1767228600000,100,100.1,99.9,100,1]`; B отличается только close `100.05`, остаётся внутри high/low. Timestamps в ms, tf=5; serverTime выбирается после закрытия.

| Case | Ожидание после отдельного разрешённого patch |
|---|---|
| A,A и числовые эквиваленты строк `100`/`100.0` | Ровно одна свеча; вход не изменён |
| A,B и B,A, различие в каждом O/H/L/C отдельно | Оба порядка отклоняются целиком; не возвращается valid prefix |
| Несколько timestamp, shuffled input, identical repeats | Прежние уникальные свечи, ascending t, одинаковый результат перестановок |
| Conflict в конце ответа после valid prefix | Весь ответ отклонён, никакого частичного результата |
| Открытые/unaligned/неfinite строки рядом с valid | Прежняя eligibility policy; отдельной R3 семантики нет |
| 5m и 15m, существующая close boundary | R2 не меняет фильтры времени |
| Cold Scanner получает rejected normalized response, затем healthy | Engine не опубликован на ошибке; retry cold без start/end; нет исторических events/outbox |
| Уже warm Scanner, rejected response на первом warm fetch | Engine/state/events/outbox не мутируют от отвергнутого ответа; следующий healthy incremental путь остаётся прежним |
| Только volume различается | **Decision pending**; acceptance не фиксировать |

Warm guarantee здесь только для одного отвергнутого ответа: rollback ранее обработанных страниц в многостраничном warm sync **не предлагается и не доказан**. Проверка ошибки adapter до Scanner не заменяет отдельную проверку реального `Bybit.candles()` wiring. Нормализатор можно узко извлечь из точного source без импорта сетевых/proxy модулей; это не полная network integration.

## Уже имеющаяся baseline evidence

`network.mjs:21` использует `Map.set(t, ...)` и выбирает последнюю подходящую строку. В сохранённом R1 replay `research/r1-cold-publication-2026-12-14/execution/after/results/replay.stdout.txt:437` — `orderDependent:true`: AB close100.05, BA close100. Это существующий probe, не новый test run. На текущем docs head adapter прочитан повторно; blob `877a78c7df0eece04789021dd994774c9dcce43b` не изменился.

Новых test files, fixtures files, запусков или runtime изменений на этом этапе **нет**. Матрица выше — design, не passing tests. Из-за ограниченного остатка сессии исполнение узких baseline tests отложено в следующий согласованный этап; replay/full suites не повторять.

## Предлагаемый следующий implementation scope

После отдельного согласия: adapter-only duplicate detection среди eligible rows, выбранная volume policy, явная ошибка; узкие tests/fixtures по матрице. Не менять Scanner/Engine/стратегию, не включать R3 positivity. Сначала baseline failure на неизменённом adapter, затем тот же test после минимального patch. Никакого merge/deploy/live Bybit/Telegram/proxy use. FULL B NOT ACCEPTED / C NOT RUN; прибыльность и historical/OOS не доказаны.
