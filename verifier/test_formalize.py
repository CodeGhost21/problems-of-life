import ast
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
    def test_given_example_names_a_case_the_search_misses(self):
        # x = 7, y = 1 meets both, but a random search does not find it: totum's given takes example=
        # for this, and so does the checker (#80).
        head = 'from totum import *\nx = unknown("x")\ny = unknown("y")\n@theorem\ndef apart():\n'
        without = head + "    with given(x * y == 7, x - y == 6):\n        return show(x > y)\n"
        with self.assertRaisesRegex(Invalid, "example="):
            check(without, "physics")
        program = head + ("    with given(x * y == 7, x - y == 6, example=[x == 7, y == 1]):\n"
                          "        return show(x > y)\n")
        result = check(program, "physics")
        self.assertEqual(result["statement"], proof_statement(program))
        self.assertIn("with given(x * y == 7, x - y == 6, example=[x == 7, y == 1]):", result["starter"])
        self.assertNotIn("example", result["statement"])

    def test_example_names_numbers_with_their_units(self):
        # An unknown in metres needs a number in metres: quantity("7 m"), as in totum. A bare 7 is
        # refused with what is wrong with the example, not the generic error.
        head = 'from totum import *\nx = unknown("x", "m")\ny = unknown("y", "m")\n@theorem\ndef apart():\n'
        program = head + ('    with given(x > 0, y > 0, x == 7 * y, example=[x == quantity("7 m"), '
                          'y == quantity("1 m")]):\n        return show(x > y)\n')
        result = check(program, "physics")
        self.assertEqual(result["statement"], proof_statement(program))
        self.assertIn("example=[x == quantity('7 m'), y == quantity('1 m')]", result["starter"])
        bare = head + "    with given(x > 0, y > 0, x == 7 * y, example=[x == 7, y == 1]):\n        return show(x > y)\n"
        with self.assertRaisesRegex(Invalid, "Fix the example: .*units"):
            check(bare, "physics")
        in_goal = head + '    with given(x > 0, y > 0):\n        return show(x + quantity("1 m") > y)\n'
        with self.assertRaisesRegex(Invalid, "not in the goal"):
            check(in_goal, "physics")

    def test_given_states_a_sourced_range_in_its_units(self):
        # A measured range belongs in given, so it may carry its unit there. The goal stays
        # unit-free: it compares the unknowns, and the threshold is pinned as one of them.
        head = ('from totum import *\ny = unknown("Y", "Pa")\ncap = unknown("cap", "Pa")\n'
                '@theorem\ndef under():\n')
        program = head + ('    with given(y >= quantity("300000 Pa"), y <= quantity("3000000 Pa"),\n'
                          '               cap >= quantity("6000000 Pa"), cap <= quantity("6000000 Pa")):\n'
                          '        return show(y * exact("2") <= cap)\n')
        result = check(program, "physics")
        # What gets pinned carries the numbers in base units and no unit text of its own.
        self.assertIn("Y - 300000 >= 0", result["statement"])
        self.assertIn("-2 * Y + cap >= 0", result["statement"])
        self.assertNotIn("quantity", result["statement"])
        # A range whose two ends disagree on dimension is refused, with the reason given.
        wrong = head + ('    with given(y >= quantity("300000 Pa"), y <= quantity("3 m")):\n'
                        '        return show(y <= cap)\n')
        with self.assertRaisesRegex(Invalid, "Fix the assumptions: .*units"):
            check(wrong, "physics")

    def test_example_cannot_use_a_name_defined_in_the_theorem(self):
        # given runs before the theorem's own lines, so `one` would not exist yet when the goal runs.
        program = """from totum import *
x = unknown("x")
@theorem
def positive():
    with given(x > 0, example=[x == one]):
        one = 1
        return show(x + one > 0)
"""
        with self.assertRaisesRegex(Invalid, "model variables above the theorem"):
            check(program, "physics")

    def test_astronomy_check_does_not_retest_the_example(self):
        # The astronomy check doubles escape_speed to see that the goal depends on it. That changes the
        # assumption to x == 4, so the example x == 2 must not be checked against the changed model.
        program = """from totum import *
orbits = use("orbits")
x = unknown("x")
@theorem
def escapes():
    with given(x == orbits.escape_speed(2, 1), example=[x == 2]):
        return show(orbits.escape_speed(x, 1) > 1)
"""
        self.assertIn("orbits.escape_speed", check(program, "astronomy")["constructs"])

    def test_a_goal_is_bounded_by_its_size_not_its_syntax_nodes(self):
        # team#91: no cap on syntax nodes (it was 600, then 1,200). The program is capped at 16 KiB, as the
        # API, pol and the site form cap it, and the rendered goal at 24 KiB.
        def program(count):
            names = [f"u{i}" for i in range(count)]
            return "\n".join(["from totum import *", *(f'{v} = unknown("{v}")' for v in names), "@theorem",
                              "def big():", f"    return show({' + '.join(f'{v} * {v}' for v in names)} >= 0)\n"])
        large = program(150)
        self.assertGreater(sum(1 for _ in ast.walk(ast.parse(large))), 2_000)
        self.assertIn("u149**2", check(large, "physics")["statement"])
        too_big = program(700)
        self.assertGreater(len(too_big.encode()), 16 << 10)
        with self.assertRaisesRegex(Invalid, "keep it to 16 KiB"):
            check(too_big, "physics")

    def test_motion_example_names_a_starting_state(self):
        # The hard conditions are in throughout, not in given, as in the three-body goal of #80. totum's
        # happens and lasts take their own example= for that, and so does the checker.
        head = 'from totum import *\nx = unknown("x")\ny = unknown("y")\nz = unknown("z")\n@theorem\ndef goal():\n    return '
        hard = "throughout=[y * z == 7, y - z == 6]"
        arrive = f"happens(x >= 10, [(x, 1), (y, 0), (z, 0)], counts_down=10 - x, by=1, {hard}"
        with self.assertRaisesRegex(Invalid, r"happens\(\.\.\., example="):
            check(head + arrive + ")\n", "physics")
        for goal in (arrive + ", example=[x == 0, y == 7, z == 1])",
                     f"lasts([(x, 1), (y, 0), (z, 0)], always=[x > 0], {hard}, example=[x == 1, y == 7, z == 1])"):
            with self.subTest(goal=goal[:5]):
                program = head + goal + "\n"
                result = check(program, "physics")
                self.assertEqual(result["statement"], proof_statement(program))
                self.assertIn("example=[x ==", result["starter"])
        for example, message in (("[x == 0, y == 1, z == 1]", "does not meet the assumptions, start and throughout"),
                                 ("[]", "as a list"), ("[x == 0, y == 7]", "no number for z")):
            with self.subTest(example=example), self.assertRaisesRegex(Invalid, message):
                check(head + arrive + f", example={example})\n", "physics")

    def test_refuses_an_example_that_does_not_fit(self):
        head = 'from totum import *\nx = unknown("x")\ny = unknown("y")\n@theorem\ndef apart():\n'
        for given, message in (
            ("example=[x == 1, y == 1]", "does not meet"),
            ("example=[x == 7]", "no number for y"),
            ("example=[x > 7, y == 1]", "one number at a time"),
            ("example=[]", "as a list"),
            ("examples=[x == 7, y == 1]", "only assumptions and example"),
        ):
            program = head + f"    with given(x * y == 7, x - y == 6, {given}):\n        return show(x > y)\n"
            with self.subTest(given=given), self.assertRaisesRegex(Invalid, message):
                check(program, "physics")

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

    def test_lasts_without_always_is_refused(self):
        # totum's lasts requires always, so this goal would pass here and fail in the prover (#80).
        program = """from totum import *
x = unknown("x", "m")
v = unknown("v", "m/s")
@theorem
def stays_nonneg():
    return lasts([(x, v), (v, 0)], never_falls=[v >= 0, x >= 0])
"""
        with self.assertRaisesRegex(Invalid, "always=\\[\\]"):
            check(program, "physics")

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

    def test_several_goals_match_their_proof_in_any_order(self):
        program = """from totum import *
x = unknown("x", "m")
y = unknown("y", "m")
@theorem
def both_hold():
    with given(y > 0, x > y):
        return show(x + y > 0) and show(x * y > 0)
"""
        out = check(program, "physics")
        swapped = program.replace("show(x + y > 0) and show(x * y > 0)", "show(x * y > 0) and show(x + y > 0)")
        self.assertEqual(out["statement"], proof_statement(program))
        self.assertEqual(out["statement"], proof_statement(swapped))
        self.assertEqual(out["statement"], check(swapped, "physics")["statement"])
        self.assertEqual(out["statement"].count("# Totum open goal v1"), 2)
        self.assertIn("return show(x + y > 0) and show(x * y > 0)", out["starter"])
        # Goals of different kinds can be stated together.
        mixed = """from totum import *
x = unknown("x")
@theorem
def one_and_rising():
    return show(x * x >= 0) and reaches([(x, 1)], start=[x == 0], goal=[x == 1], within=2)
"""
        result = check(mixed, "physics")
        self.assertEqual(result["statement"], proof_statement(mixed))
        self.assertTrue({"show", "reaches"} <= set(result["constructs"]))

    def test_one_goal_renders_as_before(self):
        # A single goal is rendered exactly as it was before several goals were allowed, so pinned problems stay.
        from goal_statement import canonical_goal
        from formalize import Goal, evaluate, parse
        program = """from totum import *
x = unknown("x", "m")
@theorem
def positive():
    with given(x > 0):
        return show(x + x > 0)
"""
        theorem, nodes, local, definitions, assumptions, _, _, calls = parse(program)
        [data] = evaluate(Goal(definitions), nodes, local, assumptions, calls)
        self.assertEqual(check(program, "physics")["statement"], canonical_goal(theorem, data))

    def test_refuses_repeated_too_many_or_or_joined_goals(self):
        head = 'from totum import *\nx = unknown("x")\n@theorem\ndef goals():\n    with given(x > 0):\n        return '
        for body in ("show(x > 0) and show(x > 0)", "show(x > 0) or show(x + 1 > 0)",
                     " and ".join(f"show(x + {n} > 0)" for n in range(9))):
            with self.subTest(body=body[:40]), self.assertRaises(Invalid):
                check(head + body + "\n", "physics")

    def test_judges_need_every_goal(self):
        program = """from totum import *
x = unknown("x", "m")
y = unknown("y", "m")
@theorem
def both_hold():
    with given(y > 0, x > 0):
        return show(x + y > 0) and show(x * y > 0)
"""
        goal = check(program, "physics")
        meta = {"topic": "physics", "theorem": goal["theorem"]}
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            problem, answer = root / "problems" / "pair", root / "answers" / "pair"
            problem.mkdir(parents=True)
            answer.mkdir(parents=True)
            (problem / "statement.txt").write_text(goal["statement"])
            (problem / "problem.json").write_text(json.dumps(meta))
            starter = problem / "problem.totum.py"
            starter.write_text(goal["starter"])
            subprocess.run([sys.executable, "-m", "totum", "--sorries", str(starter)], check=True, capture_output=True)
            (answer / "exit.txt").write_text("0")
            proofs, source = answer / "proofs.json", root / "answer.totum.py"
            both = "show(x + y > 0) and show(x * y > 0)"
            for code, verdict in ((program, "proved"),
                                  (program.replace(both, "show(x * y > 0) and show(x + y > 0)"), "proved"),
                                  (program.replace(both, "show(x + y > 0)"), "failed"),
                                  (program.replace(both, both + " and show(x + 2 * y > 0)"), "failed")):
                with self.subTest(code=code.splitlines()[-1].strip()):
                    source.write_text(code)
                    subprocess.run([sys.executable, "-m", "totum", "--no-sorry", "--proofs", str(proofs), str(source)],
                                   check=True, capture_output=True)
                    self.assertEqual(judge_one("pair", problem.parent, answer.parent)["verdict"], verdict)
                    report = check_isolated(proofs, "both_hold", open_goal=True)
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
