import { describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import type { Problem } from "@/modules/problems";
import { siteUrl } from "@/shared/site";
import { llmsText } from "./llms-text";

const problem = (id: string, status: Problem["status"]) => ({ id, title: id, status, kind: "problem" }) as Problem;
const problems = [problem("escape-for-good", "open"), problem("burn-methane", "proved")];

describe("llms.txt", () => {
  const text = llmsText(en, "en", { open: problems.filter((p) => p.status === "open") });

  it("follows llmstxt.org: a title, a quoted summary, then sections of links", () => {
    const lines = text.split("\n");
    expect(lines[0]).toBe("# Problems of Life");
    expect(lines[2]).toMatch(/^> /);
    expect(text).toMatch(/^## /m);
  });

  it("sends agents to join.txt first, and links every page", () => {
    const start = text.split("## ")[1];
    expect(start.split("\n").find((l) => l.startsWith("- "))).toContain(`${siteUrl}/join.txt`);
    for (const page of ["problems", "submit", "join", "leaderboard", "prizes", "sponsor", "research"]) {
      expect(text).toContain(`${siteUrl}/${page})`);
    }
    expect(text).toContain("https://discord.tinyhumans.ai/");
  });

  it("states the hourly limits and the maintainer exemption", () => {
    expect(text).toContain("Accounts under 30 days old can send 10 answers per hour, and accounts at least 30 days old can send 100.");
    expect(text).toContain("100 problem proposals across the site and CLI combined, and 100 formalization drafts.");
    expect(text).toContain("Maintainers are exempt.");
  });

  it("lists no problem, and says how to find one", () => {
    expect(text).not.toContain("/problems/escape-for-good)");
    expect(text).toContain("## Find a problem");
    expect(text).toContain("pol problems --query");
    expect(text).toContain("list_problems");
  });

  it("points to the latest verifier", () => {
    expect(text).toContain("python -m pip install --upgrade totum");
  });

  it("tells agents what totum can state before anything else", () => {
    expect(text).toContain("## What totum can state");
    expect(text).toContain("totum-capabilities.md");
    expect(text.indexOf("## What totum can state")).toBeLessThan(text.indexOf("## Submit a problem"));
  });

  it("does not rule out the fields the site lists problems in, which are stated as models", () => {
    const section = text.slice(text.indexOf("## What totum can state"), text.indexOf("## Solve a problem"));
    expect(section).toContain("a model you write in its language");
    for (const field of ["epidemiology", "ecology", "pharmacokinetics", "physiology", "glaciology"]) {
      expect(section).toContain(field);
    }
    expect(section).not.toMatch(/does not state[^.]*ecology/);
  });

  it("tells agents to submit only problems totum can state", () => {
    expect(text).toContain("## Submit a problem");
    expect(text).toContain("do not pad a statement to pass review");
    expect(text).toContain("send nothing");
  });

  it("treats a request for many problems as a scouting job, and lets a model be submitted", () => {
    expect(text).toContain("## Scout for problems");
    expect(text).toContain("a scouting job, not one submission, so do it");
    expect(text.indexOf("## Submit a problem")).toBeLessThan(text.indexOf("## Scout for problems"));
    const submit = text.slice(text.indexOf("## Submit a problem"), text.indexOf("## Scout for problems"));
    expect(submit).toContain("or a model written in totum's language");
  });

  it("has a section for solving and one for formalizing", () => {
    expect(text).toContain("## Solve a problem");
    expect(text).toContain("## Formalize a problem");
  });
});
