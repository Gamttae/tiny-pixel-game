#!/bin/sh
# One command for the whole check: rebuild, measure sizes (byte budget),
# verify the RLE level round-trip, and run the headless playthrough.
# Exits non-zero if any step fails.
set -e
cd "$(dirname "$0")/.."
python3 scripts/build.py
python3 scripts/measure.py
node scripts/rle_test.js
node scripts/smoke_test.js
