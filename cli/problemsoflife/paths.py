"""Where the toolkit finds its data and keeps its own files."""

from __future__ import annotations

import os
from pathlib import Path

HERE = Path(__file__).resolve().parent


def repo_root() -> Path:
    """The folder holding data/clean/ and verifier/ (listed problems live in the site's database).

    POL_REPO_ROOT wins. Run from a checkout, it is the checkout. Installed from a wheel, it is the
    snapshot the wheel carries in problemsoflife/data/repo/.
    """
    given = os.environ.get("POL_REPO_ROOT", "").strip()
    if given:
        return Path(given).expanduser().resolve()
    checkout = HERE.parents[1]
    if (checkout / "data" / "clean").is_dir() and (checkout / "verifier" / "totum.txt").is_file():
        return checkout
    return HERE / "data" / "repo"


def _base(variable: str, fallback: str) -> Path:
    value = os.environ.get(variable, "")
    return Path(value) if os.path.isabs(value) else Path.home() / fallback


def cache_dir() -> Path:
    """Fetched docs and sandbox runs: $XDG_CACHE_HOME/problemsoflife (default ~/.cache/problemsoflife)."""
    return _base("XDG_CACHE_HOME", ".cache") / "problemsoflife"


def data_home() -> Path:
    """Private notebooks kept outside a project: $XDG_DATA_HOME/problemsoflife."""
    return _base("XDG_DATA_HOME", ".local/share") / "problemsoflife"


def pin_file() -> Path:
    return HERE / "data" / "totum-pin.json"


def skills_dir() -> Path:
    """The skills for people's agents: .agents/skills/contributors/ in a checkout, data/skills/ in a wheel."""
    checkout = HERE.parents[1] / ".agents" / "skills" / "contributors"
    return checkout if checkout.is_dir() else HERE / "data" / "skills"
