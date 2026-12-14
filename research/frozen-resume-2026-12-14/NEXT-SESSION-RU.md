# Следующая сессия

Цель: frozen comparison, не fresh smoke. Прочитать AMENDMENT-PROPOSAL-RU.md: предложен новый TRAIN-only dataset [2025-11-01,2026-07-08), gate принятия ещё не пройден. В исходный frozen protocol не вносились изменения. Никаких свечей/adapter/tests/TRAIN/VAL/FINAL не исполнено. Новый потолок400 общий, сохранять80 резерв. PR9 отдельный docs checkpoint от PR7; main/merge запрещены. Единственный direct time probe403; user-provided proxy now allowed for ONE bounded time probe per coordinator, no credentials in docs/logs. Результат probe записать отдельно. Никаких broad downloads до принятия amendment.

Proxy time probe completed: HTTP200 retCode0 (public serverTime1797226276242). No historical data probe/download. After explicit amendment acceptance, bounded first/last window availability checks are the next data step; no large jobs now.
