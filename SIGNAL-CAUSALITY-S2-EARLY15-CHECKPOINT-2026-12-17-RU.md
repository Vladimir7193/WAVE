# WAVE — S2/EARLY15 offline checkpoint A, 17.12.2026

Продолжение `384f03d6144ca3440a281240f13f19b2bc158986`, ветка `improve/scanner-correctness-2026-12-17`. Менеджер согласовал оба этапа: «Да, запускай оба этапа». Это **только тесты**, без изменения production, defaults, правил стратегии и интерфейса. GitHub push отдельно требует разрешения. PR #15 не сливать.

## Состав и непустой oracle

Восемь явных синтетических JSON OHLCV: S2/EARLY15 × long/short × DEFAULTS/diagnostic. Короткая сторона — полное отражение около K=300, не независимый рынок. Config/seed/knots/static manifest хранятся в каждом файле. Прогрев ATR получен свечами; candidate/active/early/pivots/ATR не присваиваются. Диагностический config: left=2/right=3/atrLen=5/swingATR=0/minRR=0/breakoutATR=0; для S2 ещё useS1=false. DEFAULTS проверяется глубоким равенством с реальным DEFAULTS, включая useS1=true.

| Семейство и config | На каждой стороне |
|---|---|
| S2 DEFAULTS | S1 CANDIDATE@108 без ENTRY; S2 CANDIDATE@153 → ENTRY@157 → TP1@165 → TP2@180 → TP3@199 |
| S2 diagnostic, useS1=false | S2 CANDIDATE@153 → ENTRY@157 → TP1@165 → TP2@180 → TP3@199 |
| EARLY15 DEFAULTS и diagnostic, close | ровно BREAKOUT_15@71, ENTRY/active/расход риска отсутствуют |

Итого основные manifests дают 4 S2 ENTRY и 4 BREAKOUT_15; это не восемь независимых рыночных сделок. Парные wick-контроли отдельно дают BREAKOUT_15@70; это варианты тех же фикстур, не дополнительные независимые случаи.

### Независимая арифметика

S2 long knots: `(0,105),(30,100),(45,117),(60,115),(75,125),(90,120),(105,130),(120,120),(135,125),(150,115),(210,175)`; линейная интерполяция, o=c, h=c+.1/l=c−.1. Pivot prices `[99.9,117.1,114.9,125.1,119.9,130.1,119.9,125.1,114.9]`, индексы 30/45/60/75/90/105/120/135/150. Импульс 30.2, ABC depth=15.2/30.2. Линия p5–p7 убывает на 5/30 за бар; на 156 close121 ниже линии121.6, на157 close122 выше121.4333, включая default ATR-buffer. Цели `[130.1,114.9+30.2,114.9+30.2*1.618]=[130.1,145.1,163.7636]`. При росте на1/бар после150 high впервые касается целей на165/180/199. SL и RR отдельно проверяются простой Wilder recurrence теста; production ATR не читается как oracle.

В DEFAULTS ранний S1-кандидат допустим и не входит (RR-фильтр при пересечении не проходит), позже заменяется S2 без SUPERSEDED. В isolated useS1=false проекция S2 совпадает. Тест не вводит новый lifecycle-контракт.

EARLY15 long knots `(0,105),(30,100),(45,110),(60,105),(90,120)`, pivot 30/45/60, level110.1. P2 подтверждается63, close на70=110 ещё не пробой, на71=110.5 — пробой. Парная свеча70 с high110.3 (short low189.7) проходит wick-режим, но не close; отдельный одновременный прокол invalid даёт отмену, не breakout. Это проверка текущей независимой гипотезы, не завершения Elliott W3 и не HTF gate для 5m.

## Что проверено

- Основной suite: **40/40**, без fail/skip/todo. Обязательные manifests включают тип/setup/индекс/направление/close-time/pivotTime/цену и уровни S2, а не только counts.
- 1208 независимых prefix replay (211×4 +91×4), exact events и состояние на каждом разрезе.
- 96 suffix variants (aggregate non-vacuity, не требование различия каждого исхода) на armed/ENTRY/TP/BREAKOUT-разрезах (рост/падение/flat/oscillation): старое состояние и события неизменны, хотя бы одно будущее действительно меняется.
- ConfirmedAt каждой точки по right-window; реальные candidate/active/early состояния. Двадцать JSON checkpoint restarts (S2 armed/ENTRY/TP1 и EARLY armed/post-breakout). Дубли/out-of-order после полного пути — no-op.
- Парные side/feature negative; S2 неправильный ABC retrace; S2 isolated projection (для defaults это сравнение с включённым S1; diagnostic уже изолирован); EARLY wick/close/invalidation. Runner mutations lost ENTRY/BREAKOUT и backdated event отвергаются manifest; это **не source mutation right-window**.
- Offline preload ранее проверен S1 suite и включён в runner. Он не OS sandbox.

## Воспроизведение

Из корня репозитория:

```sh
cd waves
node --import ./test/support/causality-offline-guard.mjs --test test/signal-causality-s2-early15.test.mjs
cd ..
sh waves/test/run-signal-causality-stage-a.sh
```

Логи/окружение/raw SHA256: `evidence/signal-causality-s2-early15-2026-12-17/`. Combined runner включает 17 baseline +25 S1 +40 новых = **82 теста**, не 82 независимых торговых сценария. Это scoped Engine suite, не полный npm test. Node указан в environment.txt. Установку locked зависимостей для будущего интеграционного этапа выполнять отдельно; Engine suite зависит только от Node.

## Ограничения и следующий этап B

Этап A не доказывает server-time доступность свечей, Scanner suppression/observedAt/изоляцию TF, полный no-repaint, доходность или точную стратегию Андреева. Нет новых правил из ссылки на канал; для изменения правил нужны видео/таймкоды либо формальная спецификация. Windows/другие версии Node не проверены. Intrabar ветки, равные ATR-ready high/low, source mutation и Scanner restart остаются отдельным покрытием полного плана.

Далее: raw Bybit.get stubs для 5m/15m close−1/close/+1999/+2000, fixed asOf; mock-only Scanner с полной finite-seed историей, непустыми внутренними warmup-сигналами (без записи/Telegram) и новым живым сигналом. `event.time`=close, eligibility адаптера=close+2000; query guard Scanner может ждать close+3000 и polling, local observedAt не обязан численно быть позже exchange close при clockOffset. Нельзя выдавать Engine-only тест за доступность от биржи. Никаких live exchange/Telegram/proxy/секретов.

Если B выявит production bug — сохранить failing replay и запросить отдельное решение; не менять правила ради зелёного теста. Сохранять следующий checkpoint отдельно, не переписывая прежние evidence. Рабочие документы и этот handoff включать в согласованный GitHub commit; проверить readback и head перед следующим push.
