// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@/shared/testing/render";
import { Typewriter } from "./Typewriter";

const phrases = ["Find a cure.", "Tame it."];
const typed = (c: HTMLElement) => c.querySelector("[data-typed]")!.textContent!.replace("​", "");
const wait = async (ms: number) => {
  for (let t = 0; t < ms; t += 5) await act(async () => void vi.advanceTimersByTime(5));
};
const motion = (reduce: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("Typewriter", () => {
  it("types a goal, holds it, deletes it, and types the next", async () => {
    motion(false);
    const { container } = await render(<Typewriter phrases={phrases} label="For example: {goals}" />);
    await wait(55 * 4);
    expect(typed(container)).toBe("Find");
    await wait(55 * 8 + 10);
    expect(typed(container)).toBe("Find a cure.");
    await wait(1700 + 28 * 12 + 350 + 55 * 3 + 20);
    expect(typed(container)).toBe("Tam");
  });

  it("gives screen readers every goal once, and hides the moving text from them", async () => {
    motion(false);
    const { container } = await render(<Typewriter phrases={phrases} label="For example: {goals}" />);
    expect(container.querySelector(".sr-only")!.textContent).toBe("For example: Find a cure. Tame it.");
    expect(container.querySelector("[data-typed]")!.closest("[aria-hidden=true]")).not.toBeNull();
  });

  it("swaps whole goals without typing when the reader asks for less motion", async () => {
    motion(true);
    const { container } = await render(<Typewriter phrases={phrases} label="{goals}" />);
    expect(typed(container)).toBe("Find a cure.");
    await wait(3200 + 10);
    expect(typed(container)).toBe("Tame it.");
  });

  it("puts the goal on the same line as its lead, and reads both to screen readers once", async () => {
    motion(false);
    const { container } = await render(<h1><Typewriter lead="Solve it." phrases={phrases} label="For example: {goals}" phraseClassName="text-litmus" /></h1>);
    await wait(55 * 4);
    const visible = container.querySelector("[data-typed]")!.parentElement!;
    expect(visible.textContent!.replace("\u200b", "")).toBe("Solve it. Find");
    expect(container.querySelector("[data-typed]")!.className).toBe("text-litmus");
    expect([...container.querySelectorAll(".sr-only")].map((s) => s.textContent).join("")).toBe("Solve it. For example: Find a cure. Tame it.");
  });

  it("keeps the caret on the line of the last word, so it never wraps alone", async () => {
    motion(true);
    const { container } = await render(<Typewriter phrases={["Build a new drug."]} label="{goals}" />);
    const last = container.querySelector("[data-typed] [data-last-word]")!;
    expect(last.className).toContain("whitespace-nowrap");
    expect(last.textContent!.replace("\u200b", "")).toBe("drug.");
    expect(last.querySelector(".typewriter-caret")).not.toBeNull();
  });
});
