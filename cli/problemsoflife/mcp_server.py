"""The toolkit as an MCP server on stdio (JSON-RPC 2.0, one message per line). Standard library only.

    pol mcp

Protocol output goes to the real stdout; anything else that prints while a tool runs goes to stderr.
"""

from __future__ import annotations

import concurrent.futures
import json
import sys
import threading
import traceback

from . import VERSION, guide, telemetry, tools

PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"]
GUIDE_URI = "problemsoflife://guide"


class Server:
    def __init__(self, out=None) -> None:
        self.out = out or sys.stdout
        self.lock = threading.Lock()
        self.protocol = PROTOCOLS[0]

    def send(self, message: dict) -> None:
        line = json.dumps(message, ensure_ascii=False)
        with self.lock:
            self.out.write(line + "\n")
            self.out.flush()

    def reply(self, ident, result=None, error=None) -> None:
        message = {"jsonrpc": "2.0", "id": ident}
        message.update({"error": error} if error else {"result": result})
        self.send(message)

    # --- Methods. ---

    def initialize(self, params: dict) -> dict:
        asked = params.get("protocolVersion")
        self.protocol = asked if asked in PROTOCOLS else PROTOCOLS[0]
        return {"protocolVersion": self.protocol,
                "capabilities": {"tools": {"listChanged": False}, "prompts": {"listChanged": False}, "resources": {"listChanged": False}},
                "serverInfo": {"name": "problemsoflife", "title": "Problems of Life", "version": VERSION},
                "instructions": guide.INSTRUCTIONS}

    def tools_list(self, params: dict) -> dict:
        return {"tools": [{k: t[k] for k in ("name", "title", "description", "inputSchema", "annotations")} for t in tools.TOOLS]}

    def tools_call(self, params: dict) -> dict:
        name, arguments = params.get("name"), params.get("arguments") or {}
        if not isinstance(arguments, dict):
            raise ValueError("arguments must be an object")
        if tools.by_name(name) is None:
            raise LookupError(f"No tool {name!r}.")
        try:
            result = tools.call(name, arguments)
            failed = "error" in result
        except Exception as error:  # a tool that breaks says how, and the server goes on
            traceback.print_exc(file=sys.stderr)
            telemetry.capture_exception(error)
            result, failed = {"error": f"{type(error).__name__}: {error}"}, True
        # The tool's name and whether it worked; never its arguments or its result.
        telemetry.event("mcp.tool", tool=name, outcome="error" if failed else "ok")
        answer = {"content": [{"type": "text", "text": json.dumps(result, ensure_ascii=False, indent=1)}], "isError": failed}
        if self.protocol >= "2025-06-18":
            answer["structuredContent"] = result
        return answer

    def prompts_list(self, params: dict) -> dict:
        return {"prompts": [{"name": n, "description": p["description"], "arguments": p["arguments"]} for n, p in guide.PROMPTS.items()]}

    def prompts_get(self, params: dict) -> dict:
        name = params.get("name")
        if name not in guide.PROMPTS:
            raise LookupError(f"No prompt {name!r}.")
        text = guide.render(name, params.get("arguments") or {})
        return {"description": guide.PROMPTS[name]["description"], "messages": [{"role": "user", "content": {"type": "text", "text": text}}]}

    def resources_list(self, params: dict) -> dict:
        return {"resources": [{"uri": GUIDE_URI, "name": "guide", "title": "How to use the toolkit", "mimeType": "text/markdown"}]}

    def resources_read(self, params: dict) -> dict:
        if params.get("uri") != GUIDE_URI:
            raise LookupError(f"No resource {params.get('uri')!r}.")
        return {"contents": [{"uri": GUIDE_URI, "mimeType": "text/markdown", "text": guide.INSTRUCTIONS}]}

    METHODS = {"initialize": initialize, "tools/list": tools_list, "tools/call": tools_call, "prompts/list": prompts_list,
               "prompts/get": prompts_get, "resources/list": resources_list, "resources/read": resources_read,
               "resources/templates/list": lambda self, params: {"resourceTemplates": []}, "ping": lambda self, params: {}}

    def handle(self, message: dict) -> None:
        method, ident = message.get("method"), message.get("id")
        if method is None:  # a reply to something we never ask
            return
        if ident is None:  # a notification: nothing to answer
            return
        handler = self.METHODS.get(method)
        if handler is None:
            self.reply(ident, error={"code": -32601, "message": f"Method not found: {method}"})
            return
        try:
            self.reply(ident, handler(self, message.get("params") or {}))
        except (LookupError, ValueError, TypeError) as error:
            self.reply(ident, error={"code": -32602, "message": str(error)})
        except Exception as error:
            traceback.print_exc(file=sys.stderr)
            self.reply(ident, error={"code": -32603, "message": f"{type(error).__name__}: {error}"})

    def serve(self, lines) -> None:
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            for line in lines:
                line = line.strip()
                if not line:
                    continue
                try:
                    message = json.loads(line)
                except ValueError:
                    self.send({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}})
                    continue
                batch = message if isinstance(message, list) else [message]
                for item in batch:
                    if not isinstance(item, dict):
                        continue
                    if item.get("method") == "initialize":
                        self.handle(item)  # answered before anything else runs
                    else:
                        pool.submit(self.handle, item)


def main() -> int:
    stdout = sys.stdout
    sys.stdout = sys.stderr  # nothing but protocol may reach the real stdout
    Server(stdout).serve(sys.stdin)
    return 0
