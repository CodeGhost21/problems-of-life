from totum import *

# Problem: why a cup of coffee spills.
#
# The lowest sloshing mode of liquid in an upright cylinder of radius R and depth h has
#   w^2 = (g xi / R) tanh(xi h / R),  xi = 1.8412, the first root of J1'(x) = 0.
# Totum has neither xi nor tanh, so xi and t = tanh(xi h / R) are unknowns with the ends that a
# mug gives them (tanh 1.38 > 0.88 when h is at least 3/4 of R), and two_pi stands for 2 pi.
#
# To answer: replace the `sorry` line with a proof, and change nothing else in this folder.
# Check it with:  totum --no-sorry --proofs proofs.json problems/walking-coffee-resonance/problem.totum.py

gravity = quantity("9.80665 m/s^2")
radius = unknown("R", "m")
xi, t = unknown("xi", ""), unknown("t", "")
two_pi = unknown("two_pi", "")
low, high = quantity("2.5 Hz"), quantity("4.5 Hz")


@theorem
def a_mug_sloshes_faster_than_a_walk():
    """For a mug 3 to 5 cm in radius, the lowest slosh is between 2.5 and 4.5 hertz."""
    with given(radius >= quantity("0.03 m"), radius <= quantity("0.05 m"),
               xi > exact("1.84"), xi < exact("1.85"),
               t > exact("0.88"), t <= 1,
               two_pi > exact("6.28"), two_pi < exact("6.29")):
        w2 = gravity * xi * t
        return sorry("show that the lowest slosh is between 2.5 and 4.5 hertz")
