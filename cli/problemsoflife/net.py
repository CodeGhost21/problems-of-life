"""Small HTTP helpers on top of pol's request(): JSON or text, with a short timeout, never raising."""

from __future__ import annotations

import json
import urllib.parse

from . import VERSION
from ._pol import pol


class Offline(Exception):
    """No usable answer: the network failed or the server said no."""


def get_text(url: str, *, timeout: float = 20, accept: str = "*/*") -> str:
    import urllib.request

    request = urllib.request.Request(url, headers={"User-Agent": f"problemsoflife/{VERSION}", "Accept": accept})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            data = response.read(pol.MAX_REPLY_BYTES + 1)
    except Exception as error:  # urllib raises many kinds; all mean the same here
        raise Offline(pol._why(error)) from None
    if len(data) > pol.MAX_REPLY_BYTES:
        raise Offline("the answer was too large")
    return data.decode("utf-8", "replace")


def get_json(url: str, *, timeout: float = 20):
    try:
        return json.loads(get_text(url, timeout=timeout, accept="application/json"))
    except ValueError:
        raise Offline(f"{url} did not answer with JSON") from None


def api() -> str:
    """The Problems of Life API, as pol is set up to use (POL_API, ~/.config/pol, or the default)."""
    try:
        return pol.api_base(pol.settings()["api"])
    except pol.Failure:
        return pol.DEFAULT_API


def api_get(path: str, **query):
    """GET <api><path>. Raises Offline when there is no usable answer."""
    url = api() + path
    if query:
        url += "?" + urllib.parse.urlencode({k: v for k, v in query.items() if v is not None})
    try:
        reply = pol.request("GET", url, timeout=15)
    except pol.NetworkError as error:
        raise Offline(f"could not reach {api()}: {error}") from None
    if reply.status != 200:
        raise Offline(pol.api_error(reply))
    data = reply.json()
    if data is None:
        raise Offline(f"{url} did not answer with JSON")
    return data
