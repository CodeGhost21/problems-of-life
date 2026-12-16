// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, gql, render, settle } from "@/shared/testing/render";
import { SubmitBoard } from "./SubmitBoard";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const one = (handle: string, problems: number) => [{ handle, problems, points: problems }];

describe("SubmitBoard", () => {
  it("answers every time range from one request, and never reads the whole list", async () => {
    const fetch = fakeApi({
      "GQL SubmitActivity": () => gql({ topProblemSubmitters: one("all-time", 900), day: one("today", 3), week: one("this-week", 12) }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<SubmitBoard copy={en.submit} windowCopy={en.proposed.window} locale="en" />);
    await settle();
    expect(container.textContent).toContain("today");
    const pick = (label: string) => [...container.querySelectorAll("button")].find((b) => b.textContent === label) ?? null;
    await click(pick(en.proposed.window["7d"]));
    expect(container.textContent).toContain("this-week");
    await click(pick(en.proposed.window.all));
    expect(container.textContent).toContain("all-time");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
