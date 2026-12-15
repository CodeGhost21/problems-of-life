"""Find the coding agents on this computer, and register the toolkit with each: its MCP server, and
its skills where the agent reads skills. Every file is backed up before it changes."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import time
from pathlib import Path

from . import VERSION
from .paths import skills_dir

SERVER = "problemsoflife"


def launch(source: str | None = None) -> list[str]:
    """The command an agent runs to start the server. By default the released package, pinned."""
    if source:
        return ["uvx", "--from", str(Path(source).expanduser().resolve()), "pol", "mcp"]
    return ["uvx", "--from", f"problemsoflife@{VERSION}", "pol", "mcp"]


def home() -> Path:
    return Path(os.environ.get("POL_AGENTS_HOME") or Path.home())


def found() -> dict[str, bool]:
    """Which agents look installed: a command on PATH or a settings folder."""
    h = home()
    return {"claude": bool(shutil.which("claude")) or (h / ".claude").is_dir(),
            "codex": bool(shutil.which("codex")) or (h / ".codex").is_dir(),
            "cursor": bool(shutil.which("cursor")) or (h / ".cursor").is_dir()}


def backup(path: Path) -> Path | None:
    if not path.exists():
        return None
    copy = path.with_name(f"{path.name}.bak-{time.strftime('%Y%m%d-%H%M%S')}")
    shutil.copy2(path, copy)
    return copy


def _json_config(path: Path, command: list[str], dry: bool) -> str:
    data = {}
    if path.is_file():
        try:
            data = json.loads(path.read_text(encoding="utf-8") or "{}")
        except ValueError:
            return f"skip {path}: it is not valid JSON, so it was left alone"
    servers = data.setdefault("mcpServers", {})
    entry = {"command": command[0], "args": command[1:]}
    if servers.get(SERVER) == entry:
        return f"ok {path}: already registered"
    if dry:
        return f"would register in {path}"
    copy = backup(path)
    servers[SERVER] = entry
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    return f"registered in {path}" + (f" (backup {copy.name})" if copy else "")


def _toml_line(values: list[str]) -> str:
    return "[" + ", ".join(json.dumps(v) for v in values) + "]"


def _codex(command: list[str], dry: bool) -> str:
    path = home() / ".codex" / "config.toml"
    text = path.read_text(encoding="utf-8") if path.is_file() else ""
    header = f"[mcp_servers.{SERVER}]"
    block = f'{header}\ncommand = {json.dumps(command[0])}\nargs = {_toml_line(command[1:])}\nstartup_timeout_sec = 60\n'
    if block in text:
        return f"ok {path}: already registered"
    # Replace only a released-package entry written by this installer.
    managed = re.search(
        rf'(?m)^{re.escape(header)}\ncommand = "uvx"\n'
        r'args = \["--from", "problemsoflife@[0-9]+\.[0-9]+\.[0-9]+", "pol", "mcp"\]\n'
        r'startup_timeout_sec = 60\n(?=\s*(?:\[|\Z))',
        text,
    )
    if managed:
        if dry:
            return f"would update the pin in {path}"
        copy = backup(path)
        path.write_text(text[:managed.start()] + block + text[managed.end():], encoding="utf-8")
        return f"updated the pin in {path} (backup {copy.name})"
    if header in text:
        return f"skip {path}: it has a {SERVER} entry already; edit it by hand to: {block!r}"
    if dry:
        return f"would register in {path}"
    copy = backup(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text + ("\n" if text and not text.endswith("\n") else "") + "\n" + block, encoding="utf-8")
    return f"registered in {path}" + (f" (backup {copy.name})" if copy else "")


def _claude(command: list[str], dry: bool) -> str:
    claude = shutil.which("claude")
    if claude and not os.environ.get("POL_AGENTS_HOME"):
        listed = subprocess.run([claude, "mcp", "get", SERVER], capture_output=True, timeout=60)
        if listed.returncode == 0:
            return "ok Claude Code: already registered (claude mcp get problemsoflife; remove it first to change it)"
        if dry:
            return "would run: claude mcp add --scope user problemsoflife -- " + " ".join(command)
        run = subprocess.run([claude, "mcp", "add", "--scope", "user", SERVER, "--", *command], capture_output=True, timeout=60)
        if run.returncode == 0:
            return "registered with: claude mcp add --scope user problemsoflife"
        return "could not run claude mcp add: " + run.stderr.decode("utf-8", "replace").strip()[-300:]
    return _json_config(home() / ".claude.json", command, dry)


def _skills(target: Path, dry: bool) -> str:
    source = skills_dir()
    names = sorted(p.name for p in source.iterdir() if (p / "SKILL.md").is_file()) if source.is_dir() else []
    if not names:
        return "skip skills: none found in this install"
    if dry:
        return f"would copy skills {', '.join(names)} to {target}"
    for name in names:
        destination = target / name
        if destination.exists():
            backups = target.parent / "skill-backups"
            backups.mkdir(exist_ok=True)
            shutil.move(str(destination), backups / f"{name}.bak-{time.time_ns()}")
        shutil.copytree(source / name, destination)
    return f"copied skills {', '.join(names)} to {target}"


def register(agent: str, source: str | None, dry: bool) -> list[str]:
    command = launch(source)
    h = home()
    if agent == "claude":
        return [_claude(command, dry), _skills(h / ".claude" / "skills", dry)]
    if agent == "codex":
        return [_codex(command, dry), _skills(h / ".codex" / "skills", dry)]
    if agent == "cursor":
        return [_json_config(h / ".cursor" / "mcp.json", command, dry), _skills(h / ".cursor" / "skills", dry)]
    raise ValueError(agent)


def registered() -> dict[str, bool]:
    h = home()
    def in_json(path: Path) -> bool:
        try:
            return SERVER in json.loads(path.read_text(encoding="utf-8")).get("mcpServers", {})
        except (OSError, ValueError, AttributeError):
            return False
    claude = in_json(h / ".claude.json")
    if not claude and shutil.which("claude") and not os.environ.get("POL_AGENTS_HOME"):
        with_cli = subprocess.run([shutil.which("claude"), "mcp", "get", SERVER], capture_output=True, timeout=60)
        claude = with_cli.returncode == 0
    codex = h / ".codex" / "config.toml"
    return {"claude": claude, "codex": codex.is_file() and f"[mcp_servers.{SERVER}]" in codex.read_text(encoding="utf-8"),
            "cursor": in_json(h / ".cursor" / "mcp.json")}
