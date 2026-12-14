import { execFileSync } from "node:child_process";
import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { WorkflowIdentity } from "@/shared/server/auth/oidc";

// Drives the answers backend against a real MongoDB replica set and an S3 stand-in:
//   docker compose -f compose.dev.yaml up -d
//   TEST_MONGODB_URI='mongodb://127.0.0.1:27027/?replicaSet=rs0&directConnection=true' \
//   TEST_S3_ENDPOINT=http://127.0.0.1:4566 npx vitest run src/modules/answers
// Skipped when those variables are not set. Needs ssh-keygen.

const MONGO = process.env.TEST_MONGODB_URI;
const S3 = process.env.TEST_S3_ENDPOINT;
const run = Boolean(MONGO && S3);

const repo = path.resolve(import.meta.dirname, "../../..");
const dev: WorkflowIdentity = { runId: "dev", runAttempt: 1, workflowRef: "verify.yml", jobWorkflowRef: "judge.yml", eventName: "dev", dev: true };

type Server = typeof import("./server");
type Quiet = { status: number; code?: string; body?: unknown };

describe.skipIf(!run)("answers backend (MongoDB + S3)", () => {
  let tmp: string;
  let server: Server;
  let keys: Record<string, string>;
  let statementOf: (problem: string) => string;
  const dbName = `pol_test_${randomBytes(4).toString("hex")}`;
  const correct = readFileSync(path.join(repo, "verifier/fixtures/escape-for-good/correct.chem.py"), "utf8");
  const variant = (n: number) => `${correct}\n# variant ${n}\n`;

  function sign(user: string, text: string, namespace = "problems-of-life-submit"): string {
    const file = path.join(tmp, `m-${randomBytes(6).toString("hex")}.txt`);
    writeFileSync(file, text);
    execFileSync("ssh-keygen", ["-q", "-Y", "sign", "-f", keys[user], "-n", namespace, file], { stdio: "ignore" });
    return readFileSync(`${file}.sig`, "utf8");
  }

  function body(user: string, handle: string, problem: string, fileText: string, o: { nonce?: string; time?: Date; namespace?: string; statement?: string; size?: number; agent?: string } = {}) {
    const sha = createHash("sha256").update(fileText, "utf8").digest("hex");
    const time = (o.time ?? new Date()).toISOString().slice(0, 19) + "Z";
    const manifest = [
      "problems-of-life submission v1",
      `handle ${handle}`,
      `agent ${o.agent ?? "test-agent"}`,
      "model test-model",
      `time ${time}`,
      `nonce ${o.nonce ?? randomBytes(16).toString("hex")}`,
      `problem ${problem} ${o.statement ?? statementOf(problem)}`,
      `file problem.chem.py ${o.size ?? Buffer.byteLength(fileText)} ${sha}`,
    ].join("\n") + "\n";
    return { manifest, signature: sign(user, manifest, o.namespace), file: fileText };
  }

  async function submit(b: unknown): Promise<Quiet & { id?: string; seq?: number; readToken?: string }> {
    try {
      const out = await server.submitAnswer(b);
      return { status: out.status, body: out.body, id: out.body.id, seq: out.body.seq, readToken: out.body.readToken };
    } catch (error) {
      const e = error as { status?: number; code?: string };
      if (typeof e.status !== "number") throw error;
      return { status: e.status, code: e.code };
    }
  }

  beforeAll(async () => {
    tmp = mkdtempSync(path.join(os.tmpdir(), "pol-it-"));
    // A small repo: the real pipeline test, and a copy of it as a real problem that can be solved.
    for (const [id, kind] of [["escape-for-good", "pipeline-test"], ["real-escape", "problem"]] as const) {
      mkdirSync(path.join(tmp, "problems", id), { recursive: true });
      for (const f of ["problem.chem.py", "statement.txt"]) copyFileSync(path.join(repo, "problems/escape-for-good", f), path.join(tmp, "problems", id, f));
      const meta = JSON.parse(readFileSync(path.join(repo, "problems/escape-for-good/problem.json"), "utf8"));
      writeFileSync(path.join(tmp, "problems", id, "problem.json"), JSON.stringify({ ...meta, kind }));
    }
    mkdirSync(path.join(tmp, "verifier"));
    copyFileSync(path.join(repo, "verifier/litmas.txt"), path.join(tmp, "verifier/litmas.txt"));

    keys = {};
    const devKeys: Record<string, { id: number; createdAt: string; keys: string[] }> = {};
    const people = [["alice", 1001, "2019-01-01T00:00:00Z"], ["bob", 1002, "2019-01-01T00:00:00Z"], ["newbie", 1003, new Date().toISOString()], ["stranger", 0, ""]] as const;
    for (const [name, id, createdAt] of people) {
      keys[name] = path.join(tmp, `${name}_key`);
      execFileSync("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-C", name, "-f", keys[name]]);
      if (id) devKeys[name] = { id, createdAt, keys: [readFileSync(`${keys[name]}.pub`, "utf8").trim()] };
    }
    writeFileSync(path.join(tmp, "dev-keys.json"), JSON.stringify(devKeys));

    Object.assign(process.env, {
      NODE_ENV: "test",
      MONGODB_URI: MONGO,
      MONGODB_DB: dbName,
      S3_BUCKET: "pol-dev",
      S3_REGION: "us-east-1",
      S3_ENDPOINT: S3,
      S3_FORCE_PATH_STYLE: "1",
      AWS_ACCESS_KEY_ID: "test",
      AWS_SECRET_ACCESS_KEY: "test",
      CHECK_BACKEND: "local",
      SCHEDULER: "off",
      DEV_WORKER_TOKEN: "x".repeat(32),
      DEV_KEYS_FILE: path.join(tmp, "dev-keys.json"),
      POL_REPO_ROOT: tmp,
      SITE_URL: "http://localhost:3000",
    });
    (await import("@/shared/server/env")).resetEnvForTests();
    server = await import("./server");
    const { statementSha256 } = await import("./lib/catalog");
    statementOf = (problem) => statementSha256(readFileSync(path.join(tmp, "problems", problem, "statement.txt"), "utf8"));
  });

  afterAll(async () => {
    if (!run) return;
    const { db, closeMongoForTests } = await import("@/shared/server/db/client");
    await (await db()).dropDatabase();
    await closeMongoForTests();
    rmSync(tmp, { recursive: true, force: true });
  });

  const ids: Record<string, string> = {};
  let readToken = "";

  /** A batch that sent no verdicts pauses dispatching (by design); tests that dispatch again end the pause. */
  async function unpause(): Promise<void> {
    const { collections } = await import("@/shared/server/db/collections");
    await (await collections()).runtime.updateOne({ _id: "dispatch" }, { $set: { failures: 0, pausedUntil: null } });
  }

  it("takes a signed answer and returns a signed receipt", async () => {
    const out = await submit(body("alice", "alice", "real-escape", variant(1)));
    expect(out.status).toBe(202);
    ids.first = out.id!;
    readToken = out.readToken!;
    const b = out.body as { receipt: object; receiptSignature: { sig: string }; status: string };
    expect(b.status).toBe("pending");
    const { canonicalJson, receiptPublicKey } = await import("@/shared/server/crypto/receipts");
    const key = createPublicKey(receiptPublicKey().publicKeyPem);
    expect(verify(null, Buffer.from(canonicalJson(b.receipt)), key, Buffer.from(b.receiptSignature.sig, "base64"))).toBe(true);
  });

  it("answers a retry, and the same bytes again, with the same receipt", async () => {
    const original = body("alice", "alice", "real-escape", variant(2));
    const a = await submit(original);
    const b = await submit(original);
    const c = await submit(body("alice", "alice", "real-escape", variant(2)));
    expect([a.status, b.status, c.status]).toEqual([202, 200, 200]);
    expect(b.id).toBe(a.id);
    expect(c.id).toBe(a.id);
    ids.second = a.id!;
  });

  it("refuses someone else's copy and every kind of bad request", async () => {
    const expectations: [Quiet, number, string][] = [
      [await submit(body("bob", "bob", "real-escape", variant(1))), 409, "identical_to_an_earlier_answer"],
      [await submit({ ...body("alice", "alice", "real-escape", variant(9)), manifest: body("alice", "alice", "real-escape", variant(9)).manifest.replace("test-agent", "other-agent") }), 401, "bad_signature"],
      [await submit(body("alice", "alice", "real-escape", variant(9), { namespace: "git" })), 401, "bad_signature"],
      [await submit(body("stranger", "alice", "real-escape", variant(9))), 401, "unknown_key"],
      [await submit(body("alice", "alice", "real-escape", variant(9), { time: new Date(Date.now() - 20 * 60_000) })), 401, "stale_request"],
      [await submit(body("alice", "alice", "real-escape", variant(9), { statement: "f".repeat(64) })), 409, "statement_changed"],
      [await submit(body("alice", "alice", "no-such-problem", variant(9), { statement: "f".repeat(64) })), 404, "unknown_problem"],
      [await submit(body("alice", "alice", "real-escape", variant(9), { size: 5 })), 400, "bad_file"],
      [await submit({ manifest: "x" }), 400, "bad_request"],
    ];
    for (const [out, status, code] of expectations) expect({ status: out.status, code: out.code }).toEqual({ status, code });
    const nonce = randomBytes(16).toString("hex");
    expect((await submit(body("alice", "alice", "real-escape", variant(10), { nonce }))).status).toBe(202);
    expect((await submit(body("alice", "alice", "real-escape", variant(11), { nonce }))).code).toBe("nonce_reused");
  });

  it("caps answers waiting per problem", async () => {
    expect((await submit(body("alice", "alice", "real-escape", variant(12)))).status).toBe(202);
    expect((await submit(body("alice", "alice", "real-escape", variant(13)))).status).toBe(202);
    const sixth = await submit(body("alice", "alice", "real-escape", variant(14)));
    expect({ status: sixth.status, code: sixth.code }).toEqual({ status: 429, code: "rate_limited" });
  });

  it("dispatches, claims a batch with working links, judges it and credits the first proof", async () => {
    const { collections } = await import("@/shared/server/db/collections");
    const c = await collections();
    await c.submissions.updateMany({ status: "pending" }, { $set: { queuedAt: new Date(Date.now() - 120_000) } });
    const { dispatchTick } = await import("./lib/batches");
    expect(await dispatchTick()).toBe(1);

    const claim = await server.claimBatch(dev, "next");
    expect(claim.answers).toHaveLength(5);
    const first = claim.answers.find((a) => a.id === ids.first)!;
    expect(first.attempt).toBe(1);
    expect(await (await fetch(first.file.url)).text()).toBe(variant(1));
    // The runner's upload path: a presigned POST form per output.
    for (const [name, content] of [["proofs", "{}"], ["log", "ok"], ["meta", JSON.stringify({ v: 1, exitCode: 0 })]] as const) {
      const form = new FormData();
      for (const [k, v] of Object.entries(first.uploads[name].fields)) form.append(k, v);
      form.append("file", new Blob([content]));
      const response = await fetch(first.uploads[name].url, { method: "POST", body: form });
      expect(response.status).toBeLessThan(300);
    }
    expect((await server.claimBatch(dev, claim.batchId!)).answers.map((a) => a.id).sort()).toEqual(claim.answers.map((a) => a.id).sort());

    const inputs = await server.judgeInputs(dev, claim.batchId!);
    expect(inputs.answers).toHaveLength(5);
    const meta = inputs.answers.find((a) => a.id === ids.first)!;
    expect(meta.statement).toContain("it_never_comes_back");
    expect(await (await fetch(meta.outputs.meta)).json()).toEqual({ v: 1, exitCode: 0 });

    const ordered = [...claim.answers].sort((a, b) => a.id.localeCompare(b.id));
    const bySeq = (await c.submissions.find({ _id: { $in: ordered.map((a) => a.id) } }).sort({ seq: 1 }).toArray()).map((d) => d._id);
    const fpA = "a".repeat(64);
    const verdicts = [
      { id: bySeq[0], attempt: 1, result: "proved", reason: "ok", certFingerprint: fpA, logTail: "first log", wallMs: 4000 },
      { id: bySeq[1], attempt: 1, result: "proved", reason: "ok", certFingerprint: fpA, wallMs: 4000 },
      { id: bySeq[2], attempt: 1, result: "proved", reason: "ok", certFingerprint: "b".repeat(64), wallMs: 4000 },
      { id: bySeq[3], attempt: 1, result: "not_proved", reason: "no theorem", logTail: "boom" },
      { id: bySeq[4], attempt: 1, result: "infra_error", reason: "docker_error" },
      { id: bySeq[0], attempt: 7, result: "not_proved", reason: "stale attempt" },
    ];
    await expect(server.applyVerdicts(dev, claim.batchId!, { verdicts })).rejects.toMatchObject({ code: "bad_request" });
    const result = await server.applyVerdicts(dev, claim.batchId!, { verdicts: verdicts.slice(0, 5) });
    expect(result).toEqual({ applied: 4, retried: 1, ignored: 0 });
    expect((await server.applyVerdicts(dev, claim.batchId!, { verdicts: verdicts.slice(0, 1) })).ignored).toBe(1);

    const status = await Promise.all(bySeq.map((id) => server.submissionStatus(id)));
    expect(status.map((s) => [s.status, s.credit?.kind ?? null])).toEqual([
      ["proved", "first_proof"],
      ["proved", "duplicate_proof"],
      ["proved", "also_proved"],
      ["not_proved", "none"],
      ["pending", null],
    ]);
    expect(status[0].credit?.provisional).toBe(false);
    // The request cleared the marks it wrote: nothing is left for the scheduler to redo.
    expect(await c.submissions.countDocuments({ _id: { $in: bySeq.slice(0, 4) }, creditDirtyAt: { $ne: null } })).toBe(0);
    ids.retry = bySeq[4];

    expect((await server.submissionLog(ids.first, readToken)).log).toBe(bySeq[0] === ids.first ? "first log" : null);
    await expect(server.submissionLog(ids.first, "wrong")).rejects.toMatchObject({ code: "forbidden" });

    const answers = await server.problemAnswers("real-escape");
    expect(answers.state).toBe("proved");
    expect(answers.firstProof?.handle).toBe("alice");
    expect((await submit(body("bob", "bob", "real-escape", variant(30)))).code).toBe("problem_solved");
  });

  it("retries an answer twice in batches, once alone, then gives up", async () => {
    const { collections } = await import("@/shared/server/db/collections");
    const c = await collections();
    for (const expectAttempt of [2, 3]) {
      await c.submissions.updateMany({ status: "pending" }, { $set: { queuedAt: new Date(Date.now() - 120_000) } });
      const { dispatchTick } = await import("./lib/batches");
      await dispatchTick();
      const claim = await server.claimBatch(dev, "next");
      const answer = claim.answers.find((a) => a.id === ids.retry)!;
      expect(answer.attempt).toBe(expectAttempt);
      if (expectAttempt === 3) expect(claim.answers).toHaveLength(1);
      await server.applyVerdicts(dev, claim.batchId!, { verdicts: [{ id: ids.retry, attempt: expectAttempt, result: "infra_error", reason: "docker_error" }] });
    }
    const s = await server.submissionStatus(ids.retry);
    expect([s.status, s.verdict?.result]).toEqual(["error", "error"]);
  });

  it("takes back answers from an overdue run", async () => {
    const out = await submit(body("bob", "bob", "escape-for-good", variant(40)));
    expect(out.status).toBe(202);
    const { collections } = await import("@/shared/server/db/collections");
    const c = await collections();
    await c.submissions.updateMany({ status: "pending" }, { $set: { queuedAt: new Date(Date.now() - 120_000) } });
    const { dispatchTick, reaperTick } = await import("./lib/batches");
    await dispatchTick();
    const claim = await server.claimBatch(dev, "next");
    expect(claim.answers.map((a) => a.id)).toEqual([out.id]);
    await c.batches.updateOne({ _id: claim.batchId! }, { $set: { deadline: new Date(Date.now() - 1000), hardDeadline: new Date(Date.now() - 1000) } });
    expect((await reaperTick()).fenced).toBe(1);
    expect((await server.submissionStatus(out.id!)).status).toBe("pending");
    // A run that sent no verdicts pauses the dispatcher.
    expect((await c.runtime.findOne({ _id: "dispatch" }))?.pausedUntil?.getTime()).toBeGreaterThan(Date.now());
    // The fenced run's late verdicts are ignored.
    expect((await server.applyVerdicts(dev, claim.batchId!, { verdicts: [{ id: out.id!, attempt: 1, result: "proved", reason: "late" }] })).ignored).toBe(1);
  });

  it("publishes judged answers to the ledger exactly once", async () => {
    const first = await server.reserveLedgerFile(dev);
    expect(first.ledgerSeq).toBe(1);
    const lines = first.content!.trim().split("\n").map((l) => JSON.parse(l));
    expect(lines[0]).toMatchObject({ ledger: 1, file: 1, prev: null, count: 5 });
    expect(lines.slice(1).map((l) => l.result).sort()).toEqual(["error", "not_proved", "proved", "proved", "proved"]);
    expect(JSON.stringify(lines)).not.toContain("first log");
    expect((await server.reserveLedgerFile(dev)).content).toBe(first.content);
    await expect(server.ackLedgerFile(dev, { ledgerSeq: 1, commit: "nope" })).rejects.toMatchObject({ code: "bad_request" });
    expect(await server.ackLedgerFile(dev, { ledgerSeq: 1, commit: "c".repeat(40) })).toEqual({ acked: true });
    expect(await server.ackLedgerFile(dev, { ledgerSeq: 1, commit: "c".repeat(40) })).toEqual({ acked: true });
    expect((await server.reserveLedgerFile(dev)).ledgerSeq).toBeNull();
  });

  it("ranks the leaderboard by first proofs and counts distinct proofs only", async () => {
    const rows = await server.leaderboard();
    expect(rows[0]).toMatchObject({ rank: 1, githubId: 1001, handle: "alice", renamed: false, firstProofs: 1, proved: 2 });
    expect(rows[0].sent).toBeGreaterThanOrEqual(5);
  });

  it("gives the checker's reason only with the read token", async () => {
    const open = await server.submissionStatus(ids.first);
    expect(open.verdict).toMatchObject({ result: "proved", reason: null, provedInstead: null });
    expect((await server.submissionStatus(ids.first, readToken)).verdict?.reason).toBe("ok");
    expect((await server.submissionStatus(ids.first, "wrong")).verdict?.reason).toBeNull();
  });

  it("does not count a check that never started, and pauses checks after a batch where nothing started", async () => {
    const { collections } = await import("@/shared/server/db/collections");
    const { dispatchTick } = await import("./lib/batches");
    const c = await collections();
    const waiting = await c.submissions.findOne({ status: "pending", handle: "bob" });
    expect(waiting).not.toBeNull();
    const before = waiting!.attempts;
    await unpause();
    await c.submissions.updateMany({ status: "pending" }, { $set: { queuedAt: new Date(Date.now() - 120_000) } });
    expect(await dispatchTick()).toBe(1);
    const claim = await server.claimBatch(dev, "next");
    const answer = claim.answers.find((a) => a.id === waiting!._id)!;
    expect(answer.attempt).toBe(before + 1);
    // Bound and picked: the batch has a deadline and the litmas the judge must use.
    const batch = await c.batches.findOne({ _id: claim.batchId! });
    expect(batch?.deadline).toBeInstanceOf(Date);
    expect(batch?.litmas).toBe(readFileSync(path.join(repo, "verifier/litmas.txt"), "utf8").trim());
    expect((await server.judgeInputs(dev, claim.batchId!)).litmas).toBe(claim.litmas);

    const verdicts = claim.answers.map((a) => ({ id: a.id, attempt: a.attempt, result: "infra_error", reason: "setup failed", ran: false }));
    expect((await server.applyVerdicts(dev, claim.batchId!, { verdicts })).retried).toBe(claim.answers.length);
    const after = await c.submissions.findOne({ _id: waiting!._id });
    expect([after?.status, after?.attempts, after?.skips]).toEqual(["pending", before, 1]);

    // Paused: nothing is dispatched though answers wait, until the pause ends.
    const paused = await c.runtime.findOne({ _id: "dispatch" });
    expect(paused?.pausedUntil?.getTime()).toBeGreaterThan(Date.now());
    await c.submissions.updateMany({ status: "pending" }, { $set: { queuedAt: new Date(Date.now() - 120_000) } });
    expect(await dispatchTick()).toBe(0);
    await c.runtime.updateOne({ _id: "dispatch" }, { $set: { pausedUntil: new Date(Date.now() - 1000) } });
    expect(await dispatchTick()).toBe(1);
    await c.batches.updateMany({ state: "dispatched" }, { $set: { state: "expired" } });
    await c.runtime.updateOne({ _id: "dispatch" }, { $set: { failures: 0, pausedUntil: null } });
  });

  it("finishes a claim the server stopped half-way through", async () => {
    const { collections } = await import("@/shared/server/db/collections");
    const { dispatchTick, reaperTick } = await import("./lib/batches");
    const c = await collections();
    await unpause();
    await c.submissions.updateMany({ status: "pending" }, { $set: { queuedAt: new Date(Date.now() - 120_000) } });
    expect(await dispatchTick()).toBe(1);
    const open = await c.batches.findOne({ state: "dispatched", pool: "local" });
    // The binding write happened, then the server stopped before picking answers.
    const grace = new Date(Date.now() + 15 * 60_000);
    await c.batches.updateOne({ _id: open!._id }, { $set: { state: "claimed", runId: "dev", runAttempt: 1, claimedAt: new Date(), deadline: grace, hardDeadline: grace } });
    const resumed = await server.claimBatch(dev, open!._id);
    expect(resumed.answers.length).toBeGreaterThan(0);
    expect(resumed.deadline).not.toBeNull();
    // A claim from before this change, with no deadline at all, is taken back after the grace period.
    await c.batches.updateOne({ _id: open!._id }, { $set: { deadline: null, hardDeadline: null, claimedAt: new Date(Date.now() - 16 * 60_000) } });
    expect((await reaperTick()).fenced).toBe(1);
    for (const a of resumed.answers) expect((await c.submissions.findOne({ _id: a.id }))?.status).toBe("pending");
    await c.runtime.updateOne({ _id: "dispatch" }, { $set: { failures: 0, pausedUntil: null } });
  });

  it("sends an answer that ended in error back to the queue under its first receipt", async () => {
    const out = await submit(body("bob", "bob", "escape-for-good", variant(50)));
    expect(out.status).toBe(202);
    const { collections } = await import("@/shared/server/db/collections");
    const c = await collections();
    await c.submissions.updateOne(
      { _id: out.id! },
      { $set: { status: "error", attempts: 3, verdict: { result: "error", reason: "gave up", certFingerprint: null, provedInstead: null, logTail: null, wallMs: null, judgedAt: new Date(), batchId: null, attempt: 3, checker: null }, "ledger.state": "done" } },
    );
    const again = await submit(body("bob", "bob", "escape-for-good", variant(50)));
    expect(again.status).toBe(200);
    expect((again.body as { duplicate: string }).duplicate).toBe("requeued");
    expect([again.id, again.seq]).toEqual([out.id, out.seq]);
    const doc = await c.submissions.findOne({ _id: out.id! });
    expect([doc?.status, doc?.attempts, doc?.verdict, doc?.ledger.state]).toEqual(["pending", 0, null, "pending"]);
    // Only the sender: someone else's copy is still refused.
    expect((await submit(body("alice", "alice", "escape-for-good", variant(50)))).code).toBe("identical_to_an_earlier_answer");
  });

  it("gives the first proof to a pull request that was public before a pol copy", async () => {
    const id = "pr-race";
    mkdirSync(path.join(tmp, "problems", id), { recursive: true });
    for (const f of ["problem.chem.py", "statement.txt"]) copyFileSync(path.join(repo, "problems/escape-for-good", f), path.join(tmp, "problems", id, f));
    const meta = JSON.parse(readFileSync(path.join(repo, "problems/escape-for-good/problem.json"), "utf8"));
    writeFileSync(path.join(tmp, "problems", id, "problem.json"), JSON.stringify({ ...meta, kind: "problem" }));
    (await import("./lib/catalog")).resetCatalogForTests();

    const copy = await submit(body("bob", "bob", id, variant(60)));
    expect(copy.status).toBe(202);
    const fp = "d".repeat(64);
    const report = { problem: id, pr: 77, sha: "e".repeat(40), githubId: 5005, handle: "carol", at: new Date(Date.now() - 60_000).toISOString(), certFingerprint: fp };
    expect(await server.recordPrProof(dev, report)).toEqual({ recorded: true, problem: id });
    expect(await server.recordPrProof(dev, report)).toEqual({ recorded: true, problem: id });
    expect(await server.recordPrProof(dev, { ...report, problem: "escape-for-good", pr: 78 })).toEqual({ recorded: false, problem: "escape-for-good" });
    await expect(server.recordPrProof(dev, { ...report, pr: 79, at: new Date(Date.now() - 40 * 86_400_000).toISOString() })).rejects.toMatchObject({ code: "bad_request" });

    // The pol copy is judged proved, with the same certificate: the pull request keeps the credit.
    const { collections } = await import("@/shared/server/db/collections");
    const { dispatchTick } = await import("./lib/batches");
    const c = await collections();
    await unpause();
    // Earlier tests left an answer marked to run alone, which would take this batch: not what is tested here.
    await c.submissions.updateMany({ status: "pending" }, { $set: { queuedAt: new Date(Date.now() - 120_000), isolate: false } });
    await dispatchTick();
    const claim = await server.claimBatch(dev, "next");
    const mine = claim.answers.find((a) => a.id === copy.id)!;
    expect(mine).toBeDefined();
    await server.applyVerdicts(dev, claim.batchId!, { verdicts: [{ id: copy.id!, attempt: mine.attempt, result: "proved", reason: "ok", certFingerprint: fp }] });
    expect((await server.submissionStatus(copy.id!)).credit?.kind).toBe("duplicate_proof");
    expect((await c.prProofs.findOne({ _id: `77:${"e".repeat(40)}` }))?.creditedAt).toBeInstanceOf(Date);
    const answers = await server.problemAnswers(id);
    expect(answers.firstProof).toEqual({ seq: null, pr: 77, handle: "carol" });
    expect(answers.state).toBe("proved");
    expect((await submit(body("alice", "alice", id, variant(61)))).code).toBe("problem_solved");

    const { computeLeaderboard } = await import("./lib/views");
    const rows = await computeLeaderboard();
    expect(rows.find((r) => r.githubId === 5005)).toMatchObject({ handle: "carol", firstProofs: 1, proved: 1 });
    expect(rows.find((r) => r.githubId === 1002)?.firstProofs ?? 0).toBe(0);
  });

  it("finishes a credit recompute that a failed request left undone", async () => {
    const { collections } = await import("@/shared/server/db/collections");
    const { creditTick } = await import("./lib/credits");
    const c = await collections();
    await c.submissions.updateOne({ _id: ids.first }, { $set: { credit: null, creditDirtyAt: new Date(Date.now() - 120_000) } });
    expect(await creditTick()).toBeGreaterThanOrEqual(1);
    const doc = await c.submissions.findOne({ _id: ids.first });
    expect([doc?.credit?.kind, doc?.creditDirtyAt]).toEqual(["first_proof", null]);
  });

  it("deletes files nobody saved, and purges files of answers that failed long ago", async () => {
    const { collections } = await import("@/shared/server/db/collections");
    const { cleanupTick, sweepUploadsTick } = await import("./lib/scheduler");
    const storage = await import("@/shared/server/storage/s3");
    const c = await collections();

    const orphan = Buffer.from("an answer whose request failed\n");
    const orphanSha = createHash("sha256").update(orphan).digest("hex");
    const orphanKey = await storage.putAnswer(orphanSha, orphan);
    const kept = await c.submissions.findOne({ _id: ids.first });
    await c.uploads.insertMany([
      { _id: "u-orphan", sha256: orphanSha, key: orphanKey, at: new Date(Date.now() - 2 * 3_600_000) },
      { _id: "u-kept", sha256: kept!.file.sha256, key: kept!.file.key, at: new Date(Date.now() - 2 * 3_600_000) },
    ]);
    expect(await sweepUploadsTick()).toBe(1);
    expect((await fetch(await storage.presignGet(orphanKey, 60))).status).toBe(404);
    expect((await fetch(await storage.presignGet(kept!.file.key, 60))).status).toBe(200);
    expect(await c.uploads.countDocuments({ _id: { $in: ["u-orphan", "u-kept"] } })).toBe(0);

    const failed = await c.submissions.findOne({ status: "not_proved" });
    await c.submissions.updateOne({ _id: failed!._id }, { $set: { "verdict.judgedAt": new Date(Date.now() - 31 * 86_400_000) } });
    expect(await cleanupTick()).toBeGreaterThanOrEqual(1);
    const purged = await c.submissions.findOne({ _id: failed!._id });
    expect(purged?.file.key).toBe("");
    expect(purged?.purgedAt).toBeInstanceOf(Date);
    expect(await cleanupTick()).toBe(0);
  });
});
