# P1 — нужен original candidate, точный diff заблокирован

2026-12-14. **FULL B NOT ACCEPTED / C NOT RUN.**

Перед началом первым чтением проверен PR #9: draft/open, branch `smoke/fresh-btc-2026-12-14`, HEAD `24f45f4d8a879854ac0be6a0beb1329b7db03671`. Прочитаны `review-b-2026-12-14/HANDOFF-APPROVED-CONTRACT-RU.md`, NEXT, REVIEW-B, ADAPTER-ACCOUNTING, candidate inventory и review artifacts manifest из этого SHA.

## Blocker и нужные inputs

Исторически восстановленный candidate — **60 inventory files / 3313091 bytes**, 58 emergency-selected и 2 cycle0732 из pinned `0fd76162d7f118dfe651b137e485a53d626c2028`. Исторический результат 60/60 не является выполненной заново byte-сверкой.

Original packages и прежнее exact restored tree сейчас недоступны. В полном non-truncated GitHub tree проверенного HEAD original emergency/local-checkpoints ZIP отсутствуют. Нужны исходные пакеты либо доступное exact restored tree с per-file provenance:

| Package | Ожидаемый SHA256 из согласованного handoff |
|---|---|
| `WAVE-B-emergency-2026-12-14.zip` | `7a2aa335b9188727aaafc13b1c61dd1412b2c6e826a00dac85627d320952240a` |
| `WAVE-B-local-checkpoints.zip` | `cb72a4c1f4c465e51159c0b68e534be176e986dbb08d2a0d8e8866e54f421f90` |

Новая сверка этих packages **не выполнена: bytes отсутствуют**. Original archives не публиковать без отдельного secret screening.

В HEAD нет шести inventory files (все под `research/frozen-resume-2026-12-14/train-data/b/`):

- `BOUNDED-IMPLEMENTATION-RU.md`
- `current-synthetic-regression.tap`
- `native-e2e-first-negative.txt`
- `native-e2e-report.json`
- `native-e2e.test.mjs`
- `native-recross-report.json`

Кроме того, handoff фиксирует пять конфликтовавших assembled copies: наличие остальных paths в HEAD не разрешает использовать их вместо emergency-selected bytes. Current HEAD source не подменял candidate; произвольного overlay/восстановления из line hints не делалось. Review ZIP не является заменой original packages.

## Статус proposal и следующий шаг

**Точный PROPOSED unified diff не составлен и применимость code changes к HEAD не оценена.** После получения original inputs: проверить size/SHA256 всех 60 inventory files, затем прочитать exact source и предложить отдельный минимальный diff для adapter, общего guard шести wrappers и только действительно affected selection. Frozen engines/стратегия/defaults/accounting неизменны, существующий shadow guard не ослаблять. Это не включает скрытый P2.

Согласованный contract: computed bar close **<TRAIN_END** до state/journal mutation; raw boundary candle — acquisition evidence only. Availability/knownAt — отдельная причинность, без выдуманного offset; EARLY15 alert-only. Signal eligibility/purge и continuous warmup не расширяются. Shadow fill — реальный permitted open **>signalClose+2100ms**; execution OHLC тоже strict cutoff. Нет допустимого open — нет fabricated fill; pending/no-fill/open-censored не closed/zero-PnL.

Подготовлен условный targeted plan, **UNEXECUTED**: 5m/15m before/equal/after для adapter и всех 6 wrappers; no mutation on reject; forged metadata; raw vs eligible; 15m constituents/knownAt/order; warmup/purge; strict fill equality; missing next candle; execution cutoff/censoring; selection balances и frozen pins. Exact tests/API подтвердить только source review. Не повторять 1113 suite ради числа.

**Ни patch, ни imports/project code, ни syntax checks/tests/probes/matrix, ни data-gate execution, ни market/API/proxy/C, ни code/GitHub changes этим этапом не выполнены.** Real durable archive/data gate остаётся BLOCKED; B-R2/B-R4/F2/F3 — NOT VERIFIED. Нового behavioral PASS нет.

Предлагаемый новый documentation-only path: `research/frozen-resume-2026-12-14/review-b-2026-12-14/P1-SOURCE-BLOCKER-RU.md`. Его не было в проверенном HEAD tree. Публикация — только отдельный exact approval и новая сверка HEAD/path перед записью; не перезаписывать имеющийся handoff или candidate source. Historical `c85efc59a2de44f519701caa2c841d24282dc3ef` — reference, не mutable destination.
