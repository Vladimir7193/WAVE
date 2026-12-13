# WAVE — продолжение после подготовки плана регистратора

13.12.2026. **Статус: план подготовлен для согласования; реализация/наблюдение не разрешены.** Этот файл — проект документации, не подтверждение публикации или принятия плана.

## Читать в следующем сеансе
1. `RECORDER-PLAN-2026-12-13-RU.md` рядом с этим файлом — полный план с архитектурой, архивом, clocks/IDs/gaps/restart и offline acceptance matrix.
2. `S1-S2-OBSERVATION-PROTOCOL-2026-12-13-RU.md` @ `5c441d3cbd6dd12775937022a4b1f7aaf436c1a9`.
3. `SESSION-STOP-2026-12-13-RU.md` @ `fab594c3b3c933ae22e8926e3cbfaadd5291d834` — найденный последний STOP; вложения STOP в новом поручении не было.

Репозиторий: https://github.com/Vladimir7193/WAVE . Проверенный audit HEAD до этого документа: `fab594c3b3c933ae22e8926e3cbfaadd5291d834`; он на 1 docs-only commit впереди переданного checkpoint. Main/reference: `c85efc59a2de44f519701caa2c841d24282dc3ef`. Перед продолжением повторно проверить HEAD и workflows.

## Что сделано / не сделано
Прочитаны протокол и оба repo STOP, исходники из GitHub ZIP; сверены исходные SHA-256, ветка/разница и workflows. Подготовлен только план. Код и настройки не менялись; сервер, исходные скрипты, тесты, replay, рынок, наблюдение, Telegram и сделки не запускались; запросов к бирже не было. Новых результатов качества сигналов нет.

План требует append-only capture до normalization/dedup/trimming; native emit+read-only branch trace, sidecar links, effective manifest, warmup/catchup/reset/censor semantics, WAL+verified checkpoint/recovery и synthetic differential/fault-injection проверки. Существующий state/UI/Telegram не полный архив. Регистратор не улучшает сигналы.

## Следующие gates
1. Получить согласование плана и отдельно разрешение реализации в новой отдельной ветке без изменения сигналов и только офлайн-тестов.
2. Согласовать storage/durability/backup/retention/quota/checkpoint cadence/overhead и layout распакованных исходников (в baseline они только в ZIP).
3. Только после офлайн-приёмки — отдельное разрешение наблюдения без сделок с frozen config/universe/окном/бюджетом/полнотой. Затем отдельно одно улучшение против baseline.

«Флаг» остаётся на паузе; EARLY15 отдельно. Native ENTRY reference не fill; minRR не achieved R; historical B/F2T execution/costs не переносить автоматически. Секреты/прокси/токены не сохранять. Main/ZIP/стратегию не менять, merge не выполнять. Docs push требует нового точного разрешения; старые approvals использованы. В проверенном дереве нет Actions workflows, но неизвестные external hooks всё ещё возможны.
