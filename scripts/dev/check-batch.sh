#!/bin/bash
# Development only. Plays verify.yml and judge.yml for one batch against a local `npm run dev` started with
# CHECK_BACKEND=local and DEV_WORKER_TOKEN (see .env.example): claim, run every answer in Docker, judge,
# send the verdicts. Needs Docker, and litmas in a venv for the judge, installed from git at the pin:
#   python3 -m venv ~/.venvs/pol-litmas && ~/.venvs/pol-litmas/bin/pip install "$(cat verifier/litmas.txt)"
#   DEV_WORKER_TOKEN=... LITMAS_PYTHON=~/.venvs/pol-litmas/bin/python scripts/dev/check-batch.sh
# The judge refuses any litmas but the one the batch ran with (the judge inputs name it), as judge.yml does.
set -euo pipefail
cd "$(dirname "$0")/../.."
API=${API:-http://localhost:3000}
: "${DEV_WORKER_TOKEN:?set DEV_WORKER_TOKEN to the value the dev server uses}"
PY=${LITMAS_PYTHON:-python3}

# The dev server gives batches the spec in verifier/litmas.txt. Check the judge's litmas before claiming,
# so that a wrong one never leaves a claimed batch unjudged.
spec=$(cat verifier/litmas.txt)
have=$("$PY" -c 'import sys; sys.path.insert(0, "verifier"); import batch_judge; print(batch_judge.installed_litmas() or "")' 2>/dev/null || true)
if [ "$have" != "${spec##*@}" ]; then
  echo "$PY has ${have:+litmas }${have:-no litmas from git}, but batches run with ${spec##*@}. Install it:" >&2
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
