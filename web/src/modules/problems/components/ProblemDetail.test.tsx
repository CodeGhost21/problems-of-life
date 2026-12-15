// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { catalogSite } from "@/shared/testing/catalog-fixture";
import { click, fakeApi, json, render } from "@/shared/testing/render";
import { resetCatalogCache } from "../lib/catalog-api";
import type { Problem } from "../types";
import { ProblemDetail } from "./ProblemDetail";

const root: Problem = {
  id: "parent",
  title: "Parent problem",
  topic: "physics",
  kind: "problem",
  status: "open",
  theorem: "parent",
  proves: "The parent claim holds.",
  doesNotProve: "A larger claim.",
  source: "Reference",
  statement: "parent\n  given: x > 0",
  program: "def parent():\n    return sorry('parent')",
  parent: null,
  gap: null,
  plan: "def piece():\n    return sorry('one step')",
  reduction: { by: "reducer", pr: 42, at: null },
  children: ["piece"],
  pieces: { total: 1, proved: 1 },
};

afterEach(() => {
  resetCatalogCache();
  vi.unstubAllGlobals();
});

it("features the program, the reduction and its people before contribution controls", async () => {
  vi.stubGlobal("fetch", fakeApi({
    "GET /api/catalog/site": () => json(200, catalogSite),
    "GET /api/points/problems/parent": () => json(200, { budget: 100, reviewed: true }),
  }));
  const piece: Problem = { ...root, id: "piece", title: "First piece", parent: root.id, status: "proved" };
  const { container, unmount } = await render(
    <ProblemDetail problem={root} others={[piece]} dict={en} locale="en" totumVersion="0.4.0" loginHref="/login" bounty={<div>Funding form</div>} />,
  );

  expect([...container.querySelectorAll("article section")].map((section) => section.id))
    .toEqual(["files", "pieces", "answers", "contribute"]);
  expect(container.querySelector("#files pre")?.textContent).toContain("def parent():");
  const statement = container.querySelector<HTMLDetailsElement>("#files details")!;
  expect(statement.open).toBe(false);
  await click(statement.querySelector("summary"));
  expect(statement.open).toBe(true);
  expect(statement.querySelector("pre")?.textContent).toContain("given: x > 0");
  expect(container.querySelector("#pieces pre")?.textContent).toContain("sorry('one step')");
  expect(container.querySelector('#pieces a[href="/problems/piece"]')?.textContent).toBe(piece.title);
  expect(container.querySelector("#pieces")?.textContent).toContain("1 of 1 pieces proved");
  expect(container.querySelector('#answers a[href="/u/reducer"]')?.textContent).toBe("@reducer");
  expect(container.querySelector('#answers a[href$="/pull/42"]')).not.toBeNull();
  expect(container.querySelector('#answers a[href*="/pulls?"]')).not.toBeNull();
  expect(container.querySelector("#contribute")?.textContent).toContain("Funding form");
  expect(container.querySelector("#contribute details[open]")).toBeNull();
  unmount();
});
