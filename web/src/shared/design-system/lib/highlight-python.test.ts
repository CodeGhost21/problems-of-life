import { describe, expect, it } from "vitest";
import { highlightPython } from "./highlight-python";

const program = `# Build molecules from atoms.
water = molecule(H * 2 + O)

@theorem
def heavy():
    """Water is heavier than hydrogen."""
    return mass(water) > mass(H) and len("ab") == 2
`;

describe("Python highlighting", () => {
  const parts = highlightPython(program);
  const classOf = (text: string) => parts.find(([t]) => t === text)?.[1];

  it("gives back the source unchanged, joined", () => {
    expect(parts.map(([t]) => t).join("")).toBe(program);
  });

  it("colours Python: keywords, comments, docstrings, strings, definitions, builtins", () => {
    expect(classOf("def")).toBe("tok-keyword");
    expect(classOf("return")).toBe("tok-keyword");
    expect(classOf("# Build molecules from atoms.")).toBe("tok-comment");
    expect(classOf('"""Water is heavier than hydrogen."""')).toBe("tok-docstring");
    expect(classOf('"ab"')).toBe("tok-string");
    expect(classOf("heavy")).toBe("tok-definition");
    expect(classOf("len")).toBe("tok-builtin");
  });

  it("colours totum's names: decorators, words, elements, molecules", () => {
    expect(parts.some(([t, c]) => t.includes("theorem") && c === "tok-mark")).toBe(true);
    expect(classOf("molecule")).toBe("tok-word");
    expect(classOf("H")).toBe("tok-element");
    expect(classOf("mass")).toBe("tok-word");
  });

  it("leaves a program's own variables uncoloured", () => {
    expect(parts.filter(([t]) => t.includes("water")).every(([, c]) => c === undefined || c === "tok-molecule")).toBe(true);
  });
});
