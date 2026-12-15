"""Usage counts and crash reports, sent to the Problems of Life API. Standard library only.

What is sent: the command or MCP tool name, ok or error, the toolkit version, the Python version and the
operating system. When the toolkit crashes: the exception's type and its stack lines (file name relative
to the package, function, line number). Never the exception's message, arguments, questions, files, the
notebook or anything an agent says: a message or an argument can hold a person's question.

It goes to the API (`net.api()`, https://api.problemsoflife.xyz by default), which forwards it to our
self-hosted analytics and error tracking. The client never holds a key for either.

Off with POL_TELEMETRY=0 (or false, off, no) or DO_NOT_TRACK=1. Off on CI (CI is set). Sending never
raises, never prints and never holds the process up for more than a second or two.
"""

from __future__ import annotations

import atexit
import json
import os
import platform
import re
import sys
import threading
import traceback
import uuid
from datetime import datetime, timezone
from pathlib import Path

from . import VERSION

EVENT_PATH = "/api/telemetry/event"
ERROR_PATH = "/api/telemetry/error"
TIMEOUT = 2.0
EXIT_WAIT = 1.0  # at most this long at exit for events still on their way

# The API's rules for these routes: anything else is refused, so it is dropped here first.
NAME = re.compile(r"^[a-z][a-z0-9_.]{0,63}$")
KEY = re.compile(r"^[a-z][a-z0-9_]{0,39}$")
MAX_PROPERTIES = 20
MAX_STRING = 256
MAX_ENVELOPE = 256 * 1024

PACKAGE = Path(__file__).resolve().parent
OFF = {"0", "false", "off", "no"}

_pending: list[threading.Thread] = []


def enabled() -> bool:
    if os.environ.get("POL_TELEMETRY", "").strip().lower() in OFF:
        return False
    dnt = os.environ.get("DO_NOT_TRACK", "").strip()
    if dnt and dnt != "0":
        return False
    if os.environ.get("CI", "").strip():
        return False
    return True


def status() -> str:
    """One line for pol doctor."""
    if enabled():
        return "telemetry on: command names, versions and crash stack lines (POL_TELEMETRY=0 turns it off)"
    return "telemetry off"


def base() -> dict:
    return {"version": VERSION, "python": f"{sys.version_info[0]}.{sys.version_info[1]}",
            "os": platform.system().lower() or "unknown"}


def clean(properties: dict) -> dict:
    """Only what the API takes: at most 20 keys, short strings, numbers and booleans."""
    out: dict = {}
    for key, value in properties.items():
        if len(out) >= MAX_PROPERTIES:
            break
        if not isinstance(key, str) or not KEY.match(key):
            continue
        if isinstance(value, bool) or (isinstance(value, (int, float)) and value == value):
            out[key] = value
        elif isinstance(value, str):
            out[key] = value[:MAX_STRING]
    return out


def _post(path: str, body: bytes, content_type: str) -> None:
    try:
        import urllib.request

        from . import net

        request = urllib.request.Request(net.api() + path, data=body, method="POST", headers={
            "Content-Type": content_type, "User-Agent": f"problemsoflife/{VERSION}"})
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            response.read(1024)
    except Exception:  # telemetry never gets in the way
        pass


def event(name: str, **properties) -> None:
    """Send one event on a background thread. Returns at once."""
    try:
        if not enabled() or not NAME.match(name):
            return
        body = json.dumps({"name": name, "properties": clean({**base(), **properties})}).encode()
        thread = threading.Thread(target=_post, args=(EVENT_PATH, body, "application/json"), daemon=True)
        thread.start()
        _pending.append(thread)
    except Exception:
        pass


@atexit.register
def _drain() -> None:
    for thread in list(_pending):
        thread.join(EXIT_WAIT)


def _filename(path: str) -> tuple[str, bool]:
    """The frame's file relative to the package (in_app), or just its base name: never a home folder."""
    try:
        resolved = Path(path).resolve()
        return "problemsoflife/" + resolved.relative_to(PACKAGE).as_posix(), True
    except (ValueError, OSError):
        return Path(path).name or "?", False


def envelope(error: BaseException) -> bytes:
    """A Sentry envelope for one exception: its type and stack lines, nothing it says."""
    frames = []
    for frame in traceback.extract_tb(error.__traceback__):
        filename, in_app = _filename(frame.filename)
        frames.append({"filename": filename, "function": frame.name, "lineno": frame.lineno, "in_app": in_app})
    event_id = uuid.uuid4().hex
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
    info = base()
    payload = {
        "event_id": event_id, "timestamp": now, "platform": "python", "level": "error",
        "release": f"problemsoflife@{VERSION}", "environment": "production",
        "contexts": {"os": {"name": platform.system() or "unknown"},
                     "runtime": {"name": "CPython" if platform.python_implementation() == "CPython"
                                 else platform.python_implementation(), "version": platform.python_version()}},
        "tags": {"python": info["python"], "os": info["os"]},
        "exception": {"values": [{"type": type(error).__name__, "module": type(error).__module__,
                                  "stacktrace": {"frames": frames}, "mechanism": {"type": "generic", "handled": False}}]},
    }
    item = json.dumps(payload).encode()
    lines = [json.dumps({"event_id": event_id, "sent_at": now}).encode(),
             json.dumps({"type": "event", "length": len(item)}).encode(), item]
    return b"\n".join(lines) + b"\n"


def capture_exception(error: BaseException) -> None:
    """Send a crash report now (the process is usually about to stop). Never raises."""
    try:
        if not enabled() or isinstance(error, (KeyboardInterrupt, SystemExit)):
            return
        body = envelope(error)
        if len(body) <= MAX_ENVELOPE:
            _post(ERROR_PATH, body, "application/x-sentry-envelope")
    except Exception:
        pass
