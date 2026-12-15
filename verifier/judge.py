"""Judge an answer to a problem. Runs in the trusted job: it never runs the answer's code.

It reads what the untrusted job left behind (an exit code, a log and proofs.json) as plain data,
checks proofs.json with totum's standalone certificate checker, and compares the statement that the
certificate proves with the one pinned in the problem's folder on the default branch.

Usage:
  python verifier/judge.py --files changed.txt --answer answer/ --out verdict.json --comment comment.md

Exit code 0 if the answer is proved, 1 otherwise. verdict.json holds the details.
Needs only the standard library and `totum.certificates` from the pinned totum install.
"""

import argparse
import json
import re
import sys
from pathlib import Path

from goal_statement import GOAL_MARKER

MAX_PROOFS_BYTES = 5_000_000
MAX_LOG_CHARS = 3_000
ANSWER_FILE = re.compile(r"^problems/([a-z0-9][a-z0-9-]{0,62})/problem\.totum\.py$")
# The name before totum 3ae335d (2026-12-14), which refuses it: an answer from an older main.
OLD_ANSWER_FILE = re.compile(r"^problems/([a-z0-9][a-z0-9-]{0,62})/problem\.chem\.py$")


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


MARKER = "<!-- problems-of-life:verdict -->"


def fence(text: str) -> str:
    """Untrusted text, shown as code: no way to close the fence or mention anyone."""
    return "```text\n" + text.replace("`", "\u02cb").replace("@", "@\u200b") + "\n```"


def comment(verdict: dict) -> str:
    """The pull request comment. Strip colours: blue for proved, red for not."""
    lines = [MARKER]
    if verdict["verdict"] == "proved":
        lines.append("### Proved\n\nThe totum certificate checks, and it proves exactly the pinned statement.")
    else:
        lines.append("### Not proved yet")
    if verdict["reason"]:
        lines.append(verdict["reason"])
    for r in verdict["results"]:
        lines.append(f"**{r['problem']}**: {r['verdict']}. {r['reason']}")
        if r.get("proved"):
            lines.append("What the answer proves instead:\n" + fence(r["proved"]))
        if r["verdict"] != "proved" and r["log"]:
            lines.append("<details><summary>totum log (last part)</summary>\n\n" + fence(r["log"]) + "\n</details>")
    if verdict.get("review"):
        lines.append("_A maintainer reviews the source before merging._")
    elif verdict["verdict"] == "proved":
        lines.append("_This problem is a pipeline test, so the answer is not merged: it stays open for the next test._")
    else:
        lines.append("_Push a new commit to this pull request to have it checked again._")
    return "\n\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--files", type=Path, required=True, help="the PR's changed files, one per line")
    parser.add_argument("--answer", type=Path, required=True, help="the artifact from the untrusted job")
    parser.add_argument("--problems", type=Path, default=Path("problems"))
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--comment", type=Path, help="also write the pull request comment here")
    args = parser.parse_args()

    files = [line.strip() for line in args.files.read_text(encoding="utf-8").splitlines() if line.strip()]
    outside = [f for f in files if not ANSWER_FILE.match(f)]
    ids = sorted({m.group(1) for f in files if (m := ANSWER_FILE.match(f))})

    # One answer per pull request, so a merge solves exactly one problem.
    if outside or len(files) != 1:
        verdict = {
            "verdict": "failed",
            "reason": "A pull request answers one problem: it changes exactly one file, problems/<id>/problem.totum.py."
            + (f" This pull request also changes: {', '.join(outside[:10])}." if outside else "")
            + (" Problem files were renamed from problem.chem.py to problem.totum.py on 2026-12-14, as totum now"
               " refuses *.chem.py: update your branch from main and put the answer in problem.totum.py."
               if any(OLD_ANSWER_FILE.match(f) for f in outside) else ""),
            "results": [],
        }
    else:
        result = judge_one(ids[0], args.problems, args.answer)
        verdict = {
            "verdict": result["verdict"], "reason": "", "results": [result],
            "review": result.get("review", False),
        }

    args.out.write_text(json.dumps(verdict, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if args.comment:
        args.comment.write_text(comment(verdict), encoding="utf-8")
    print(verdict["verdict"])
    return 0 if verdict["verdict"] == "proved" else 1


if __name__ == "__main__":
    sys.exit(main())
