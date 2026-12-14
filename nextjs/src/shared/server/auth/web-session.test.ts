import { afterEach, describe, expect, it, vi } from "vitest";
import { readSession, safeNext, signSession, siteOrigin } from "./web-session";

const user = { id: 31011319, login: "octo", name: "Octo Cat", avatarUrl: "https://avatars.githubusercontent.com/u/1" };

describe("website session", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads back the user it signed", async () => {
    expect(await readSession(await signSession(user))).toEqual(user);
  });

  it("refuses a cookie that was changed", async () => {
    const token = await signSession(user);
    const [head, body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), login: "someone-else" })).toString("base64url");
    expect(await readSession(`${head}.${forged}.${sig}`)).toBeNull();
  });

  it("expires after seven days", async () => {
    const token = await signSession(user, new Date("2026-12-01T00:00:00Z"));
    expect(await readSession(token, new Date("2026-12-07T23:00:00Z"))).toEqual(user);
    expect(await readSession(token, new Date("2026-12-08T01:00:00Z"))).toBeNull();
  });

  it("reads nothing from no cookie or rubbish", async () => {
    expect(await readSession(undefined)).toBeNull();
    expect(await readSession("not-a-token")).toBeNull();
  });

  it("refuses to run in production without a secret", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_SECRET", "");
    await expect(signSession(user)).rejects.toThrow(/SESSION_SECRET/);
  });
});

describe("where to go after signing in", () => {
  it("keeps a path on this site", () => {
    expect(safeNext("/en/dashboard?tab=1", "/en")).toBe("/en/dashboard?tab=1");
  });

  it("refuses other origins, however they are written", () => {
    for (const bad of ["https://evil.example", "//evil.example/x", "/\\evil.example", "javascript:alert(1)", "", null, undefined]) {
      expect(safeNext(bad, "/en/dashboard")).toBe("/en/dashboard");
    }
  });
});

describe("the site's address for redirects", () => {
  afterEach(() => vi.unstubAllEnvs());
  const request = (headers: Record<string, string>) => ({ nextUrl: new URL("http://localhost:3217/x"), headers: new Headers(headers) });

  it("uses SITE_URL when it is set", () => {
    vi.stubEnv("SITE_URL", "https://problemsoflife.xyz/");
    expect(siteOrigin(request({ host: "evil.example" }))).toBe("https://problemsoflife.xyz");
  });

  it("in development, follows the address a proxy forwarded", () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(siteOrigin(request({ "x-forwarded-host": "box.example.ts.net:8445", "x-forwarded-proto": "https" }))).toBe("https://box.example.ts.net:8445");
  });

  it("never trusts the Host header in production", () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(siteOrigin(request({ host: "evil.example" }))).toBe("http://localhost:3217");
  });
});
