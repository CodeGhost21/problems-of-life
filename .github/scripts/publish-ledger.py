"""Publish the next ledger files to branch `ledger` (docs/answer-protocol.md section 6).

Run by .github/workflows/ledger.yml with an OIDC token. Each file the server hands out is written
exactly as given, committed and pushed, then acknowledged. If a file is already on the branch (a run
that pushed but died before acknowledging), it is acknowledged without a second commit.
"""

import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

API = os.environ["API"].rstrip("/")
AUDIENCE = os.environ.get("AUDIENCE", "problems-of-life")
WORKTREE = Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "ledger"
PATH_RE = re.compile(r"^ledger/\d{4}/\d{2}/\d{6}\.jsonl$")
BOT = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"]
README = """# Problems of Life: the public record

Every answer sent through the site and judged, one JSON object per line, written by
.github/workflows/ledger.yml from the server's records. Files are only ever added. The first line of each
file names the SHA-256 of the previous file, so the files form a chain. Format: docs/answer-protocol.md
on main, section 6. The answer files themselves are not here: they are in S3, named by their sha256.
"""


def oidc() -> str:
    # Development only (scripts/dev): a dev server accepts its DEV_WORKER_TOKEN instead. Production
    # servers refuse it, and GitHub Actions never sets it.
    dev = os.environ.get("DEV_WORKER_TOKEN")
    if dev:
        return f"dev:{dev}"
    url = f"{os.environ['ACTIONS_ID_TOKEN_REQUEST_URL']}&audience={AUDIENCE}"
    req = urllib.request.Request(url, headers={"Authorization": f"bearer {os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']}"})
    with urllib.request.urlopen(req, timeout=30) as r:
        token = json.load(r)["value"]
    print(f"::add-mask::{token}")
    return token


def post(path: str, body: dict | None = None) -> dict:
    data = json.dumps(body or {}).encode()
    for attempt in range(4):
        headers = {"authorization": f"Bearer {oidc()}", "content-type": "application/json", "user-agent": "problems-of-life-ledger"}
        req = urllib.request.Request(f"{API}{path}", data=data, method="POST", headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code < 500 or attempt == 3:
                raise SystemExit(f"{path}: HTTP {e.code} {e.read()[:300].decode(errors='replace')}")
        except OSError:
            if attempt == 3:
                raise
        time.sleep(2 ** attempt)
    raise SystemExit(f"{path}: no answer")


def git(*args: str, cwd: Path | None = None, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=cwd, check=check, text=True, capture_output=True)


def worktree() -> Path:
    if WORKTREE.exists():
        return WORKTREE
    if git("fetch", "--depth=1", "origin", "ledger", check=False).returncode == 0:
        git("worktree", "add", "-B", "ledger", str(WORKTREE), "FETCH_HEAD")
        git("sparse-checkout", "disable", cwd=WORKTREE, check=False)
    else:
        git("worktree", "add", "--orphan", "-b", "ledger", str(WORKTREE))
        # The source workflow checks out only .github/scripts. A new orphan worktree
        # inherits that sparse cone too, so git add would refuse ledger/<date>/ files.
        git("sparse-checkout", "disable", cwd=WORKTREE)
        (WORKTREE / "README.md").write_text(README)
        git("add", "README.md", cwd=WORKTREE)
        git(*BOT, "commit", "-m", "Start the ledger", cwd=WORKTREE)
    return WORKTREE


def publish(file: dict) -> str:
    rel = file["path"]
    if not PATH_RE.match(rel):
        raise SystemExit(f"refusing an unexpected ledger path: {rel!r}")
    wt = worktree()
    target = wt / rel
    if target.exists():
        if target.read_text() != file["content"]:
            raise SystemExit(f"{rel} is already on the branch with other content; a person must look")
        return git("log", "-1", "--format=%H", "--", rel, cwd=wt).stdout.strip()
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(file["content"])
    git("add", rel, cwd=wt)
    count = file["content"].count("\n") - 1
    git(*BOT, "commit", "-m", f"ledger: file {file['ledgerSeq']} ({count} answers)", cwd=wt)
    for attempt in range(5):
        if git("push", "origin", "HEAD:refs/heads/ledger", cwd=wt, check=False).returncode == 0:
            return git("rev-parse", "HEAD", cwd=wt).stdout.strip()
        # Someone else pushed: our file is new, so rebasing onto theirs never conflicts.
        git("fetch", "origin", "ledger", cwd=wt)
        git(*BOT, "rebase", "FETCH_HEAD", cwd=wt)
        time.sleep(2 ** attempt)
    raise SystemExit("could not push the ledger")


def main() -> int:
    published = 0
    for _ in range(10):
        file = post("/api/ledger/reserve")
        if file.get("ledgerSeq") is None:
            break
        commit = publish(file)
        post("/api/ledger/ack", {"ledgerSeq": file["ledgerSeq"], "commit": commit})
        published += 1
        print(f"published ledger file {file['ledgerSeq']}")
    print(f"ledger files published: {published}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
