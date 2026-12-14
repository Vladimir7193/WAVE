# Narrow six-trajectory ENTRY→shadow synthetic smoke

2026-12-14. Continuation base b394b3b316ff41bc6152bca6cade1ac69d26f0c8. Member said80 credits remain; this is the bounded continuation, not a new400 budget. **PARTIAL B / FULL B NOT ACCEPTED / C NOT RUN.**

Implemented entry-shadow-bridge.mjs: from a known Trajectory serialized metadata/journal, take only ENTRY, link setupId/family/direction/time, preserve initialSL and original candidate TP1, verify against native ENTRY levels and positive original risk, then use existing immutable freezeSignalStream. Unknown legacy provenance, inconsistent levels/linkage and existing stream guards fail closed. Non-ENTRY journal events are not trades. This intentionally rejects warmup/purge ENTRYs through existing guard rather than being a full evaluation-window selection adapter; do not use it as a ready market runner.

Actual8/8 PASS, zero skips/failures: each of six actual native stateful variants creates CANDIDATE+ENTRY on synthetic geometry, metadata becomes one frozen stream, strict delayed-open shadow fills/closes at TP1, family summaries correct, exact-net/portfolio claims remain null and native trajectory state unchanged. Two negative/regression fixtures cover unknown linkage/level mismatch and no extra trade from native TP1 lifecycle. Fixture uses test-only ATR/pivot geometry overrides; no frozen thresholds tuned, no market evidence.

Command: node --test train-data/b/entry-shadow-integration.test.mjs > train-data/b/entry-shadow-integration-tests.txt 2>&1

This is one narrow single-opportunity happy-path smoke plus negatives, NOT full six-trajectory→report integration. Missing exhaustive lifecycle/priority, mixed retained/rejected/common-resolved opportunity identities and denominators, actual report/inference and uncertainty/censoring scenarios, EARLY15 separation integration and independent full-B review. Existing shadow114/114 and variants23/23 logs are unchanged prior results, not rerun by this increment. No new reviewer, market/API/data retrieval, C/TRAIN/OOS/author research, main/merge or trading.
