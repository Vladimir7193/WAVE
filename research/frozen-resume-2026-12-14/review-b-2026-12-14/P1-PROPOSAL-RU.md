# P1 — exact candidate восстановлен, предлагаемый diff (НЕ ПРИМЕНЁН)

2026-12-14. **FULL B NOT ACCEPTED / C NOT RUN.** Этот документ supersedes source-availability blocker, но не стирает исторические `P1-SOURCE-BLOCKER-RU.md` и `STATUS-RU.md`.

## Provenance и база

После предоставления архивов повторно первым GitHub чтением проверен actual PR9 HEAD: **`687e6ec104c1d6eb01d5cef53ede7c8a0266d6d7`**, branch `smoke/fresh-btc-2026-12-14`. Это документационный successor прежнего HEAD.

Все три package SHA256 совпали с handoff; CRC/path/symlink provenance проверены без исполнения project code:

- emergency: `7a2aa335b9188727aaafc13b1c61dd1412b2c6e826a00dac85627d320952240a`;
- local-checkpoints: `cb72a4c1f4c465e51159c0b68e534be176e986dbb08d2a0d8e8866e54f421f90`;
- independent-review: `428d256efe6216c1b0bba50f6bf45c4db2ba09056514e639a72ea3975d7e92b8`.

Восстановлено **60/60 файлов, 3313091 bytes**, каждый size+SHA256 соответствует `candidate-inventory.json`: ровно 58 `snapshot/` emergency bytes + 2 cycle0732 документа из pinned `0fd76162d7f118dfe651b137e485a53d626c2028`. Local-checkpoints не overlay-ились; HEAD не использован для восстановления. Подробности — локальные `provenance/reconstruction-manifest.json` и `reconstructed-candidate/`. Original packages не предлагаются к публикации.

## Точный scope `PROPOSED-P1.patch`

Patch — текст unified diff относительно **exact candidate**, не применён ни к candidate, ни к branch. Он затрагивает только три файла под `research/frozen-resume-2026-12-14/train-data/b/`:

1. **`input-adapter.mjs`**. Прежняя raw structural validation выделена в private `rawBar`: boundary acquisition row close==END остаётся валидируемой raw evidence. Public `engineBar` дополнительно отвергает computed close>=END. `schedule` проверяет raw continuity/constituents до удаления недопустимой информации, затем выпускает только close<END и availableAt<END. Sort по availableAt с прежним 5m-before-15m tie-break. Independent `runSynthetic` guard вычисляет close из bar, проверяет exact согласованность signalClose/availableAt/decisionAt до push; поддельный signalClose не спасает boundary bar. `strictFillIndex` дополнительно исключает 5m execution candle с close>=END, не меняя strict open>close+2100ms.
2. **`variants.mjs`**. Один общий `Trajectory.push` guard покрывает **все шесть** wrappers: `B0`, `B+L`, `B+ATR+L`, `B+NET+L`, `B+ATR+NET+L`, `N0`. Guard computed close>=END и non-safe integer timestamps срабатывает до snapshot/native push/record. Шесть отдельных файлов не существуют и не создаются. Frozen engine sources не меняются.
3. **`synthetic-report.mjs`**. ENTRY close==TRAIN_END отвергается до eligibility/purge selection; BREAKOUT_15 alert timestamps также проверяются на strict causal scope до включения в alert metrics. EARLY15 остаётся alert-only.

**Shadow, bridge и frozen engine/accounting files не меняются**: shadow `validateBars` уже использует `t+STEP>=TRAIN_END` rejection; frozen stream guard bridge уже исключает signalClose>=SIGNAL_END. Latency/timeout250 от actual fill, costs, R0, funding, defaults и native strategy остаются прежними.

## 15m timing — что подтверждено чтением, а что нет

Exact `rawBar` требует 15m `row[7] == t+900000+2000`. Frozen protocol задаёт availableAt=close+2000, decisionAt=close+2100. Поэтому patch сохраняет **существующий подтверждённый для этого source offset**, не выдумывает общий новый. Scheduler проверяет три constituents до выдачи 15m и сортирует по availability; при одинаковом close/availability 5m идёт перед 15m, как и раньше. Это модель batch scheduling закрытых rows, **не доказательство фактического исторического receipt time**. F3 aggregation identity и upstream trust остаются NOT VERIFIED: наличие трёх rows не подтверждает OHLC aggregation. Patch не добавляет P2 и не делает маркетинговых заявлений о real causality.

## Важная граница применимости к branch HEAD

Файлы HEAD получены **отдельно только для сравнения preimages**, не для candidate restoration:

| Файл | Candidate SHA256 | Совпадение HEAD |
|---|---|---|
| input-adapter.mjs | `1a37db6139852bc8c63d27c3d649fa63162baf79eec97434e8355852e3451f0f` | да |
| variants.mjs | `489b25bb33d38d532b6ef0e3acdb5f14a358a7a7cfbd0809f4d1d3b649b7e05b` | да |
| synthetic-report.mjs | `98ab4c1824ccf2b8fe983ecd9f93133436699868063085484c914a87a79f288b` | **нет** |

HEAD synthetic-report SHA256: `5906de36bcb40c1f2a5bc232e1b420919179392ce465830acce501641efd927b`. В нём отсутствуют candidate `readFileSync` import, single-symbol report guard и runtime/implementation-hash provenance; вместо них старое provenance description. Это известное расхождение assembled branch vs emergency-selected bytes, не основание перезаписать branch целым candidate файлом.

Предлагаемые selection hunks не затрагивают эти отличающиеся области по статическому чтению. Но **apply/check/rebase НЕ выполнялись**; branch-ready whole-file replacement не подготовлен и небезопасен. Перед реализацией нужно отдельно согласовать точный branch-targeted diff с сохранением существующих branch изменений либо явно согласованное восстановление missing candidate enhancements. Это не скрыто включено в P1 patch. Per-file comparison сохранён в `provenance/proposal-preimages.json`.

## Targeted regressions и approvals

Подробный `TARGETED-REGRESSIONS-RU.md` остаётся планом; source-confirmed дополнения ниже. Все tests/probes **UNEXECUTED**:

- `input-adapter.test.mjs`: изменить старое positive ожидание `engineBar(END−300000,5)` на strict reject; аналог для 15m. Полный raw suffix boundary принимается scheduler как evidence, но не выдаётся; gaps/invalid OHLC/missing constituents всё ещё reject до filtering. Последний permitted 5m open=END−600000, 15m open=END−1800000.
- Для `runSynthetic` spy: boundary actual close при forged early signalClose; safe early close с forged availableAt>=END; mismatched decisionAt; equality/after — push count0. Earlier valid sequence до отвергнутого item может законно уже изменить state; обещание no mutation относится к самому rejected item, не rollback всего batch.
- Все шесть `Trajectory` ×5m/15m: valid before/equal/after; serialized engine+metadata+journal+legacyUnknown неизменны после rejected push. Не запускать `loadVariants` для подготовки — он пишет generated modules.
- `strictFillIndex` существующие fixtures используют `{t}` без tf: сохраняется API **5m** opens; добавить execution close equality/after, no eligible future open→−1. Не обобщать helper на 15m execution.
- `synthetic-report.test.mjs`: ENTRY и BREAKOUT_15 before/equal/after cutoff; boundary должен throw, а не попасть в PURGE/excluded/alerts. WARMUP/SIGNAL_END eligibility unchanged.
- `shadow-execution.test.mjs` и узкий integration: strict delayed equality, missing next candle→pending/no-fill, existing open position→open-censored, execution OHLC boundary reject; нет fabricated fill или zero-PnL. Existing shadow strict guard не ослаблять.
- Continuous warmup, purge endpoints и frozen source pins unchanged; no full1113 repeat, no remaining matrix validations без отдельного согласия.

Нужны отдельное согласие на применение **точного branch diff** и отдельное требуемое согласие на checks/tests. Сейчас **нет patch application, syntax checks, imports/project execution, tests, probes, matrix, API/proxy/рынка/C или GitHub writes**. Нового behavioral PASS нет. Exact restoration — только provenance PASS, не behavioral acceptance.

## GitHub handoff

Предлагаются только два **новых** документационных артефакта в существующей review папке, чтобы не стирать historical blocker:

- этот документ → `research/frozen-resume-2026-12-14/review-b-2026-12-14/P1-PROPOSAL-RU.md`;
- текст patch → `research/frozen-resume-2026-12-14/review-b-2026-12-14/PROPOSED-P1.patch`.

Публикация patch-файла — сохранение предложения, не применение code. Before write fresh HEAD/path verification и exact approval координатора. Restored tree/packages/working provenance не включать в commit. Реальный durable dataset/archive отсутствует: data gate BLOCKED; B-R2/B-R4/F2/F3 NOT VERIFIED. **FULL B NOT ACCEPTED / C NOT RUN.**
