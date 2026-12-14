// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, render, settle, type } from "@/shared/testing/render";
import { AdminPanel } from "./AdminPanel";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const pending = { id: "c-0123456789ab", title: "Why does tea cool faster?", tags: [], author: { handle: "ravi" }, votes: 0, bountyCents: 0, createdAt: "2026-12-14T10:00:00.000Z", status: "pending" };
const queued = { id: "po1", problemId: "escape-for-good", amountCents: 50_000, token: "USDC", chain: "base", address: "0x5290", status: "queued", txHash: null, createdAt: "2026-12-14T10:00:00.000Z", sentAt: null };

const base = {
  "GET /api/community/problems?status=pending": () => json(200, { problems: [pending] }),
  "GET /api/admin/payouts?status=queued": () => json(200, { payouts: [queued] }),
};

const button = (root: HTMLElement, text: string) => [...root.querySelectorAll("button")].find((b) => b.textContent === text) ?? null;
const panel = <AdminPanel copy={en.admin} locale="en" />;
const posted = (fetch: ReturnType<typeof fakeApi>, path: string) => {
  const call = fetch.mock.calls.find((c) => c[1]?.method === "POST" && String(c[0]) === path);
  return call ? JSON.parse(String(call[1]?.body)) : undefined;
};

describe("AdminPanel", () => {
  it("approves a pending community problem and takes it off the list", async () => {
    const fetch = fakeApi({ ...base, "POST /api/admin/community/problems/c-0123456789ab": () => json(200, { ok: true }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel);
    await settle();
    expect(container.textContent).toContain(pending.title);
    expect(container.textContent).toContain("@ravi");
    await click(button(container, en.admin.pending.approve));
    await settle();
    expect(posted(fetch, "/api/admin/community/problems/c-0123456789ab")).toEqual({ status: "approved" });
    expect(container.textContent).toContain(`${pending.title}: approved.`);
    expect(button(container, en.admin.pending.approve)).toBeNull();
  });

  it("rejects with a note to the author", async () => {
    const fetch = fakeApi({ ...base, "POST /api/admin/community/problems/c-0123456789ab": () => json(200, { ok: true }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel);
    await settle();
    await type(container.querySelector("input[name=note]"), "Already listed.");
    await click(button(container, en.admin.pending.reject));
    await settle();
    expect(posted(fetch, "/api/admin/community/problems/c-0123456789ab")).toEqual({ status: "rejected", note: "Already listed." });
  });

  it("queues a USDC payout on Solana by default, and says when the winner has no wallet", async () => {
    let calls = 0;
    const fetch = fakeApi({
      ...base,
      "POST /api/admin/payouts": () => (++calls === 1 ? json(409, { error: "no_wallet", message: "" }) : json(200, { ...queued, id: "po2" })),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel);
    await settle();
    const form = container.querySelector("form[data-form=payout]")!;
    await type(form.querySelector("[name=problemId]"), "escape-for-good");
    await type(form.querySelector("[name=githubId]"), "1001");
    await type(form.querySelector("[name=amount]"), "250");
    await click(form.querySelector("button[type=submit]"));
    await settle();
    expect((form.querySelector("[name=chain]") as HTMLSelectElement).value).toBe("solana");
    expect(posted(fetch, "/api/admin/payouts")).toEqual({ problemId: "escape-for-good", githubId: 1001, amountCents: 25_000, token: "USDC", chain: "solana" });
    expect(container.textContent).toContain(en.admin.errors.noWallet);
    await click(form.querySelector("button[type=submit]"));
    await settle();
    expect(container.textContent).toContain(en.admin.payouts.queued);
  });

  it("marks a queued payout sent with its transaction hash", async () => {
    const fetch = fakeApi({ ...base, "POST /api/admin/payouts/po1/sent": () => json(200, { ...queued, status: "sent", txHash: "0xabc" }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel);
    await settle();
    expect(container.textContent).toContain("$500");
    await type(container.querySelector("input[name=txHash]"), "0xabc");
    await click(button(container, en.admin.payouts.markSent));
    await settle();
    expect(posted(fetch, "/api/admin/payouts/po1/sent")).toEqual({ txHash: "0xabc" });
    expect(container.textContent).toContain(en.admin.payouts.sent);
    expect(button(container, en.admin.payouts.markSent)).toBeNull();
  });

  it("leaves out a section whose feature is off", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/community/problems?status=pending": () => json(200, { problems: [] }),
      "GET /api/admin/payouts?status=queued": () => json(503, { error: "not_configured" }),
    }));
    const { container } = await render(panel);
    await settle();
    expect(container.textContent).toContain(en.admin.pending.empty);
    expect(container.textContent).not.toContain(en.admin.payouts.title);
  });
});
