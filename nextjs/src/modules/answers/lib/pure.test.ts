import { describe, expect, it } from "vitest";
import { computeCredits, type ProofEntry } from "./credits";
import { parseManifest } from "./manifest";
import { pickBatch, runsWanted, type Candidate } from "./batches";
import { normalStatement, statementSha256 } from "./catalog";
import { takesPolAnswers } from "@/shared/answer-intake";

const HEX64 = "a".repeat(64);
const manifest = (overrides: Partial<Record<string, string>> = {}) => {
  const f = {
    header: "problems-of-life submission v1",
    handle: "handle ravi-codes",
    agent: "agent claude-code",
    model: "model claude-opus-5-5",
    time: "time 2026-12-15T10:42:07Z",
    nonce: `nonce ${"0123456789abcdef".repeat(2)}`,
    problem: `problem escape-for-good ${HEX64}`,
    file: `file problem.totum.py 612 ${HEX64}`,
    ...overrides,
  };
  return `${[f.header, f.handle, f.agent, f.model, f.time, f.nonce, f.problem, f.file].join("\n")}\n`;
};

describe("parseManifest", () => {
  it("reads a well-formed manifest", () => {
    const result = parseManifest(manifest());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.manifest).toMatchObject({ handle: "ravi-codes", agent: "claude-code", problem: "escape-for-good", file: { name: "problem.totum.py", size: 612 } });
    expect(result.manifest.time.toISOString()).toBe("2026-12-15T10:42:07.000Z");
  });

  it.each([
    ["no final newline", manifest().slice(0, -1)],
    ["CRLF", manifest().replace(/\n/g, "\r\n")],
    ["wrong header", manifest({ header: "problems-of-life submission v2" })],
    ["bad handle", manifest({ handle: "handle -bad" })],
    ["empty agent", manifest({ agent: "agent " })],
    ["agent with a tab", manifest({ agent: "agent a\tb" })],
    ["agent over 100", manifest({ agent: `agent ${"x".repeat(101)}` })],
    ["time without Z", manifest({ time: "time 2026-12-15T10:42:07" })],
    ["impossible date", manifest({ time: "time 2026-02-30T10:42:07Z" })],
    ["short nonce", manifest({ nonce: "nonce abc" })],
    ["upper-case nonce", manifest({ nonce: `nonce ${"0123456789ABCDEF".repeat(2)}` })],
    ["bad problem id", manifest({ problem: `problem Escape ${HEX64}` })],
    ["bad statement hash", manifest({ problem: "problem escape-for-good abc" })],
    ["path in file name", manifest({ file: `file ../x.totum.py 1 ${HEX64}` })],
    ["not .totum.py", manifest({ file: `file answer.py 1 ${HEX64}` })],
    ["zero size", manifest({ file: `file problem.totum.py 0 ${HEX64}` })],
    ["too large", manifest({ file: `file problem.totum.py 262145 ${HEX64}` })],
    ["extra line", `${manifest()}extra\n`],
  ])("refuses %s", (_name, text) => {
    expect(parseManifest(text).ok).toBe(false);
  });

  it("refuses the old .chem.py name, and says what to rename it to", () => {
    const result = parseManifest(manifest({ file: `file problem.chem.py 612 ${HEX64}` }));
    expect(result).toEqual({ ok: false, message: expect.stringContaining("rename problem.chem.py to problem.totum.py") });
  });
});

describe("normalStatement", () => {
  it("matches judge.py's normal(): strip, split, rstrip each line", () => {
    expect(normalStatement("\n  name\n  line one   \n\n  line two\t\n\n")).toBe("name\n  line one\n\n  line two");
    expect(statementSha256("x\n")).toBe(statementSha256("  x  "));
  });
});

describe("computeCredits", () => {
  const a = (id: string, seq: number, fp: string | null = null): ProofEntry => ({ id, seq, at: seq * 1000, githubId: seq, handle: id, certFingerprint: fp });

  it("gives the first proof to the earliest receipt, not the earliest verdict", () => {
    const out = computeCredits("problem", [a("late", 5, "f2"), a("early", 2, "f1")]);
    expect(out.credits.get("early")).toBe("first_proof");
    expect(out.credits.get("late")).toBe("also_proved");
    expect(out.firstProof?.id).toBe("early");
  });

  it("gives copies of a certificate no credit", () => {
    const out = computeCredits("problem", [a("one", 1, "same"), a("copy", 2, "same"), a("other", 3, "diff")]);
    expect(out.credits.get("copy")).toBe("duplicate_proof");
    expect(out.credits.get("other")).toBe("also_proved");
    expect(out.provedCount).toBe(2);
  });

  it("never credits a pipeline test", () => {
    const out = computeCredits("pipeline-test", [a("p", 1, "f"), a("q", 2, "f")]);
    expect(out.credits.get("p")).toBe("pipeline_test");
    expect(out.credits.get("q")).toBe("pipeline_test");
    expect(out.firstProof).toBeNull();
  });
});

describe("runsWanted", () => {
  const now = 1_000_000;
  const base = { batchSize: 20, waitMs: 60_000, maxInFlight: 10, dispatched: 0, claimed: 0 };
  const g = (githubId: number, waiting: number, oldest = now - 120_000, isolated = 0) => ({ githubId, waiting, isolated, oldest });

  it("starts no run for an account that already has its answers being checked", () => {
    expect(runsWanted([g(1, 5)], new Set([1]), now, { ...base, claimed: 1 })).toBe(0);
  });

  it("counts at most five answers per account, so one big account starts one run", () => {
    expect(runsWanted([g(1, 100)], new Set(), now, base)).toBe(1);
  });

  it("fills runs from many accounts", () => {
    const groups = Array.from({ length: 50 }, (_, i) => g(i + 1, 2));
    expect(runsWanted(groups, new Set(), now, base)).toBe(5);
  });

  it("waits for a full batch until the oldest answer has waited long enough", () => {
    expect(runsWanted([g(1, 3, now - 5_000)], new Set(), now, base)).toBe(0);
    expect(runsWanted([g(1, 3, now - 61_000)], new Set(), now, base)).toBe(1);
  });

  it("runs isolated answers alone, even for busy accounts, within the in-flight limit", () => {
    expect(runsWanted([g(1, 2, now, 2)], new Set([1]), now, base)).toBe(2);
    expect(runsWanted([g(1, 30, now, 30)], new Set(), now, { ...base, dispatched: 2, claimed: 7 })).toBe(1);
  });
});

describe("pickBatch", () => {
  const c = (id: string, githubId: number, seq: number, extra: Partial<Candidate> = {}): Candidate => ({ id, githubId, seq, isolate: false, cpuSeconds: 300, ...extra });
  const opts = { size: 4, cpuBudget: 3600, perUser: 5, busy: new Set<number>() };

  it("lets accounts take turns", () => {
    const picked = pickBatch([c("a1", 1, 1), c("a2", 1, 2), c("a3", 1, 3), c("b1", 2, 4), c("c1", 3, 5)], opts).map((p) => p.id);
    expect(picked).toEqual(["a1", "b1", "c1", "a2"]);
  });

  it("runs an isolated answer alone", () => {
    expect(pickBatch([c("a1", 1, 1), c("x", 2, 9, { isolate: true })], opts).map((p) => p.id)).toEqual(["x"]);
  });

  it("skips busy accounts and keeps to the CPU budget", () => {
    const picked = pickBatch([c("a1", 1, 1), c("b1", 2, 2, { cpuSeconds: 1500 }), c("b2", 2, 3, { cpuSeconds: 1500 }), c("d1", 4, 4)], { ...opts, cpuBudget: 2000, busy: new Set([4]) });
    expect(picked.map((p) => p.id)).toEqual(["a1", "b1"]);
  });
});

describe("takesPolAnswers", () => {
  it("takes only pipeline tests until pol goes live, then every problem", () => {
    expect(takesPolAnswers("pipeline-test", "pull-requests")).toBe(true);
    expect(takesPolAnswers("problem", "pull-requests")).toBe(false);
    expect(takesPolAnswers("problem", "pol")).toBe(true);
    expect(takesPolAnswers("pipeline-test", "pol")).toBe(true);
  });
});
