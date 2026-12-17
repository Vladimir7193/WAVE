#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node --import ./test/support/causality-offline-guard.mjs --test test/signal-availability.test.mjs
