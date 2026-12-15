# The answer runner

`run_batch.py` is job `run` of `verify.yml`. It reads a claimed batch (protocol 4.1 in
`docs/answer-protocol.md`), runs each answer in its own container, and uploads `proofs.json`,
`run.log` and `meta.json` (protocol 4.2). It runs untrusted code, so it holds no secrets. Nothing it
uploads is trusted: the judge reads the outputs as data and never runs an answer.

Python 3.11 or later, standard library only. It drives the `docker` CLI, never through a shell.

## Run it

```
python3 verifier/sandbox/run_batch.py --claim claim.json [--work DIR] [--image IMAGE] [--runtime runc|runsc] [--parallel N]
```

| Flag | Default | What it does |
|---|---|---|
| `--claim` | required | The claim response, as JSON. |
| `--work` | `~/.cache/pol-runner/<batchId>` | Where answer files wait to be mounted. On macOS with Colima keep it under `$HOME`: Colima shares only `$HOME` with its VM. |
| `--image` | `python:3.14-slim@sha256:03d49e06…` | The image answers run in, pinned to its multi-arch index digest. |
| `--runtime` | docker's default (runc) | `runsc` runs each answer under gVisor, if gVisor is installed and registered with docker. |
| `--parallel` | the claim's `parallel` | Answers at a time, 1 to 32. |

Exit code 0 when every answer's `meta.json` was uploaded (some may carry an `infra` code), 1 when any
was not, 2 when the arguments or the claim cannot be used. An empty `answers` list exits 0 at once.

The log has one line per answer: the first 8 characters of its id, the exit code, the wall time, and
`timed out`, `out of memory` or `infra <code>`. Then a summary. It never prints a URL, a form field,
an answer or a log: the Actions log is public.

The runner checks the UTF-8 source before launch. Its syntax review permits Totum and a short
list of standard-library math modules. `use` takes a library name or a relative helper path. Container isolation still applies
to every program that passes review. The legacy PR runner uses the same source review and
runtime, and the community formalization worker interprets declarative goals in the offline runtime.

## What it does

1. Downloads every answer first, 8 at a time, because presigned links last 15 minutes and a batch can
   run longer. It reads at most `size + 1` bytes. A file whose size or SHA-256 differs from the claim
   is refused (`hash_mismatch`) and never runs. A good file is written 0644 to a new folder in `--work`.
2. Sets up once per batch. It pulls the image if it is missing. It installs the totum spec in the
   claim's `totum` field with `pip install --no-deps --target`, as the GitHub
   tarball of that commit (the image has no git),
   into `~/.cache/pol-runner/totum-<sha256 of the spec>`, kept for later batches. It reads totum's
   console script from the install (`totum.cli:main`) and runs `totum --help` in the sandbox,
   with no network. A totum from before 3ae335d has no `totum` script (its package was `chemlean`), so
   a claim at such a commit fails here. Then a self-test: one known answer runs exactly as answers run (same runtime,
   flags, mounts and command). It prints a new random token, which lands in `run.log`, and writes it
   to `/out/canary`. The reader must read both back, and the answer must exit 0 within 60 seconds.
   If any step fails, every answer is reported with `infra: docker_error`, so the API retries them
   and no answer is judged on outputs that were lost. The log then says the sandbox runtime could not
   pass its self-test.
3. Runs the answers, `--parallel` at a time, reads their outputs, and uploads `proofs.json` (only if
   not empty), `run.log`, then `meta.json` last.
4. Removes each answer's containers, volume and file as soon as it is done. On exit, SIGTERM or SIGINT
   it removes everything this run made, found by its `pol.run` label. After a signal it exits
   128 + the signal number and uploads nothing more.

## What is isolated, and how

Each answer gets three things, named `pol-ans-<id>-<random>`, `pol-read-<id>-<random>` and
`pol-out-<id>-<random>`, and labelled `pol.batch=<batchId>` and `pol.run=<this run>`.

- **The answer's container.** `--network none` (loopback only), `--read-only` root, `--cap-drop ALL`,
  `--security-opt no-new-privileges`, `--user 65534:65534`, `--pids-limit 256`, `--memory` and
  `--memory-swap` equal (no swap), `--cpus 1`, `--init`, `--log-driver none`, `--ulimit core=0`, a
  64 MB `/tmp`, and `--runtime` when given. The answer is mounted read-only at `/work/problem.totum.py`
  and totum read-only at `/opt/totum` (`PYTHONPATH`). It runs
  `sh -c 'ulimit -t "$1" && exec timeout -s KILL "$2" python -c "$3" --no-sorry --proofs /out/proofs.json /work/problem.totum.py > /out/run.log 2>&1'`,
  with `cpuSeconds`, `wallSeconds` and the totum line passed as `$1` to `$3`, never pasted into
  the script.
- **Its `/out` volume.** A tmpfs of 16 MB (more if `proofsBytes` + `logBytes` need it), owned by
  65534, `nosuid,nodev,noexec`. Writes past its size fail, so a huge log cannot fill the disk.
- **A reader container.** The same image, no network, read-only, user 65534, `/out` mounted
  read-only. Docker empties a tmpfs volume as soon as no container uses it, so the reader mounts it
  before the answer starts and holds it until the outputs are read. It reads a file only if it is a
  regular file and not a symlink: first its full size (`stat`), then its bytes cut with `head -c` to
  `proofsBytes` or `logBytes`. The upload is the cut bytes; `meta.json` reports the full size, so the
  judge can tell a file that was too large from one it cannot read.

Limits: `ulimit -t` stops CPU use (Linux sends SIGKILL at the limit, so the exit code is 137);
`timeout -s KILL` stops the wall clock (137); a host watchdog runs `docker kill` 15 seconds after the
wall limit. `timedOut` is true when the watchdog fired, or when the exit code is 137 and the container
ran for at least `wallSeconds`. The exit code and `oomKilled` come from `docker inspect`, and `wallMs`
from the container's start and finish times.

| `infra` | When |
|---|---|
| `download_failed` | The file link failed (a 4xx, or network errors and 5xx after 3 retries), or the claim's file entry is malformed. |
| `hash_mismatch` | The size or SHA-256 differs from the claim. Nothing runs. |
| `docker_error` | Setup failed, `docker run` failed (docker's own exit codes 125 to 127), or docker could not wait for, kill or inspect the container. |
| `output_read_failed` | The reader could not read `/out`, or `proofs.json` or `run.log` could not be uploaded. Without its outputs the judge could fail a good answer, so this is not the answer's fault. |

Uploads are the presigned POST forms from the claim, built by hand as multipart/form-data: every
field first, then the file, as the part named `file`. 200, 201 and 204 are success. Network errors
and 5xx are retried 3 times, after 1, 2 and 4 seconds. Redirects are refused.

Not covered: the default runtime is runc, so an answer shares the kernel of the host (behind docker's
default seccomp profile, no capabilities, user 65534). `--runtime runsc` adds gVisor. The tests here
do not run it, because Colima has no gVisor. Under runsc the self-test still checks, each batch, that
answers run and that their writes to `/out` reach the reader. Whether gVisor applies `--pids-limit`
and `ulimit -t` inside its sandbox is not checked. `ulimit -t` limits each process, so a program with
many processes can use more CPU in all, up to one CPU for the wall time.

## Tests

```
python3 verifier/sandbox/test_run_batch.py
```

Needs docker, and skips with a message when `docker info` fails. The first run needs the network, to
install totum into `~/.cache/pol-runner`. It starts a fake storage server on 127.0.0.1 and keeps
answers and work folders in a temporary folder under `$HOME`. It runs one batch of 13 answers, 4 at a
time: the three fixtures in `verifier/fixtures/escape-for-good/`, and answers that point their outputs
at `/etc/passwd`, print 50 MB, write a proofs.json 3 times its limit, try the network, fork-bomb, run
out of memory, burn CPU, fail the hash check, are missing (404), and have an upload refused. Then a
batch whose setup fails, two whose self-test fails (its writes are lost; it hangs), and two runs
stopped by SIGTERM and SIGINT. Last, it checks that no container or volume named `pol-…` is left.
About 50 seconds on a 4-CPU Colima VM.
