// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Loaded } from "@/shared/api";
import { fakeApi, gql, render, settle } from "@/shared/testing/render";
import type { Profile } from "../types";
import { useProfile } from "./profile";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

function Probe({ handle }: { handle: string }) {
  const [state] = useProfile(handle);
  return <pre>{JSON.stringify(state)}</pre>;
}

const shown = (container: Element): Loaded<Profile> => JSON.parse(container.querySelector("pre")!.textContent!);

const user = {
  handle: "ravi", githubId: 1, renamed: false, avatarUrl: "a", githubUrl: "g", joinedAt: "2026-12-11T00:00:00.000Z",
  rank: 1, points: 10, boost: 1, scoringVersion: null, proofPoints: 10, reductionPoints: 0, pointDeductions: 0, starMultiplier: 1,
  wallet: null, tiny: null, updatedAt: "2026-12-15T00:00:00.000Z",
  stats: { sent: 1, proved: 1, firstProofs: 1, pieces: 0, reductions: 0, topics: 1, activeDays: 1, votesReceived: 0, proposed: 0, backed: 0, backedCents: 0, prizes: 0, prizeCents: 0 },
  achievements: [{ id: "solver", kind: "badge", tier: 1, tiers: null, have: 1, next: 5, earnedAt: null }],
  proved: null,
  recent: null,
};

describe("useProfile", () => {
  it("reads the profile in one query, with null lists as empty", async () => {
    const fetch = fakeApi({
      "GQL Profile": (_, variables) => {
        expect(variables).toEqual({ handle: "ravi" });
        return gql({ user });
      },
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<Probe handle="ravi" />);
    await settle();
    const seen = shown(container);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(seen.kind).toBe("ready");
    if (seen.kind !== "ready") return;
    expect(seen.data.proved).toEqual([]);
    expect(seen.data.recent).toEqual([]);
    expect(seen.data.achievements[0].tiers).toEqual([]);
    expect("scoringVersion" in seen.data).toBe(false);
  });

  it("answers an unknown handle as a 404, as the REST route did", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL Profile": () => gql({ user: null }, [[["user"], "not_found"]]) }));
    const { container } = await render(<Probe handle="nobody" />);
    await settle();
    expect(shown(container)).toMatchObject({ kind: "error", error: { kind: "http", status: 404 } });
  });

  it("is off when the server has no profiles", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL Profile": () => gql({ user: null }, [[["user"], "not_configured"]]) }));
    const { container } = await render(<Probe handle="ravi" />);
    await settle();
    expect(shown(container)).toEqual({ kind: "off" });
  });
});
