# The correct proof of escape-for-good as two files (protocol 1.1): the unknowns live in lib/helpers.totum.py.
from totum import *

h = use("lib/helpers")
pull, far, speed, start, slowest, spare = h.pull, h.far, h.speed, h.start, h.slowest, h.spare


@theorem
def it_never_comes_back():
    with given(spare > slowest**2, far > 0):
        return lasts(
            [(far, speed), (speed, -pull / far**2)],
            always=[speed > slowest, far > start / 2],
            never_falls=[far >= start, speed**2 - 2 * pull / far >= spare],
        )
