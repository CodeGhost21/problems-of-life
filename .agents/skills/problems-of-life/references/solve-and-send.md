# Solve and send

1. `list_problems` (hot or top) or `search`. `get_problem` gives the program to complete, the pinned
   statement the proof must prove, and what it proves and does not.
2. An answer is the whole `problem.totum.py` with its `sorry(...)` replaced, and nothing else
   changed. The proof must hold for every case, with unknowns: read `docs/specs/every-case.md`
   (`totum_read`). A theorem that only returns True shows nothing and fails.
3. `check_answer` with the problem id and the file (or the text). It runs totum with `--no-sorry`,
   then checks the certificate against the pinned statement, as the judges do. Repeat until it
   says proved, or until you can say why it cannot be.
4. Ask the person. Sending publishes the answer under their GitHub handle. If they say yes:
   `submit_answer` with `confirm: true`. It needs `pol setup` once (their
   handle and the SSH key listed on their GitHub account).
5. `answer_status` with the receipt number follows it through the sandboxed check and the judge.

A pipeline-test problem is checked but never merged and earns no credit. Say so if you pick one.
