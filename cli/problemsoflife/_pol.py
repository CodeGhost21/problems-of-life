"""pol, the one-file client in cli/pol.py, imported without copying it.

In a wheel it sits beside this file as problemsoflife/pol.py (hatch force-includes it). In a checkout
it is ../pol.py.
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

try:
    from . import pol  # type: ignore[attr-defined]  # noqa: F401
except ImportError:
    _path = Path(__file__).resolve().parents[1] / "pol.py"
    _spec = importlib.util.spec_from_file_location("problemsoflife.pol", _path)
    if _spec is None or _spec.loader is None:
        raise
    pol = importlib.util.module_from_spec(_spec)
    sys.modules["problemsoflife.pol"] = pol
    _spec.loader.exec_module(pol)
