#!/bin/sh
# Run from any directory. Uses built-in Node modules only; no npm install/network.
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
node --import ./test/support/causality-offline-guard.mjs --test test/engine.test.mjs test/signal-causality-s1.test.mjs
