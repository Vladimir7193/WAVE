# WAVE: sampled-mark approval + safe post-replay adapter

## SAVE ONLY — направление следующей сессии (13.12.2026)

Пользователь попросил **только сохранить и сообщить, откуда продолжить**. Источник: запрос участника, переданный координирующей веткой в событии `evt_ny1acb02pzydzhtp5w8h`, 2026-12-13T14:09:23.940Z. Исследование, новая реализация и live-наблюдение сейчас не запускались.

**Последний порядок чтения на commit этого checkpoint:** `DECISIONS.md` → `ADAPTER-CHECKPOINT-RU.md` → `DATASET-REPORT.md` → `DATA-PROTOCOL.md` (все в `docs/audit-2026-12-13/`). Этот порядок заменяет старые next-session указания ниже; исторические решения и lineage сохранены. Предыдущий кодовый checkpoint: `2f04146b0ce286aa82dfb7e58d395805e5f340b4`; settlement checkpoint: `631b5d5c5da3aeabb02078249467a6a4eed187e4`; исходный обязательный набор документов был прочитан на `7a8ada38c7c6c9a9bb46626336b013b5a26b5c09`.

Новое желаемое направление — максимально полный, насколько источники доступны, разбор материалов Игоря Андреева https://www.youtube.com/@igor_kripta **именно по стратегии, реализованной в сканере**, поиск пропущенных правил; затем согласованные исправления и отдельно согласованная проверка на live-свечах (winrate, стопы, прибыль и другие метрики). Исчерпывающий охват всех материалов не обещан: фиксировать доступный корпус, пробелы и ограничения.

Предложенная последовательность, **пока не разрешение на исполнение**:
1. Источники с URL/таймкодами, цитатами/краткими свидетельствами, противоречиями и недоступными фрагментами.
2. Целевая матрица «правило из источника → существующий код → расхождение/неясность»; это сравнение стратегии, **не повторный технический аудит**.
3. Явное согласование неоднозначных правил до изменений; сохранение baseline и synthetic tests для будущих согласованных исправлений.
4. Только после отдельного согласования — live **paper** observation, без реальных ордеров, repaint/lookahead; cost-aware метрики с размером выборки и оговорками неопределённости, без обещания прибыли.

**Открытый gate:** сначала подтвердить отдельный бюджет и запуск фазы research + mapping. Координатор предлагал новый лимит до 400 Tasklet credits только для неё, но пользователь вместо одобрения попросил сохранить. Новый бюджет/исследование **не одобрены**. Прежние ~346 recorded credits — последнее измерение предыдущей задачи и могут запаздывать; бюджет не сброшен этим checkpoint. Правки стратегии и live-run требуют отдельных разрешений. Существующие split/purge/embargo/regime детали остаются нерешёнными, ordering — UNKNOWN/sensitivity; sampled-mark approval не расширять. Не повторять аудит, не скачивать историю заново, не запускать replay/holdout tuning, не merge.

### Готовый запрос для следующей сессии

> Продолжим WAVE с последнего SAVE ONLY checkpoint в PR #2 (ветка `audit/revalidation-2026-12-13`). Прочитай на этом checkpoint `docs/audit-2026-12-13/DECISIONS.md` → `ADAPTER-CHECKPOINT-RU.md` → `DATASET-REPORT.md` → `DATA-PROTOCOL.md`. Сначала подтверди со мной новый отдельный бюджет (предлагалось до 400 Tasklet credits) и границы фазы исследования/сопоставления. После моего явного OK изучай доступные материалы Игоря Андреева @igor_kripta, относящиеся именно к реализованной стратегии: источники с URL/таймкодами, противоречия/пробелы, матрица правил к коду и пропущенных условий. Полный охват не обещать. Пока не меняй стратегию, не запускай live/paper или рыночный replay, не скачивай историю заново и не повторяй аудит. Неясные правила, исправления и будущий live paper-тест согласуем отдельно. Сохраняй промежуточные результаты и checkpoint в GitHub до исчерпания согласованного бюджета; без merge и реальных ордеров.


**13.12.2026. Только синтетические тесты и инженерный checkpoint. Никакой рыночной истории, market replay, оценки качества или точной net-доходности. PR #2 остаётся WIP / НЕ MERGE.**

## Новое согласование

Владимир явно одобрил в **2026-12-13T13:58:18Z**: использовать **open соответствующей 5-минутной mark-свечи как явно помеченное приближение funding, с анализом неопределённости и без заявления точной net-прибыльности**. Источник: сообщение участника, переданное координирующей веткой в событии `evt_b6hmqtn549kcn6fq0ryb` (2026-12-13T13:58:27.198Z).

Это закрывает вопрос допустимости sampled-mark исследовательского приближения из предыдущего checkpoint. **Не закрыты**: порядок entry/exit относительно settlement при равных timestamp и точный момент внутрибара выхода. Они остаются UNKNOWN / sensitivity, не выбирается удобный порядок. **Не одобрены этим ответом** предложенные split/purge/embargo/regime детали. Разрешения на market replay, новые загрузки или holdout tuning нет.

## Выполнено

`audit/2026-12-13/scripts/replay-accounting-adapter.mjs` — небольшой **post-replay adapter**, а не второй harness и не команда запуска рынка. Он принимает результат существующего `research/src/replay.mjs` из pinned PR #1 commit `8ace9544ba17b616d08a735a55649bc9f2904392` и explicit scenario/calendar inputs.

1. Проверяет pinned reference identifier, manifest Engine SHA/model, 5m bar trajectory и соответствие согласованным fee/slippage сценарию, notional=1000, availability=2000ms + processing=100ms. Reference identifier сам по себе не доказывает pin: caller обязан проверить исходники; integration test проверяет точные Git blob hashes.
2. **Никогда не передаёт наружу старые journal/summary/netPnL/netR/funding/fees.** Числовая старая constant/pro-rata funding-модель не используется. Из trade берутся только actual modeled entry/exit fills, quantity, время/причина. Slippage уже в fills — повторно не применяется. Старый runner ещё вычисляет legacy accounting внутри; адаптер его полностью отбрасывает, а не переименовывает.
3. Закрытые сделки переоцениваются settlement-примитивом предыдущего checkpoint. Для TP1/SL/SL+TP берётся полное окно exit-бара; для TIMEOUT — моделируемый close timestamp. Gap-exit окно намеренно не сужается: консервативная надстройка без нового выбора intrabar ordering. Entry equality, exit-window и settlement equality остаются optional exposure ranges.
4. Mark records должны быть помечены `SAMPLED_5M_OPEN`; пропуск ставки/mark/coverage не становится нулём. Explicit verified empty calendar допустим только как утверждение caller о полном отсутствии settlement в покрытом интервале. Для настоящего датасета календарь обязан быть проверен независимо; тестовый пустой календарь не переносится на рынок.
5. Новый безопасный summary отдельно по S1/S2/ALL и B/F2T: opportunities, PASS/FAIL/UNKNOWN, retention с явным известным знаменателем, CLOSED/NO_FILL/CENSORED, complete approximate / missing funding. OPEN/PENDING в финальном результате становятся CENSORED. F2T — только PASS subset той же ленты; state/сигналы не изменяются.
6. `approximateNetRange` — сумма условных sampled-mark ranges **только если все closed inputs полны и есть хотя бы одна closed сделка**. Иначе `null`, не неполная сумма с неизвестными как 0. Сумма интервалов — консервативная внешняя чувствительность, не обязательно достижимая совместная граница при общем ordering. Во всех случаях `netPnL`, `netWinRate`, `portfolioDrawdown` = null; exactNetClaimAllowed=false. Нет заявления точной net-прибыльности.

Стратегия/Engine/HTML/F2T и торговые правила не менялись. PR #1 не изменён; новый модуль/тесты лежат только на существующей ветке PR #2. Legacy tick/qty rounding сохраняется в fills, но явно маркируется **гипотетическим ограничением**, не историческим as-of фактом. Полного loader/report/split/regime слоя для рынка пока нет.

## Проверка

**27/27 PASS, zero skips**: прежние 20 unit tests + 6 adapter contract tests + 1 интеграционный тест настоящего pinned PR #1 harness на существующих **500 синтетических свечах**. Node v26.12.1; оба новых syntax checks PASS. Это не 27 новых уникальных тестов поверх прежних 20.

Интеграция проверяет Git blobs:

- replay: `f57b5c98a6efd22132ad2dbcea6d4e75b83c866e`
- Engine: `702332d86324f1f0967192b56f1c61f2f3f47ecd`
- synthetic JSON: `5234ceae6bcb00a7433bf300da55f8f325eb823d`

В synthetic execution устанавливается согласованный base scenario; legacy funding получает намеренно ненулевой **искусственный poison value**, чтобы доказать, что адаптер его отбрасывает. Внешний результат содержит только новое sampled-mark accounting. Исходный result/Engine trajectory не мутируется. Этот poison fixture — не стоимость/ставка для рынка.

Дополнительно: missing settlement блокирует весь aggregate; legacy outcome поля не протекают; no-fill/censoring не попадают в closed denominator; F2T matched subset; timeout equality ambiguous; неправильные pin/Engine/model/scenario/delay/size/TF/valuation/timestamps отклоняются; пустой sample не выдаёт zero net или win rate.

Для воспроизведения нужен отдельный checkout **существующей research ветки на точном commit** выше, не его подвижный HEAD. Скачать код/синтетический fixture — не загрузка market history. Внутри PR #2 checkout:

```sh
export WAVE_PINNED_RESEARCH_ROOT=/absolute/path/to/pinned-checkout/research
node --test audit/2026-12-13/scripts/settlement-accounting.test.mjs audit/2026-12-13/scripts/replay-accounting-adapter.test.mjs
node --check audit/2026-12-13/scripts/replay-accounting-adapter.mjs
node --check audit/2026-12-13/scripts/replay-accounting-adapter.test.mjs
```

Без env integration case явно SKIP — это **не** полный integration PASS. Ссылка на evidence: `audit/2026-12-13/evidence/replay-accounting-adapter-tests.txt`. Новый manifest рядом фиксирует SHA-256/команды/среду. Старый settlement manifest соответствует предыдущему snapshot commit `631b5d5c5da3aeabb02078249467a6a4eed187e4`; его document hashes не следует сверять с обновлённым DECISIONS нового commit.

## Следующая сессия / открытый gate

Читать DECISIONS → DATASET-REPORT → DATA-PROTOCOL → этот файл; предыдущий CONTINUATION остаётся историей первого шага, его вопрос о sampled-mark approval уже отвечен.

1. **Следующее решение:** подтвердить или скорректировать конкретные proposed split/purge/embargo/regime правила DATA-PROTOCOL. Этот ответ про funding их не утверждал. Ordering может оставаться sensitivity, пока не требуется точная point estimate.
2. После отдельного go-ahead/бюджета: небольшой dataset-to-harness adapter и bounded train-only dry-run/report на **уже сохранённом** проверенном архиве; получить доступ у координатора, не скачивать рынок заново. До market replay проверить полный funding calendar/coverage и соответствие mark samples, manifest hashes, 5m/15m causal availability; не объявлять текущие instrument filters историческими.
3. Сам новый post-replay слой ещё не проверен на всех lifecycle ветках настоящего Engine: integration fixture дал одну CLOSED S2; искусственные contract cases покрывают другие статусы/timeout-window, но это не full lifecycle regression. До включения рынка добавить targeted synthetic integration fixtures для delayed-open/entry-bar/SL+TP/gap/timeout250/censoring и непрерывной causal state на splits. Полный audit повторять не надо.
4. Не использовать старый numeric summary, не оптимизировать QT=4/правила по holdout, не выдавать sampled-mark sensitivity за точный net. MAE/MFE, regimes, confidence intervals, полноценный результат качества/улучшения и портфельная модель не реализованы.
5. Сохранено рано в рамках общего бюджета задачи, начатой 13:51:54Z. Оценку рынка не запускать автоматически после этого commit. Scanner/main/ZIP/PR #1 неизменны, merge запрещён.
