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


DIFFERENT = "The proof is valid, but it proves a different statement from the one pinned for this problem."
# A statement's lines, after the indent, as certificates.py and goal_statement.py print them: a label, a colon
# and clauses joined by " and ". These labels assume; the others claim. Any other line (a rate, "x never
# changes", the open-goal marker) is compared whole.
ASSUMES = ("given", "at first", "at every moment")
CLAIMS = ("so", "so, from then on")
MAX_DIFFERENCES = 6
MAX_CLAUSE_CHARS = 160


def different_statement(pinned: str, proved: str) -> str:
    """The refusal for a valid proof of another statement, naming what differs (team#92).

    The author used to read only "a different statement", and had to guess. Most often the answer added an
    assumption the problem does not give, which proves a weaker claim. This compares the two texts as data,
    clause by clause, and never runs or parses anything as code. If it finds nothing it can name, the plain
    sentence stays.
    """
    try:
        found = statement_differences(pinned, proved)
    except Exception:  # Text from an untrusted certificate: never let the wording fail the verdict.
        found = []
    if not found:
        return DIFFERENT
    shown = found[:MAX_DIFFERENCES]
    more = len(found) - len(shown)
    listed = "; ".join(shown) + (f"; and {more} more" if more else "")
    return (
        f"{DIFFERENT[:-1]}: {listed}. Prove the pinned statement as it is, with its assumptions, its claims "
        "and its names. An assumption it does not give makes the claim weaker, so it is not the same problem."
    )


def statement_differences(pinned: str, proved: str) -> list[str]:
    """What the proved statement does differently from the pinned one, in plain words, pinned order."""
    want_name, want = statement_parts(pinned)
    got_name, got = statement_parts(proved)
    out = []
    if want_name != got_name:
        out.append(f"the theorem is named {quoted(got_name)}, not {quoted(want_name)}")
    if len(want) != len(got):
        out.append(f"it shows {len(got)} {plural(len(got), 'part')}, and the pinned statement has {len(want)}")
    several = len(want) > 1
    for i, (w, g) in enumerate(zip(want, got), start=1):
        where = f"in part {i}, " if several else ""
        for label in list(w) + [label for label in g if label not in w]:
            wanted, have = w.get(label, []), g.get(label, [])
            added = [c for c in have if c not in wanted]
            missing = [c for c in wanted if c not in have]
            if label in ASSUMES:
                out += [f"{where}it assumes {quoted(c)} ({label}), which the problem does not give" for c in added]
                out += [f"{where}it leaves out the assumption {quoted(c)} ({label})" for c in missing]
            elif label in CLAIMS:
                out += [f"{where}it claims {quoted(c)}, which the problem does not ask" for c in added]
                out += [f"{where}it does not claim {quoted(c)}" for c in missing]
            else:
                out += [f"{where}it has the line {quoted(c)}, which the pinned statement does not" for c in added]
                out += [f"{where}it leaves out the line {quoted(c)}" for c in missing]
            if not added and not missing and wanted != have:
                out.append(f"{where}its {label} clauses are the same but in another order")
    return out


def statement_parts(text: str) -> tuple[str, list[dict[str, list[str]]]]:
    """A statement's theorem name, and its parts (blocks between blank lines) as {label: clauses}."""
    lines = normal(text).splitlines()
    name = lines[0].strip() if lines else ""
    parts: list[dict[str, list[str]]] = []
    current: dict[str, list[str]] = {}
    for line in lines[1:]:
        line = line.strip()
        if not line:
            if current:
                parts.append(current)
            current = {}
            continue
        label, sep, body = line.partition(": ")
        if sep and label in ASSUMES + CLAIMS:
            current.setdefault(label, []).extend(clauses(body))
        else:
            current.setdefault("", []).append(line)
    if current:
        parts.append(current)
    return name, parts


def clauses(body: str) -> list[str]:
    """The clauses of "a > 0 and b * (c and d) > 0": split at " and " outside brackets."""
    out, depth, start, i = [], 0, 0, 0
    while i < len(body):
        ch = body[i]
        depth += ch in "([{"
        depth -= ch in ")]}"
        if depth == 0 and body.startswith(" and ", i):
            out.append(body[start:i].strip())
            i += len(" and ")
            start = i
            continue
        i += 1
    out.append(body[start:].strip())
    return [c for c in out if c]


def quoted(text: str) -> str:
    text = text if len(text) <= MAX_CLAUSE_CHARS else text[: MAX_CLAUSE_CHARS - 1] + "…"
    return f"`{text}`"


def plural(n: int, word: str) -> str:
    return word if n == 1 else word + "s"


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
        result["reason"] = different_statement(pinned, found[0]["text"])
        result["proved"] = found[0]["text"]
        return result

    result["verdict"] = "proved"
    result["reason"] = "The certificate checks, and it proves exactly the pinned statement."
    result["review"] = meta.get("kind") != "pipeline-test"
    return result
