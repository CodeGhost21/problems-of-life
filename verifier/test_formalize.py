import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from totum import certificates

from formalize import Invalid, check
from goal_statement import render_goal
from batch_judge import check_isolated
from judge import judge_one


def proof_statement(program):
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "test.totum.py"
        source.write_text(program, encoding="utf-8")
        proofs = source.with_suffix(".json")
        result = subprocess.run([sys.executable,"-m","totum","--no-sorry","--proofs",str(proofs),str(source)],
                                capture_output=True,text=True)
        if result.returncode:
            raise AssertionError(result.stdout + result.stderr)
        data = json.loads(proofs.read_text())
        checked = certificates.check(data)
        if checked.problems:
            raise AssertionError(checked.problems)
        return render_goal(checked.theorems[-1][0], data, data["theorems"][-1])


class Formalize(unittest.TestCase):
    def test_open_goal_and_proof_have_the_same_statement(self):
        program = """from totum import *
x = unknown("x", "m")
y = unknown("y", "m")
@theorem
def positive():
    with given(y > 0, x > y):
        return show(x + y > 0)
"""
        out = check(program,"physics")
        self.assertEqual(out["statement"],proof_statement(program))
        self.assertIn("return sorry(",out["starter"])
        self.assertEqual(out["constructs"],["given","show","unknown"])

    def test_motion_goal(self):
        program = """from totum import *
x = unknown("x", "m")
v = unknown("v", "m/s")
@theorem
def keep_moving():
    return lasts([(x, v), (v, 0)], always=[], never_falls=[v >= 0, x >= 0])
"""
        result = check(program,"physics")
        self.assertIn("x changes at the rate v",result["statement"])
        self.assertEqual(result["statement"],proof_statement(program))

    def test_arrival_and_eventual_goals_match_their_proofs(self):
        for goal in (
            "reaches([(x, 1)], start=[x == 0], goal=[x == 1], within=2)",
            "happens(x >= 1, [(x, 1)], counts_down=1 - x, by=1)",
        ):
            with self.subTest(goal=goal):
                program = 'from totum import *\nx = unknown("x")\n@theorem\ndef reaches_one():\n    return ' + goal + '\n'
                self.assertEqual(check(program, "physics")["statement"], proof_statement(program))

    def test_astronomy_requires_a_model(self):
        program = """from totum import *
x = unknown("x")
@theorem
def weak():
    return show(x**2 >= 0)
"""
        with self.assertRaisesRegex(Invalid,"gravity model"):
            check(program,"astronomy")

    def test_gravity_from_totum_defines_the_rates(self):
        program = """from totum import *
raw = use("interacting_bodies")
g = unknown("G", "m^3 kg^-1 s^-2")
m = unknown("M", "kg")
n = unknown("N", "kg")
x = unknown("x", "m")
v = unknown("v", "m/s")
planet = raw.body(m, [0], [0])
probe = raw.body(n, [x], [v])
pull = raw.gravity(g)
@theorem
def escapes():
    with given(g > 0, m > 0, n > 0, x > 0):
        force = pull(probe, planet)
        rates = [(x, v), (v, force[0] / n)]
        return lasts(rates, always=[x > 0, v > 0])
"""
        result = check(program,"astronomy")
        self.assertIn("interacting_bodies.gravity",result["constructs"])
        self.assertIn("v changes at the rate",result["statement"])

    def test_decorative_orbit_formula_does_not_define_a_goal(self):
        program = """from totum import *
orbits = use("orbits")
pull = unknown("G M", "m^3 s^-2")
radius = unknown("R", "m")
speed = unknown("v", "m/s")
@theorem
def anything():
    with given(pull > 0, radius > 0):
        escape = orbits.escape_speed(pull, radius)
        return show(speed + escape - escape > 0)
"""
        with self.assertRaisesRegex(Invalid, "gravity model"):
            check(program, "astronomy")

    def test_spacetime_can_define_an_analytical_goal(self):
        program = """from totum import *
spacetime = use("spacetime")
t = unknown("t", "s")
x = unknown("x", "m")
@theorem
def signals_can_cross():
    with given(t > 0):
        return show(spacetime.interval([t, x]) > 0)
"""
        result = check(program, "astronomy")
        self.assertIn("spacetime.interval", result["constructs"])
        self.assertIn("t", result["statement"])
        self.assertIn("x", result["statement"])

    def test_reaches_keeps_conditions_on_moving_quantities_in_the_start(self):
        program = """from totum import *
x = unknown("x")
@theorem
def arrival():
    with given(x < 0):
        return reaches([(x, 1)], start=[x == 0], goal=[x == 1], within=2)
"""
        with self.assertRaisesRegex(Invalid, "moving quantities in the starting box"):
            check(program, "physics")

    def test_two_body_acceleration_uses_gravity_in_the_certificate_goal(self):
        program = """from totum import *
raw = use("interacting_bodies")
g = unknown("G", "m^3 kg^-1 s^-2")
m = unknown("M", "kg")
n = unknown("N", "kg")
x = unknown("x", "m")
y = unknown("y", "m")
v = unknown("v", "m/s")
w = unknown("w", "m/s")
left = raw.body(m, [x], [v])
right = raw.body(n, [y], [w])
pull = raw.gravity(g)
@theorem
def two_bodies_pull_together():
    with given(g > 0, m > 0, n > 0, x < y):
        force = pull(left, right)
        rates = [(x, v), (y, w), (v, force[0] / m), (w, -force[0] / n)]
        return show(change(v - w, rates) > 0)
"""
        result = check(program, "astronomy")
        self.assertIn("interacting_bodies.gravity", result["constructs"])
        self.assertEqual(result["statement"], proof_statement(program))

    def test_judges_accept_only_the_pinned_open_goal(self):
        program = """from totum import *
x = unknown("x", "m")
y = unknown("y", "m")
@theorem
def positive():
    with given(y > 0, x > 0):
        return show(x + y > 0)
"""
        goal = check(program, "physics")
        meta = {"topic": "physics", "theorem": goal["theorem"]}

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            problem, answer = root / "problems" / "motion", root / "answers" / "motion"
            problem.mkdir(parents=True)
            answer.mkdir(parents=True)
            (problem / "statement.txt").write_text(goal["statement"])
            (problem / "problem.json").write_text(json.dumps(meta))
            starter = problem / "problem.totum.py"
            starter.write_text(goal["starter"])
            subprocess.run([sys.executable, "-m", "totum", "--sorries", str(starter)],
                           check=True, capture_output=True)
            (answer / "exit.txt").write_text("0")
            proofs = answer / "proofs.json"
            source = root / "answer.totum.py"
            for code, verdict in ((program, "proved"), (program.replace("x + y", "y"), "failed")):
                source.write_text(code)
                subprocess.run([sys.executable, "-m", "totum", "--no-sorry", "--proofs", str(proofs),
                                str(source)], check=True, capture_output=True)
                self.assertEqual(judge_one("motion", problem.parent, answer.parent)["verdict"], verdict)
                report = check_isolated(proofs, "positive", open_goal=True)
                self.assertEqual(report["found"][0]["text"] == goal["statement"], verdict == "proved")

    def test_every_enabled_function_renders_a_goal(self):
        # Each enabled function, called with positive unknowns, must give a goal the renderer can state exactly.
        # These were enabled before this test and need inputs of a given shape: units (kinetic_energy,
        # flow_energy, the qubit pulses), vectors (spacetime.interval, force_on_charge), a valid range
        # (floating_share, orbit_speed), or they carry a decimal constant (Coulomb's, mu_0, 2 pi) and so
        # cannot state any goal yet. interacting_bodies builds bodies and has its own tests above.
        needs_inputs = {"mechanics.kinetic_energy", "fluids.flow_energy", "fluids.floating_share",
                        "orbits.orbit_speed", "orbits.orbit_period", "spacetime.interval",
                        "magnetism.force_on_charge", "magnetism.field_of_wire", "magnetism.field_in_coil",
                        "electrostatics.force", "electrostatics.potential_energy",
                        "physical_qubits.turning_rate", "physical_qubits.pulse_time"}
        import annotationlib
        import inspect
        from formalize import LIBRARY
        from totum import library
        for program, names in sorted(LIBRARY.items()):
            if program == "interacting_bodies":
                continue
            module = library.use(program)
            for name in sorted(names):
                if f"{program}.{name}" in needs_inputs:
                    continue
                signature = inspect.signature(getattr(module, name), annotation_format=annotationlib.Format.STRING)
                if any(p.kind == p.VAR_POSITIONAL for p in signature.parameters.values()):
                    continue
                args = [f"a{i}" for i, p in enumerate(signature.parameters.values()) if p.default is inspect._empty]
                program_text = "\n".join([
                    "from totum import *", f'lib = use("{program}")', *(f'{a} = unknown("{a}")' for a in args),
                    "@theorem", "def goal():", f"    with given({', '.join(f'{a} > 0' for a in args)}):",
                    f"        value = lib.{name}({', '.join(args)})", "        return show(value * value >= 0)", ""])
                with self.subTest(function=f"{program}.{name}"):
                    self.assertIn(f"{program}.{name}", check(program_text, "physics")["constructs"])

    def test_astronomy_goal_can_use_curved_spacetime(self):
        program = """from totum import *
curved = use("curved_spacetime")
GM = unknown("GM", "m^3 s^-2")
r = unknown("r", "m")
@theorem
def horizon_is_inside():
    with given(GM > 0, r > 0):
        horizon = curved.schwarzschild_radius(GM)
        return show(r - horizon < r)
"""
        result = check(program, "astronomy")
        self.assertIn("curved_spacetime.schwarzschild_radius", result["constructs"])
        self.assertIn("GM", result["statement"])

    def test_refuses_prose_and_does_not_execute_calls(self):
        for body in ('return sorry("trust me")','return show(True)','return show(__import__("os"))'):
            with self.subTest(body=body), self.assertRaises(Invalid):
                check("from totum import *\n@theorem\ndef claim():\n    "+body+"\n","physics")


if __name__ == "__main__":
    unittest.main()
