"""Share the open-goal renderer with the standalone pol client."""

import sys

from totum import certificates
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cli"))
try:
    from pol import GOAL_MARKER, canonical_goal as render_canonical_goal, canonical_goals as render_canonical_goals
finally:
    sys.path.pop(0)


def canonical_goal(name, raw):
    return render_canonical_goal(certificates, name, raw)


def render_goal(name, data, entry):
    """The open-goal text of a proved theorem: every statement it shows, as formalize.py renders a goal."""
    shown = entry["shows"]
    if not shown:
        return None
    return render_canonical_goals(certificates, name, [data["statements"][n] for n in shown])
