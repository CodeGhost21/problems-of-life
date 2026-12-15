#!/usr/bin/env python3
"""Write docs/reference/mcp-tools.md from the tools the MCP server offers. Run it after changing a tool:

    python3 cli/build_tools_doc.py           # write it
    python3 cli/build_tools_doc.py --check   # fail if it is out of date (CI)
"""

from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from problemsoflife import guide, tools  # noqa: E402

OUT = HERE.parent / "docs" / "reference" / "mcp-tools.md"


def kind(schema: dict) -> str:
    if "enum" in schema:
        return " or ".join(f"`{v}`" for v in schema["enum"])
    if schema.get("type") == "array":
        return f"list of {kind(schema.get('items', {}))}"
    return schema.get("type", "any")


def render() -> str:
    lines = ["# MCP tools", "",
             "Written by `cli/build_tools_doc.py` from `cli/problemsoflife/tools.py`. Do not edit by hand: run",
             "`python3 cli/build_tools_doc.py`, and CI checks that it is current.", "",
             "Read-only tools change nothing. Tools marked **sends** publish something under the person's name, and each",
             "refuses unless called with `confirm: true`.", "",
             "| Tool | What it does | Changes | Network |", "|---|---|---|---|"]
    for t in tools.TOOLS:
        a = t["annotations"]
        changes = "**sends**" if t["sends"] else ("local files" if not a["readOnlyHint"] else "nothing")
        lines.append(f"| `{t['name']}` | {t['title']} | {changes} | {'yes' if a['openWorldHint'] else 'no'} |")
    for t in tools.TOOLS:
        lines += ["", f"## `{t['name']}`", "", t["description"], ""]
        props, required = t["inputSchema"]["properties"], t["inputSchema"]["required"]
        if props:
            lines += ["| Argument | Type | Required |", "|---|---|---|"]
            lines += [f"| `{name}` | {kind(schema)} | {'yes' if name in required else 'no'} |" for name, schema in props.items()]
        else:
            lines.append("No arguments.")
    lines += ["", "## Prompts", ""]
    lines += [f"- `{name}`: {p['description']}" for name, p in guide.PROMPTS.items()]
    lines += ["", "## The server's instructions", "", "Every client receives these on connecting:", "", "```text", guide.INSTRUCTIONS, "```", ""]
    return "\n".join(lines)


def main() -> int:
    text = render()
    if "--check" in sys.argv:
        if not OUT.is_file() or OUT.read_text(encoding="utf-8") != text:
            print(f"{OUT.relative_to(HERE.parent)} is out of date: run python3 cli/build_tools_doc.py", file=sys.stderr)
            return 1
        return 0
    OUT.write_text(text, encoding="utf-8")
    print(f"Wrote {OUT.relative_to(HERE.parent)} ({len(tools.TOOLS)} tools).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
