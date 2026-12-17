#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node --import ./test/support/causality-offline-guard.mjs --test test/engine.test.mjs test/signal-causality-s1.test.mjs test/signal-causality-s2-early15.test.mjs
