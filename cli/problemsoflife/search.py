"""One ranking rule for everything the toolkit can find.

`find` is web/src/modules/search/lib/find.ts in Python, so the site and an agent rank alike. Both are
tested against web/src/modules/search/lib/find-cases.json.
"""

from __future__ import annotations

import math
import re

MOST = 30


def find(entries: list[dict], query: str, most: int = MOST) -> list[dict]:
    """Entries holding every word of the query in their title or place, closest titles first.

    Each entry has "title", "place" and "weight". An empty query lists the entries of weight 4.
    """
    words = [word for word in query.lower().replace("_", " ").split() if word]
    if not words:
        return [entry for entry in entries if entry.get("weight") == 4]
    scored = []
    for order, entry in enumerate(entries):
        title = entry["title"].lower().replace("_", " ")
        text = f"{title} {entry.get('place', '').lower()}"
        if not all(word in text for word in words):
            continue
        start = 6 if title.startswith(" ".join(words)) else 0
        in_title = 4 if all(word in title for word in words) else 0
        scored.append((entry["weight"] + start + in_title - len(title) / 100, order, entry))
    scored.sort(key=lambda item: (-item[0], item[1]))  # stable, as JavaScript's sort is
    return [entry for _, _, entry in scored[:most]]


STOP = {"a", "an", "the", "of", "and", "or", "to", "in", "on", "for", "is", "it", "my", "i", "me", "how", "what", "why",
        "when", "does", "do", "can", "with", "at", "by", "be", "are", "was", "this", "that", "from", "as", "into", "much",
        "many", "long", "will", "would", "should", "after", "before", "about"}


def words_of(query: str) -> list[str]:
    return [w for w in re.findall(r"[a-z0-9]+", query.lower().replace("_", " ")) if w not in STOP and len(w) > 1]


def loose(entries: list[dict], query: str, most: int = MOST) -> list[dict]:
    """For a question in plain words: entries ranked by the words of the question they hold, each word
    weighted by how rare it is among the entries (so "alcohol" counts for more than "long"). A word
    matches the start of a longer one, so "tumour" finds "tumours". At least one word must match."""
    words = words_of(query)
    if not words:
        return []
    texts = []
    for entry in entries:
        title = entry["title"].lower().replace("_", " ")
        ident = str(entry.get("id", "")).lower()
        texts.append((title, re.findall(r"[a-z0-9]+", f"{title} {ident} {entry.get('place', '').lower()}")))

    def holds(tokens: list[str], word: str) -> bool:
        return any(t.startswith(word) or (len(t) > 3 and word.startswith(t)) for t in tokens)

    rarity = {}
    for word in set(words):
        count = sum(1 for _, tokens in texts if holds(tokens, word))
        rarity[word] = math.log((len(entries) + 1) / (count + 1)) + 0.1
    scored = []
    for order, (entry, (title, tokens)) in enumerate(zip(entries, texts)):
        matched = [w for w in words if holds(tokens, w)]
        if not matched:
            continue
        in_title = sum(rarity[w] for w in matched if w in title)
        scored.append((sum(rarity[w] for w in matched) * 10 + in_title * 8 + entry["weight"], order, entry))
    scored.sort(key=lambda item: (-item[0], item[1]))
    return [entry for _, _, entry in scored[:most]]
