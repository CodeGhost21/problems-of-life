// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetCatalogCache } from "@/modules/problems/lib/catalog-api";
import { LocaleProvider } from "@/shared/i18n/LocaleProvider";
import { catalogRoutes } from "@/shared/testing/catalog-fixture";
import { fakeApi, json, render, settle } from "@/shared/testing/render";
import WelcomePage from "./WelcomePage";

beforeEach(() => {
  resetCatalogCache();
  vi.stubGlobal("fetch", fakeApi({ ...catalogRoutes(), "GET /api/auth/session": () => json(200, { user: { id: 1, login: "ravi", name: null, avatarUrl: "" } }) }));
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

// The welcome page once read the problems from the build (getProblems), which the site no longer embeds:
// the build broke. It reads them from the API like every other page.
describe("WelcomePage", () => {
  it("offers the open problems the API lists, and not the ones already proved", async () => {
    const { container } = await render(<LocaleProvider locale="en"><WelcomePage /></LocaleProvider>, "/welcome?step=start");
    await settle();
    const text = container.textContent ?? "";
    expect(text).toContain("Heavy hydrogen slows a drug");
    expect(text).not.toContain("Dopamine charge at blood pH");
  });
});
