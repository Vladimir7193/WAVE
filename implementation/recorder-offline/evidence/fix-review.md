# Targeted fix review — recorder offline checkpoint

2026-12-13. Static-only follow-up by an independent reviewer.

Compared original input implementation with this publication tree: `src/recorder.mjs`, `src/engine.mjs`, `tools/instrument-engine.py`, and the four appended regression tests. Did not rerun the long suite; **39/39 is the coordinator's reported result**, not an independently rerun result of this follow-up.

## Conclusion

**No new blocking issue identified in the targeted changes for a fresh-archive, synthetic offline prototype checkpoint.** The three original findings targeted for correction are addressed by inspection:

- `src/recorder.mjs:13`: snapshot config now cloned, removing the exported-snapshot alias.
- `src/recorder.mjs:82–85`: native OHLC rejection precedes BEGIN; native-date representability is checked only when the native timestamp guard would not return a no-op. This addresses the malformed OHLC and finite out-of-Date-range poisoning cases without rejecting the native out-of-order date no-op case.
- `src/recorder.mjs:43,49,57–58,67–68`: EARLY15 now has its own bootstrap/reset/transition ID and namespace; event association occurs before BREAKOUT clearing, preserving the emitted idea ID. Early terminal reasons are recorded and sidecar persists through the existing checkpoint/replay path.
- Generated Engine EARLY additions consist of trace snapshots around original mutations. Generator replacements match these additions. **No change to signal predicates, ordering of native assignments/emission, or native event payload construction identified.**

## Non-blocking qualifications

1. The last added test title mentions replacement, but its arming seed has no existing early hypothesis; it does not explicitly prove replacement of a non-null prior EARLY15 identity. Add a Recorder-level prior-early → PIVOT_CHANGE → EARLY_SET test, asserting old terminal ID, distinct new ID and post-reopen consistency. Existing arm/invalidation/expiry checks are Engine differential checks rather than complete sidecar lifecycle checks.
2. Existing pre-fix archives are not transparently compatible: added event-link namespace fields change replay result comparison, and old sidecars lack `early`. Use **fresh archives for this checkpoint**, or add an explicit versioned migration/rejection policy before ever promising cross-version resume. No existing production archive or upgrade compatibility was assumed in this review.
3. Stale writer locks remain intentionally fail-closed/manual. Controlled exception + clean close/reopen is not OS-kill/power-loss recovery. Original scope exclusions and claim limitations remain applicable.

This is a small static fix review, not broader validation of arbitrary bootstrap state, arbitrary JSON/number extremes, full archive schema semantics, production durability, or missing Scanner/raw/coverage/rotation work. No implementation modifications, external calls, server/market execution, or GitHub writes.
