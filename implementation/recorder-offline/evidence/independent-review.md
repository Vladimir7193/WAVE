# Independent review — original checkpoint-1 recorder core

Reviewed 2026-12-13 independently, one scoped pass. This report describes **the original input implementation**, not the coordinator's subsequent fixes.

Root for relative paths below: `checkpoint-1/input/implementation/`.

## Result

Original suite reproduced: **35/35 PASS**, including 24,000 per-step native-event/full-serialized-state differential comparisons. Static baseline/instrumented Engine diff shows added observational snapshots and trace calls, with no identified signal-predicate changes. This is good evidence for the tested inputs, not a proof over all inputs or production durability.

Four independently reproduced issues follow. Recommend fixing 1–3 before calling the implemented identity/recovery core verified; item 4 may remain an explicit fail-closed operational limitation with narrower claims.

### 1. HIGH — rejected native input poisons durable recovery

**Locations:** `src/recorder.mjs:77–88`, especially BEGIN append at 83 before calculation at 84; replay at 34–36. Native validation: `src/engine.mjs:47`.

JSON-valid malformed OHLC passes the Recorder boundary and is durably written as TRANSITION_BEGIN. Native Engine then throws. After a clean close and reopen, recovery replays the same invalid input and throws forever; even an existing valid checkpoint does not escape the poisoned tail. No rejection record or safe rollback path exists. This is an input-error/recovery defect, not missing Scanner integration.

**Repro/regression:** start `SYNTH:5`; push `{t:1700000100000,o:999,h:111,l:109,c:110,tf:5}` with finite serverTime/availableAt. Assert native OHLC error, close archive, reopen Recorder: it throws the same error. Add a pre-WAL validation regression asserting invalid input leaves state and archive sequence unchanged and archive reopens successfully. Preserve native no-op ordering for duplicate/out-of-order inputs; cover finite timestamps outside Date's valid range too, since `engine.mjs:53` can throw after mutation.

### 2. MEDIUM — EARLY15 events have no idea identity or hypothesis lifecycle trace

**Locations:** `src/recorder.mjs:13,43,55–73`, particularly event-ID association at 65; `src/engine.mjs:87–94`.

Recorder explicitly accepts 15-minute series. However, sidecar state has only candidate/active/pivots; BREAKOUT_15 falls into the active-ID branch and normally gets `idea_id:null`. Early hypothesis arm/replacement/invalidation/expiration are not instrumented, despite their state changes being inside the captured Engine path. Thus the 5-minute idea identity guarantee does not extend to the implemented 15-minute path.

**Repro/regression:** bootstrap an Engine with a prior 15m close at 109 and `early={setup:'EARLY15',dir:1,points:[100,110,105] as native point objects,armedIdx:0,level:110,invalid:100}`, config `{left:40,right:40,breakoutATR:0}`; next 15m bar closes at 111, low 110. Native BREAKOUT_15 emits; its EVENT_LINK has null idea_id. Add stable IDs for early lifecycle, bootstrap, replacement, invalidation, expiration and post-checkpoint/recovery emission; keep lifecycle trace observational and prove state/event differential parity.

### 3. MEDIUM — exported snapshot config aliases live Recorder config

**Locations:** `src/recorder.mjs:13`, `15–16`, `90`.

`state()` clones series state but returns `config:this.config` by reference. A caller mutating what appears to be an exported snapshot mutates Recorder config, while existing Engine configs and manifest config_hash remain unchanged. A subsequent checkpoint succeeds, but reopening with the original valid config fails `CHECKPOINT_CONFIG_MISMATCH`.

**Repro/regression:** `r.state().config.left=5; r.checkpoint(); archive.close();` then reopen with default config. Assert the current failure; fix with a defensive copy and add a test that mutating every part of a returned snapshot cannot affect Recorder, Engine config, checkpoint identity, or reopenability. No malicious archive editing is needed.

### 4. MEDIUM operational blocker / HIGH if automatic crash restart is claimed — stale writer lock

**Locations:** `src/archive.mjs:29,63`; `test/recorder.test.mjs:109–116`.

The `wx` lock file is removed only by close(). A terminated writer leaves it behind permanently, and a new process receives EEXIST before ledger recovery can run. Current fault tests inject JS exceptions and explicitly call `a.close()` before reopening: they do not simulate process death or establish unattended crash recovery. Failing closed is safe and preferable to unsafe automatic lock stealing, but the recovery capability must be described accurately.

**Repro/regression:** isolated process A constructs Archive and calls process.exit without close; isolated process B opens the same identity/path and gets EEXIST. Choose/document a lock ownership and operator recovery policy before testing SIGKILL/OS restart. Do not infer stale ownership merely from PID absence/reuse. It is acceptable for this prototype to require verified manual intervention, explicitly documented.

## Scope and claim boundaries

- Missing Scanner/network normalization, raw capture, coverage, rotation/storage pressure, production quota/backup/retention/overhead are **declared unfinished scope**, not newly discovered implementation regressions. Routing correctly marks itself `OFFLINE_ROUTING_MODEL_NOT_SCANNER_INTEGRATION`, with observed time null; it is not evidence that Scanner.record or delivery actually ran.
- The original log's 35/35 and 24,000 comparisons are reproducible. Fault conclusions should be limited to controlled exception cuts plus clean close/reopen, complete JSONL writes and synthetic storage. They do not establish power-loss durability, torn-write repair, real crash lock recovery, or archive completeness. Torn tail currently refuses operation intentionally.
- Hash verification detects altered records/blobs in the surviving chain; without an independently trusted tail it is not proof against valid-prefix truncation. No such stronger guarantee was verified.
- No implementation files changed in this review. No GitHub writes, server import, market calls, observation, notifications, trading, package installation or external network execution.

## Evidence / reproduction

The original 35/35 suite and focused regressions were independently run with the reviewed kernel-deny runner and JS sentinel. Findings 1–4 were reproduced. No source modifications or external network/server execution occurred during the original review. The corrected suite is separately recorded in tests-fixed.txt; the original report does not claim to review subsequent fixes.
