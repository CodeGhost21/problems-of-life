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
const failed = { id: "po1", problemId: "escape-for-good", githubId: 1001, handle: "ravi", amountCents: 50_000, status: "failed", failure: "balance_insufficient", payoutAccountStatus: "enabled", createdAt: "2026-12-14T10:00:00.000Z", sentAt: null };
const paid = { id: "po0", problemId: "three-bodies", githubId: 1002, handle: "mei", amountCents: 10_000, status: "sent", failure: null, payoutAccountStatus: "pending", createdAt: "2026-12-13T10:00:00.000Z", sentAt: "2026-12-13T10:00:01.000Z" };

const base = {
  "GET /api/community/problems?status=pending": () => json(200, { problems: [pending] }),
  "GET /api/admin/payouts": () => json(200, { payouts: [failed, paid] }),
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

  it("awards a payout with problem, winner and amount only, and says when the winner has no Stripe account", async () => {
    let calls = 0;
    const fetch = fakeApi({
      ...base,
      "POST /api/admin/payouts": () =>
        ++calls === 1 ? json(409, { error: "no_payout_account", message: "" }) : json(200, { ...paid, id: "po2", problemId: "escape-for-good", handle: "ravi" }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel);
    await settle();
    const form = container.querySelector("form[data-form=payout]")!;
    expect(form.querySelector("[name=chain], [name=token], [name=txHash]")).toBeNull();
    await type(form.querySelector("[name=problemId]"), "escape-for-good");
    await type(form.querySelector("[name=githubId]"), "1001");
    await type(form.querySelector("[name=amount]"), "250");
    await click(form.querySelector("button[type=submit]"));
    await settle();
    expect(posted(fetch, "/api/admin/payouts")).toEqual({ problemId: "escape-for-good", githubId: 1001, amountCents: 25_000 });
    expect(container.textContent).toContain(en.admin.errors.noPayoutAccount);
    await click(form.querySelector("button[type=submit]"));
    await settle();
    expect(container.textContent).toContain(en.admin.payouts.created);
    expect(container.querySelector("[data-payout=po2]")).not.toBeNull();
  });

  it("lists payouts with the winner, the amount, their Stripe status and, for a failed one, Stripe's code", async () => {
    vi.stubGlobal("fetch", fakeApi(base));
    const { container } = await render(panel);
    await settle();
    expect(container.textContent).not.toMatch(/USDC|txHash|chain/i);
    const row = container.querySelector("[data-payout=po1]")!.textContent!;
    expect(row).toContain("escape-for-good");
    expect(row).toContain("@ravi");
    expect(row).toContain("$500");
    expect(row).toContain(en.admin.payouts.statuses.failed);
    expect(row).toContain("balance_insufficient");
    expect(row).toContain(en.admin.payouts.accounts.enabled);
    const other = container.querySelector("[data-payout=po0]")!;
    expect(other.textContent).toContain(en.admin.payouts.accounts.pending);
    expect(button(other as HTMLElement, en.admin.payouts.retry)).toBeNull();
    expect(button(other as HTMLElement, en.admin.payouts.cancel)).toBeNull();
  });

  it("retries a failed payout", async () => {
    const fetch = fakeApi({ ...base, "POST /api/admin/payouts/po1/retry": () => json(200, { ...failed, status: "sent", failure: null, sentAt: "2026-12-14T11:00:00.000Z" }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel);
    await settle();
    await click(button(container, en.admin.payouts.retry));
    await settle();
    expect(posted(fetch, "/api/admin/payouts/po1/retry")).toEqual({});
    const row = container.querySelector("[data-payout=po1]")!;
    expect(row.textContent).toContain(en.admin.payouts.statuses.sent);
    expect(row.textContent).not.toContain("balance_insufficient");
    expect(button(row as HTMLElement, en.admin.payouts.retry)).toBeNull();
  });

  it("cancels a failed payout, and says when that did not work", async () => {
    let calls = 0;
    const fetch = fakeApi({
      ...base,
      "POST /api/admin/payouts/po1/cancel": () => (++calls === 1 ? json(500, { error: "internal" }) : json(200, { ...failed, status: "canceled" })),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel);
    await settle();
    await click(button(container, en.admin.payouts.cancel));
    await settle();
    expect(container.textContent).toContain(en.admin.errors.failed);
    await click(button(container, en.admin.payouts.cancel));
    await settle();
    expect(posted(fetch, "/api/admin/payouts/po1/cancel")).toEqual({});
    expect(container.querySelector("[data-payout=po1]")!.textContent).toContain(en.admin.payouts.statuses.canceled);
  });

  it("leaves out a section whose feature is off", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/community/problems?status=pending": () => json(200, { problems: [] }),
      "GET /api/admin/payouts": () => json(503, { error: "not_configured" }),
    }));
    const { container } = await render(panel);
    await settle();
    expect(container.textContent).toContain(en.admin.pending.empty);
    expect(container.textContent).not.toContain(en.admin.payouts.title);
  });
});
