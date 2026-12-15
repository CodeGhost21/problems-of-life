// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { catalogItems, grandBounties } from "@/shared/testing/catalog-fixture";
import { render, settle } from "@/shared/testing/render";
import { grandBountiesFrom } from "../lib/grand-bounties-page";
import { GrandBounties as Shown } from "./GrandBounties";

// The page's query gives the grand bounties and the catalog their pieces are looked up in.
const state = { kind: "ready" as const, data: grandBountiesFrom(grandBounties, catalogItems) };
const GrandBounties = (props: Omit<Parameters<typeof Shown>[0], "state" | "reload">) => <Shown state={state} reload={() => {}} {...props} />;

beforeEach(() => vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("no network")))));

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GrandBounties", () => {
  it("gives every grand bounty its own moving icon, none left on the fallback", async () => {
    const { container } = await render(<GrandBounties pools={new Map()} dict={en} locale="en" />);
    await settle();
    const icons = [...container.querySelectorAll(".grand-badge svg")];
    expect(icons).toHaveLength(grandBounties.length);
    const motions = icons.map((svg) => [...svg.classList].find((c) => c.startsWith("grand-icon-")));
    expect(motions.every(Boolean)).toBe(true);
    expect(new Set(motions).size).toBe(motions.length);
    expect(icons.some((svg) => svg.classList.contains("lucide-telescope"))).toBe(false);
  });

  it("staggers the motion so the cards do not move in step", async () => {
    const { container } = await render(<GrandBounties pools={new Map()} dict={en} locale="en" featured={4} />);
    await settle();
    const delays = [...container.querySelectorAll<HTMLElement>(".grand-badge")].map((b) => b.style.animationDelay);
    expect(delays).toHaveLength(4);
    expect(new Set(delays).size).toBe(4);
  });

  it("shows the moving badges, and no canvas, where the browser has no WebGL", async () => {
    const { container } = await render(<GrandBounties pools={new Map()} dict={en} locale="en" featured={4} />);
    await settle();
    expect(container.querySelectorAll("canvas")).toHaveLength(0);
    expect(container.querySelectorAll(".grand-badge svg")).toHaveLength(4);
  });

  it("falls back to the badge when a WebGL context cannot be made", async () => {
    vi.stubGlobal("WebGLRenderingContext", class {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = await render(<GrandBounties pools={new Map()} dict={en} locale="en" featured={4} />);
    await settle();
    // While three.js loads, each orb waits in its empty frame: no icon flashes before the 3D.
    expect(container.querySelectorAll("canvas[data-orb]")).toHaveLength(4);
    expect(container.querySelectorAll(".grand-badge")).toHaveLength(0);
    await vi.waitFor(
      async () => {
        await settle();
        expect(container.querySelectorAll("canvas")).toHaveLength(0);
      },
      { timeout: 10000, interval: 50 },
    );
    expect(container.querySelectorAll(".grand-badge svg")).toHaveLength(4);
  });
});
