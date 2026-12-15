// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { render } from "@/shared/testing/render";
import { Skeleton } from "./skeleton";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Skeleton", () => {
  it("is a shimmering block hidden from screen readers, sized by its classes", async () => {
    const { container } = await render(<Skeleton className="h-4 w-20" />);
    const block = container.querySelector("[data-slot=skeleton]")!;
    expect(block.tagName).toBe("DIV");
    expect(block.getAttribute("aria-hidden")).toBe("true");
    expect(block.className).toContain("skeleton-shimmer");
    expect(block.className).toContain("w-20");
  });

  it("renders a span when inline, for a place inside a line of text", async () => {
    const { container } = await render(<p><Skeleton inline className="h-3 w-8" /></p>);
    expect(container.querySelector("p > span[data-slot=skeleton]")?.className).toContain("inline-block");
  });
});
