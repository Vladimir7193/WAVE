# WAVE PR13 — checkpoint после статического review

2026-12-14. Актуальный статус: R1 уже опубликован в https://github.com/Vladimir7193/WAVE/pull/13, open draft; ветка `fix/r1-transactional-cold-engine-2026-12-14`, reviewed head `bf2808aa36b451905448cadc821e7a162564ab75`, base `ff8387a16d355489d1a3e44c64cc2c9770a0c97c`.

Это дополнение к историческому pre-publication checkpoint, не повторная публикация R1. `PUBLICATION.json` в reviewed commit не найден; существование и pins PR проверены непосредственно. Не создавать duplicate PR, не повторять прежний approval и не запускать replay заново.

## Результат этой сессии

Статически проверены runtime patch, новый test, normalizer/Engine input guards, raw TAP/exits и сохранённые полные replay JSON. Прочитанные 38 blobs сверены с immutable Git tree, 37 manifest SHA256 совпали. Деревья base/head показывают 64 изменённых пути и только один runtime source change — Scanner.

Блокирующего дефекта в узком R1 patch не найдено. Целевая доказательная база достаточна для retention/retry regression, не для production readiness. Сохранённые результаты: R1 before 10 pass/9 fail exit1 → after 19/19 exit0; native 17/17 обе стороны; replay 48/48, 11 synthetic scenarios обе стороны; полные прежние config/checks/scenarios/fixtures/robust равны. Новых тестовых запусков в этой сессии не было.

Полный вывод, severity и file:line: [REVIEW-RU.md](REVIEW-RU.md).

## Следующее решение

Рекомендован R2: согласовать fail-closed политику конфликтующих duplicate candles и узкие offline fixtures; затем отдельное разрешение на реализацию. R3 positive-price validation — следующий технический кандидат. Изменения стратегии не доказаны и не разрешены. **Ожидать согласия Владимира, не реализовывать автоматически.**

Полная suite, Node24 parity, persistence/live delivery, historical/OOS/PnL/author certification не доказаны. FULL B NOT ACCEPTED / C NOT RUN. Никакого merge/deploy, Bybit/Telegram live access, proxy use или сделок.

Эта документация предназначена для отдельного docs-only commit в существующую PR13 branch после точного approval. Перед исполнением повторно проверить head/base; при drift остановиться и переподготовить review/approval. Новый commit изменит head, но reviewed runtime pin выше останется прежним. После записи сохранить фактический docs commit SHA отдельно; не утверждать публикацию этой документации до успешного write.
