# Bounded shadow/accounting review — 2026-12-14

Scope: isolated copies of audit HEAD `8b5626e` source files; existing offline synthetic shadow tests only. No canonical tree changes, Engine replay, market/data runs, service/network access or user communication. Assignment narrowed by coordinator to one existing test run and concrete concerns.

## Execution

Command from this directory: `node --test b/shadow-execution.test.mjs > baseline-tests.tap 2>&1`

Result: **86 tests, 86 pass, 0 fail, 0 cancelled/skipped/todo**, duration 6116.039953 ms. Full log: `baseline-tests.tap`.

No code or test changes were made; candidate files are exact copies of frozen audit sources. Accounting remains pinned unchanged at SHA-256 `89455a300c805b1ade55fe31ad55ff796837ec573e8dd32a2fb40bb5e0d08918`; existing test verifies the bytes and rejects appended-byte tampering.

## Findings / residual concerns

1. **Gap-open precedence fixture/policy missing.** Static inspection of `executeOne`: every bar spanning both original SL and TP1 sets `ambiguous=true` and constructs TP-first optimism, regardless of its open. E.g. already-open long with SL90/TP110, next bar O80/H111/L75: primary correctly stops from raw80, but optimistic TP110 assumes TP before a stop already crossed at the known open. Conversely O120/H125/L89 receives SL-first primary despite target crossed at open. Existing gap tests cover bars touching only one boundary, and do not exercise this intersection. Under frozen unconditional “SL-first” language, preserve current behavior until coordinator clarifies gap-open precedence; at least label optimistic branch as an intentionally loose conservative sensitivity rather than a feasible ordering in this case. No change made in this bounded pass.
2. **Sizing acceptance metadata stale.** `executeShadow` still emits `sizingAcceptance: PROPOSED_PENDING_REVIEW_NOT_APPROVED` and limitation claiming both policies await explicit review. Coordinator assignment says fractional `q=1000/adverseEntry`, no tick/lot/min filters, explicitly hypothetical, is now approved. Hypothetical tick/qty alternative is not thereby approved. Update status selectively when adopting the reviewed candidate; existing tests assert the old status.
3. **Strict input scope still belongs to the adapter.** Closed bars reject close-at/after TRAIN_END, and signals enforce TRAIN/purge. Funding schedule validates all supplied records but does not itself restrict records/coverage to TRAIN. Caller must supply authorized funding/mark input only; tests are synthetic and cannot certify dataset scope/calendar completeness or historical mark correspondence.

## Existing coverage reviewed

Existing fixtures cover strict delayed entry; entry-bar TP/SL; immutable original SL vs native BE; actual-fill quantity/R0; one slippage application and actual-fill fees; positive/negative and ambiguous funding, missing calendar/rates/marks, exact-net null safeguards; invalid levels/size NO_FILL; tiny reward without re-gating; timeout index0 through index250; pending/open censor; hard TRAIN guard; same-stream scenario recost including cost-dependent NO_FILL; exact exit-tie aggregation before sequence DD. These are synthetic building blocks, not whole-B lifecycle/parity/integration certification.

**Not a full B PASS. Validation/final NOT RUN.**

## Candidate update after review
Fractional acceptance metadata/test updated selectively; rounded alternative remains pending. Current canonical shadow log: shadow-execution-tests.txt (86/86 PASS). Gap-open concern unchanged; no full B acceptance.
