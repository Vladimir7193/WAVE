# P1: точное предложение для PR9 HEAD 22e9e0d

2026-12-14. **PROPOSAL ONLY / FULL B NOT ACCEPTED / C NOT RUN.**

## База и предел выполненного

Первым GitHub чтением этой подготовки подтверждён actual PR9 HEAD **`22e9e0d997aac2d8745114cb099e8a5e957d00c5`**, ветка `smoke/fresh-btc-2026-12-14`, PR draft/open. Все preimages прочитаны по этому immutable SHA, а не по плавающей ветке. Historical `c85efc59a2de44f519701caa2c841d24282dc3ef` — reference, не назначение записи.

Прочитаны HANDOFF-APPROVED-CONTRACT, P1-PROPOSAL, PROPOSED-P1.patch, NEXT, REVIEW-B, ADAPTER-ACCOUNTING, candidate inventory и review artifacts manifest. Дополнительно прочитаны frozen protocol/amendment/acceptance, bounded implementation, affected sources и targeted fixtures. Поздний strict contract handoff и текущее разрешение на подготовку имеют приоритет над историческими разрешениями более широкого scope.

Выполнены только чтение, архивная integrity/provenance, статическое сравнение и составление документов. **Ни source tree, ни tests не изменены; patch не применён ни к candidate, ни к HEAD.** Не выполнялись `patch`, `git apply` (включая dry-run/--check), syntax/lint/type checks, imports project modules, tests/probes, generated modules, matrix, data gate, рынок/API/proxy/C. Статическая сверка старых строк hunk с pinned HEAD — не behavioral PASS и не успешный apply/check.

## Exact candidate восстановлен заново

**60/60 файлов, 3313091 bytes**, каждый размер и SHA256 совпал с inventory: ровно 58 emergency `snapshot/` + два cycle0732 документа из pinned `0fd76162d7f118dfe651b137e485a53d626c2028`. HEAD не использован для restoration, local assembled/increment copies не overlay-ились. CRC всех членов трёх ZIP читается; traversal/absolute paths, symlinks и duplicate member names отсутствуют. Candidate inventory и review-artifacts manifest из review ZIP byte-identical pinned HEAD документам.

| Package | SHA256, совпавший с handoff |
|---|---|
| emergency | `7a2aa335b9188727aaafc13b1c61dd1412b2c6e826a00dac85627d320952240a` |
| local-checkpoints | `cb72a4c1f4c465e51159c0b68e534be176e986dbb08d2a0d8e8866e54f421f90` |
| independent-review | `428d256efe6216c1b0bba50f6bf45c4db2ba09056514e639a72ea3975d7e92b8` |

Это provenance outcome, не верификация стратегии или поведения. Original packages и восстановленное дерево не входят в публикацию; они не проходили отдельный полный secret screening.

## Точный diff

Рядом сохранён **`P1-BRANCH-TARGETED-22e9e0d.patch`**: 3 implementation paths, **19 добавленных / 8 удалённых строк**. Это текст предложения относительно указанного HEAD, а не изменение implementation.

Все paths ниже имеют prefix `research/frozen-resume-2026-12-14/train-data/b/`.

| Файл | Candidate SHA256 | HEAD SHA256 | Вывод |
|---|---|---|---|
| input-adapter.mjs | `1a37db6139852bc8c63d27c3d649fa63162baf79eec97434e8355852e3451f0f` | тот же | hunk без изменения |
| variants.mjs | `489b25bb33d38d532b6ef0e3acdb5f14a358a7a7cfbd0809f4d1d3b649b7e05b` | тот же | общий guard всех шести wrappers |
| synthetic-report.mjs | `98ab4c1824ccf2b8fe983ecd9f93133436699868063085484c914a87a79f288b` | `5906de36bcb40c1f2a5bc232e1b420919179392ce465830acce501641efd927b` | только selection hunk, не whole-file replacement |

Перенос candidate-relative patch требует **только** изменения заголовка report hunk `@@ -14,12 +14,14 @@` → `@@ -13,12 +13,14 @@`: в HEAD нет дополнительного candidate import. Старые строки каждого из четырёх hunks совпадают с соответствующим pinned HEAD excerpt. Никакой иной перенос enhancements в P1 не включён.

### 1. input-adapter.mjs, HEAD строки 35–68

- Прежняя структурная raw validation становится private `rawBar`; она по-прежнему допускает raw acquisition row с close==END. Public `engineBar` после неё отвергает вычисленный `close>=END`.
- `schedule` валидирует ВСЕ raw rows, continuity и наличие трёх 5m constituents до filtering. Только затем выдаёт `signalClose<END && availableAt<END`, сортируя по availability и прежнему 5m-before-15m tie-break. Некорректный boundary suffix нельзя спрятать filtering.
- Существующий source требует 15m knownAt=`open+900000+2000`; approved protocol задаёт availableAt=`close+2000`, decisionAt=`close+2100`. Эти offsets сохраняются, новые не выдуманы. При постоянном offset availability order равен прежнему close order.
- `strictFillIndex` сохраняет API 5m opens `{t}`, strict `open>signalClose+2100`; дополнительно требует `open+300000<END`. Это не универсальный валидатор произвольных malformed bars и не 15m execution API.
- `runSynthetic` независимо вычисляет close из bar, требует tf5/15, safe integer t/close и согласованность всех трёх timestamps до engine push. Boundary bar с поддельным signalClose и admissible bar с поддельным timing отвергаются до изменения state этим item. Предыдущие допустимые items batch не откатываются.

### 2. variants.mjs, HEAD строка 45

Один `Trajectory.push` guard перед snapshot/native push/record: safe integer t/close и computed close>=END reject. Он общий для `B0`, `B+L`, `B+ATR+L`, `B+NET+L`, `B+ATR+NET+L`, `N0`, на 5m и 15m. Шести отдельных файлов wrappers нет. `sources`, `configFor`, frozen sources и generated-source transformations не меняются. `loadVariants` в этой подготовке не вызывался: он пишет generated modules.

### 3. synthetic-report.mjs, HEAD строки 13–24

ENTRY time==TRAIN_END запрещается до WARMUP/PURGE/excluded selection. BREAKOUT_15 получает safe integer / lower bound / strict TRAIN_END / trajectory-grid validation перед включением в alerts. EARLY15 остаётся alert-only; eligibility и trade metrics null не меняются. Этот bounded guard не является полным новым journal/schema verifier: согласованность всех alert fields/TF provenance остаётся вне P1.

### Что намеренно НЕ переносится и НЕ меняется

HEAD report отличается от candidate тремя областями: нет candidate `readFileSync` import, нет single-symbol fail-closed guard при shared bars, старая provenance description вместо runtime/symbol/implementation hashes. Эти области **сохраняются ровно как HEAD**. P1 не восстанавливает missing candidate enhancements и не объявляет собранный branch эквивалентом whole candidate. Отдельное решение о них нужно позже, до переноса candidate-wide acceptance claims. Статический HEAD→candidate diff сохранён отдельно в provenance; он не входит в patch.

Shadow уже отвергает `t+STEP>=TRAIN_END` до OHLC обработки; bridge использует строгий frozen stream guard signalClose<SIGNAL_END. Их код не меняется. Не меняются B0/PR7 engines/defaults, native priority/lifecycle, costs/slippage/funding, original SL/TP1/R0, latency, timeout250 от actual fill, warmup continuity, eligibility/purge или стратегия. Не добавляется скрытый P2: schema/inventory upstream trust и 15m aggregation identity этим patch не решаются.

## Регрессии и отдельное согласование

Подробный **UNEXECUTED** план — `P1-TARGETED-REGRESSIONS-PROPOSAL-RU.md`. Он фиксирует входы/ожидаемые исходы для raw-vs-engine boundary, 5m/15m, всех шести wrappers/no mutation, forged timing, 15m knownAt/order, selection/purge, delayed fill и censoring.

Нужно отдельно согласовать:
1. Применение ровно этого implementation diff к свежепроверенной ветке.
2. Написание согласованных bounded regression fixtures и их исполнение с явно выбранным scope. Regression test-code diff ещё не составлен и не включён в implementation patch; до его изменения/запуска предъявить exact fixture changes. Нельзя считать документ разрешением tests.

Не повторять 1113 ради числа. Не запускать real-data gate без архива и не заменять его skip/fake bytes. Новый behavioral PASS отсутствует.

## Документационное сохранение: preview, не выполнено

Предлагаются только четыре НОВЫХ файла в `research/frozen-resume-2026-12-14/review-b-2026-12-14/`:
- `P1-BRANCH-TARGETED-PROPOSAL-RU.md` (этот документ);
- `P1-BRANCH-TARGETED-22e9e0d.patch` (предложение, не application);
- `P1-TARGETED-REGRESSIONS-PROPOSAL-RU.md`;
- `P1-BRANCH-PREPARATION-MANIFEST.json` (hashes первых трёх, selfExcluded).

Не перезаписываются старые handoff/proposal/blocker, cycle0732 или implementation. GitHub write не выполнен и требует отдельного exact approval плюс fresh HEAD/path review. При изменении HEAD — не применять вслепую; перечитать затронутые paths и обновить proposal/approval.

Статически просмотрены полные non-truncated trees HEAD `22e9e0d…` и PR base `8a125b00e0541bc169fadef2903f7532b7067011`: **`.github/workflows/` отсутствует в обоих**, поэтому repository-defined Actions push/pull_request/pull_request_target trigger в этих деревьях не найден. Это не гарантия отсутствия внешних GitHub Apps/webhooks/organization CI: их настройки не проверены. Нельзя обещать абсолютное отсутствие автоматических checks от одного документационного push или полагаться на `[skip ci]` как на всеобщую защиту. Безусловно безопасный от GitHub-trigger вариант сейчас — сохранить локальный bundle и показать его до отдельного решения о записи; если требуется нулевой риск auto-checks, отложить push до подтверждения внешних triggers/разрешения возможного CI. Никакие workflow/check runs здесь не запрашивались и не запускались.

## Handoff / ограничения

Exact restoration blocker снят. **B-R1 не исправлен**, пока это лишь proposal; B-R2 natural/default lifecycle, B-R4 linkage/config/legacy/schema/property и F2/F3 upstream inventory/aggregation остаются NOT VERIFIED. Durable real archive/components/current independent gate отсутствуют: real-data acceptance BLOCKED. Качество HTML сигналов, fidelity Игорю Андрееву, прибыльность и OOS не доказаны. **FULL B NOT ACCEPTED / C NOT RUN.**
