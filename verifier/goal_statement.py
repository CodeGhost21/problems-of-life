"""Share the open-goal renderer with the standalone pol client."""

import sys

from totum import certificates
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cli"))
try:
    from pol import GOAL_MARKER, canonical_goal as render_canonical_goal
finally:
    sys.path.pop(0)


def canonical_goal(name, raw):
    return render_canonical_goal(certificates, name, raw)


def render_goal(name, data, entry):
    shown = entry["shows"]
    if len(shown) != 1:
        return None
    return canonical_goal(name, data["statements"][shown[0]])
