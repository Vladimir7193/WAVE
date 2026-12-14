#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
mkdir -p "$ROOT/results"
node --version > "$ROOT/results/runtime.txt"
sha256sum "$(command -v node)" >> "$ROOT/results/runtime.txt"
(cd "$ROOT"; sha256sum source/*.mjs replay.mjs) > "$ROOT/results/pre.sha256"
set +e
unshare --user --map-root-user --net -- /usr/bin/env -i PATH=/usr/bin:/bin timeout --signal=TERM --kill-after=5s 90s /usr/bin/node --permission --allow-fs-read="$ROOT" "$ROOT/replay.mjs" > "$ROOT/results/replay.json" 2> "$ROOT/results/stderr.txt"
STATUS=$?
set -e
printf '%s\n' "$STATUS" > "$ROOT/results/exit.txt"
(cd "$ROOT"; sha256sum source/*.mjs replay.mjs) > "$ROOT/results/post.sha256"
cmp "$ROOT/results/pre.sha256" "$ROOT/results/post.sha256"
exit "$STATUS"
