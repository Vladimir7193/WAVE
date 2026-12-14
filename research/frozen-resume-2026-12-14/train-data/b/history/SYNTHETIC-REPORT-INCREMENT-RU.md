# Synthetic final-report increment — 2026-12-14

**PARTIAL B / FULL B NOT ACCEPTED / C NOT RUN.** Parent pinned snapshot bd88f90a4fd8642cb3af0a67a2123e672b58517c. New session approved400 credits including independent review reserve; no market work authorized.

Added offline `synthetic-report.mjs`: native journal validation before evaluation-window selection (warmup/purge ENTRY excluded without resetting Engine); all six actual trajectories into frozen ENTRY streams; Low/Base/Stress re-cost without gate re-evaluation; final report with S1/S2/ALL denominators, EARLY15 alert-only, retained/common-resolved IDs vs B0, conditional distribution/cost/delay diagnostics and fixed-seed paired calendar-week bootstrap (20261214,2000 resamples). Synthetic journal counts deliberately cover entire continuous input, including warmup/purge, not trade denominators. Bootstrap estimand is restricted common-resolved weekly total conditional R, not all-opportunity expectancy; missing pairs are not invented losses. Empty common sets return insufficient sample. Small-sample label is descriptive, not a statistical acceptance threshold. No OOS/portfolio/exact-net claims.

`synthetic-final-report.json` is an actual generated SYNTHETIC example only (one native S1 opportunity per Engine, synthetic config and manually supplied pivots, no market input). It is NOT a dataset report or proof of full lifecycle coverage. EARLY15 test is injected journal fixture, not geometric discovery proof. Continuous-state fixture uses same Engine across warmup boundary but does not demonstrate every lifecycle interaction. Existing broader shadow/variant fixtures remain necessary.

Runtime Node v26.12.1. From train-data/b:
- `node --test synthetic-report.test.mjs` ->12/12 pass,0 skips; actual log `synthetic-report-tests.txt`.
- `node --test shadow-execution.test.mjs variants.test.mjs entry-shadow-integration.test.mjs synthetic-report.test.mjs` ->157/157 pass,0 skips; `synthetic-increment-regression.txt`.
- Adding `input-adapter.test.mjs` ->167 total,166 pass,1 failure,0 skips (`report-increment-regression.txt`). Failure is historical `saved real dataset cryptographic gate only` ENOENT: archive/manifest not present in local pinned source export. It is NOT bypassed or counted as PASS; input adapter's9 synthetic checks passed. Fresh DATA-GATE remains blocked and no archive retrieval was attempted.

Independent FULL-B review is pending on complete current source plus lifecycle increment. No FULL B PASS from these local tests. Complete lifecycle reachability/matrix validation remains open; metadata issues discovered during separate fixture work must be reviewed. No Engine source or frozen protocol change. No market/API/Bybit/proxy access, C, validation/final, gap statistics, merge or trading.
