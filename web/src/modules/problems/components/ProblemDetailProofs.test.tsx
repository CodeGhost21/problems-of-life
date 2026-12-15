// @vitest-environment jsdom
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { catalogSite } from "@/shared/testing/catalog-fixture";
import { fakeApi, json, render, settle } from "@/shared/testing/render";
import { resetCatalogCache } from "../lib/catalog-api";
import type { Problem } from "../types";
import { ProblemDetail } from "./ProblemDetail";

const problem: Problem = {
  id: "mug",
  title: "Mug slosh",
  topic: "physics",
  kind: "problem",
  status: "proved",
  theorem: "mug",
  proves: "The mug sloshes at its frequency.",
  doesNotProve: null,
  source: null,
  statement: "mug",
  parent: null,
  gap: null,
  plan: null,
  reduction: null,
  children: [],
  pieces: { total: 0, proved: 0 },
} as unknown as Problem;

const row = (seq: number, handle: string, first: boolean) => ({
  id: seq.toString(16).padStart(32, "0"),
  seq,
  handle,
  receivedAt: "2026-12-15T12:32:16.544Z",
  judgedAt: "2026-12-15T12:40:00.000Z",
  first,
  credit: first ? "first_proof" : "also_proved",
  provisional: false,
  file: { name: "problem.totum.py", size: 10, sha256: "a".repeat(64) },
});

const base = {
  "GET /api/catalog/site": () => json(200, catalogSite),
  "GET /api/catalog/mug/problem.totum.py": () => new Response("def mug():\n    return sorry('mug')"),
};

afterEach(() => {
  resetCatalogCache();
  vi.unstubAllGlobals();
});

it("shows who proved it at the top and the first proof's code below the statement", async () => {
  const fetch = fakeApi({
    ...base,
    "GET /api/problems/mug/proofs": () => json(200, { problem: "mug", proofs: [row(5, "senamakel", true), row(9, "ann", false)] }),
    [`GET /api/submissions/${row(5, "", true).id}/files/problem.totum.py`]: () => new Response("def mug():\n    return 'first proof'"),
    [`GET /api/submissions/${row(9, "", false).id}/files/problem.totum.py`]: () => new Response("def mug():\n    return 'second proof'"),
  });
  vi.stubGlobal("fetch", fetch);
  const { container, unmount } = await render(<ProblemDetail problem={problem} others={[]} dict={en} locale="en" totumVersion="0.4.0" loginHref="/login" />);
  await settle();

  const badge = container.querySelector("header [data-proved-by]");
  expect(badge?.textContent).toContain(`${en.proofs.provedBy} @senamakel`);
  expect(badge?.textContent).toContain(en.proofs.first);
  expect(badge?.querySelector("a")?.getAttribute("href")).toBe("/u/senamakel");

  const proof = container.querySelector("#files #proof");
  expect(proof?.querySelector("pre")?.textContent).toContain("first proof");
  expect(proof?.textContent).not.toContain("second proof");
  expect(proof?.textContent).toContain(en.proofs.others);

  // The other prover's file loads only when opened.
  const other = proof!.querySelector("details")!;
  expect(fetch.mock.calls.some(([url]) => String(url).includes(row(9, "", false).id))).toBe(false);
  other.open = true;
  other.dispatchEvent(new Event("toggle"));
  await settle();
  expect(other.querySelector("pre")?.textContent).toContain("second proof");
  unmount();
});

it("shows a long proof in full, numbered, with download links for the file and the zip", async () => {
  const long = Array.from({ length: 60 }, (_, i) => `x${i} = ${i}`).join("\n");
  vi.stubGlobal("fetch", fakeApi({
    ...base,
    "GET /api/problems/mug/proofs": () => json(200, { problem: "mug", proofs: [row(5, "senamakel", true)] }),
    [`GET /api/submissions/${row(5, "", true).id}/files/problem.totum.py`]: () => new Response(long),
  }));
  const { container, unmount } = await render(<ProblemDetail problem={problem} others={[]} dict={en} locale="en" totumVersion="0.4.0" loginHref="/login" />);
  await settle();
  const pre = container.querySelector("#proof pre")!;
  expect(pre.textContent).toContain("x0 = 0");
  expect(pre.textContent).toContain("x59 = 59");
  expect(pre.querySelectorAll("[data-line]")).toHaveLength(60);
  expect(pre.className).toContain("overflow-y-auto");
  expect(container.querySelector("#proof")?.textContent).toContain(en.proofs.lines.replace("{count}", "60"));
  const buttons = [...container.querySelectorAll("#proof button")].map((b) => b.textContent);
  expect(buttons).toContain(en.proofs.download);
  expect(buttons).toContain(en.join.copy);
  const zip = [...container.querySelectorAll<HTMLAnchorElement>("#proof a")].find((a) => a.textContent === en.proofs.zip);
  expect(new URL(zip!.href).pathname).toBe(`/api/submissions/${row(5, "", true).id}/proof.zip`);
  unmount();
});

it("shows one tab per file when a proof has several files", async () => {
  const multi = { ...row(5, "senamakel", true), files: [
    { name: "problem.totum.py", size: 10, sha256: "a".repeat(64) },
    { name: "lemma.totum.py", size: 10, sha256: "b".repeat(64) },
  ] };
  const id = multi.id;
  vi.stubGlobal("fetch", fakeApi({
    ...base,
    "GET /api/problems/mug/proofs": () => json(200, { problem: "mug", proofs: [multi] }),
    [`GET /api/submissions/${id}/files/problem.totum.py`]: () => new Response("main = 1"),
    [`GET /api/submissions/${id}/files/lemma.totum.py`]: () => new Response("lemma = 2"),
  }));
  const { container, unmount } = await render(<ProblemDetail problem={problem} others={[]} dict={en} locale="en" totumVersion="0.4.0" loginHref="/login" />);
  await settle();
  const tabs = [...container.querySelectorAll<HTMLElement>('#proof [role="tab"]')];
  expect(tabs.map((t) => t.textContent)).toEqual(["problem.totum.py", "lemma.totum.py"]);
  expect(container.querySelector('#proof [data-proof-file="problem.totum.py"] pre')?.textContent).toContain("main = 1");
  await act(async () => {
    tabs[1].dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
    tabs[1].focus();
    tabs[1].click();
  });
  await settle();
  expect(container.querySelector('#proof [data-proof-file="lemma.totum.py"] pre')?.textContent).toContain("lemma = 2");
  unmount();
});

it("falls back to the answers list on a server without the proofs route, and shows no code", async () => {
  vi.stubGlobal("fetch", fakeApi({
    ...base,
    "GET /api/problems/mug/proofs": () => json(404, { error: "not_found", message: "There is no such endpoint." }),
    "GET /api/problems/mug/answers?limit=50": () =>
      json(200, {
        problem: "mug", state: "proved", firstProof: { seq: 5, handle: "senamakel" }, counts: { sent: 1, waiting: 0, proved: 1 },
        answers: [{ seq: 5, handle: "senamakel", receivedAt: "2026-12-15T12:32:16.544Z", status: "proved", credit: "first_proof", provisional: false }],
        nextBefore: null,
      }),
  }));
  const { container, unmount } = await render(<ProblemDetail problem={problem} others={[]} dict={en} locale="en" totumVersion="0.4.0" loginHref="/login" />);
  await settle();
  expect(container.querySelector("header [data-proved-by]")?.textContent).toContain("@senamakel");
  expect(container.querySelector("#proof pre")).toBeNull();
  unmount();
});

it("says quietly when nothing is proved yet, and nothing when the API is unreachable", async () => {
  vi.stubGlobal("fetch", fakeApi({ ...base, "GET /api/problems/mug/proofs": () => json(200, { problem: "mug", proofs: [] }) }));
  let r = await render(<ProblemDetail problem={problem} others={[]} dict={en} locale="en" totumVersion="0.4.0" loginHref="/login" />);
  await settle();
  expect(r.container.querySelector("header [data-proved-by]")).toBeNull();
  expect(r.container.querySelector('[data-testid="not-proved"]')?.textContent).toBe(en.proofs.notYet);
  r.unmount();

  vi.stubGlobal("fetch", fakeApi(base));
  r = await render(<ProblemDetail problem={problem} others={[]} dict={en} locale="en" totumVersion="0.4.0" loginHref="/login" />);
  await settle();
  expect(r.container.querySelector("#proof")).toBeNull();
  expect(r.container.querySelector('[data-testid="not-proved"]')).toBeNull();
  r.unmount();
});
