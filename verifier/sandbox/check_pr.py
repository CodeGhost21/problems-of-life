"""Check a single answer blob from a pull request in the batch runner's sandbox."""

import argparse
import re
import subprocess
from pathlib import Path

from run_batch import (
    ANSWER_NAME, DEFAULT_IMAGE, MAX_ANSWER_BYTES, Docker, Item, Limits, prepare,
    run_sandboxed, source_refusal, store_answer,
)

ANSWER = re.compile(rb"problems/([a-z0-9][a-z0-9-]{0,62})/problem\.totum\.py")


def git(*args: str) -> bytes:
    return subprocess.check_output(["git", *args], stderr=subprocess.DEVNULL)


def read_candidate(base: str, head: str) -> tuple[str, bytes | None] | None:
    """Accept one regular answer file, and bound its size before reading its contents."""
    paths = git("diff", "--no-renames", "--name-only", "-z", base + "..." + head).split(b"\0")
    if len(paths) != 2 or not (match := ANSWER.fullmatch(paths[0])):
        return None
    problem = match[1].decode("ascii")
    path = paths[0].decode("ascii")
    entry = git("ls-tree", "-z", head, "--", path)
    if not entry.startswith(b"100644 blob "):
        return problem, None
    ref = f"{head}:{path}"
    size = int(git("cat-file", "-s", ref))
    if not 1 <= size <= MAX_ANSWER_BYTES:
        return problem, None
    source = git("cat-file", "blob", ref)
    try:
        source.decode("utf-8")
    except UnicodeDecodeError:
        return problem, None
    return problem, source


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", choices=("runsc", "runc"), default="runsc")
    parser.add_argument("--base", required=True)
    parser.add_argument("--head", required=True)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--work", required=True, type=Path)
    args = parser.parse_args()
    if any(not re.fullmatch(r"[0-9a-f]{40}", commit) for commit in (args.base, args.head)):
        parser.error("Expected full Git commit IDs.")
    candidate = read_candidate(args.base, args.head)
    if candidate is None:
        return
    problem, source = candidate
    output = args.out / problem
    output.mkdir()
    if source is None:
        (output / "exit.txt").write_text("1\n")
        (output / "run.log").write_text("Submit one regular, nonempty UTF-8 file up to 256 KiB.\n")
        return

    args.work.mkdir(parents=True, exist_ok=True)
    docker = Docker("pr")
    try:
        pin = (Path(__file__).resolve().parents[1] / "totum.txt").read_text().strip()
        item = Item(0, "pr", limits=Limits(cpu=900, wall=1500, memory=2048, proofs=5_000_000, log=65_536))
        item.folder = store_answer(args.work, "answer", source, docker)
        if refusal := source_refusal(item.folder / ANSWER_NAME):
            (output / "exit.txt").write_text("1\n")
            (output / "run.log").write_bytes(refusal)
            return
        box = prepare(docker, DEFAULT_IMAGE, args.runtime, pin, args.work)
        ran = run_sandboxed(docker, box, item)
        (output / "exit.txt").write_text(f"{ran.exit_code}\n")
        (output / "run.log").write_bytes(ran.log)
        if ran.proofs and ran.proofs_size <= item.limits.proofs:
            (output / "proofs.json").write_bytes(ran.proofs)
    finally:
        docker.sweep()


if __name__ == "__main__":
    main()
