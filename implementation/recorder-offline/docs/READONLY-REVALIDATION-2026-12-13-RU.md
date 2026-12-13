# WAVE — read-only проверка checkpoint PR №4

Дата: 13.12.2026. Это docs/evidence-only checkpoint первичной сверки сохранённых материалов. Новая реализация, независимый семантический review и исследование качества сигналов не выполнялись. **Тесты не запускались.** Следующие review, исследование, реализация или тестовый прогон требуют отдельного согласования. Настоящий документ не расширяет README и STOP-CHECKPOINT-2-RU.md и не снимает их ограничения.

## Проверенное состояние

Сначала прочитаны `implementation/recorder-offline/README.md` и `implementation/recorder-offline/docs/STOP-CHECKPOINT-2-RU.md` на полном SHA PR №4.

| Объект | Проверенный SHA |
|---|---|
| PR №4, `implementation/recorder-scanner-offline-checkpoint2-2026-12-13` | `0ab4ba0e415319ba47fca466d49a32009908dfb4` |
| Его base, `implementation/recorder-offline-2026-12-13` (PR №3) | `22f6cfb1bd2377926a0a995636a58f31ae982196` |
| `audit/revalidation-2026-12-13` | `b9dbffe1e1c5882a69fc93bc02a25a3b1d7fc2f3` |
| `main` | `c85efc59a2de44f519701caa2c841d24282dc3ef` |
| `research/f2t-causal-replay` | `8ace9544ba17b616d08a735a55649bc9f2904392` |

HEAD повторно проверены перед подготовкой публикации; изменений не обнаружено. На момент проверки [PR №4](https://github.com/Vladimir7193/WAVE/pull/4) открыт как draft, не merged, без reviews. Compare PR3→PR4: ahead 1 / behind 0, 12 изменённых файлов, без усечения. Compare main→PR4: ahead 28 / behind 0, merge-base равен полному SHA main, без усечения списка файлов.

**Уточнение рабочей ссылки:** immutable commit `c85efc59…` — baseline main, а не вся последующая рабочая документация. Его полное дерево содержит лишь `AUDIT-RU.md` и `Bybit-Wave-Scanner (2).zip`. Recorder README/STOP и последующие audit/research документы находятся на отдельных ветках и в истории PR4. Исходные AUDIT и ZIP в сравнении main→PR4 не изменены.

## Свежая побайтовая сверка

Получены 35 файлов `implementation/recorder-offline/` и исходный ZIP на закреплённом SHA PR4. Для каждого вычислены SHA-256 и Git blob SHA-1 с заголовком `blob <size>\0`.

- **36/36 Git blob hashes совпали** с полным, неусечённым деревом GitHub: 35 implementation-файлов и ZIP.
- **34/34 SHA-256 entries** исходного `implementation/recorder-offline/SHA256SUMS.txt` совпали. Manifest не включает сам себя; его Git blob проверен отдельно.
- ZIP SHA-256: `55c1fd24e5f84f978ae7c201b3a09e14e10fdc0097b254c61ce4c30f60587dd0`.
- Baseline Engine/Scanner/Store побайтово совпали с `waves/src/engine.mjs`, `waves/src/scanner.mjs`, `waves/src/store.mjs` внутри ZIP.
- `baseline/normalize.mjs` побайтово совпал с export-строкой normalizeKlines из ZIP `waves/src/network.mjs`, включая завершающий LF. SHA-256: `44125b7719b4e10d2f7dd0ded522dc0c1262932d614b166c834f327154204974`.

Подробные ожидаемые/полученные hashes и границы набора — в `../evidence/readonly-revalidation-pr4.json`. Это сверка bytes/hash, а не доказательство поведения программы. Она не распространяется на все audit/research документы. Manifest этого docs-only checkpoint сохраняет прежние 34 записи и добавляет только настоящий отчёт и evidence JSON; это не независимо доверенный terminal manifest.

## Исторические свидетельства — не новые тесты

`evidence/tests-stage2.txt` содержит прежний результат **46 pass / 0 fail**. `evidence/tests-postpublication.txt` содержит **39 pass / 0 fail**, а `evidence/postpublication-verification.json` прямо относится к **PR3, commit 22f6cfb1…** (37 прежних text blob checks, 24 manifest entries). Эти числа не являются post-publication проверкой PR4 и не складываются с нынешними 36/34. В настоящей фазе тесты/генераторы/код приложения не запускались, CI/check runs не проверялись.

В PR4 diff не входят baseline Engine/Scanner/Store, исходный ZIP и первоначальные `src/engine.mjs`, `src/recorder.mjs`, `src/archive.mjs`, `src/store.mjs`. Это подтверждает отсутствие изменений этих файлов в PR4, но не заменяет полный независимый семантический review адаптера.

README содержит историческое описание отсутствия Scanner integration, затем уточнение checkpoint2. Читать его необходимо вместе с актуальным STOP2: существует только bounded synthetic Scanner adapter/raw-diagnostics harness, **не полная Recorder/WAL/sidecar/recovery интеграция**. Старое «нет второго транскрипта» также устарело: S01/S02/S03 уже сохранены, что отражено в более позднем recovery checkpoint.

## Сохранённые ограничения

Все STOP2 остаются действующими. Diagnostic records не восстанавливаются Recorder.restore; архивы harness нельзя смешивать с первоначальными Recorder archives, только fresh temporary archives. Нет полной universe/config/epoch reconciliation, concurrent tick safety, HTTP/error/oversize matrix, полного lifecycle/outbox/fault покрытия, rotation/quota/bounded-memory/SIGKILL recovery и production policy. Stale writer.lock остаётся fail-closed, без автоудаления.

Нет доказательства observation readiness, качества или доходности сигналов. Native signal predicates/defaults в этой фазе не менялись; FLAG paused. Не запускались сервер/приложение, market replay, рынок/биржа/прокси, YouTube, уведомления или торговля. Внешний полный market dataset и доступность видео/кадров не проверялись. Секреты не получались и не сохранялись.

## Следующий шаг — только после согласования

Предложение: один bounded офлайн-review существующего Scanner adapter/diagnostic schema и дифференциальных доказательств, затем отдельный проект интеграционного контракта Recorder WAL/sidecar + control/epoch/universe и перечень synthetic invariants/fault tests. **Эти действия здесь не выполнены и не разрешены публикацией checkpoint.** Ни новые сигнальные фильтры, ни FLAG/видео-исследование, ни market observation автоматически не начинаются. GitHub checkpoint сохраняется отдельно от main, без merge/deploy и без изменений исходной логики.
