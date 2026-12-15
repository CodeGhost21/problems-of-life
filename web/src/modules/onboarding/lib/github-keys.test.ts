import { describe, expect, it } from "vitest";
import { fetchGithubKeys } from "./github-keys";

const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("fetchGithubKeys", () => {
  it("counts the keys GitHub lists", async () => {
    expect(await fetchGithubKeys("ravi", reply(200, [{ id: 1, key: "ssh-ed25519 AAAA" }]))).toEqual({ kind: "found", count: 1 });
  });

  it("says none when the list is empty", async () => {
    expect(await fetchGithubKeys("ravi", reply(200, []))).toEqual({ kind: "none" });
  });

  it("says unavailable when GitHub limits or fails us, rather than that there is no key", async () => {
    expect(await fetchGithubKeys("ravi", reply(403, { message: "rate limit" }))).toEqual({ kind: "unavailable" });
    expect(await fetchGithubKeys("ravi", (async () => { throw new Error("offline"); }) as unknown as typeof fetch)).toEqual({ kind: "unavailable" });
  });
});
