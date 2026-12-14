// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { render } from "@/shared/testing/render";
import { Pager } from "./Pager";

afterEach(() => {
  document.body.innerHTML = "";
});

const href = (n: number) => `/en/problems?page=${n}`;

describe("Pager", () => {
  it("links every page shown, marks the current one, and offers previous and next", async () => {
    const { container } = await render(<Pager page={4} pages={8} window={[1, 2, 3, 4, 5, null, 8]} href={href} copy={en.problems.catalog.pager} />);
    expect(container.querySelector("[aria-current=page]")?.textContent).toBe("4");
    expect(container.querySelector("a[rel=prev]")?.getAttribute("href")).toBe(href(3));
    expect(container.querySelector("a[rel=next]")?.getAttribute("href")).toBe(href(5));
    expect([...container.querySelectorAll("a:not([rel])")].map((a) => a.textContent)).toEqual(["1", "2", "3", "5", "8"]);
  });

  it("has no previous on the first page, no next on the last, and nothing for one page", async () => {
    const first = await render(<Pager page={1} pages={2} window={[1, 2]} href={href} copy={en.problems.catalog.pager} />);
    expect(first.container.querySelector("a[rel=prev]")).toBeNull();
    expect(first.container.querySelector("a[rel=next]")).not.toBeNull();
    const one = await render(<Pager page={1} pages={1} window={[1]} href={href} copy={en.problems.catalog.pager} />);
    expect(one.container.querySelector("nav")).toBeNull();
  });
});
