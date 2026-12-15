"""totum's own documentation and library, at the commit the judges pin.

Nothing of totum is copied into this package, so an agent reads what the judges run. The pages are fetched from GitHub
at the pinned commit on first use and cached in ~/.cache/problemsoflife/totum/<commit>/, library
programs too.
"""

from __future__ import annotations

import concurrent.futures
import functools
import json
import re
from pathlib import Path

from . import catalog, net
from .paths import cache_dir, pin_file
from .search import find

RAW = "https://raw.githubusercontent.com/tinyhumansai/totum/{commit}/{path}"
WEB = "https://github.com/tinyhumansai/totum/blob/{commit}/{path}"


@functools.lru_cache(maxsize=1)
def pin() -> dict:
    """data/totum-pin.json: the pinned commit, its doc pages, and where each library program lives."""
    try:
        return json.loads(pin_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"commit": catalog.totum_commit(), "docs": [], "library": {}}


def commit() -> str:
    return pin().get("commit") or catalog.totum_commit()


def _cached(path: str) -> Path:
    return cache_dir() / "totum" / commit() / path


def read_file(path: str, *, fetch: bool = True) -> str | None:
    """A file of the totum repo at the pin: from the cache, else from GitHub (then cached)."""
    if not re.fullmatch(r"[A-Za-z0-9_./-]+", path) or ".." in path:
        return None
    local = _cached(path)
    if local.is_file():
        return local.read_text(encoding="utf-8")
    if not fetch:
        return None
    text = net.get_text(RAW.format(commit=commit(), path=path))
    local.parent.mkdir(parents=True, exist_ok=True)
    local.write_text(text, encoding="utf-8")
    return text


def _fetch_all() -> list[str]:
    """Fetch every doc page that is not cached yet. Returns the paths that could not be fetched."""
    missing = [p for p in pin().get("docs", []) if not _cached(p).is_file()]
    failed = []
    if missing:
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            for path, ok in zip(missing, pool.map(lambda p: _try(p), missing)):
                if not ok:
                    failed.append(path)
    return failed


def _try(path: str) -> bool:
    try:
        return read_file(path) is not None
    except net.Offline:
        return False


def sections(text: str, path: str) -> list[dict]:
    """A page split at its headings: each section has a title, a level, an anchor and its body."""
    out: list[dict] = []
    current = {"title": path, "level": 0, "lines": []}
    fenced = False
    for line in text.splitlines():
        if line.startswith("```"):
            fenced = not fenced
        heading = None if fenced else re.match(r"(#{1,4})\s+(.*)", line)
        if heading:
            if current["lines"] or current["level"]:
                out.append(current)
            current = {"title": heading.group(2).strip(), "level": len(heading.group(1)), "lines": []}
        else:
            current["lines"].append(line)
    out.append(current)
    page_title = next((s["title"] for s in out if s["level"] == 1), path)
    result = []
    for s in out:
        body = "\n".join(s["lines"]).strip()
        anchor = re.sub(r"[^a-z0-9 -]", "", s["title"].lower()).strip().replace(" ", "-")
        result.append({"page": path, "page_title": page_title, "title": s["title"], "anchor": anchor, "body": body})
    return result


def entries() -> tuple[list[dict], list[str]]:
    """Search entries, one per section of every doc page, and the pages that could not be read."""
    failed = _fetch_all()
    found = []
    for path in pin().get("docs", []):
        text = read_file(path, fetch=False)
        if text is None:
            continue
        for s in sections(text, path):
            if not s["body"]:
                continue
            title = s["title"] if s["title"] == s["page_title"] else f"{s['page_title']}: {s['title']}"
            found.append({"kind": "totum_docs", "id": f"{path}#{s['anchor']}", "title": title, "weight": 2,
                          "place": f"totum docs · {path} · {s['body'][:4000]}", "status": "docs", "next": "totum_read"})
    return found, failed


def rank(found: list[dict], query: str, most: int) -> list[dict]:
    """Sections holding every word, most on point first: words in the title count most, then how
    often the words come up in the body (each word counted at most five times)."""
    words = [w for w in query.lower().replace("_", " ").split() if w]
    matching = find(found, query, len(found))
    def score(entry: dict) -> float:
        title, body = entry["title"].lower(), entry["place"].lower()
        return sum(6 * (w in title) + min(body.count(w), 5) for w in words) - len(title) / 100
    return sorted(matching, key=score, reverse=True)[:most]


def search(query: str, most: int = 10) -> dict:
    found, failed = entries()
    hits = rank(found, query, most)
    result = {"query": query, "commit": commit(), "hits": [_hit(h) for h in hits]}
    if failed:
        result["could_not_fetch"] = failed
    return result


def _hit(entry: dict) -> dict:
    path, _, anchor = entry["id"].partition("#")
    body = entry["place"].split(" · ", 2)[-1]
    return {"id": entry["id"], "title": entry["title"], "snippet": body[:300],
            "url": WEB.format(commit=commit(), path=path) + (f"#{anchor}" if anchor else "")}


def read(ref: str, max_chars: int = 20000) -> dict:
    """A page, or one section of it with `page#anchor`."""
    path, _, anchor = ref.partition("#")
    if path not in pin().get("docs", []):
        guesses = [p for p in pin().get("docs", []) if path and path.strip("/").lower() in p.lower()]
        if len(guesses) != 1:
            return {"error": f"No totum doc page {path!r}.", "pages": pin().get("docs", [])}
        path = guesses[0]
    try:
        text = read_file(path)
    except net.Offline as error:
        return {"error": f"Could not fetch {path}: {error}."}
    if text is None:
        return {"error": f"Could not read {path}."}
    if anchor:
        chosen = [s for s in sections(text, path) if s["anchor"] == anchor]
        if not chosen:
            return {"error": f"{path} has no section #{anchor}.",
                    "sections": [s["anchor"] for s in sections(text, path) if s["anchor"]]}
        text = f"# {chosen[0]['title']}\n\n{chosen[0]['body']}"
    cut = len(text) > max_chars
    return {"page": path, "url": WEB.format(commit=commit(), path=path) + (f"#{anchor}" if anchor else ""),
            "text": text[:max_chars], "truncated": cut}


def library(name: str) -> dict:
    """One library program: its row on totum's map of the world, and its source."""
    name = name.strip().removesuffix(".totum.py").replace(" ", "_")
    row = catalog.programs().get(name)
    path = pin().get("library", {}).get(name)
    if not row and not path:
        close = find([{"title": n.replace("_", " "), "place": "", "weight": 1} for n in pin().get("library", {})], name.replace("_", " "), 8)
        return {"error": f"totum's library has no program {name!r}.", "did_you_mean": [c["title"].replace(" ", "_") for c in close]}
    result = {"name": name, "map": row or {}, "use": f'use("{name}")'}
    if path:
        result["path"] = path
        result["url"] = WEB.format(commit=commit(), path=path)
        try:
            result["source"] = read_file(path)
        except net.Offline as error:
            result["source_error"] = f"Could not fetch the source: {error}."
    return result
