import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet } from "jose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resetEnvForTests } from "../env";
import { ApiError } from "../http";
import { setJwksForTests, verifyWorkflowToken } from "./oidc";

const REPO = "tinyhumansai/problems-of-life";
const ref = (file: string) => `${REPO}/.github/workflows/${file}@refs/heads/main`;
let sign: (claims: Record<string, unknown>, options?: { aud?: string; iss?: string }) => Promise<string>;

beforeAll(async () => {
  Object.assign(process.env, { MONGODB_URI: "mongodb://unused", S3_BUCKET: "unused", GITHUB_REPOSITORY_ID: "123", OIDC_AUDIENCE: "problems-of-life" });
  resetEnvForTests();
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
  setJwksForTests(createLocalJWKSet({ keys: [jwk] }));
  sign = (claims, options = {}) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(options.iss ?? "https://token.actions.githubusercontent.com")
      .setAudience(options.aud ?? "problems-of-life")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
});

afterAll(() => setJwksForTests(undefined));

const good = {
  repository: REPO,
  repository_id: "123",
  ref: "refs/heads/main",
  workflow_ref: ref("verify.yml"),
  job_workflow_ref: ref("judge.yml"),
  event_name: "workflow_dispatch",
  run_id: "987654321",
  run_attempt: "1",
};
const judge = { workflow: "verify.yml", jobWorkflow: "judge.yml", events: ["workflow_dispatch"] };

describe("verifyWorkflowToken", () => {
  it("accepts the expected workflow and returns the run", async () => {
    const identity = await verifyWorkflowToken(await sign(good), judge);
    expect(identity).toMatchObject({ runId: "987654321", runAttempt: 1, dev: false });
  });

  it.each([
    ["another repository id", { repository_id: "999" }],
    ["a pull request", { event_name: "pull_request" }],
    ["another branch", { ref: "refs/heads/feature" }],
    ["another workflow", { workflow_ref: ref("check-answer.yml") }],
    ["the run job instead of the judge", { job_workflow_ref: ref("verify.yml") }],
    ["a workflow file on another branch", { job_workflow_ref: `${REPO}/.github/workflows/judge.yml@refs/heads/evil` }],
    ["no run id", { run_id: "" }],
  ])("refuses %s", async (_name, change) => {
    await expect(verifyWorkflowToken(await sign({ ...good, ...change }), judge)).rejects.toBeInstanceOf(ApiError);
  });

  it("refuses another audience or issuer", async () => {
    await expect(verifyWorkflowToken(await sign(good, { aud: "someone-else" }), judge)).rejects.toMatchObject({ code: "bad_token" });
    await expect(verifyWorkflowToken(await sign(good, { iss: "https://evil.example" }), judge)).rejects.toMatchObject({ code: "bad_token" });
  });

  it("refuses garbage", async () => {
    await expect(verifyWorkflowToken("not-a-jwt", judge)).rejects.toMatchObject({ code: "bad_token" });
  });
});
