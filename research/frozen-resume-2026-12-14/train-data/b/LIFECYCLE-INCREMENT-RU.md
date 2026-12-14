# Additional lifecycle fixtures — PARTIAL B, not complete

2026-12-14, after gap checkpoint c0ba178fb6bc5c8b26e65b31d4696940d3a438ae.

Actual `node --test train-data/b/variants.test.mjs` result23/23 PASS, fail/skipped/todo0 (prior13). Added six same-bar candidate→supersession→ENTRY tests, one per actual stateful variant, with synthetic geometry/ATR/pivot overrides explicitly enabled. They check replacementId, one shared new setupId, old ID retained, native no entry-bar exit and one daily entry. Added combined crossing-rejection reasons/no consumed budget; N0 readiness reason; candidate revision0→ENTRY revision1 with restore parity and preserved origin; one-bar native TP1/TP2/TP3 linkage and no duplicate terminal event.

Corrected metadata-only omission: N0 uses actual PR7 ATR readiness, but CROSS_REJECTED previously checked variant name containing ATR and could emit an empty reasons list. It now includes N0 among actual readiness-gated variants. Native Engine source/config/gates/events/state unchanged; no new filters.

Initial same-bar fixture failed for two NET variants because its R/R genuinely failed frozen NET gate. Synthetic price was changed125→126, keeping default NET/minRR thresholds unchanged, so the fixture actually produces candidate and ENTRY under all six. This is test branch construction, not market tuning. Failed21/23 interim output is superseded by current23/23 saved log; no failed market runs existed.

Shadow114/114 PASS after adding two raw-SL-open entry regressions. Adverse entryFill (not raw open) is the existing delayed-entry geometry basis: an equality raw open may become valid after adverse entry slip and immediately stop. No revised RR gate or exact-fill claim.

Narrow independent gap review PASS is preserved in GAP-OPEN-INDEPENDENT-REVIEW.md with its isolated112-test log. It predates the two additional entry fixtures and lifecycle increment; do not call it independent full-B acceptance or imply review of these additions.

Still missing: exhaustive feasible native S1/S2 priority and lifecycle/crossing combinations, independent full metadata review, actual six trajectories→ENTRY stream→shadow→report linkage, stable retained/common-resolved opportunity identity/denominators, complete family/EARLY15 separation/uncertainty/censoring/tie-DD report contract and bounded inference. Separate building-block PASS counts do not satisfy these. No current dataset bytes, fresh DATA-GATE or C budget clearance. No C/market/validation/final/author research/trading/Telegram/main/merge.
