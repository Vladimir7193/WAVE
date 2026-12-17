# Независимое ревью корректности — 17.12.2026

Проверен фактический diff к распакованной базе 4a3c7dec9e6488fa3bada356db6beaecb2b1825e. Существенных блокирующих проблем в рамках исправлений не найдено. Это не аудит прибыльности, стратегии, безопасности или live-интеграций.

Независимый повтор: npm ci --ignore-scripts --no-audit --no-fund, npm test — 39/39, npm run check — успешно. Bybit и Telegram не вызывались. Дополнительно проверены сброс непустого legacy series, отмена только pending, однократное увеличение revision и идемпотентность после рестарта, явная неизвестная старая ревизия, сохранение invalidation EARLY15 без готового ATR. Изменения fixture соответствуют новой семантике готовности ATR.

Ревью распространяется только на файлы с SHA-256 ниже. Публикующий должен сверить GitHub commit с этими отпечатками. Нет разрешения на merge или торговлю; ограничения журнала и отсутствие доказанного улучшения доходности сохраняются.

## Проверенные SHA-256 (пути относительно waves/)

```text
b90a9472589f11cca49e94886a13ebf73bfe9ae9a555338978924ff673a243d6  server.mjs
5c66bae5985d74507d19f55ec31fe385b4ed3af22165e6a8f009c3a7e1615878  src/engine.mjs
41a916e5ead5f499314d70b2540038455785b422660127afe3e7dbbcc65f3688  src/network.mjs
e97f655b67b318ecd5afb14d8d0732d5a23d2a3cb34e273ff19648474cdfb596  src/policy.mjs
0cd6006ef6b769cd38f2d2f95567fde66fda8be07cf07eda53e216fe037148fd  src/scanner.mjs
f5934aa500b64fd223fcb97b39f7d0b4e16238f5b5223ab07daa9196cdc34e4c  src/telegram.mjs
a3c58d89a37c4ed358cb3e5edbac569d9ff752eaa60dfb56557458473a278f84  test/engine.test.mjs
49827bb85dea606cfaa64d8fa6af8ada6b6935175d89641f3998ee7ba3c216bd  test/system.test.mjs
f637feaca3f388055c1b94e65e5cf54d923e2f25226a071d5d3ab71221e74868  test/http.test.mjs
ab81c7593c7ac2ac2d8f8e268fe2f214787e1e47fa49e5d1d852a5a253112cac  test/regressions.test.mjs
```
