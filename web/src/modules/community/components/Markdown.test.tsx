// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { render } from "@/shared/testing/render";
import { Markdown } from "./Markdown";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Markdown", () => {
  it("renders the subset as elements, headings one level under the page's", async () => {
    const { container } = await render(<Markdown source={"# Title\n\nSome **bold** and `code`.\n\n- one\n- two\n\n```\nx\n```"} />);
    expect(container.querySelector("h2")?.textContent).toBe("Title");
    expect(container.querySelector("strong")?.textContent).toBe("bold");
    expect(container.querySelector("p code")?.textContent).toBe("code");
    expect([...container.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["one", "two"]);
    expect(container.querySelector("pre")?.textContent).toBe("x");
  });

  it("shows HTML as text and never creates its elements", async () => {
    const { container } = await render(<Markdown source={'<script>alert(1)</script> <img src=x onerror="alert(2)">\n\n```\n<iframe src="https://evil.test"></iframe>\n```'} />);
    expect(container.querySelector("script, img, iframe")).toBeNull();
    expect(container.textContent).toContain("<script>alert(1)</script>");
    expect(container.textContent).toContain('<iframe src="https://evil.test"></iframe>');
  });

  it("opens links in a new tab, unendorsed", async () => {
    const { container } = await render(<Markdown source="[paper](https://arxiv.org/abs/1) and [bad](javascript:alert(1))" />);
    const links = container.querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("https://arxiv.org/abs/1");
    expect(links[0].getAttribute("rel")).toBe("nofollow ugc noopener noreferrer");
    expect(links[0].getAttribute("target")).toBe("_blank");
  });
});
