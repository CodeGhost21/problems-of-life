import { describe, expect, it } from "vitest";
import { buildTree, foldersOf, formatHash, parseHash, searchFiles, visibleNodes } from "./model";

describe("buildTree", () => {
  it("nests paths into folders, folders before files, each in the order given", () => {
    const tree = buildTree([
      { path: "proof.totum.py", main: true },
      { path: "lib/b.py" },
      { path: "lib/deep/c.py" },
      { path: "lib/a.py" },
      { path: "notes/x.txt" },
    ]);
    const shape = (nodes: ReturnType<typeof buildTree>): unknown => nodes.map((n) => (n.kind === "folder" ? { [n.name]: shape(n.children) } : n.name));
    expect(shape(tree)).toEqual([{ lib: [{ deep: ["c.py"] }, "b.py", "a.py"] }, { notes: ["x.txt"] }, "proof.totum.py"]);
    expect(tree[2]).toMatchObject({ path: "proof.totum.py", main: true, kind: "file" });
    expect(tree[0].children[0]).toMatchObject({ path: "lib/deep", kind: "folder" });
  });

  it("keeps a flat list flat and ignores stray slashes", () => {
    expect(buildTree([{ path: "a.py" }, { path: "/b.py" }, { path: "c//d.py" }]).map((n) => n.path)).toEqual(["c", "a.py", "b.py"]);
  });

  it("hides what sits in a collapsed folder", () => {
    const tree = buildTree([{ path: "lib/a.py" }, { path: "lib/sub/b.py" }, { path: "main.py" }]);
    expect(visibleNodes(tree, new Set()).map((v) => [v.node.path, v.level, v.parent])).toEqual([
      ["lib", 1, null], ["lib/sub", 2, "lib"], ["lib/sub/b.py", 3, "lib/sub"], ["lib/a.py", 2, "lib"], ["main.py", 1, null],
    ]);
    expect(visibleNodes(tree, new Set(["lib"])).map((v) => v.node.path)).toEqual(["lib", "main.py"]);
    expect(foldersOf("lib/sub/b.py")).toEqual(["lib", "lib/sub"]);
  });
});

describe("searchFiles", () => {
  const texts = [
    { path: "a.py", text: "def water():\n    return Water\nx = 1" },
    { path: "lib/b.py", text: "no match\nWATER water" },
  ];

  it("finds every line that holds the text, ignoring case, with its line number and match", () => {
    expect(searchFiles(texts, "water")).toEqual([
      { path: "a.py", line: 1, text: "def water():", from: 4, to: 9 },
      { path: "a.py", line: 2, text: "    return Water", from: 11, to: 16 },
      { path: "lib/b.py", line: 2, text: "WATER water", from: 0, to: 5 },
    ]);
  });

  it("finds nothing for an empty query and stops at the limit", () => {
    expect(searchFiles(texts, "  ")).toEqual([]);
    expect(searchFiles(texts, "water", 2)).toHaveLength(2);
  });
});

describe("the #file= deep link", () => {
  it("reads a file and a line, and writes them back with readable slashes", () => {
    expect(parseHash("#file=lib/x.py&L=12")).toEqual({ path: "lib/x.py", line: 12 });
    expect(parseHash("#file=lib%2Fx%20y.py")).toEqual({ path: "lib/x y.py", line: null });
    expect(parseHash("#file=a.py&L=nope")).toEqual({ path: "a.py", line: null });
    expect(parseHash("#proof")).toBeNull();
    expect(formatHash("lib/x y.py", 12)).toBe("#file=lib/x%20y.py&L=12");
    expect(formatHash("a.py", null)).toBe("#file=a.py");
    expect(parseHash(formatHash("lib/x y.py", 3))).toEqual({ path: "lib/x y.py", line: 3 });
  });
});
