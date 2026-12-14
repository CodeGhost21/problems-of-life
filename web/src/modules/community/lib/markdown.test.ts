import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown } from "./markdown";

describe("parseMarkdown", () => {
  it("splits paragraphs on blank lines and joins wrapped lines", () => {
    expect(parseMarkdown("one\ntwo\n\nthree")).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "one two" }] },
      { type: "paragraph", content: [{ type: "text", text: "three" }] },
    ]);
  });

  it("reads headings, one to three levels", () => {
    expect(parseMarkdown("# Big\n### Small\n#### Too deep")).toEqual([
      { type: "heading", level: 1, content: [{ type: "text", text: "Big" }] },
      { type: "heading", level: 3, content: [{ type: "text", text: "Small" }] },
      { type: "paragraph", content: [{ type: "text", text: "#### Too deep" }] },
    ]);
  });

  it("reads bulleted and numbered lists", () => {
    expect(parseMarkdown("- a\n* b\n\n1. c\n2. d")).toEqual([
      { type: "list", ordered: false, items: [[{ type: "text", text: "a" }], [{ type: "text", text: "b" }]] },
      { type: "list", ordered: true, items: [[{ type: "text", text: "c" }], [{ type: "text", text: "d" }]] },
    ]);
  });

  it("keeps fenced code exactly as written, markup and all", () => {
    expect(parseMarkdown("```python\nx = 1  # *not* italic\n<script>alert(1)</script>\n```\nafter")).toEqual([
      { type: "code", text: "x = 1  # *not* italic\n<script>alert(1)</script>" },
      { type: "paragraph", content: [{ type: "text", text: "after" }] },
    ]);
  });

  it("closes a code fence nobody closed at the end", () => {
    expect(parseMarkdown("```\nopen")).toEqual([{ type: "code", text: "open" }]);
  });

  it("reads quotes", () => {
    expect(parseMarkdown("> said\n> twice")).toEqual([{ type: "quote", content: [{ type: "text", text: "said twice" }] }]);
  });

  it("treats HTML as text", () => {
    expect(parseMarkdown("<img src=x onerror=alert(1)>")).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "<img src=x onerror=alert(1)>" }] },
    ]);
  });
});

describe("parseInline", () => {
  it("reads code, bold, italic and links", () => {
    expect(parseInline("a `b*c` **d** *e* _f_ [g](https://x.test/y)")).toEqual([
      { type: "text", text: "a " },
      { type: "code", text: "b*c" },
      { type: "text", text: " " },
      { type: "strong", content: [{ type: "text", text: "d" }] },
      { type: "text", text: " " },
      { type: "em", content: [{ type: "text", text: "e" }] },
      { type: "text", text: " " },
      { type: "em", content: [{ type: "text", text: "f" }] },
      { type: "text", text: " " },
      { type: "link", href: "https://x.test/y", content: [{ type: "text", text: "g" }] },
    ]);
  });

  it("links only http and https; anything else stays text", () => {
    expect(parseInline("[click](javascript:alert(1))")).toEqual([{ type: "text", text: "[click](javascript:alert(1))" }]);
    expect(parseInline("[x](data:text/html,hi)")).toEqual([{ type: "text", text: "[x](data:text/html,hi)" }]);
  });

  it("leaves underscores inside words alone", () => {
    expect(parseInline("snake_case_name")).toEqual([{ type: "text", text: "snake_case_name" }]);
  });

  it("lets a backslash escape a marker", () => {
    expect(parseInline("\\*not\\*")).toEqual([{ type: "text", text: "*not*" }]);
  });
});
