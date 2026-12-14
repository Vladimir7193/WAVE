# Known-open precedence — synthetic B correctness increment

2026-12-14. Base PR9 HEAD `2bd75dbb0dc01df3d578f60a3ff22a1b757efac4`.
Status: narrow gap-open correction, NOT full B acceptance. C/TRAIN/validation/final NOT RUN.

## Явная политика и основание
Координатор подтвердил эту реализационную исследовательскую интерпретацию в event `evt_b11dt4axkvm2a88786kq` в рамках запроса исправить gap-open. Это НЕ дословное правило автора стратегии и НЕ доказательство tick-path accuracy. Frozen source/protocol copies и нативные Engine не изменены; политика уточняет приоритет известного open перед неизвестным intrabar порядком в общем shadow.

Для уже открытой позиции:
- Open на/за исходным SL: обе ветки закрываются по SL с rawExit=open (хуже SL или равно), даже если high/low позднее касается TP1.
- Open на/за исходным TP1: обе ветки закрываются по исходной цене TP1, без выгодного gap improvement, даже если противоположный экстремум касается SL.
- Только open строго между исходными SL/TP1 + касание обеих границ допускает ambiguous=true, SL-first primary и TP-first optimistic.
- Equality — known-open touch. Delayed entry по-прежнему требует корректных уровней относительно adverse entry fill; gap-invalid entry = NO_FILL. Закрытая позиция не оживает и второго exit не получает.

Costs/slippage применяются прежним способом, ровно один раз; immutable executedR0 и fractional q=1000/adverseEntry не изменены. Даже known-open exit сохраняет консервативные exitAt=bar-close и exitWindow=[barOpen,barClose] для information/funding uncertainty. Здесь НЕ заявлена точная фактическая funding exposure или exact net.

## Выполненные проверки
`node --test train-data/b/shadow-execution.test.mjs > train-data/b/shadow-execution-tests.txt 2>&1`
114/114 PASS, fail/skipped/todo=0. Было86; добавлено28: long/short × Low/Base/Stress × stop/target × gap/equality =24, плюс два запрета последующего TP после stop и два raw-SL-open adverse-entry fixtures. Сохранены существующие entry-bar, strictly-inside ambiguity, costs, funding, timeout, NO_FILL/censor и tie-DD fixtures. Никаких market данных/загрузок/расчетов качества.

Независимый narrow review PASS на112-test snapshot сохранён в GAP-OPEN-INDEPENDENT-REVIEW.md; его результат не заменяет обязательный full-B review, lifecycle matrix или шесть trajectories→shadow→report integration. Последующие TRAIN frequency/overstatement diagnostics остаются заблокированы до full B PASS, нового DATA-GATE и отдельной бюджетной clearance.

Уточнение entry geometry: проверяется adverse entryFill, не raw open. Поэтому near-SL/equality raw open может стать валидным после adverse entry slippage и сразу закрыться по SL. Исходное правило не менялось; это отдельно проверено long/short.
