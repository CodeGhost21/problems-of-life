// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { render } from "@/shared/testing/render";
import { Markdown } from "./Markdown";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Markdown", () => {
  it("renders the subset as elements, headings one level under the page's", async () => {
    const { container } = await render(<Markdown copy={en.community.link} source={"# Title\n\nSome **bold** and `code`.\n\n- one\n- two\n\n```\nx\n```"} />);
    expect(container.querySelector("h2")?.textContent).toBe("Title");
    expect(container.querySelector("strong")?.textContent).toBe("bold");
    expect(container.querySelector("p code")?.textContent).toBe("code");
    expect([...container.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["one", "two"]);
    expect(container.querySelector("pre")?.textContent).toBe("x");
  });

  it("shows HTML as text and never creates its elements", async () => {
    const { container } = await render(<Markdown copy={en.community.link} source={'<script>alert(1)</script> <img src=x onerror="alert(2)">\n\n```\n<iframe src="https://evil.test"></iframe>\n```'} />);
    expect(container.querySelector("script, img, iframe")).toBeNull();
    expect(container.textContent).toContain("<script>alert(1)</script>");
    expect(container.textContent).toContain('<iframe src="https://evil.test"></iframe>');
  });

  it("shows a link as a button with no address to follow, and drops unsafe schemes", async () => {
    const { container } = await render(<Markdown copy={en.community.link} source="[paper](https://arxiv.org/abs/1) and [bad](javascript:alert(1))" />);
    expect(container.querySelectorAll("a")).toHaveLength(0);
    const buttons = container.querySelectorAll("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent).toBe("paper");
  });

  it("warns first, and only opens the link after the countdown and a confirm", async () => {
    vi.useFakeTimers();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    try {
      const { container } = await render(<Markdown copy={en.community.link} source="See [paper](https://arxiv.org/abs/1)." />);
      await act(async () => container.querySelector("button")!.click());
      expect(open).not.toHaveBeenCalled();
      const dialog = () => document.body.querySelector('[role="dialog"]')!;
      expect(dialog().textContent).toContain(en.community.link.title);
      expect(dialog().textContent).toContain("https://arxiv.org/abs/1");
      const confirm = () => [...dialog().querySelectorAll("button")].find((b) => b.textContent?.startsWith("Open link"))!;
      expect(confirm().textContent).toBe("Open link (3)");
      expect((confirm() as HTMLButtonElement).disabled).toBe(true);
      await act(async () => vi.advanceTimersByTime(3000));
      expect(confirm().textContent).toBe("Open link");
      await act(async () => confirm().click());
      expect(open).toHaveBeenCalledWith("https://arxiv.org/abs/1", "_blank", "noopener,noreferrer");
    } finally {
      vi.useRealTimers();
      open.mockRestore();
    }
  });
});
