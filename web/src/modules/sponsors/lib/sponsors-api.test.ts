import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "@/shared/site";
import { fakeApi, json } from "@/shared/testing/render";
import { fetchSponsors, fetchStats, startSponsorCheckout } from "./sponsors-api";

afterEach(() => vi.unstubAllGlobals());

describe("sponsors API", () => {
  it("reads sponsors and stats from the public API host", async () => {
    const fetch = fakeApi({
      "GET /api/sponsors": () => json(200, { title: null, sponsors: [{ name: "Acme", url: "https://acme.test", logoUrl: null, plan: "sponsor" }] }),
      "GET /api/stats": () => json(200, { users: 3 }),
    });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchSponsors()).toMatchObject({ ok: true, data: { sponsors: [{ name: "Acme" }] } });
    expect(await fetchStats()).toMatchObject({ ok: true, data: { users: 3 } });
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([apiUrl("/api/sponsors"), apiUrl("/api/stats")]);
  });

  it("posts the checkout with the cookie, on the site's origin", async () => {
    const fetch = fakeApi({ "POST /api/sponsors/checkout": () => json(200, { url: "https://checkout.stripe.com/s" }) });
    vi.stubGlobal("fetch", fetch);
    const body = { plan: "sponsor", interval: "year", payWith: "stablecoin", name: "Acme", url: "https://acme.test" } as const;
    expect(await startSponsorCheckout(body)).toEqual({ ok: true, data: { url: "https://checkout.stripe.com/s" } });
    expect(fetch.mock.calls[0][0]).toBe("/api/sponsors/checkout");
    expect(fetch.mock.calls[0][1]?.credentials).toBe("same-origin");
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual(body);
  });
});
