// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { loadingView, render } from "@/shared/testing/render";
import { achievementIds } from "../types";
import { ProfileSkeleton } from "./ProfileSkeleton";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("ProfileSkeleton", () => {
  it("lays out the profile in skeletons under the handle, with the loading words only for screen readers", async () => {
    const { container } = await render(<ProfileSkeleton handle="octocat" copy={en.profile} />);
    const view = loadingView(container);
    expect(container.querySelector("h1")?.textContent).toBe("octocat");
    expect(container.querySelector(".rounded-full.size-24[data-slot=skeleton]")).not.toBeNull();
    expect(container.querySelectorAll("ul.grid > li")).toHaveLength(achievementIds.length);
    expect(view.status).toBe(en.profile.loading);
    expect(view.statusHidden).toBe(true);
    expect(view.visibleText).not.toContain(en.profile.loading);
  });
});
