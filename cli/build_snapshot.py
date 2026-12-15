#!/usr/bin/env python3
"""Write problemsoflife/data/totum-pin.json: which totum doc pages and library programs exist at the
commit the judges pin (verifier/totum.txt). Run it again whenever the pin moves:

    python3 cli/build_snapshot.py

It lists paths only. The pages themselves are fetched by the toolkit at run time and cached, so no
part of totum (GPL-3.0) is copied into this package. Needs the network (the GitHub API).
"""

from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
OUT = HERE / "problemsoflife" / "data" / "totum-pin.json"
DOCS = re.compile(r"(README\.md|docs/(learn|prove)\.md|docs/specs/.+\.md|examples/README\.md|src/lib/(.+/)?README\.md)")
LIBRARY = re.compile(r"src/lib/.+\.totum\.py")


def main() -> int:
    spec = (REPO / "verifier" / "totum.txt").read_text(encoding="utf-8").strip()
    version = (REPO / "verifier" / "totum-version.txt").read_text(encoding="utf-8").strip()
    commit = spec.rsplit("@", 1)[-1]
    url = f"https://api.github.com/repos/tinyhumansai/totum/git/trees/{commit}?recursive=1"
    request = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "problemsoflife-build"})
    with urllib.request.urlopen(request, timeout=60) as response:
        tree = json.load(response)
    if tree.get("truncated"):
        print("GitHub cut the tree short; the list would be incomplete.", file=sys.stderr)
        return 1
    paths = sorted(item["path"] for item in tree["tree"] if item["type"] == "blob")
    docs = [p for p in paths if DOCS.fullmatch(p)]
    library = {}
    for path in paths:
        if LIBRARY.fullmatch(path):
            library[path.rsplit("/", 1)[-1].removesuffix(".totum.py")] = path
    data = {"commit": commit, "version": version, "license": "GPL-3.0 (totum); fetched at run time, not copied",
            "docs": docs, "library": dict(sorted(library.items()))}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {OUT.relative_to(REPO)}: {len(docs)} doc pages and {len(library)} library programs at {commit[:12]}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
