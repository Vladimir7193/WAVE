# WAVE B — independent narrow adapter/accounting review

2026-12-14. Исполнитель: thread `a_gym80bqpgpfp2ax25mqy`; задание координатора `evt_ryqjpskv1akjmkyj5xn6`. **PARTIAL INDEPENDENT REVIEW / FULL B NOT ACCEPTED / C NOT RUN.** Остановлено по бюджетному checkpoint координатора; дополнительные проверки не запускались.

## Candidate и выполненное

- Источник: immutable `WAVE-B-emergency-2026-12-14.zip`, SHA256 независимо проверен: `7a2aa335b9188727aaafc13b1c61dd1412b2c6e826a00dac85627d320952240a`. ZIP без traversal-путей; symlinks отсутствуют. Своя копия `/tmp/wave-adapter-review/snapshot/research/frozen-resume-2026-12-14/`; исходные bytes не менялись. Два отдельных GitHub cycle0732 docs не относятся к этой code scope.
- Прочитаны frozen protocol, amendment, acceptance, DATA-GATE; adapter/test, shadow, reference accounting, релевантные shadow tests. Lifecycle/native trajectories/report pairing не являются моей частью.
- Выполнен **один** существующий узкий запуск в своей копии: `node --test train-data/b/input-adapter.test.mjs train-data/b/shadow-execution.test.mjs`. Результат **124 tests: 123 PASS, 1 FAIL (ENOENT, реальный data gate недоступен)**. Это не FULL-B и не рыночная проверка. Запуск не использует API/рынок/C. Постоянные implementation/tests не правились.
- Подготовлен отдельный ad hoc `adapter-accounting-probes.mjs`, но **НЕ ЗАПУЩЕН**: пришла команда прекратить новые проверки. Его assertions нельзя считать результатами исполнения. Findings ниже опираются на реально прочитанный код и существующий узкий запуск.

SHA256 inspected implementation:

| Файл | SHA256 |
|---|---|
| `train-data/b/input-adapter.mjs` | `1a37db6139852bc8c63d27c3d649fa63162baf79eec97434e8355852e3451f0f` |
| `train-data/b/shadow-execution.mjs` | `e27791e241509fc58aed99695bf299f75a2c03154d862eef7a4da5ec52fdf994` |
| `train-data/reference/accounting/settlement-accounting.mjs` | `89455a300c805b1ade55fe31ad55ff796837ec573e8dd32a2fb40bb5e0d08918` |

Все строки далее относительно candidate root.

## Приоритетные findings

### F1 — P1: Engine-facing adapter допускает информацию на exclusive TRAIN_END

**Места:** `train-data/b/input-adapter.mjs:38,49,66–67`; закреплено положительным тестом `input-adapter.test.mjs:9`. Контраст: `shadow-execution.mjs:80–82,113`; `shadow-execution.test.mjs:80` (negative fixture `close at boundary`).

**Repro:** 5m row с `t=END−300000` и корректным OHLC. `engineBar(row,5)` принимается, `schedule` создаёт `signalClose=END`; `runSynthetic` проверяет только `signalClose>END`, поэтому передаёт этот bar в Engine. Существующий adapter test явно ожидает принятие последнего bar и прошёл; shadow test явно ожидает reject этого же close boundary и тоже прошёл. Аналогичная equality допускается для 15m. Исходный `barOpen<END` guard сам по себе выполнен, но более строгий frozen half-open **information** contract — нет.

**Expected:** единый approved cutoff: никакого OHLC information с `barClose>=END` в Engine/evaluator; либо явное новое решение о другом контракте, которого в задании нет. **Actual:** adapter допускает close==END, shadow отвергает. Пограничный последний 5m bar может изменить native journal/state на недопустимой информации, а полный scheduler input не совместим с shadow. Purge signalClose<SIGNAL_END уменьшает прямое влияние на evaluated entries, но не делает native input guard корректным и не разрешает эту информацию.

Дополнительное статическое замечание того же guard: `runSynthetic` доверяет переданному `item.signalClose`, не выводит его из `item.bar.t/tf`; независимым safety boundary для произвольного schedule он не является. Отдельно динамически не проверялось.

### F2 — P2, standalone safety/dependency: verifyDataGate не проверяет обязательный inventory/schema

**Место:** `train-data/b/input-adapter.mjs:18–27`.

**Статический repro:** manifest с правильными четырьмя bounds, любым `dataset_id` и `files:{}`, плюс gate JSON с требуемым status и SHA256 именно этого manifest. Цикл `Object.entries(m.files)` пуст; функция возвращает объект gate, не требуя ни trade5m/15m/mark/funding, ни raw provenance. Удаление обязательного компонента из self-consistent inventory тоже не отвергается. Независимая динамическая проверка этого специально не проводилась из-за stop.

**Expected standalone boundary:** обязательные имена/схема/completeness либо проверяемая ссылка на явно доверенный внешний verifier, который гарантирует их до вызова. **Actual:** проверяются только listed files; self-consistent status/hash сам по себе не доказывает structural completeness.

**Impact/граница finding:** это не обход hash-проверки настоящего сохранённого manifest: изменение реальных файлов при неизменном manifest отвергается. Это зависимость от корректности и подлинности **внешнего** structural gate. В архитектуре с независимо доверенным полным verifier риск может быть покрыт upstream, но его текущие bytes/report отсутствуют и независимо не проверены. Не заявляю, что реальный dataset был malformed, и не называю handcrafted fixture реальными данными.

### F3 — P2, standalone safety/dependency: schedule не сверяет OHLC/объёмы 15m с 5m

**Места:** `train-data/b/input-adapter.mjs:35–41,52–54`; `input-adapter.test.mjs:10` покрывает отсутствие constituents/knownAt, не aggregation identity.

**Статический repro:** три валидных 5m constituents с open=100 и независимая валидная 15m row того же grid с open=200/high=201/low=199/close=200, knownAt=t+902000. Проверка `five.has` проходит; сопоставления O/H/L/C/volume/turnover нет. Динамически этот новый probe не запускался.

**Expected:** доказанная causal aggregation до Engine boundary. **Actual:** standalone scheduler проверяет наличие всех трёх completed constituents и knownAt, но не соответствие 15m значений. **Impact:** ошибочные, но individually valid 15m OHLC могут дать другие EARLY15 alerts, если вызывать scheduler без предварительно проверенных bytes. Это не доказательство дефекта настоящих данных: frozen contract допускает upstream independent normalization gate, который исторический DATA-GATE описывает. Его свежая доступность и связь с используемыми rows сейчас **NOT VERIFIED/BLOCKED**, поэтому standalone schedule не следует описывать как полный structural data verifier.

## Matrix узкой части

| Проверка | Статус | Основание/ограничение |
|---|---|---|
| Единый strict half-open TRAIN information guard | **FAIL** | F1; adapter и shadow расходятся на equality |
| Evaluation signalClose TRAIN<=t<SIGNAL_END | **PASS (local synthetic)** | adapter:56; shadow:41–42; endpoint tests прошли |
| Нет reset на warmup/TRAIN в adapter loop | **PASS (local synthetic)** | adapter:62–69; существующий continuous/restore fixture прошёл; полный frozen native replay не моя часть |
| Strict delayed open >close+2100ms | **PASS (local synthetic)** | adapter:57–60; shadow:92–95; существующие tests прошли |
| Полнота schema/inventory как самостоятельный gate | **FAIL / upstream dependency** | F2; реальный upstream verifier не перепроверен |
| 15m constituents/knownAt | **PASS (local synthetic)** | schedule и существующий negative fixture |
| 15m raw→normalized aggregation identity | **NOT VERIFIED** | F3; upstream bytes недоступны, scheduler не проверяет |
| Реальный archive/manifest/components/current independent gate | **BLOCKED** | test adapter:16 — ENOENT `train-data/dataset/manifest.json`; historical PASS не переносится |
| Fractional1000 q=1000/adverseEntry, без tick/lot certainty | **PASS (local synthetic)** | shadow:65–74,125–135,211–219; hypothetical labels, R0 от фактического entry |
| Hypothetical rounded policy | **NOT VERIFIED for acceptance** | явно pending; не объявляю approved |
| Low/Base/Stress recost одного frozen signal stream | **PASS (local synthetic)** | shadow:53–62,222–227; same-hash/no-regating tests прошли; distinct fill/NO_FILL допустимы |
| Одна adverse slippage; fees по actual entry+exit notional | **PASS (local synthetic)** | accounting:16–22,91–108; shadow:97,125–135; long/short scenario fixtures прошли |
| Funding rates/marks/calendar missing fail-closed | **PASS (local synthetic)** | accounting:38–86; shadow:105–120; missing schedule/record/mark/coverage tests прошли |
| Funding sign/negative rate/equality/exposure uncertainty | **PASS (local synthetic)** | существующие settlement fixtures; sampled marks не certified bounds |
| Exact net null / no zero-filling / portfolioDD null | **PASS (local synthetic)** | accounting:83–86,105–108; shadow:184–219; tests прошли |
| Реальный historical settlement schedule/mark coverage | **BLOCKED** | отсутствуют текущие реальные bytes; CALLER_VERIFIED — входное attestation, не самостоятельная сертификация |
| FULL B / market inference / C | **NOT VERIFIED / NOT RUN** | вне этой узкой части; нет принятия FULL B |

## Что не является finding

Само использование условного пустого календаря в явно synthetic fixtures не означает подмену реального funding нулём: primitive требует explicit CALLER_VERIFIED и всегда оставляет exact net null. Для рынка пустая attestation без независимой проверки недостаточна. Консервативный exitWindow у known-open exits расширяет funding uncertainty, но не создаёт false exactness. Возможные standalone weaknesses не превращены в утверждения о реально повреждённых данных.

## Evidence

- `adapter-accounting-narrow-tests.tap`: фактический локальный log 124/123/1, единственный отрицательный test из-за missing dataset manifest.
- `adapter-accounting-probes.mjs`: **UNEXECUTED** review-only reproduction script, не evidence успешного исполнения. Не изменяет candidate; его искусственный gate root временный и не должен приниматься за data gate.

Никаких API, proxy, market acquisition, GitHub writes, implementation fixes, новых постоянных tests или C не выполнялось. Итог для координатора: F1 — обязательное открытое нарушение; F2/F3 — явно ограниченные standalone/upstream trust gaps, текущая реальная data acceptance остаётся BLOCKED.
