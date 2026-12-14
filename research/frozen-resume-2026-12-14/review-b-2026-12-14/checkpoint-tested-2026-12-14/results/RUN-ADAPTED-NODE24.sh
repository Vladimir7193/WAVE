#!/bin/sh
# PROPOSED / UNEXECUTED. Requires separate approval for apply AND execution.
# Usage AFTER approval: /bin/sh /absolute/package/RUN-PROPOSED.sh
# No network fallback, dependency installation, source-tree or GitHub writes.
set -eu
umask 077
PKG=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
SAFE_PATH=/tmp/wave-node24/node-v24.24.0-linux-x64/bin:/usr/local/bin:/usr/bin:/bin
PATH=$SAFE_PATH
export PATH
NODE=$(command -v node) || { echo 'STOP: Node unavailable'; exit 1; }
command -v unshare >/dev/null
command -v timeout >/dev/null
command -v git >/dev/null
(cd "$PKG" && sha256sum --check SHA256SUMS)
# Rootless network namespace must work. Never remove this isolation to get PASS.
unshare --user --map-root-user --net -- /usr/bin/env -i PATH="$SAFE_PATH" /bin/true
VERSION=$(/usr/bin/env -i PATH="$SAFE_PATH" "$NODE" --version)
case "$VERSION" in v24.*) ;; *) echo 'STOP: reviewed command requires Node 24.x'; exit 1;; esac
RUN=$(mktemp -d /tmp/wave-p1-approved-XXXXXXXX)
printf 'Run directory: %s\n' "$RUN"
mkdir "$RUN/before" "$RUN/after" "$RUN/logs"
REL=research/frozen-resume-2026-12-14/train-data/b
cp -R "$PKG/pinned-inputs/." "$RUN/before/"
cp -R "$PKG/pinned-inputs/." "$RUN/after/"
# Baseline gets the same NEW standalone fixture, not the repaired legacy test.
cp "$PKG/proposed/$REL/p1-boundary-regression.test.mjs" "$RUN/before/$REL/"
git -C "$RUN/after" apply --check "$PKG/P1-IMPLEMENTATION-EXACT.patch"
git -C "$RUN/after" apply "$PKG/P1-IMPLEMENTATION-EXACT.patch"
git -C "$RUN/after" apply --check "$PKG/P1-FIXTURES-PROPOSED.patch"
git -C "$RUN/after" apply "$PKG/P1-FIXTURES-PROPOSED.patch"
printf '%s\n' "$VERSION" > "$RUN/logs/runtime.txt"
sha256sum "$NODE" >> "$RUN/logs/runtime.txt"
printf '%s\n' 'Node permission model: fs-read only; no fs-write/child/worker/addon grants.' \
  'Rootless OS network namespace required; no fallback.' \
  'Only standalone fixture runs directly via node:test; no --test discovery/child process.' \
  'before=known-gap characterization; after=strict repaired contract.' > "$RUN/logs/commands.txt"
for MODE in before after; do
  ROOT=$RUN/$MODE
  (cd "$ROOT" && sha256sum "$REL/"*.mjs research/frozen-resume-2026-12-14/train-data/reference/accounting/settlement-accounting.mjs) > "$RUN/logs/$MODE-pre.sha256"
  # Executing this script is approval-gated. Direct execution of node:test file
  # avoids test discovery and the child-process permission required by --test.
  set +e
  timeout --signal=TERM --kill-after=5s 90s unshare --user --map-root-user --net -- \
    /usr/bin/env -i PATH="$SAFE_PATH" WAVE_P1_EXPECT="$MODE" \
    "$NODE" --permission --allow-fs-read="$ROOT" \
    "$ROOT/$REL/p1-boundary-regression.test.mjs" > "$RUN/logs/$MODE.tap" 2>&1
  STATUS=$?
  set -e
  printf '%s\n' "$STATUS" > "$RUN/logs/$MODE.exit"
  (cd "$ROOT" && sha256sum "$REL/"*.mjs research/frozen-resume-2026-12-14/train-data/reference/accounting/settlement-accounting.mjs) > "$RUN/logs/$MODE-post.sha256"
  cmp "$RUN/logs/$MODE-pre.sha256" "$RUN/logs/$MODE-post.sha256"
  if [ "$STATUS" -ne 0 ]; then
    printf 'STOP: %s exit=%s; preserve %s; do not auto-fix/rerun.\n' "$MODE" "$STATUS" "$RUN"
    exit "$STATUS"
  fi
done
printf 'Execution ended; NOT automatic acceptance. Review TAP/counts/limitations. Preserve %s\n' "$RUN"
