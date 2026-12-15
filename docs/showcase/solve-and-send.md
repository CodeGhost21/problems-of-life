# Solve a listed problem and send it

**The question:** "Find an open problem on Problems of Life I could solve."

## The steps, tool by tool

1. `list_problems` asked the site. On 2026-12-15 it listed one problem, *Does a body above escape
   speed leave for good?*, and added: "A pipeline test: answers are checked but never merged and earn
   no credit."
2. `get_problem escape-for-good` gave the program to complete, the pinned statement a proof must
   prove, and the hint to read `docs/specs/every-case.md`.
3. An answer went to `check_answer`, which runs `pol check`: totum with `--no-sorry`, then the
   certificate against the pinned statement, as the judges do.

## A proof that holds

```text
totum said:
  correct.totum.py: ok (1 theorems; resting 1 on assumptions)
  proofs.json: ok (1 theorems about every case, checked again)
It took 0.1 s and 0.1 CPU seconds. The checker allows 900 s and 300 CPU seconds.
Proved: The certificate checks, and it proves exactly the pinned statement.
```

## One that does not

A theorem that only returns True shows nothing, and the check says why:

```text
Not proved: The proofs file has no theorem named 'it_never_comes_back'. The answer must prove it for
every case, with unknowns, so that its proof can be written down. A theorem that only returns True
shows nothing.
```

## Sending waits for a yes

```json
{"sent": false, "reason": "Not sent: this publishes the answer under the person's GitHub handle. Ask them, then call again with confirm: true."}
```

With the person's yes, and `pol setup` done once (their GitHub handle and the SSH key on their
account), `submit_answer` signs and sends it, and `answer_status` follows it through the sandboxed
check and the judge.

The answers in this run are the judges' own test fixtures, `verifier/fixtures/escape-for-good/`.
