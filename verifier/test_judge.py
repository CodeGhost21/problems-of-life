"""The one check for the judge. Needs totum installed (pinned commit in .github/workflows).

  python verifier/test_judge.py

Each case plays the untrusted job (runs totum on an answer), then the trusted judge, and checks
the verdict. Fails loudly on the first wrong verdict.
"""

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from judge import judge_one  # noqa: E402

PROBLEM = "escape-for-good"
TOTUM_COMMAND = Path(sys.executable).with_name("totum")

# Problems live in the database now; the judge still reads a problems/ tree, so the test brings its own.
PROBLEMS = HERE / "fixtures" / "problems"
ORIGINAL = (PROBLEMS / PROBLEM / "problem.totum.py").read_text()
OPEN_LINE = '    return sorry("show that a body above escape speed never comes back")'
PROOF = """    with given(spare > slowest**2, far > 0):
        return lasts(
            [(far, speed), (speed, -pull / far**2)],
            always=[speed > slowest, far > start / 2],
            never_falls=[far >= start, speed**2 - 2 * pull / far >= spare],
        )"""
assert OPEN_LINE in ORIGINAL, "the problem file changed; update this test"

ANSWERS = {
    "proof": ORIGINAL.replace(OPEN_LINE, PROOF),
    "returns_true": ORIGINAL.replace(OPEN_LINE, "    return True"),
    "still_open": ORIGINAL,
    "false_claim": ORIGINAL.replace(OPEN_LINE, PROOF.replace("spare > slowest**2, ", "")),
}


def play(answer: str, tmp: Path, pinned: str | None = None, proofs: str | None = None,
         kind: str | None = "keep", solved: bool = False) -> dict:
    """Run one case end to end and return the verdict."""
    case = tmp / "case"
    shutil.rmtree(case, ignore_errors=True)
    problems = case / "problems"
    shutil.copytree(PROBLEMS, problems)
    if pinned is not None:
        (problems / PROBLEM / "statement.txt").write_text(pinned)
    if kind != "keep":  # the default branch's problem.json, with another kind (None: no kind at all)
        meta_file = problems / PROBLEM / "problem.json"
        meta = json.loads(meta_file.read_text())
        meta.pop("kind", None)
        if kind is not None:
            meta["kind"] = kind
        meta_file.write_text(json.dumps(meta))
    if solved:  # the default branch already holds a merged answer
        (problems / PROBLEM / "problem.totum.py").write_text(ANSWERS["proof"])
    # The untrusted job.
    out = case / "answer" / PROBLEM
    out.mkdir(parents=True)
    source = case / "submitted.totum.py"
    source.write_text(ANSWERS[answer])
    run = subprocess.run(
        [str(TOTUM_COMMAND), "--no-sorry", "--proofs", str(out / "proofs.json"), str(source)],
        capture_output=True, text=True, cwd=case,
    )
    (out / "run.log").write_text(run.stdout + run.stderr)
    (out / "exit.txt").write_text(str(run.returncode))
    if proofs is not None:
        (out / "proofs.json").write_text(proofs)
    # The trusted job.
    result = judge_one(PROBLEM, problems, case / "answer")
    return {"verdict": result["verdict"], "reason": "", "results": [result], "review": result.get("review", False)}


def expect(name: str, verdict: dict, wanted: str, reason_has: str) -> None:
    reasons = verdict["reason"] + " ".join(r["reason"] for r in verdict["results"])
    assert verdict["verdict"] == wanted, f"{name}: got {verdict['verdict']}: {reasons}"
    assert reason_has in reasons, f"{name}: reason should mention {reason_has!r}, got: {reasons}"
    print(f"ok  {name}: {verdict['verdict']}")


def main() -> None:
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        test_proof = play("proof", tmp)
        expect("a real proof", test_proof, "proved", "exactly the pinned statement")
        assert test_proof["review"] is False
        real = play("proof", tmp, kind=None)
        assert real["verdict"] == "proved" and real["review"] is True
        failed = play("returns_true", tmp, kind=None)
        assert failed["review"] is False
        solved = play("proof", tmp, kind=None, solved=True)
        expect("already solved", solved, "failed", "already solved")
        assert solved["review"] is False
        expect("return True", play("returns_true", tmp), "failed", "no theorem named")
        expect("sorry left in", play("still_open", tmp), "failed", "exit code 1")
        expect("a false claim", play("false_claim", tmp), "failed", "exit code 1")
        expect("a different statement",
               play("proof", tmp, pinned="it_never_comes_back\n  something else"), "failed", "different statement")
        expect("broken proofs file", play("proof", tmp, proofs="{not json"), "failed", "could not be read")
        # A certificate the checker takes, but whose one statement concludes nothing: its text is not trusted.
        theorem = json.loads((PROBLEMS / PROBLEM / "problem.json").read_text())["theorem"]
        nothing = json.dumps({
            "format": 1,
            "theorems": [{"name": theorem, "file": "answer.totum.py", "shows": [0]}],
            "statements": [{"rule": "joined", "atoms": [{"name": "R"}, {"name": "v"}],
                            "rates": [[0, [["1", [[1, 1]]]]]], "links": [], "proofs": [], "always": [],
                            "goal": [], "given": [], "start": [], "throughout": []}],
        })
        # Since totum 0.6.0 (ADR 68) the certificate checker refuses it first; the judge's own check stays
        # for the certificates an older checker took.
        concludes_nothing = play("returns_true", tmp, proofs=nothing)
        why = concludes_nothing["results"][0]["reason"]
        assert concludes_nothing["verdict"] == "failed", concludes_nothing
        assert "concludes nothing" in why or "checker refused" in why, why
        print("ok  a statement that concludes nothing: failed")
    print("judge checks: ok")


if __name__ == "__main__":
    main()
