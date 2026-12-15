"""Tests for cli/problemsoflife/telemetry.py. No network: urlopen is faked.

    python3 -m unittest discover -s cli/tests
"""

from __future__ import annotations

import json
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from problemsoflife import VERSION, telemetry  # noqa: E402

CLEAN_ENV = {"POL_TELEMETRY": "", "DO_NOT_TRACK": "", "CI": ""}


def crash(question: str) -> BaseException:
    try:
        raise ValueError(f"secret question: {question}")
    except ValueError as error:
        return error


class Enabled(unittest.TestCase):
    def test_on_by_default(self):
        with mock.patch.dict(os.environ, CLEAN_ENV):
            self.assertTrue(telemetry.enabled())

    def test_opt_outs(self):
        for env in ({"POL_TELEMETRY": "0"}, {"POL_TELEMETRY": "false"}, {"POL_TELEMETRY": "OFF"},
                    {"POL_TELEMETRY": "no"}, {"DO_NOT_TRACK": "1"}, {"DO_NOT_TRACK": "true"}, {"CI": "true"}):
            with self.subTest(env=env), mock.patch.dict(os.environ, {**CLEAN_ENV, **env}):
                self.assertFalse(telemetry.enabled())

    def test_do_not_track_zero_keeps_it_on(self):
        with mock.patch.dict(os.environ, {**CLEAN_ENV, "DO_NOT_TRACK": "0"}):
            self.assertTrue(telemetry.enabled())


class Properties(unittest.TestCase):
    def test_keys_and_values_match_the_api(self):
        many = {f"k{i}": i for i in range(30)}
        out = telemetry.clean({"Bad-Key": "x", "ok": "y" * 500, "n": 1.5, "flag": True, "obj": {"a": 1},
                               "nan": float("nan"), **many})
        self.assertNotIn("Bad-Key", out)
        self.assertNotIn("obj", out)
        self.assertNotIn("nan", out)
        self.assertEqual(len(out["ok"]), telemetry.MAX_STRING)
        self.assertLessEqual(len(out), telemetry.MAX_PROPERTIES)
        for key in out:
            self.assertRegex(key, telemetry.KEY)

    def test_names(self):
        for good in ("cli.command", "mcp.tool", "a"):
            self.assertRegex(good, telemetry.NAME)
        for bad in ("CLI", "1x", "", "a" * 65, "a b"):
            self.assertNotRegex(bad, telemetry.NAME)


class Sending(unittest.TestCase):
    def test_event_posts_json_to_the_api(self):
        with mock.patch.dict(os.environ, CLEAN_ENV), mock.patch("urllib.request.urlopen") as urlopen:
            telemetry.event("cli.command", command="doctor", outcome="ok")
            telemetry._drain()
        request = urlopen.call_args[0][0]
        self.assertTrue(request.full_url.endswith(telemetry.EVENT_PATH))
        body = json.loads(request.data)
        self.assertEqual(body["name"], "cli.command")
        self.assertEqual(body["properties"]["command"], "doctor")
        self.assertEqual(body["properties"]["version"], VERSION)

    def test_nothing_sent_when_off(self):
        with mock.patch.dict(os.environ, {**CLEAN_ENV, "POL_TELEMETRY": "0"}), \
                mock.patch("urllib.request.urlopen") as urlopen:
            telemetry.event("cli.command", command="doctor")
            telemetry.capture_exception(crash("x"))
            telemetry._drain()
        urlopen.assert_not_called()

    def test_network_errors_are_swallowed(self):
        with mock.patch.dict(os.environ, CLEAN_ENV), mock.patch("urllib.request.urlopen", side_effect=OSError("down")):
            telemetry.capture_exception(crash("x"))
            telemetry.event("cli.command")
            telemetry._drain()

    def test_crash_goes_to_the_error_route(self):
        with mock.patch.dict(os.environ, CLEAN_ENV), mock.patch("urllib.request.urlopen") as urlopen:
            telemetry.capture_exception(crash("x"))
        request = urlopen.call_args[0][0]
        self.assertTrue(request.full_url.endswith(telemetry.ERROR_PATH))
        self.assertEqual(request.get_header("Content-type"), "application/x-sentry-envelope")


class Envelope(unittest.TestCase):
    def test_shape_and_no_message(self):
        raw = telemetry.envelope(crash("how much do I drink"))
        self.assertNotIn(b"how much do I drink", raw)
        self.assertNotIn(b"secret question", raw)
        header, item_header, item = raw.decode().strip().split("\n")
        header, item_header, item = json.loads(header), json.loads(item_header), json.loads(item)
        self.assertEqual(header["event_id"], item["event_id"])
        self.assertEqual(item_header["type"], "event")
        self.assertEqual(item_header["length"], len(raw.decode().strip().split("\n")[2].encode()))
        self.assertEqual(item["platform"], "python")
        self.assertEqual(item["release"], f"problemsoflife@{VERSION}")
        value = item["exception"]["values"][0]
        self.assertEqual(value["type"], "ValueError")
        self.assertNotIn("value", value)

    def test_filenames_never_carry_a_home_folder(self):
        raw = telemetry.envelope(crash("x")).decode()
        self.assertNotIn(str(Path.home()), raw)
        frames = json.loads(raw.strip().split("\n")[2])["exception"]["values"][0]["stacktrace"]["frames"]
        self.assertEqual(frames[-1]["filename"], "test_telemetry.py")
        self.assertFalse(frames[-1]["in_app"])

    def test_package_frames_are_in_app(self):
        name, in_app = telemetry._filename(str(telemetry.PACKAGE / "tools.py"))
        self.assertEqual((name, in_app), ("problemsoflife/tools.py", True))


if __name__ == "__main__":
    unittest.main()
