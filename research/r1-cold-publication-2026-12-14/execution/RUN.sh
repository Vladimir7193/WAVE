#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
side=$1
base="$ROOT/$side"
mkdir -p "$base/results"
node --version > "$base/results/runtime.txt"
sha256sum /usr/bin/node >> "$base/results/runtime.txt"
(cd "$base"; sha256sum waves/src/*.mjs waves/test/*.mjs replay/source/*.mjs replay/replay.mjs) > "$base/results/pre.sha256"
for suite in r1 engine replay; do
 case "$suite" in r1) cmd="--test-reporter=tap $base/waves/test/r1-cold-publication.test.mjs";; engine) cmd="--test-reporter=tap $base/waves/test/engine.test.mjs";; replay) cmd="$base/replay/replay.mjs";; esac
 printf '%s\n' "unshare --user --map-root-user --net -- /usr/bin/env -i PATH=/usr/bin:/bin timeout --signal=TERM --kill-after=5s 90s /usr/bin/node --permission --allow-fs-read=$base $cmd" > "$base/results/$suite.command.txt"
 set +e
 unshare --user --map-root-user --net -- /usr/bin/env -i PATH=/usr/bin:/bin timeout --signal=TERM --kill-after=5s 90s /usr/bin/node --permission --allow-fs-read="$base" $cmd > "$base/results/$suite.stdout.txt" 2> "$base/results/$suite.stderr.txt"
 status=$?
 set -e
 printf '%s\n' "$status" > "$base/results/$suite.exit.txt"
done
(cd "$base"; sha256sum waves/src/*.mjs waves/test/*.mjs replay/source/*.mjs replay/replay.mjs) > "$base/results/post.sha256"
cmp "$base/results/pre.sha256" "$base/results/post.sha256"
