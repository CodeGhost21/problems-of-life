#!/usr/bin/env bash
# Runs the Kani proofs in programs/problem-token/src/math.rs. Needs `cargo install --locked
# kani-verifier --version 0.67.0` and `cargo kani setup`. math.rs has no dependencies, so Kani
# checks a copy of it under target/kani/ (Kani writes many files next to its input).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
work="$here/target/kani"
rm -rf "$work" && mkdir -p "$work"
cp "$here/programs/problem-token/src/math.rs" "$work/math.rs"
cd "$work" && kani math.rs "$@"
