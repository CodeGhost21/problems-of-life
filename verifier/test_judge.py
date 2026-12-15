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


def play(answer: str, tmp: Path, files: list[str], pinned: str | None = None, proofs: str | None = None,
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
    (case / "files.txt").write_text("\n".join(files))
    subprocess.run(
        [sys.executable, str(HERE / "judge.py"), "--files", str(case / "files.txt"), "--answer", str(case / "answer"),
         "--problems", str(problems), "--out", str(case / "verdict.json"), "--comment", str(case / "comment.md")],
        capture_output=True, text=True,
    )
    verdict = json.loads((case / "verdict.json").read_text())
    verdict["comment"] = (case / "comment.md").read_text()
    return verdict


def expect(name: str, verdict: dict, wanted: str, reason_has: str) -> None:
    reasons = verdict["reason"] + " ".join(r["reason"] for r in verdict["results"])
    assert verdict["verdict"] == wanted, f"{name}: got {verdict['verdict']}: {reasons}"
    assert reason_has in reasons, f"{name}: reason should mention {reason_has!r}, got: {reasons}"
    print(f"ok  {name}: {verdict['verdict']}")


def main() -> None:
    answer_file = f"problems/{PROBLEM}/problem.totum.py"
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        test_proof = play("proof", tmp, [answer_file])
        expect("a real proof", test_proof, "proved", "exactly the pinned statement")
        assert test_proof["merge"] is False and "not merged" in test_proof["comment"], "a pipeline test was set to merge"
        print("ok  a pipeline test is proved but not merged")
        real = play("proof", tmp, [answer_file], kind=None)
        assert real["verdict"] == "proved" and real["merge"] is True, f"a real problem's proof was not set to merge: {real}"
        assert "merged automatically" in real["comment"]
        print("ok  a proof of a real problem is set to merge")
        failed = play("returns_true", tmp, [answer_file], kind=None)
        assert failed["merge"] is False, "a failed answer was set to merge"
        print("ok  a failed answer is never set to merge")
        solved = play("proof", tmp, [answer_file], kind=None, solved=True)
        expect("already solved", solved, "failed", "already solved")
        assert solved["close"] is True and solved["merge"] is False and "is closed" in solved["comment"]
        print("ok  an answer to a solved problem is set to close, not merge")
        assert real["close"] is False and failed["close"] is False, "an open problem's answer was set to close"
        print("ok  answers to an open problem are never set to close")
        expect("two answers in one pull request",
               play("proof", tmp, [answer_file, "problems/other-problem/problem.totum.py"]), "failed", "exactly one file")
        expect("return True", play("returns_true", tmp, [answer_file]), "failed", "no theorem named")
        expect("sorry left in", play("still_open", tmp, [answer_file]), "failed", "exit code 1")
        expect("a false claim", play("false_claim", tmp, [answer_file]), "failed", "exit code 1")
        expect("a different statement",
               play("proof", tmp, [answer_file], pinned="it_never_comes_back\n  something else"),
               "failed", "different statement")
        expect("touches another file",
               play("proof", tmp, [answer_file, f"problems/{PROBLEM}/statement.txt"]), "failed", "statement.txt")
        expect("unlisted problem", play("proof", tmp, ["problems/not-listed/problem.totum.py"]), "failed", "not listed")
        # An answer in the file's name from before 2026-12-14, from a branch of an older main. totum refuses
        # the name, and so does the judge, saying what to do.
        old_name = play("proof", tmp, [f"problems/{PROBLEM}/problem.chem.py"])
        expect("the old file name, problem.chem.py", old_name, "failed", "renamed from problem.chem.py to problem.totum.py")
        assert old_name["results"] == [] and "merge" not in old_name, "an answer in the old file was judged"
        expect("an old file beside the new", play("proof", tmp, [answer_file, f"problems/{PROBLEM}/problem.chem.py"]),
               "failed", "renamed from problem.chem.py")
        refused = subprocess.run([str(TOTUM_COMMAND), "--no-sorry", "--proofs", str(tmp / "old.json"),
                                  str(REPO / "verifier" / "fixtures" / PROBLEM / "correct.totum.py")],
                                 capture_output=True, text=True, cwd=tmp)
        assert refused.returncode == 0, "the fixture proof should pass under its own name"
        old_copy = tmp / "answer.chem.py"
        old_copy.write_text(ANSWERS["proof"])
        refused = subprocess.run([str(TOTUM_COMMAND), "--no-sorry", "--proofs", str(tmp / "old.json"), str(old_copy)],
                                 capture_output=True, text=True, cwd=tmp)
        assert refused.returncode == 1 and "rename 'answer.chem.py' to 'answer.totum.py'" in refused.stderr, refused.stderr
        print("ok  totum refuses a program named *.chem.py, and names the new name")
        expect("broken proofs file", play("proof", tmp, [answer_file], proofs="{not json"), "failed", "could not be read")
        # A certificate the checker takes, but whose one statement concludes nothing: its text is not trusted.
        theorem = json.loads((PROBLEMS / PROBLEM / "problem.json").read_text())["theorem"]
        nothing = json.dumps({
            "format": 1,
            "theorems": [{"name": theorem, "file": "answer.totum.py", "shows": [0]}],
            "statements": [{"rule": "joined", "atoms": [{"name": "R"}, {"name": "v"}],
                            "rates": [[0, [["1", [[1, 1]]]]]], "links": [], "proofs": [], "always": [],
                            "goal": [], "given": [], "start": [], "throughout": []}],
        })
        expect("a statement that concludes nothing", play("returns_true", tmp, [answer_file], proofs=nothing),
               "failed", "concludes nothing")
        forged = play("returns_true", tmp, [answer_file])
        forged["results"][0]["log"] = "```\n@everyone"
        from judge import comment  # noqa: E402  (HERE is on sys.path when run as a script)
        text = comment(forged)
        assert "```\n@everyone" not in text and "@everyone" not in text, "untrusted log escaped its fence"
        print("ok  log cannot break out of its code block or mention anyone")
    print("judge checks: ok")


if __name__ == "__main__":
    main()
