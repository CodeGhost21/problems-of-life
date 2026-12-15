"""A private notebook for one goal: what was checked, what was read, what is still unknown.

A goal lives in ./problemsoflife/<goal>/ (or, with home=True, in ~/.local/share/problemsoflife/<goal>/):

    goal.md          the goal in the person's words, and its mode
    claims/          every program checked for it, named by its sha256
    ledger.jsonl     one line per event: a check, a source, a note, a publish
    sources.md       what was read, sourced and not checked

Nothing here leaves the computer. Only publish (in tools.py) sends anything, and only when asked.
"""

from __future__ import annotations

import json
import os
import re
import time
from pathlib import Path

from .paths import data_home

ROOT_NAME = "problemsoflife"


def slug(goal: str) -> str:
    text = re.sub(r"[^a-z0-9]+", "-", goal.lower()).strip("-")
    return text[:60].strip("-") or "goal"


def roots() -> list[Path]:
    """Where notebooks may be: the project folder first, then the private data folder."""
    here = Path(os.environ.get("POL_NOTEBOOK_DIR") or Path.cwd() / ROOT_NAME)
    return [here, data_home() / "goals"]


def folder(goal: str) -> Path | None:
    name = slug(goal)
    for root in roots():
        if (root / name / "goal.md").is_file():
            return root / name
    return None


def start(goal: str, mode: str = "private", home: bool = False, bounty: str | None = None) -> dict:
    if mode not in ("private", "public"):
        return {"error": "mode is private or public."}
    existing = folder(goal)
    if existing:
        return {"goal": slug(goal), "folder": str(existing), "resumed": True, **status(goal)}
    where = roots()[1 if home else 0] / slug(goal)
    (where / "claims").mkdir(parents=True, exist_ok=True)
    when = time.strftime("%Y-%m-%d")
    lines = [f"# {goal.strip()}", "", f"Started {when}. Mode: {mode}."]
    if bounty:
        lines.append(f"Works toward the bounty `{bounty}` (problemsoflife.xyz/bounties#{bounty}).")
    lines += ["", "Private: nothing in this folder is sent anywhere unless you publish one item, and the toolkit asks first."]
    (where / "goal.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (where / "sources.md").write_text("# Sources\n\nRead, not checked by totum.\n", encoding="utf-8")
    if root_is_project(where):
        ignore = where.parent / ".gitignore"
        if not ignore.exists():
            ignore.write_text("# Private notebooks from problemsoflife: keep them out of git unless you choose otherwise.\n*\n", encoding="utf-8")
    log(goal, {"event": "started", "mode": mode, "bounty": bounty}, where)
    return {"goal": slug(goal), "folder": str(where), "resumed": False, "mode": mode}


def root_is_project(where: Path) -> bool:
    return where.parent == roots()[0]


def log(goal: str, entry: dict, where: Path | None = None) -> dict:
    where = where or folder(goal)
    if where is None:
        raise FileNotFoundError(f"No notebook for {goal!r}. Start one with start_goal.")
    entry = {"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), **entry}
    with open(where / "ledger.jsonl", "a", encoding="utf-8") as out:
        out.write(json.dumps(entry, ensure_ascii=False) + "\n")
    return entry


def record_check(goal: str, program: str, result: dict, claim: str = "", does_not_show: str = "") -> dict:
    where = folder(goal)
    if where is None:
        raise FileNotFoundError(f"No notebook for {goal!r}. Start one with start_goal.")
    path = where / "claims" / f"{result['sha256'][:12]}.totum.py"
    path.write_text(program, encoding="utf-8")
    return log(goal, {"event": "check", "claim": claim, "verdict": result.get("verdict"), "program": str(path.relative_to(where)),
                      "sha256": result["sha256"], "totum": result.get("totum"), "rests_on": result.get("rests_on", []),
                      "open_steps": result.get("open_steps", []), "does_not_show": does_not_show}, where)


def note(goal: str, text: str, sources: list[dict] | None = None, kind: str = "note") -> dict:
    where = folder(goal)
    if where is None:
        raise FileNotFoundError(f"No notebook for {goal!r}. Start one with start_goal.")
    if sources:
        with open(where / "sources.md", "a", encoding="utf-8") as out:
            for s in sources:
                out.write(f"- {s.get('title', 'untitled')} ({s.get('year', 'n.d.')}). {s.get('url', '')}\n")
    return log(goal, {"event": kind, "text": text, "sources": sources or []}, where)


def entries(goal: str) -> list[dict]:
    where = folder(goal)
    if where is None or not (where / "ledger.jsonl").is_file():
        return []
    found = []
    for line in (where / "ledger.jsonl").read_text(encoding="utf-8").splitlines():
        try:
            found.append(json.loads(line))
        except ValueError:
            continue
    return found


def status(goal: str) -> dict:
    """The ledger in three parts: checked, sourced, unknown."""
    where = folder(goal)
    if where is None:
        return {"error": f"No notebook for {goal!r}.", "goals": list_goals()}
    items = entries(goal)
    checks = [e for e in items if e.get("event") == "check"]
    passed = [e for e in checks if e.get("verdict") == "passed"]
    unfinished = [e for e in checks if e.get("verdict") in ("unfinished", "failed")]
    return {
        "goal": slug(goal), "folder": str(where), "text": (where / "goal.md").read_text(encoding="utf-8"),
        "checked": [{"claim": e.get("claim"), "program": e.get("program"), "rests_on": e.get("rests_on"),
                     "does_not_show": e.get("does_not_show")} for e in passed],
        "not_checked": [{"text": e.get("text"), "sources": e.get("sources")} for e in items if e.get("event") in ("note", "source")],
        "unknown": [{"claim": e.get("claim"), "verdict": e.get("verdict"), "open_steps": e.get("open_steps")} for e in unfinished],
        "published": [e for e in items if e.get("event") == "published"],
        "events": len(items),
    }


def list_goals() -> list[dict]:
    found = []
    for root in roots():
        for goal in sorted(root.glob("*/goal.md")) if root.is_dir() else []:
            title = goal.read_text(encoding="utf-8").splitlines()[0].lstrip("# ").strip()
            found.append({"goal": goal.parent.name, "title": title, "folder": str(goal.parent)})
    return found


def search_entries() -> list[dict]:
    out = []
    for g in list_goals():
        text = " ".join(json.dumps(e, ensure_ascii=False) for e in entries(g["goal"]))[:4000]
        out.append({"kind": "notebook", "id": g["goal"], "title": g["title"], "weight": 3,
                    "place": f"Your notebook · private · {text}", "status": "private", "next": "goal_status"})
    return out
