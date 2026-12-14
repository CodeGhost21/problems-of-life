import { describe, expect, it } from "vitest";
import { checkoutTarget } from "./checkout";

describe("checkoutTarget", () => {
  it("allows an https address, such as Stripe Checkout", () => {
    expect(checkoutTarget("https://checkout.stripe.com/c/pay/cs_test_1")).toBe("https://checkout.stripe.com/c/pay/cs_test_1");
  });
  it("refuses anything else, so a bad reply cannot run script or leave over http", () => {
    expect(checkoutTarget("javascript:alert(1)")).toBeNull();
    expect(checkoutTarget("http://checkout.stripe.com/x")).toBeNull();
    expect(checkoutTarget("not a url")).toBeNull();
    expect(checkoutTarget(undefined)).toBeNull();
  });
});
