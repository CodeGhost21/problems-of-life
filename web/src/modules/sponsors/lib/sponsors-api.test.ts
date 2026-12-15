import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi, json } from "@/shared/testing/render";
import { startSponsorCheckout } from "./sponsors-api";

afterEach(() => vi.unstubAllGlobals());

describe("sponsors API", () => {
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
