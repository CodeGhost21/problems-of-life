"""Check that the PR runner selects only the committed regular answer blob."""

import os
import subprocess
import tempfile
import unittest
from pathlib import Path

from check_pr import MAX_ANSWER_BYTES, read_candidate


class Candidate(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        old = Path.cwd()
        os.chdir(work.name)
        self.addCleanup(os.chdir, old)
        self.git("init", "-q")
        self.git("config", "user.name", "Test")
        self.git("config", "user.email", "test@example.invalid")
        self.answer = Path("problems/motion/problem.totum.py")
        self.answer.parent.mkdir(parents=True)
        self.answer.write_text("before\n")
        self.base = self.commit()

    def git(self, *args):
        return subprocess.check_output(["git", *args]).decode().strip()

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-qm", "change")
        return self.git("rev-parse", "HEAD")

    def test_only_reads_the_checked_commit(self):
        self.answer.write_bytes(b"proof\n")
        head = self.commit()
        self.answer.write_bytes(b"working tree change\n")
        self.assertEqual(read_candidate(self.base, head), ("motion", b"proof\n"))

    def test_refuses_extra_files(self):
        self.answer.write_text("after\n")
        Path("other").write_text("extra file\n")
        self.assertIsNone(read_candidate(self.base, self.commit()))

    def test_refuses_symlinks_and_oversized_programs(self):
        self.answer.unlink()
        self.answer.symlink_to("other.totum.py")
        self.assertEqual(read_candidate(self.base, self.commit()), ("motion", None))
        self.answer.unlink()
        self.answer.write_bytes(b"#" * (MAX_ANSWER_BYTES + 1))
        self.assertEqual(read_candidate(self.base, self.commit()), ("motion", None))


if __name__ == "__main__":
    unittest.main()
