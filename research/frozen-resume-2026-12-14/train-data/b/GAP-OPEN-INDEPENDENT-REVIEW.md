# Independent narrow gap-open review

Verdict: **PASS for this narrow synthetic known-open increment; no blocking concern found.** This is not full B acceptance, market validation, or approval of wider lifecycle/integration behavior.

Reviewed the coordinator's read-only checkpoint snapshot of `shadow-execution.mjs`, `shadow-execution.test.mjs`, `GAP-OPEN-POLICY-RU.md`, and the pinned settlement accounting reference on 2026-12-14. Applied the explicit coordinator-confirmed policy associated with `evt_b11dt4axkvm2a88786kq`, not an inferred strategy-author rule.

## Findings

- Long and short known-open predicates are directionally correct and inclusive at equality. SL open precedence uses raw open (worse than or equal to original SL); TP open precedence uses original TP1, with no favorable gap improvement.
- Open-boundary classification precedes unknown intrabar extrema. `ambiguous` requires neither known boundary and both extrema touched, equivalent to a strictly-inside open given validated original level geometry. Both known-open branches are identical via cloning, not contradictory SL-first/TP-first outcomes.
- Valid delayed-fill geometry and sizing checks still run before the exit loop. Entry-bar extrema are still considered at index zero; existing entry-bar TP/SL/strictly-inside ambiguity fixtures pass. No new bypass of NO_FILL geometry was introduced by the reviewed known-open logic.
- Exit raw reference passes through `closeBranch` and `modeledFill` once. The accounting reference receives already-slipped fills and charges fees once on actual modeled entry/exit notionals. Executed quantity and R0 are not recalculated at exit.
- The first exit returns from `executeOne`; later bars cannot resurrect this position or generate a second close. Explicit long/short stop-then-later-TP regressions pass. The same return structure also applies to TP known-open closes.
- Known-open closes retain conservative bar-close `exitAt`, `[barOpen,barClose]` funding windows, and conditional/null exact-net treatment. The patch does not narrow exposure uncertainty to a falsely exact open timestamp.
- Appended fixture matrix covers long/short × low/base/stress × SL/TP1 × gap/equality (24 cases), including an opposite wick, plus two subsequent-bar no-resurrection cases. It checks identical branches, raw exit, one exit slippage, ambiguity summary, and conservative timing.

## Execution evidence

Copied only the two source/test files and their local accounting dependency into an isolated `/tmp/wave-gap-review` layout. Ran only:

`node --test /tmp/wave-gap-review/b/shadow-execution.test.mjs`

Result: **112 tests passed; 0 failed/cancelled/skipped/todo**. Existing entry, cost, funding, timeout, NO_FILL/censor, immutable-stream, and tie-DD regression fixtures remain green in this snapshot. No market data, network, Engine, replay, or quality calculations were run. No canonical files were changed.

Full test output: `gap-open-test-output.txt` in this review directory.

Minor nonblocking documentation precision: the inline comment saying entry geometry excludes a *raw* open outside the boundaries is stronger than the actual adverse-fill geometry check. Near the stop, adverse entry slippage can move a raw open at/just outside SL into valid executed-fill geometry. The implementation still classifies that known open consistently and this does not change the approved entry geometry; wording could say geometry is checked against the adverse entry fill instead.
