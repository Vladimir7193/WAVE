# WAVE — Stage B: доступность свечей и Scanner, 17.12.2026

После Stage A `50b4781f5202808bb50137dfc9c0bb21d1c77042` и согласования «Да, запускай оба этапа». Изменения только test/evidence/docs; production, зависимости/lockfile, defaults и торговые правила **не менялись**. Stage A readback:17 новых/изменённых файлов совпали,4 production modules совпали с исходными локальными байтами. PR #15 не сливать.

## Результат

Новый `waves/test/signal-availability.test.mjs`: **9/9 pass**, без skip/todo, с offline preload. Независимый локальный review и повторный запуск также9/9. Восемь новых Stage A фикстур остаются исходными; B использует long DEFAULTS S2/EARLY15 для контролируемого времени, а не добавляет новые рыночные случаи.

1. Два raw-adapter теста (5m/15m): настоящий `Bybit.candles` со stub `Bybit.get`, raw reversed rows; последняя свеча даёт настоящий ENTRY/BREAKOUT из Engine. На close−1/close/+1999 не допускается, состояние/журнал строго равны префиксу. Изменение OHLC исключённой свечи не влияет на префикс. На+2000 допускается и даёт ровно один целевой сигнал, time=close. Поздний server response с fixed asOf до/+2000 соблюдает границу; будущий asOf не обходит более ранний exchange clock.
2. Шесть Scanner cases:5m/15m × host offsets0/+120000/−120000. Полный finite-seed warmup (requiredBars, реальные raw страницы и normalization), **внутренний Engine действительно выдаёт ENTRY/BREAKOUT**, но Scanner journal/outbox пусты. Состояние Engine после warmup равно replay на том же seed с tickSize пары. Следующая копия синтетического пути создаёт новый отдельный ENTRY/BREAKOUT после warmup; запись/очередь ровно одна, event.time/observedAt/configHash/historySeed/delivery проверены; дубли sync не удваивают журнал. Telegram — eligibility stub, доставки нет.
3. Один тест изоляции TF **внутри одного symbol**: обратный порядок cold sync и изменённый будущий15m suffix не меняют 5m Engine/торговую проекцию журнала; 5m ENTRY обязателен. Cross-symbol isolation, произвольные API delays и симметричная15m-проекция не заявляются.

Config Scanner: DEFAULTS с **useS1=false**, явная изоляция S2, не полный default-path Scanner. Exact DEFAULTS Engine paths проверены Stage A. Warmup строится детерминированно: leading flat105 до нужного requiredBars, затем полный S2/EARLY fixture, затем новая копия с непрерывными временами. Это конечный reset-seed, не эквивалент бесконечной истории.

### Важное различие времени

Адаптер допускает свечу на close+2000. Scanner query guard следующей свечи ждёт close+3000; тест проверяет отсутствие запроса на+2000 и запись после фактического sync на+3000. Мутация свечи в Scanner на+2000 — **unqueried throttle probe**, не дополнительное доказательство отклонения запрошенной open-свечи; последнее доказано raw-adapter тестами. event.time=exchange close, observedAt=контролируемые локальные часы; при offset+120s observedAt может быть численно раньше event.time. Нет обещания доставки ровно через2s.

## Команды, evidence и честные ограничения полного запуска

```sh
npm --prefix waves ci --ignore-scripts --no-audit --no-fund
sh waves/test/run-signal-availability.sh
# 9/9, strict offline preload
```

Широкий explicit guarded inventory: **131/131 pass**, без fail/skip/todo (все текущие suites кроме HTTP smoke). Команда:

```sh
cd waves
node --import ./test/support/causality-offline-guard.mjs --test test/engine.test.mjs test/history.test.mjs test/regressions.test.mjs test/system.test.mjs test/signal-causality-s1.test.mjs test/signal-causality-s2-early15.test.mjs test/signal-availability.test.mjs
```

Все логи: `evidence/signal-availability-2026-12-17/`, включая package install, environment, raw SHA256 и ошибки широких попыток. Установлены8 locked packages без lifecycle scripts, package/lock не изменены.

**Не утверждать, что npm test зелёный.** Попытка штатного `npm test` не проходит: прежний S1 suite требует explicit offline preload (без него assertion OFFLINE_GUARD закономерно падает; возник ECONNREFUSED для loopback127.0.0.1:1), а loopback HTTP smoke не успел подтвердить ready в своём коротком startup wait. Отдельный `node --test test/http.test.mjs` также0/1: ready assertion, без диагностического текста child logs; причина не доказана. Не менять production или прежний timeout без отдельной диагностики. HTTP smoke отключает exchange worker/Telegram и использует localhost; guard полного offline набора запрещает и localhost, поэтому его нельзя механически применить к HTTP smoke. Новые B tests внешнюю сеть не используют.

Первичные B failures оказались ошибками test oracle: normalize удаляет tickSize (Scanner добавляет pair tickSize), а projection по ключам первого CANDIDATE теряла rr последующего ENTRY. Исправлены только тесты: единый pair tickSize в oracle и проекция по каждому событию. Это не production bugs. После исправления B9/9 и независимый9/9. Нет заявленного найденного production-дефекта.

Остаются за пределами: source-code mutation right-window, ATR-ready ties, полный intrabar lifecycle, persist/restart Scanner, cross-symbol и все schedule delays, реальный market/OOS/исполнение/доходность/точное соответствие Андрееву. Для новых торговых правил нужна формальная спецификация/уроки с таймкодами. Сохранить stage B отдельным согласованным push и проверить readback; не merge. Следующей сессии начинать с этого checkpoint и полного signal-causality плана, не со старого cold1000 ограничения.
