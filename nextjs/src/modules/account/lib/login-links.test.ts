import { describe, expect, it } from "vitest";
import { githubSignInHref, loginError, loginPath } from "./login-links";

describe("sign-in links", () => {
  it("send people back to the dashboard by default", () => {
    expect(githubSignInHref("en", null)).toBe("/api/auth/github?next=%2Fen%2Fdashboard");
    expect(loginPath("en")).toBe("/en/login?next=%2Fen%2Fdashboard");
  });

  it("keep a path on this site and drop anything else", () => {
    expect(githubSignInHref("en", "/en/problems/escape-for-good")).toBe("/api/auth/github?next=%2Fen%2Fproblems%2Fescape-for-good");
    expect(githubSignInHref("en", "//evil.example")).toBe("/api/auth/github?next=%2Fen%2Fdashboard");
    expect(githubSignInHref("en", "https://evil.example")).toBe("/api/auth/github?next=%2Fen%2Fdashboard");
  });

  it("only name errors the page has words for", () => {
    expect(loginError("denied")).toBe("denied");
    expect(loginError("<script>")).toBeNull();
    expect(loginError(null)).toBeNull();
  });
});
