"""Judge an answer to a problem. Runs in the trusted job: it never runs the answer's code.

It reads what the untrusted job left behind (an exit code, a log and proofs.json) as plain data,
checks proofs.json with totum's standalone certificate checker, and compares the statement that the
certificate proves with the one pinned for the problem.

Needs only the standard library and `totum.certificates` from the pinned totum install.
"""

import json
import re
from pathlib import Path

from goal_statement import GOAL_MARKER

MAX_PROOFS_BYTES = 5_000_000
MAX_LOG_CHARS = 3_000


def render(name: str, shown: list[list[str]]) -> str:
    """A theorem as certificates.py prints it: its name, then what it shows, indented."""
    body = "\n\n".join("\n".join(f"  {line}" for line in lines) for lines in shown)
    return f"{name}\n{body}"


def normal(text: str) -> str:
    return "\n".join(line.rstrip() for line in text.strip().splitlines())


def tail(path: Path) -> str:
    try:
        with path.open("rb") as log:
            log.seek(max(0, path.stat().st_size - MAX_LOG_CHARS * 4))
            text = log.read(MAX_LOG_CHARS * 4).decode("utf-8", "replace")
    except OSError:
        return ""
    return text[-MAX_LOG_CHARS:]


def judge_one(problem_id: str, problems: Path, answer: Path) -> dict:
    """Judge the answer to one problem. Every path comes from the validated id, never from the answer."""
    folder = problems / problem_id
    result = {"problem": problem_id, "verdict": "failed", "reason": "", "log": tail(answer / problem_id / "run.log")}

    meta_file, pinned_file = folder / "problem.json", folder / "statement.txt"
    if not meta_file.is_file() or not pinned_file.is_file():
        result["reason"] = "This problem is not listed on the default branch, so there is no statement to check against."
        return result
    meta = json.loads(meta_file.read_text(encoding="utf-8"))
    pinned = normal(pinned_file.read_text(encoding="utf-8"))
    if not pinned:
        result["reason"] = "This problem has no pinned statement yet, so no answer can be checked."
        return result
    # The default branch's copy still has its `sorry` until an answer is merged: the first proved answer wins.
    if "sorry(" not in (folder / "problem.totum.py").read_text(encoding="utf-8"):
        result["reason"] = "This problem is already solved: an earlier answer was merged. Pick another problem."
        result["solved"] = True  # it can never be merged, so the trusted job closes it
        return result

    exit_file = answer / problem_id / "exit.txt"
    code = ""
    if exit_file.is_file():
        with exit_file.open(encoding="ascii", errors="replace") as exit_status:
            code = exit_status.read(16).strip()
    if code and not re.fullmatch(r"-?[0-9]{1,3}", code):
        code = "invalid"
    if code != "0":
        result["reason"] = f"totum did not accept the answer (exit code {code or 'missing'}). The log says why."
        return result

    proofs_file = answer / problem_id / "proofs.json"
    if not proofs_file.is_file() or proofs_file.stat().st_size > MAX_PROOFS_BYTES:
        result["reason"] = "No proofs file, or it is too large."
        return result
    from batch_judge import check_isolated

    name = meta["theorem"]
    report = check_isolated(proofs_file.resolve(), name, open_goal=pinned.endswith(GOAL_MARKER))
    if report is None:
        result["reason"] = "The certificate check went over its limits."
        return result
    if "unreadable" in report:
        result["reason"] = "The proofs file could not be read."
        return result
    if "untrusted" in report:
        result["reason"] = report["untrusted"]
        return result
    if report["problems"]:
        result["reason"] = "The certificate checker refused the proof."
        return result
    found = report["found"]
    if not found:
        result["reason"] = (
            f"The proofs file has no theorem named {name!r}. The answer must prove it for every case, "
            "with unknowns, so that its proof can be written down. A theorem that only returns True shows nothing."
        )
        return result
    if not any(theorem["complete"] and normal(theorem["text"]) == pinned for theorem in found):
        result["reason"] = "The proof is valid, but it proves a different statement from the one pinned for this problem."
        result["proved"] = found[0]["text"]
        return result

    result["verdict"] = "proved"
    result["reason"] = "The certificate checks, and it proves exactly the pinned statement."
    result["review"] = meta.get("kind") != "pipeline-test"
    return result
