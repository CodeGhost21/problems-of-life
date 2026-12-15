// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, json, loadingView, neverAnswers, render, settle } from "@/shared/testing/render";
import { CommunityProblemView } from "./CommunityProblemView";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const id = "c-0123456789ab";
const problem = {
  id,
  title: "Why does tea cool faster when you blow on it?",
  body: "## Setup\n\nA cup at **80 C**. <script>alert(1)</script>",
  tags: ["heat", "fluids"],
  author: { handle: "ravi" },
  votes: 12,
  bountyCents: 2500,
  createdAt: "2026-12-14T10:00:00.000Z",
  status: "approved",
};
const routes = {
  "GET /api/bounties?problemId=c-0123456789ab": () => json(200, { problemId: id, totalCents: 2500, funders: [] }),
};
const view = <CommunityProblemView id={id} dict={en} locale="en" loginHref="/en/login" missing={<p>missing</p>} />;

describe("CommunityProblemView", () => {
  it("shows the problem, its body as safe Markdown, its votes and its bounty", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...routes, [`GET /api/community/problems/${id}`]: () => json(200, problem) }));
    const { container } = await render(view);
    await settle();
    expect(container.querySelector("h1")?.textContent).toBe(problem.title);
    expect(container.textContent).toContain("@ravi");
    expect(container.querySelector("article h3")?.textContent).toBe("Setup"); // "##" sits under the page h1
    expect(container.querySelector("strong")?.textContent).toBe("80 C");
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("heat");
    expect(container.querySelector("button[aria-pressed]")?.textContent).toContain("12");
    expect(container.textContent).toContain("$25");
    expect(container.textContent).toContain(en.community.note);
  });

  it("tells the author their problem waits for review", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...routes, [`GET /api/community/problems/${id}`]: () => json(200, { ...problem, status: "pending" }) }));
    const { container } = await render(view);
    await settle();
    expect(container.textContent).toContain(en.community.pending);
  });

  it("shows the not-found page when there is no such problem", async () => {
    vi.stubGlobal("fetch", fakeApi({ [`GET /api/community/problems/${id}`]: () => json(404, { error: "not_found" }) }));
    const { container } = await render(view);
    await settle();
    expect(container.textContent).toBe("missing");
  });

  it("says so in a line when community problems are off or the API is down", async () => {
    vi.stubGlobal("fetch", fakeApi({ [`GET /api/community/problems/${id}`]: () => json(503, { error: "not_configured" }) }));
    const off = await render(view);
    await settle();
    expect(off.container.textContent).toContain(en.community.off);
    vi.stubGlobal("fetch", fakeApi({}));
    const down = await render(view);
    await settle();
    expect(down.container.textContent).toContain(en.community.unavailable);
  });
});

describe("CommunityProblemView while it loads", () => {
  it("shows the page in outline with the way back, and the loading words only for screen readers", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(view);
    const shown = loadingView(container);
    expect(shown.skeletons).toBeGreaterThan(5);
    expect(shown.status).toBe(en.community.loading);
    expect(shown.statusHidden).toBe(true);
    expect(shown.visibleText).not.toContain(en.community.loading);
    expect(shown.visibleText.trim()).toBe(en.community.back);
  });
});
