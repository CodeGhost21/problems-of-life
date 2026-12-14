// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, json, render, settle } from "@/shared/testing/render";
import { RankedProblems } from "./RankedProblems";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const problems = [
  { id: "c-0123456789ab", kind: "community", title: "Why does tea cool faster?", votes: 9, bountyCents: 2500, answers: 0, createdAt: "2026-12-14T10:00:00.000Z", score: 3 },
  { id: "escape-for-good", kind: "repo", title: "Does a body escape for good?", votes: 4, bountyCents: 0, answers: 1, createdAt: "2026-12-11T10:00:00.000Z", score: 2 },
];

const ranked = (sort: "hot" | "bounty" = "hot") => <RankedProblems sort={sort} dict={en} locale="en" loginHref="/en/login" />;

describe("RankedProblems", () => {
  it("lists problems in the server's order, community ones marked and linked to their page", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/problems/ranked?sort=hot&limit=50": () => json(200, { problems }) }));
    const { container } = await render(ranked());
    await settle();
    const rows = [...container.querySelectorAll("ol > li")];
    expect(rows).toHaveLength(2);
    expect(rows[0].querySelector("a")?.getAttribute("href")).toBe("/en/community/c-0123456789ab");
    expect(rows[0].textContent).toContain(en.ranked.community);
    expect(rows[0].textContent).toContain("$25 bounty");
    expect(rows[0].querySelector("button[aria-pressed]")?.textContent).toContain("9");
    expect(rows[1].querySelector("a")?.getAttribute("href")).toBe("/en/problems/escape-for-good");
    expect(rows[1].textContent).toContain("1 answer");
    expect(rows[1].textContent).not.toContain(en.ranked.community);
  });

  it("links each sort tab and marks the current one", async () => {
    const fetch = fakeApi({ "GET /api/problems/ranked?sort=bounty&limit=50": () => json(200, { problems }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(ranked("bounty"), "/en/problems?q=tea");
    await settle();
    const tabs = [...container.querySelectorAll("nav a")];
    expect(tabs.map((a) => a.textContent)).toEqual(["Hot", "Top", "New", "Bounty"]);
    expect(tabs[1].getAttribute("href")).toBe("/en/problems?q=tea&rank=top");
    expect(tabs[0].getAttribute("href")).toBe("/en/problems?q=tea");
    expect(tabs[3].getAttribute("aria-current")).toBe("page");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("is hidden when ranking is off, and says so in a line when the API is down", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/problems/ranked?sort=hot&limit=50": () => json(503, { error: "not_configured" }) }));
    const off = await render(ranked());
    await settle();
    expect(off.container.innerHTML).toBe("");
    vi.stubGlobal("fetch", fakeApi({}));
    const down = await render(ranked());
    await settle();
    expect(down.container.textContent).toContain(en.ranked.unavailable);
  });
});
