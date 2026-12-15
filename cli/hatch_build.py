"""Put the files the toolkit reads from outside cli/ into the wheel.

Built from a checkout, they come from the repo: ../data/clean, ../verifier/totum*.txt and
../.agents/skills. Built from the sdist, the sdist already holds them inside problemsoflife/data/, so
nothing is added twice.
"""

from __future__ import annotations

from pathlib import Path

from hatchling.builders.hooks.plugin.interface import BuildHookInterface

FILES = {
    "pol.py": "problemsoflife/pol.py",
    "../.agents/skills/contributors": "problemsoflife/data/skills",
    "../verifier/formalize.py": "problemsoflife/data/formalization/formalize.py",
    "../verifier/goal_statement.py": "problemsoflife/data/formalization/goal_statement.py",
    "../data/clean": "problemsoflife/data/repo/data/clean",
    "../verifier/totum.txt": "problemsoflife/data/repo/verifier/totum.txt",
    "../verifier/totum-version.txt": "problemsoflife/data/repo/verifier/totum-version.txt",
}


class CustomBuildHook(BuildHookInterface):
    def initialize(self, version: str, build_data: dict) -> None:
        root = Path(self.root)
        for source, target in FILES.items():
            if (root / source).exists() and not (root / target).exists():
                build_data["force_include"][str((root / source).resolve())] = target
