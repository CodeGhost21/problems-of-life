// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { render } from "@/shared/testing/render";
import { getGrandBounties } from "../lib/grand-bounties";
import { GrandBounties } from "./GrandBounties";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("GrandBounties", () => {
  it("gives every grand bounty its own moving icon, none left on the fallback", async () => {
    const { container } = await render(<GrandBounties pools={new Map()} dict={en} locale="en" />);
    const icons = [...container.querySelectorAll(".grand-badge svg")];
    expect(icons).toHaveLength(getGrandBounties().length);
    const motions = icons.map((svg) => [...svg.classList].find((c) => c.startsWith("grand-icon-")));
    expect(motions.every(Boolean)).toBe(true);
    expect(new Set(motions).size).toBe(motions.length);
    expect(icons.some((svg) => svg.classList.contains("lucide-telescope"))).toBe(false);
  });

  it("staggers the motion so the cards do not move in step", async () => {
    const { container } = await render(<GrandBounties pools={new Map()} dict={en} locale="en" featured={4} />);
    const delays = [...container.querySelectorAll<HTMLElement>(".grand-badge")].map((b) => b.style.animationDelay);
    expect(delays).toHaveLength(4);
    expect(new Set(delays).size).toBe(4);
  });
});
