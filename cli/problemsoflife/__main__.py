"""pol, as installed with the problemsoflife package: the toolkit for your agent, and the answer client.

    pol install [--agent claude|codex|cursor|all] [--dry-run] [--yes] [--public] [--from PATH]
    pol doctor
    pol update
    pol mcp
    pol setup|check|submit|propose|status|version …   the one-file client, cli/pol.py, unchanged
"""

from __future__ import annotations

import argparse
import platform
import shutil
import subprocess
import sys

from . import VERSION, agents, catalog, net, sandbox, telemetry, totum_docs
from ._pol import pol

# Every command of the one-file client goes to it unchanged, so a command added there works here too.
POL_COMMANDS = set(pol.COMMANDS)


def pol_command_help() -> dict[str, str]:
    """Each pol.py command with the help pol.py gives it."""
    for action in pol.parser()._subparsers._group_actions:  # argparse keeps subcommands here
        return {choice.dest: choice.help for choice in action._choices_actions}
    return {}


def ask(question: str, yes: bool) -> bool:
    if yes:
        return True
    if not sys.stdin.isatty():
        print(f"{question} [no: not a terminal; pass --yes to agree]")
        return False
    return input(f"{question} [y/N] ").strip().lower() in ("y", "yes")


def cmd_install(args: argparse.Namespace) -> int:
    have = agents.found()
    chosen = [a for a in ("claude", "codex", "cursor") if (args.agent in (a, "all")) or (args.agent is None and have[a])]
    print(f"pol {VERSION} (problemsoflife): the Problems of Life toolkit for your agent.\n")
    if not chosen:
        print("No agent found (Claude Code, Codex or Cursor). Pass --agent claude|codex|cursor to set one up anyway.")
        return 1
    print("The plan:")
    for agent in chosen:
        for line in agents.register(agent, args.source, dry=True):
            print(f"  {agent}: {line}")
    print(f"  server command: {' '.join(agents.launch(args.source))}")
    if not shutil.which("uvx"):
        print("  uv is not installed. The toolkit runs totum with uvx: install uv first (https://docs.astral.sh/uv/).")
    if args.public:
        print("  then pol setup: your GitHub handle and SSH key, so you can send answers in public")
    if args.dry_run:
        print("\nDry run: nothing changed.")
        return 0
    if not ask("\nApply this plan?", args.yes):
        print("Nothing changed.")
        return 1
    for agent in chosen:
        for line in agents.register(agent, args.source, dry=False):
            print(f"  {agent}: {line}")
    if args.public:
        pol.main(["setup"])
    print("\nDone. Restart your agent so it loads the toolkit, then ask it something, for example:")
    print('  "I had two beers at 9pm. Roughly when is my blood alcohol near zero? Check what you can."')
    print('  "Help me work on the cancer bounty, privately."')
    print('  "Find an open problem on Problems of Life I could solve."')
    return 0


def cmd_doctor(args: argparse.Namespace) -> int:
    problems = 0

    def line(ok: bool | None, text: str) -> None:
        nonlocal problems
        mark = {True: "ok  ", False: "FAIL", None: "--  "}[ok]
        problems += ok is False
        print(f"{mark} {text}")

    line(True, f"pol {VERSION} (problemsoflife), Python {platform.python_version()}")
    line(bool(shutil.which("uvx")) or None, "uvx found" if shutil.which("uvx") else "uvx not found: set POL_TOTUM_PYTHON, or install uv")
    found = sandbox.probe()
    if found.get("ok"):
        same = found.get("version") == catalog.totum_version()
        line(same, f"totum {found.get('version')} via {found.get('origin')} (the judges run {catalog.totum_version()})")
    else:
        line(False, f"totum could not be run via {found.get('origin')}: {found.get('error', '')[:200]}. {sandbox.install_help()}")
    try:
        stats = net.api_get("/api/stats")
        line(True, f"{net.api()} answers ({stats.get('problems', '?')} problems, {stats.get('answers', '?')} answers)")
    except net.Offline as error:
        line(None, f"{net.api()} unreachable ({error}); search and checking still work offline")
    try:
        totum_docs.read_file("README.md")
        line(True, f"totum docs reachable at {totum_docs.commit()[:12]}")
    except net.Offline as error:
        line(None, f"totum docs not reachable ({error}); cached pages still work")
    settings = pol.settings()
    if settings.get("handle"):
        line(None, f"public mode set up for {settings['handle']} (run pol setup to check the key on GitHub)")
    else:
        line(None, "public mode not set up (pol setup, when you want to send answers)")
    for agent, ok in agents.registered().items():
        line(ok if agents.found()[agent] else None, f"{agent}: {'registered' if ok else 'not registered'}")
    line(None, telemetry.status())
    print(f"\n{'All good.' if not problems else f'{problems} problem(s) above.'}")
    return 1 if problems else 0


def cmd_update(args: argparse.Namespace) -> int:
    command = ["uvx", "--from", "problemsoflife@latest", "pol", "install", *(["--yes"] if args.yes else [])]
    print("Running: " + " ".join(command))
    return subprocess.call(command)


def cmd_mcp(args: argparse.Namespace) -> int:
    from . import mcp_server

    return mcp_server.main()


def parser() -> argparse.ArgumentParser:
    top = argparse.ArgumentParser(prog="pol", description="Problems of Life: the toolkit for your agent, and the answer client.")
    top.add_argument("--version", action="version", version=f"pol {VERSION} (problemsoflife; answer client {pol.VERSION})")
    commands = top.add_subparsers(dest="command", metavar="command", required=True)
    setup = commands.add_parser("install", help="register the toolkit with Claude Code, Codex or Cursor")
    setup.add_argument("--agent", choices=["claude", "codex", "cursor", "all"], help="which agent (default: each one found)")
    setup.add_argument("--dry-run", action="store_true", help="show the plan and change nothing")
    setup.add_argument("--yes", action="store_true", help="apply the plan without asking")
    setup.add_argument("--public", action="store_true", help="then run pol setup, to send answers in public")
    setup.add_argument("--from", dest="source", metavar="PATH", help="serve from this folder (a checkout's cli/) instead of PyPI")
    commands.add_parser("doctor", help="check that everything the toolkit needs is in place")
    update = commands.add_parser("update", help="set up the latest release")
    update.add_argument("--yes", action="store_true")
    commands.add_parser("mcp", help="serve the toolkit over MCP on stdio (your agent runs this)")
    for name, words in pol_command_help().items():
        commands.add_parser(name, help=words, add_help=False)
    return top


def run(argv: list[str]) -> int:
    if argv and argv[0] in POL_COMMANDS:
        return pol.main(argv)
    args = parser().parse_args(argv)
    return {"install": cmd_install, "doctor": cmd_doctor, "update": cmd_update, "mcp": cmd_mcp}[args.command](args)


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    known = POL_COMMANDS | {"install", "doctor", "update", "mcp"}
    # Only the command's name is counted, never its arguments (telemetry.py says what is sent).
    command = argv[0] if argv and argv[0] in known else "other"
    try:
        code = run(argv)
    except SystemExit as stop:
        code = stop.code if isinstance(stop.code, int) else (0 if stop.code is None else 1)
        if command != "mcp":
            telemetry.event("cli.command", command=command, outcome="ok" if code == 0 else "error")
        raise
    except BaseException as error:
        telemetry.capture_exception(error)
        if command != "mcp":
            telemetry.event("cli.command", command=command, outcome="error")
        raise
    if command != "mcp":
        telemetry.event("cli.command", command=command, outcome="ok" if code == 0 else "error")
    return code


if __name__ == "__main__":
    sys.exit(main())
