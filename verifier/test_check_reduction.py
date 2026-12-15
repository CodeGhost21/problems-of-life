"""The check for check_reduction.py. Needs totum installed (the pinned commit in verifier/totum.txt).

  python verifier/test_check_reduction.py

Each case builds a small problems/ tree in a temporary folder, runs the checker on it, and checks the
exit code and what it says. Fails loudly on the first wrong result.
"""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent

PLAN = '''from totum import *

known = [methane, ethane, propane]


@theorem
def few_hydrogens():
    seen = all(count(H, m) <= 2 * count(C, m) + 2 for m in known)
    return seen and sorry("one more carbon makes room for at most two more hydrogens")


@theorem
def burns_little():
    return sorry("each carbon takes at most two O2")


@theorem
def methane_burns_most():
    return few_hydrogens() and burns_little()
'''
GAP_A = "one more carbon makes room for at most two more hydrogens"
GAP_B = "each carbon takes at most two O2"


def problem(root: Path, pid: str, **extra) -> None:
    folder = root / "problems" / pid
    folder.mkdir(parents=True)
    meta = {"title": pid, "topic": "chemistry", "theorem": extra.pop("theorem", "methane_burns_most"),
            "proves": "", "doesNotProve": "", "source": "", **extra}
    (folder / "problem.json").write_text(json.dumps(meta))
    (folder / "statement.txt").write_text(meta["theorem"] + "\n  a pinned claim\n")
    (folder / "problem.totum.py").write_text('from totum import *\n')


def check(build) -> tuple[int, str]:
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        build(root)
        done = subprocess.run(
            [sys.executable, str(HERE / "check_reduction.py")],
            env={**os.environ, "POL_REPO_ROOT": str(root)}, capture_output=True, text=True, timeout=300,
        )
        return done.returncode, done.stdout + done.stderr


def sound(root: Path, plan: str = PLAN, gaps: tuple[str, ...] = (GAP_A, GAP_B)) -> None:
    problem(root, "methane", reduction={"by": "octocat", "pr": 1, "at": "2026-12-14"})
    (root / "problems" / "methane" / "reduction.totum.py").write_text(plan)
    for i, gap in enumerate(gaps):
        problem(root, f"methane-{i}", parent="methane", gap=gap, theorem=f"piece_{i}")


def external_gap(root: Path) -> None:
    plan = PLAN.replace("known = ", 'outside = use("outside")\nknown = ')
    plan = plan.replace("return few_hydrogens() and burns_little()", "return few_hydrogens() and burns_little() and outside.open_piece()")
    sound(root, plan=plan)
    (root / "problems/methane/outside.totum.py").write_text(
        '@theorem\ndef open_piece():\n    return sorry("outside assumption")\n'
    )


CASES = [
    ("a sound reduction passes", sound, 0, "methane: ok (2 pieces)"),
    ("a gap with no piece fails", lambda r: sound(r, gaps=(GAP_A,)), 1, "no piece fills the gap 'each carbon"),
    ("a piece for a gap the plan lacks fails", lambda r: sound(r, gaps=(GAP_A, GAP_B, "something else")), 1,
     "which the plan of methane does not have"),
    ("a plan that does not define the parent's theorem fails",
     lambda r: sound(r, plan=PLAN.replace("def methane_burns_most", "def other")), 1, "does not define the problem's theorem"),
    ("a gap the parent does not rest on fails",
     lambda r: sound(r, plan=PLAN.replace("few_hydrogens() and burns_little()", "burns_little()")), 1,
     "is open but methane_burns_most does not use it"),
    ("a plan that does not run fails", lambda r: sound(r, plan=PLAN + "\nundefined_name()\n"), 1, "error:"),
    ("pieces without a plan fail", lambda r: (problem(r, "methane"), problem(r, "methane-0", parent="methane", gap=GAP_A)), 1,
     "has pieces (methane-0) but no reduction.totum.py"),
    ("a parent cannot depend on itself",
     lambda r: problem(r, "loop", parent="loop", gap=GAP_A), 1, "parent cycle: loop -> loop"),
    ("a two-piece parent cycle fails",
     lambda r: (problem(r, "one", parent="two"), problem(r, "two", parent="one")), 1, "parent cycle"),
    ("a gap left directly in the parent fails",
     lambda r: sound(r, plan=PLAN.replace("return few_hydrogens() and burns_little()",
                                         f"return few_hydrogens() and burns_little() and sorry({GAP_A!r})")),
     1, "put each gap in its own theorem"),
    ("an imported gap remains external", external_gap, 1, "relies on the external gap"),
    ("a piece with an empty pin fails",
     lambda r: (sound(r), (r / "problems/methane-0/statement.txt").write_text("")),
     1, "pin a formal statement"),
    ("a plan cannot import external modules", lambda r: sound(r, plan="import pathlib\n" + PLAN),
     1, "import pathlib is not allowed"),
    ("nothing to check is fine", lambda r: problem(r, "alone"), 0, "no reductions to check"),
]

for name, build, code, says in CASES:
    got, out = check(build)
    assert got == code and says in out, f"{name}: exit {got}, said:\n{out}"
    print(f"ok: {name}")
print("check_reduction: all cases ok")
