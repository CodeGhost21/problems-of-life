"""The refusal for a valid proof of another statement names what differs (team#92).

  python verifier/test_statement_difference.py

Needs totum installed, as judge.py imports it. The cases are real: answers the judge refused on
2026-12-16 and 2026-12-17 under totum 0.6.0, with only "a different statement" for a reason.
"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from judge import DIFFERENT, MAX_DIFFERENCES, different_statement, statement_differences  # noqa: E402

ISOTROPIC_PIN = """angular_momentum_conserved
  x changes at the rate vx
  vx changes at the rate -x * w2
  w2, L0 never change
  at first: x * vy - vx * y - L0 > 0 and x * vy - vx * y - L0 >= 0
  so, from then on: x * vy - vx * y - L0 > 0 and x * vy - vx * y - L0 >= 0"""

# The answer put `w2 > 0` in a given: it proved a weaker claim.
ISOTROPIC_ANSWER = """angular_momentum_conserved
  x changes at the rate vx
  vx changes at the rate -x * w2
  w2, L0 never change
  given: w2 > 0
  at first: x * vy - vx * y - L0 > 0 and x * vy - vx * y - L0 >= 0
  so, from then on: x * vy - vx * y - L0 > 0 and x * vy - vx * y - L0 >= 0"""

MELTING_PIN = """melting_ice_takes_its_latent_heat
  gr, Tm, b, Cw, L never change
  given: gr * Cw - b * L == 0 and gr > 0 and b > 0 and Tm > 0
  at first: Tw - Tm > 0
  so, from then on: Tw - Tm > 0"""

MELTING_ANSWER = MELTING_PIN.replace("b > 0 and Tm > 0\n", "b > 0 and Tm > 0 and Cw > 0 and L > 0\n")

# Same maths, another term order: totum 0.6.0 prints this proof of a problem pinned under an older totum.
HOLE_PIN = """evaporating_hole_heats_up
  given: -M2 + M1 > 0 and T1 > 0
  so: T2 - T1 > 0

  given: M1 * T1 - K == 0 and -M2 + M1 > 0
  so: M2 * T2 - M1 * T1 == 0"""

HOLE_ANSWER = """evaporating_hole_heats_up
  given: M1 - M2 > 0 and T1 > 0
  so: -T1 + T2 > 0

  given: -K + M1 * T1 == 0 and M1 - M2 > 0
  so: -M1 * T1 + M2 * T2 == 0"""


class StatementDifference(unittest.TestCase):
    def test_an_added_assumption_is_named(self):
        reason = different_statement(ISOTROPIC_PIN, ISOTROPIC_ANSWER)
        self.assertTrue(reason.startswith(DIFFERENT[:-1] + ":"), reason)
        self.assertIn("it assumes `w2 > 0` (given), which the problem does not give", reason)
        self.assertIn("An assumption it does not give makes the claim weaker", reason)
        self.assertEqual(statement_differences(ISOTROPIC_PIN, ISOTROPIC_ANSWER),
                         ["it assumes `w2 > 0` (given), which the problem does not give"])

    def test_each_added_clause_is_named_once(self):
        self.assertEqual(statement_differences(MELTING_PIN, MELTING_ANSWER), [
            "it assumes `Cw > 0` (given), which the problem does not give",
            "it assumes `L > 0` (given), which the problem does not give",
        ])

    def test_a_left_out_assumption_and_a_changed_claim(self):
        answer = MELTING_PIN.replace(" and Tm > 0", "").replace("so, from then on: Tw - Tm > 0", "so, from then on: Tw - Tm >= 0")
        self.assertEqual(statement_differences(MELTING_PIN, answer), [
            "it leaves out the assumption `Tm > 0` (given)",
            "it claims `Tw - Tm >= 0`, which the problem does not ask",
            "it does not claim `Tw - Tm > 0`",
        ])

    def test_term_order_shows_both_sides_by_part(self):
        found = statement_differences(HOLE_PIN, HOLE_ANSWER)
        self.assertIn("in part 1, it assumes `M1 - M2 > 0` (given), which the problem does not give", found)
        self.assertIn("in part 1, it leaves out the assumption `-M2 + M1 > 0` (given)", found)
        self.assertIn("in part 2, it does not claim `M2 * T2 - M1 * T1 == 0`", found)

    def test_a_long_list_is_cut(self):
        reason = different_statement(HOLE_PIN, HOLE_ANSWER)
        total = len(statement_differences(HOLE_PIN, HOLE_ANSWER))
        self.assertGreater(total, MAX_DIFFERENCES)
        self.assertIn(f"; and {total - MAX_DIFFERENCES} more.", reason)

    def test_name_parts_and_other_lines(self):
        answer = ISOTROPIC_PIN.replace("angular_momentum_conserved", "spin_kept").replace("w2, L0 never change\n", "")
        self.assertEqual(statement_differences(ISOTROPIC_PIN, answer), [
            "the theorem is named `spin_kept`, not `angular_momentum_conserved`",
            "it leaves out the line `w2, L0 never change`",
        ])
        two = HOLE_PIN.split("\n\n")[0]
        self.assertIn("it shows 1 part, and the pinned statement has 2", statement_differences(HOLE_PIN, two))

    def test_clauses_in_another_order(self):
        answer = MELTING_PIN.replace("gr > 0 and b > 0", "b > 0 and gr > 0")
        self.assertEqual(statement_differences(MELTING_PIN, answer), ["its given clauses are the same but in another order"])

    def test_and_inside_brackets_is_one_clause(self):
        pin = "t\n  given: f(a and b) > 0 and c > 0\n  so: c > 0"
        answer = "t\n  given: f(a and b) > 0\n  so: c > 0"
        self.assertEqual(statement_differences(pin, answer), ["it leaves out the assumption `c > 0` (given)"])

    def test_nothing_to_name_keeps_the_plain_sentence(self):
        self.assertEqual(different_statement(ISOTROPIC_PIN, ISOTROPIC_PIN + "\n"), DIFFERENT)
        self.assertEqual(different_statement("", ""), DIFFERENT)

    def test_a_long_clause_is_cut(self):
        long = "x" * 400 + " > 0"
        found = statement_differences("t\n  so: a > 0", f"t\n  so: a > 0 and {long}")
        self.assertEqual(len(found), 1)
        self.assertLess(len(found[0]), 260)
        self.assertIn("…`", found[0])


if __name__ == "__main__":
    unittest.main()
