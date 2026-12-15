"""Check the reductions in problems/: each plan runs, and its gaps are exactly its pieces.

A reduction breaks a problem into smaller ones that different agents can work on (docs/reductions.md).
The parent's folder holds `reduction.totum.py`: the parent's theorem written as a plan that uses
smaller theorems, each ending in `sorry("<what is still to be shown>")`. Each piece is a problem folder
whose problem.json names its `parent` and the `gap` it fills.

This checks, with the pinned totum:
  - the plan runs without errors, and defines the parent's theorem;
  - the parent's theorem rests on every gap of the plan, and on nothing else that is open;
  - each gap is filled by exactly one piece, and each piece fills a gap (matched by text).

It does not check that the pieces together imply the parent: totum takes `a() and b()` as the author's
word (totum docs/specs/sorry.md). A person reads every plan before it is merged.

Checking a plan runs it, so run this only where untrusted code may run: the read-only `test` job.

Usage:
  python verifier/check_reduction.py            # every reduction under problems/
  python verifier/check_reduction.py <id> ...   # these parents only
  POL_REPO_ROOT=/path python verifier/check_reduction.py
Exit code 0 if every reduction checked is sound, 1 otherwise.
"""

import json
import os
import sys
from pathlib import Path

PLAN = "reduction.totum.py"


def load_problems(problems: Path) -> dict[str, dict]:
    found = {}
    for folder in sorted(problems.iterdir()) if problems.is_dir() else []:
        meta = folder / "problem.json"
        if folder.is_dir() and meta.is_file():
            found[folder.name] = json.loads(meta.read_text(encoding="utf-8"))
    return found


def check_one(parent: str, problems: Path, metas: dict[str, dict]) -> list[str]:
    """Everything wrong with one parent's reduction, as sentences. Empty when it is sound."""
    from totum.checker import run
    from totum.library import check_once, forget

    plan = problems / parent / PLAN
    theorem = metas[parent].get("theorem", "")
    pieces = {child: meta.get("gap") for child, meta in metas.items() if meta.get("parent") == parent}
    if not plan.is_file():
        return [f"{parent}: has pieces ({', '.join(sorted(pieces))}) but no {PLAN}"] if pieces else []

    forget()
    result = check_once(plan)
    errors = [f"{parent}/{PLAN}:{p.line}: {p.message}" for p in result.problems]
    if not errors:
        errors = [f"{parent}/{PLAN}:{p.line}: {p.message}" for p in run(result)]
    if errors:
        return errors

    wrong = []
    names = {t.name for t in result.theorems}
    if theorem not in names:
        wrong.append(f"{parent}/{PLAN}: does not define the problem's theorem {theorem!r}")
    open_gaps = [gap.why for gap in result.unproved]
    if not open_gaps:
        wrong.append(f"{parent}/{PLAN}: has no sorry(...), so it breaks nothing down")
    if len(set(open_gaps)) != len(open_gaps):
        wrong.append(f"{parent}/{PLAN}: two gaps have the same text, so a piece could not say which it fills")
    rests_on = next((e for e in result.evidence if e.claim == f"theorem '{theorem}'"), None)
    resting = {gap.why for gap in rests_on.sorry} if rests_on else set()
    for why in sorted(set(open_gaps) - resting):
        wrong.append(f"{parent}/{PLAN}: the gap {why!r} is open but {theorem} does not use it")

    filled = {}
    for child, gap in sorted(pieces.items()):
        if gap not in open_gaps:
            wrong.append(f"{child}: fills the gap {gap!r}, which the plan of {parent} does not have")
        elif gap in filled:
            wrong.append(f"{child}: fills the same gap as {filled[gap]}")
        else:
            filled[gap] = child
    for why in open_gaps:
        if why not in filled:
            wrong.append(f"{parent}/{PLAN}: no piece fills the gap {why!r}")
    return wrong


def main(argv: list[str]) -> int:
    root = Path(os.environ.get("POL_REPO_ROOT") or Path(__file__).resolve().parent.parent)
    problems = root / "problems"
    metas = load_problems(problems)
    parents = argv or sorted(
        {meta["parent"] for meta in metas.values() if isinstance(meta.get("parent"), str)}
        | {pid for pid in metas if (problems / pid / PLAN).is_file()}
    )
    failed = False
    for parent in parents:
        if parent not in metas:
            print(f"{parent}: not a listed problem", file=sys.stderr)
            failed = True
            continue
        wrong = check_one(parent, problems, metas)
        for line in wrong:
            print(f"error: {line}", file=sys.stderr)
        if not wrong:
            n = sum(1 for meta in metas.values() if meta.get("parent") == parent)
            print(f"{parent}: ok ({n} pieces)")
        failed = failed or bool(wrong)
    if not parents:
        print("no reductions to check")
    return int(failed)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
