import { afterEach, describe, expect, it, vi } from "vitest";
import { authorizeUrl, devLoginHandle, oauthConfig, userFromCode } from "./github-login";

const config = { clientId: "Iv1.abc", clientSecret: "s3cret", siteUrl: "https://problemsoflife.xyz" };

describe("sign in with GitHub", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sends people to GitHub with our client, our callback, the state, and no scope", () => {
    const url = new URL(authorizeUrl(config, "xyz"));
    expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(url.searchParams.get("client_id")).toBe("Iv1.abc");
    expect(url.searchParams.get("redirect_uri")).toBe("https://problemsoflife.xyz/api/auth/github/callback");
    expect(url.searchParams.get("state")).toBe("xyz");
    expect(url.searchParams.has("scope")).toBe(false);
  });

  it("turns a code into the public profile, and keeps no token", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) =>
      String(url).includes("access_token")
        ? Response.json({ access_token: "gho_x" })
        : Response.json({ id: 7, login: "octo", name: null, avatar_url: "https://a/7", email: "hidden@example.com" }),
    ) as unknown as typeof fetch;
    const user = await userFromCode(config, "code", fetchImpl);
    expect(user).toEqual({ id: 7, login: "octo", name: null, avatarUrl: "https://a/7" });
    expect(JSON.stringify(user)).not.toContain("gho_x");
  });

  it("fails when GitHub refuses the code", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ error: "bad_verification_code" })) as unknown as typeof fetch;
    await expect(userFromCode(config, "old", fetchImpl)).rejects.toThrow(/bad_verification_code/);
  });

  it("is off until both OAuth settings are present", () => {
    vi.stubEnv("GITHUB_OAUTH_CLIENT_ID", "id");
    vi.stubEnv("GITHUB_OAUTH_CLIENT_SECRET", "");
    expect(oauthConfig()).toBeNull();
    vi.stubEnv("GITHUB_OAUTH_CLIENT_SECRET", "secret");
    expect(oauthConfig()?.clientId).toBe("id");
  });

  it("allows the development sign-in only in development", () => {
    vi.stubEnv("DEV_LOGIN_AS", "octo");
    vi.stubEnv("NODE_ENV", "development");
    expect(devLoginHandle()).toBe("octo");
    vi.stubEnv("NODE_ENV", "production");
    expect(devLoginHandle()).toBeNull();
  });
});
