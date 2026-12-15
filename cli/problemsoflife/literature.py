"""Papers and trials from open sources that need no key: Europe PMC (which holds PubMed), OpenAlex,
arXiv and ClinicalTrials.gov.

What comes back is sourced, never checked: a paper says something; totum has not checked it.
"""

from __future__ import annotations

import concurrent.futures
import html
import re
import urllib.parse
import xml.etree.ElementTree as ElementTree

from . import net

SOURCES = ("europepmc", "openalex", "arxiv", "clinicaltrials")
NOTE = "Sourced, not checked: these say what their authors found. totum has checked none of it."


def _short(text: object, size: int = 400) -> str:
    """Plain text: entities decoded, tags dropped (titles come with <sup> and <i>), spaces folded."""
    text = re.sub(r"<[^>]+>", "", html.unescape(html.unescape(str(text or ""))))
    text = " ".join(text.split())
    return text if len(text) <= size else text[: size - 1] + "…"


def europepmc(query: str, most: int) -> list[dict]:
    url = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?" + urllib.parse.urlencode(
        {"query": query, "format": "json", "pageSize": most, "resultType": "core"})
    found = []
    for r in net.get_json(url, timeout=45).get("resultList", {}).get("result", []):  # often slow: give it longer
        kinds = (r.get("pubTypeList") or {}).get("pubType") or []
        link = f"https://europepmc.org/article/{r.get('source', 'MED')}/{r.get('id')}"
        found.append({"source": "Europe PMC", "title": _short(r.get("title"), 300), "year": r.get("pubYear"),
                      "authors": _short(r.get("authorString"), 120), "where": r.get("journalTitle"),
                      "kind": ", ".join(kinds) if isinstance(kinds, list) else str(kinds),
                      "open_access": r.get("isOpenAccess") == "Y", "doi": r.get("doi"), "url": link,
                      "abstract": _short(r.get("abstractText"))})
    return found


def _openalex_abstract(index: dict | None) -> str:
    if not isinstance(index, dict):
        return ""
    words = sorted((place, word) for word, places in index.items() for place in places)
    return " ".join(word for _, word in words)


def openalex(query: str, most: int) -> list[dict]:
    url = "https://api.openalex.org/works?" + urllib.parse.urlencode({"search": query, "per-page": most})
    found = []
    for r in net.get_json(url).get("results", []):
        location = r.get("primary_location") or {}
        source = location.get("source") or {}
        found.append({"source": "OpenAlex", "title": _short(r.get("display_name"), 300), "year": r.get("publication_year"),
                      "where": source.get("display_name"), "kind": r.get("type"), "cited_by": r.get("cited_by_count"),
                      "open_access": bool(location.get("is_oa")), "doi": r.get("doi"),
                      "url": r.get("doi") or location.get("landing_page_url") or r.get("id"),
                      "abstract": _short(_openalex_abstract(r.get("abstract_inverted_index")))})
    return found


def arxiv(query: str, most: int) -> list[dict]:
    url = "https://export.arxiv.org/api/query?" + urllib.parse.urlencode(
        {"search_query": f"all:{query}", "max_results": most})
    atom = "{http://www.w3.org/2005/Atom}"
    root = ElementTree.fromstring(net.get_text(url, accept="application/atom+xml"))
    found = []
    for entry in root.findall(f"{atom}entry"):
        authors = [a.findtext(f"{atom}name") or "" for a in entry.findall(f"{atom}author")]
        found.append({"source": "arXiv", "title": _short(entry.findtext(f"{atom}title"), 300),
                      "year": (entry.findtext(f"{atom}published") or "")[:4], "authors": _short(", ".join(authors), 120),
                      "kind": "preprint (not peer reviewed)", "open_access": True, "url": entry.findtext(f"{atom}id"),
                      "abstract": _short(entry.findtext(f"{atom}summary"))})
    return found


def clinicaltrials(query: str, most: int) -> list[dict]:
    url = "https://clinicaltrials.gov/api/v2/studies?" + urllib.parse.urlencode(
        {"query.term": query, "pageSize": most, "format": "json"})
    found = []
    for study in net.get_json(url).get("studies", []):
        s = study.get("protocolSection", {})
        ident, status = s.get("identificationModule", {}), s.get("statusModule", {})
        design = s.get("designModule", {})
        nct = ident.get("nctId")
        found.append({"source": "ClinicalTrials.gov", "title": _short(ident.get("briefTitle"), 300),
                      "year": (status.get("startDateStruct") or {}).get("date", "")[:4],
                      "kind": "trial, " + str(status.get("overallStatus", "")).lower().replace("_", " "),
                      "phase": ", ".join(design.get("phases") or []), "conditions": (s.get("conditionsModule") or {}).get("conditions"),
                      "url": f"https://clinicaltrials.gov/study/{nct}" if nct else None,
                      "abstract": _short((s.get("descriptionModule") or {}).get("briefSummary"))})
    return found


FETCHERS = {"europepmc": europepmc, "openalex": openalex, "arxiv": arxiv, "clinicaltrials": clinicaltrials}


def search(query: str, sources: list[str] | None = None, most: int = 5) -> dict:
    """Ask each source at once. A source that fails is named, and the others still answer."""
    chosen = [s for s in (sources or ["europepmc", "openalex", "clinicaltrials"]) if s in FETCHERS]
    most = max(1, min(int(most), 20))
    results, failed = [], {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(chosen) or 1) as pool:
        futures = {name: pool.submit(FETCHERS[name], query, most) for name in chosen}
        for name, future in futures.items():
            try:
                results.extend(future.result())
            except Exception as error:  # a source down or changed: say so, keep the rest
                failed[name] = str(error) or type(error).__name__
    if not results and failed:
        # Every source asked for failed: ask the others rather than come back empty.
        others = [s for s in ("openalex", "europepmc", "clinicaltrials", "arxiv") if s not in chosen]
        if others:
            fallback = search(query, others[:2], most)
            results = fallback["results"]
            failed.update(fallback.get("sources_failed", {}))
            chosen = chosen + [s for s in others[:2]]
    out = {"query": query, "results": results, "note": NOTE,
           "checked": [], "not_checked": [f"{len(results)} results from {', '.join(chosen)}"],
           "does_not_show": "That any finding holds. A paper is a claim by its authors; a trial listed is not a result."}
    if failed:
        out["sources_failed"] = failed
    return out
