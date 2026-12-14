# WAVE — R2 stage 1 checkpoint

2026-12-14. PR13 уже содержит опубликованный R1 и review docs; текущая проверенная head `19cd077622eaba58b38d008ede99368c2ea46fff`, ветка `fix/r1-transactional-cold-engine-2026-12-14`, base `ff8387a16d355489d1a3e44c64cc2c9770a0c97c`. Reviewed runtime pin `bf2808aa36b451905448cadc821e7a162564ab75` остаётся отдельным от docs head.

Владимир согласовал план R2. На этом этапе подготовлен только [контракт и test design](CONTRACT-RU.md). Identical collapse и conflicting-OHLC reject — подтверждённая часть плана; volume-only reject — рекомендация, требующая решения. Runtime implementation ещё не разрешён.

Изменений runtime, созданных executable tests/fixtures или новых test runs нет. Существующая AB/BA baseline evidence сохранена раньше и не выдаётся за новый запуск. Текущий adapter immutable blob проверен повторным чтением; PR open draft/head/base также проверены.

На продолжении:
1. Получить решение по volume-only duplicates и отдельное разрешение на implementation.
2. Узко реализовать offline regression fixtures/tests, показать baseline failure без изменения source; не повторять replay или полные suites.
3. Только затем минимальный adapter-only patch и тот же test after; не менять стратегию или R3 автоматически.

Эти два документа подготовлены для docs-only commit в существующую branch после exact approval; запись пока не выполнена. Перед исполнением перепроверить head/base, при drift остановиться. Не создавать PR-дубликат и не переиспользовать consumed approvals.

Budget checkpoint сохранён до дальнейшей работы: последние сообщённые координатором расходы сессии — около 326 total credits до подготовки этих документов. Это промежуточная, не финальная сумма; не продолжать тестовую разработку в текущем остатке автоматически.

Никаких merge/deploy, live Bybit/Telegram, proxy use или сделок. Стратегия/ATR/body не менялись. FULL B NOT ACCEPTED / C NOT RUN.
