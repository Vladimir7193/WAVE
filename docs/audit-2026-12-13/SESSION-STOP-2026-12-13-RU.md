# WAVE — срочное сохранение 13.12.2026

Пользователь попросил остановиться и сохранить работу. Новые исследования и реализацию не начинать.

## Сделано
- Прочитаны исходный код и предыдущие checkpoint; код/стратегия/main не менялись, рынок/сервер/тесты/торговля не запускались.
- Recovery опубликован: audit/revalidation-2026-12-13, commit 31993ace5aabac89ac12984eb6f03ab9fa7d4ee4.
- Подготовлен S1-S2-OBSERVATION-PROTOCOL-2026-12-13-RU.md (рядом с этим файлом), SHA256 3b91d394db54414984eb83b37ca53d9333e166510f14e13ecf94c8bfd0a3d84b.
- Протокол опубликован после одобрения req_b3p34bat2x0kbyxtprvc: commit 5c441d3cbd6dd12775937022a4b1f7aaf436c1a9 в audit/revalidation-2026-12-13. GitHub: https://github.com/Vladimir7193/WAVE/blob/5c441d3cbd6dd12775937022a4b1f7aaf436c1a9/docs/audit-2026-12-13/S1-S2-OBSERVATION-PROTOCOL-2026-12-13-RU.md . Одобрение израсходовано; повторять push нельзя.

## Продолжить в следующей сессии
1. Прочитать README.md, этот STOP, recovery и протокол. Проверить текущий audit HEAD и наличие протокола в docs/audit-2026-12-13/.
2. Владимир согласовал «Подготовь план регистратора» (msg_a4xmssn0cbwcqy66fv79), затем срочную остановку (msg_j2921jjy1xntvtb9vww1). План регистратора пока НЕ подготовлен. Начать с docs-only плана, а не реализации.
3. План должен описать точки регистрации engine/scanner/network, append-only архив, schema/event IDs, исходные timestamps/known_at, warmup/catchup/gaps/stale/dedup/restart, связь кандидатов S1/S2 и приоритет S2, сохранение effective config/revision, критерии полноты и офлайн-проверки без рынка. Не менять сигнал-логику. Согласовать план до реализации.
4. Native S1/S2 lifecycle не смешивать с historical B/F2T (1000 USDT, delayed-open, TP1/SL/250 noBE и costs не автоматически применимы к live S1/S2). ENTRY reference не executable fill; minRR не achieved R; текущий журнал не полный архив и не backtest.
5. FLAG — отдельный уже выбранный паттерн, не S2; его опоры и конкретные правила не согласованы. Этот трек остаётся на паузе.

## Ограничения
Не запускать рынок/paper/replay/торговлю/уведомления, не скачивать данные, не менять код/стратегию/main и не merge без отдельного согласования. Секреты прокси не сохранять. Всю рабочую документацию сохранять в GitHub через разрешённые записи. Основной контекст и исходники: recovery-2026-12-13/; рабочая история: a_vtjhyfh5d4cwg32n9jeh и a_1ytdxpg7m6t827f7hx2f.
