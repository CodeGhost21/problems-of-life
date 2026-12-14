import { describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { getProblems } from "@/modules/problems";
import { siteUrl } from "@/shared/site";
import { llmsText } from "./llms-text";

describe("llms.txt", () => {
  const text = llmsText(en, "en");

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
      expect(text).toContain(`${siteUrl}/en/${page})`);
    }
    expect(text).toContain("https://discord.tinyhumans.ai/");
  });

  it("lists every open problem and no closed one", () => {
    for (const p of getProblems()) {
      expect(text.includes(`/en/problems/${p.id})`)).toBe(p.status === "open");
    }
  });
});
