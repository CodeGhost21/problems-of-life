"""The ledger publisher must work from the workflow's sparse source checkout."""

import importlib.util
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock


class LedgerWorktreeTest(unittest.TestCase):
    def test_first_ledger_file_can_be_added_from_a_sparse_checkout(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            origin, repo = root / "origin.git", root / "repo"

            def git(*args, cwd=None):
                return subprocess.run(["git", *args], cwd=cwd, check=True, text=True, capture_output=True)

            git("init", "--bare", str(origin))
            git("init", "-b", "main", str(repo))
            git("config", "user.name", "Ledger tests", cwd=repo)
            git("config", "user.email", "ledger-tests@example.invalid", cwd=repo)
            git("remote", "add", "origin", str(origin), cwd=repo)
            (repo / ".github/scripts").mkdir(parents=True)
            (repo / ".github/scripts/placeholder").write_text("source\n")
            git("add", ".", cwd=repo)
            git("commit", "-m", "Test source", cwd=repo)
            git("push", "origin", "main", cwd=repo)
            git("sparse-checkout", "set", ".github/scripts", cwd=repo)

            spec = importlib.util.spec_from_file_location("ledger_publisher", Path(__file__).with_name("publish-ledger.py"))
            module = importlib.util.module_from_spec(spec)
            with mock.patch.dict(os.environ, {"API": "https://example.invalid", "RUNNER_TEMP": str(root)}):
                spec.loader.exec_module(module)
            previous = Path.cwd()
            try:
                os.chdir(repo)
                # Synthetic local test data, never sent to the production API or a public repository.
                file = {"path": "ledger/2026/12/000001.jsonl", "content": "header\nrecord\n", "ledgerSeq": 1}
                commit = module.publish(file)
                self.assertEqual(git("show", "ledger:" + file["path"], cwd=origin).stdout, file["content"])
                self.assertEqual(module.publish(file), commit)
            finally:
                os.chdir(previous)


if __name__ == "__main__":
    unittest.main()
