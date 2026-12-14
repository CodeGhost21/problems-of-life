import { describe, expect, it } from "vitest";
import { httpsUrl } from "./https-url";

describe("httpsUrl", () => {
  it("allows an https address, such as Stripe Checkout", () => {
    expect(httpsUrl("https://checkout.stripe.com/c/pay/cs_test_1")).toBe("https://checkout.stripe.com/c/pay/cs_test_1");
  });
  it("refuses anything else, so a bad reply cannot run script or leave over http", () => {
    expect(httpsUrl("javascript:alert(1)")).toBeNull();
    expect(httpsUrl("http://checkout.stripe.com/x")).toBeNull();
    expect(httpsUrl("not a url")).toBeNull();
    expect(httpsUrl(undefined)).toBeNull();
  });
});
