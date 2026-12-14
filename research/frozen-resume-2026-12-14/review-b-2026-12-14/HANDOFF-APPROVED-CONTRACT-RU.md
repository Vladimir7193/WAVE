# WAVE B — согласованный контракт и handoff после бюджетной остановки

2026-12-14. **PARTIAL REVIEW / FULL B NOT ACCEPTED / C NOT RUN.**

## Решение и предел разрешения

Владимир согласовал TRAIN_END contract и минимальный P1 plan 2026-12-14 (подтверждение: `evt_crvqf4fys1hxh0smm765`). Согласование относится к контракту и плану, **не к реализации, запуску тестов или новым изменениям GitHub**. Исследования остановлены по бюджету; продолжение требует отдельного решения об объёме и бюджете. Нет обязательства израсходовать лимит ровно до конца.

Документационный snapshot сохранён в commit [`4278046f2e202ec89093cfc5497e4922ac5f3294`](https://github.com/Vladimir7193/WAVE/commit/4278046f2e202ec89093cfc5497e4922ac5f3294), PR #9, ветка `smoke/fresh-btc-2026-12-14`. Сохранено ровно 8 добавленных review/handoff файлов; candidate code и tests этим commit не менялись. Перед любым будущим согласованным изменением требуется свежая проверка HEAD и состава diff; данный commit не гарантирует неизменность ветки в будущем.

## Согласованный контракт

- Raw timestamp — open свечи; event-time close = open + timeframe. Для 5m/15m не смешивать acquisition coverage и момент доступности закрытого OHLC.
- Raw acquisition может хранить свечу с open<TRAIN_END и close==TRAIN_END. Но Engine/evaluator/shadow принимают закрытую информацию только при **close<TRAIN_END**. Equality запрещена до изменения state/journal, а не только при последующей фильтрации отчёта. Guard проверяет вычисленный close самого bar, а не доверяет противоречащему signalClose.
- Availability/knownAt — отдельное ограничение причинности; информация на границе TRAIN_END или позже не переносится назад по event time. Для 15m нужны завершённые constituents и подтверждённая availability/knownAt. Конкретный offset и порядок одновременных событий требуют source review; универсальная задержка не выдумывается. Presence constituents не доказывает aggregation identity. EARLY15 остаётся alert-only.
- Warmup непрерывен; existing eligibility TRAIN_START<=signalClose<SIGNAL_END и purge не расширяются.
- Для фиксации сигнала будущая свеча не нужна. Для shadow fill нужен реально доступный разрешённый open **строго >signalClose+2100ms**; ближайший grid open в signalClose не подходит. Используемая OHLC-информация execution candle также подчинена strict TRAIN cutoff. Если допустимого исполнения нет, fill не синтезируется; pending/no-fill и open-censored не смешиваются с closed trade или zero PnL.
- Frozen engines, стратегия/defaults, execution latency, timeout250 от actual fill, accounting formulae/slippage/funding/recost не меняются этим решением.

## Exact candidate: источники и целостность

Восстановлены **60/60 inventory files**, все размеры и SHA256 совпали: **58 из original emergency + 2 cycle0732 documents из pinned commit `0fd76162d7f118dfe651b137e485a53d626c2028`**, всего 3313091 bytes. Это проверка точных bytes/provenance, не независимая верификация поведения кода.

| Источник | SHA256 |
|---|---|
| `WAVE-B-emergency-2026-12-14.zip` | `7a2aa335b9188727aaafc13b1c61dd1412b2c6e826a00dac85627d320952240a` (совпал с ожидаемым) |
| `WAVE-B-local-checkpoints.zip` | `cb72a4c1f4c465e51159c0b68e534be176e986dbb08d2a0d8e8866e54f421f90` |
| `WAVE-B-independent-review-partial-2026-12-14.zip` | `428d256efe6216c1b0bba50f6bf45c4db2ba09056514e639a72ea3975d7e92b8` |

Безопасность путей/CRC архивов проверена. Пять конфликтующих local assembled copies не overlay-ились и не сливались: использованы исключительно inventory-selected emergency bytes. Current HEAD не использовался вместо отсутствующих оригиналов. Полная per-file provenance, bytes и hashes сохранены в reconstruction manifest. Original candidate archives предназначены для внутреннего восстановления, **не для публикации без отдельного secret screening**; этот handoff не публикует их содержимое или credentials.

## Следующий шаг — не выполнен

1. После отдельного разрешения возобновить **source review** точного восстановленного candidate и frozen protocol: подтвердить реальные API/строки/guards, raw→eligible selection, 15m knownAt, pending/censoring schema, минимальный patch scope и его базу относительно свежего HEAD.
2. Представить **точный patch/diff и список файлов для отдельного approval**. Ожидаемые слои: adapter, шесть wrappers, selection/report только при подтверждении необходимости; shadow guard не ослаблять. Никаких изменений frozen engine/стратегии и скрытого включения P2.
3. Только после разрешения реализации и исполнения — минимальный patch и **targeted regressions**: 5m/15m before/equal/after cutoff; no mutation on reject; raw boundary vs eligible stream; forged metadata; purge boundaries; strict delayed-fill equality; missing next candle/no fabricated fill; censoring; 15m causality. Точный набор определить source review, не запускать все 1113 ради количества. Новые GitHub writes — только отдельным exact approval.

**Ни source review следующего этапа, ни patch, ни новые targeted tests, ни remaining review/probes не выполнены.** Предыдущие supplied review results остаются исторической evidence, не новым PASS.

## Remaining blockers

- Missing-candidate blocker снят только по точным bytes (60/60). API/patch paths/knownAt/schema ещё требуют source review и отдельного разрешённого следующего объёма.
- B-R2 natural/default lifecycle completeness; B-R4 linkage/config/legacy, calendar/schema/property и F2/F3 upstream gate/aggregation trust boundary остаются NOT VERIFIED. Candidate доступен; synthetic проверки не требуют рынка, но не разрешены к запуску этим решением.
- Durable real dataset/archive/manifest/components и независимая привязка data gate к ним отсутствуют. Real raw→normalized identity/completeness, historical 15m aggregation, funding/calendar/mark coverage и full TRAIN acceptance остаются BLOCKED. Synthetic PASS не заменяет эти доказательства.
- Boundary P1 не означает FULL B acceptance. **C NOT RUN**; без независимого FULL-B acceptance, data gate и отдельного разрешения C не запускать. Signal quality, прибыльность и соответствие стратегии Игоря Андреева не доказаны. Рыночные загрузки/API/proxy, tuning, deploy и merge не разрешены.

## Локальные persistent материалы для продолжения

База: `/tasklet/drive/projects/wave/session-2026-12-14/`.

- `CONTRACT-PROPOSAL-RU.md` — полный согласованный по существу контракт/план; исторический draft-заголовок не изменён, актуальный approval зафиксирован этим handoff.
- `original-candidate-packages/` — оригинальные ZIP, не предназначенные к публикации.
- `reconstructed-candidate/` — exact inventory-selected candidate.
- `reconstruction-manifest.json` и `RECONSTRUCTION-REPORT-RU.md` — per-file hashes/provenance и integrity outcome.
- `pinned-cycle0732/` — документы pinned источника.
- `original-review-evidence/`, `PRESERVATION-AUDIT-RU.md`, `publication-plan.json` — исходная review evidence и точный состав сохранения.
- `publish/` — неизменяемый ранее согласованный 8-file snapshot; не редактировать.

Предлагаемый отдельный repo destination этого handoff: `research/frozen-resume-2026-12-14/review-b-2026-12-14/HANDOFF-APPROVED-CONTRACT-RU.md`. Подготовка файла не является разрешением его GitHub публикации.
