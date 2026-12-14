#!/bin/bash
# Development only. Plays verify.yml and judge.yml for one batch against the Go backend
# (tinyhumansai/pol-golang-backend, default http://127.0.0.1:8080) started with its local check backend and
# a DEV_WORKER_TOKEN (see that repo's README): claim, run every answer in Docker, judge,
# send the verdicts. Needs Docker, and totum in a venv (Python 3.14 or later) for the judge. Install it
# from git at the pin, not with `pip install totum`: the pin is the same code as the PyPI release in
# verifier/totum-version.txt, but the judge reads the commit pip recorded, and a PyPI install has none.
#   python3 -m venv ~/.venvs/pol-totum && ~/.venvs/pol-totum/bin/pip install "$(cat verifier/totum.txt)"
#   DEV_WORKER_TOKEN=... TOTUM_PYTHON=~/.venvs/pol-totum/bin/python scripts/dev/check-batch.sh
# The judge refuses any totum but the one the batch ran with (the judge inputs name it), as judge.yml does.
set -euo pipefail
cd "$(dirname "$0")/../.."
API=${API:-http://127.0.0.1:8080}
: "${DEV_WORKER_TOKEN:?set DEV_WORKER_TOKEN to the value the Go backend uses}"
PY=${TOTUM_PYTHON:-python3}

# The backend gives batches the spec in verifier/totum.txt. Check the judge's totum before claiming,
# so that a wrong one never leaves a claimed batch unjudged.
spec=$(cat verifier/totum.txt)
have=$("$PY" -c 'import sys; sys.path.insert(0, "verifier"); import batch_judge; print(batch_judge.installed_totum() or "")' 2>/dev/null || true)
if [ "$have" != "${spec##*@}" ]; then
  echo "$PY has ${have:+totum }${have:-no totum from git}, but batches run with ${spec##*@}. Install it:" >&2
  echo "  $PY -m pip install '$spec'" >&2
  exit 1
fi

mkdir -p "$HOME/.cache/pol-dev"
work=$(mktemp -d "$HOME/.cache/pol-dev/batch-XXXXXX") # under $HOME: Colima mounts only the home folder
auth="Authorization: Bearer dev:$DEV_WORKER_TOKEN"

curl -fsS -X POST "$API/api/batches/claim" -H "$auth" -H 'content-type: application/json' \
  --data '{"batchId":"next"}' -o "$work/claim.json"
batch=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["batchId"] or "")' "$work/claim.json")
count=$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["answers"]))' "$work/claim.json")
if [ -z "$batch" ] || [ "$count" -eq 0 ]; then echo "nothing to check"; exit 0; fi
echo "batch $batch: $count answers"

python3 verifier/sandbox/run_batch.py --claim "$work/claim.json" --work "$work/run" || echo "the runner reported a problem; judging what was uploaded"
curl -fsS -X POST "$API/api/batches/$batch/judge-inputs" -H "$auth" -o "$work/inputs.json"
"$PY" verifier/batch_judge.py --inputs "$work/inputs.json" --out "$work/verdicts.json"
curl -fsS -X POST "$API/api/batches/$batch/verdicts" -H "$auth" -H 'content-type: application/json' \
  --data-binary @"$work/verdicts.json"
echo
