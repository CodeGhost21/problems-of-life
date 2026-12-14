import "server-only";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { env } from "../env";
import { ApiError } from "../http";

// GitHub Actions OIDC tokens prove which workflow file, on which branch, in which run, is calling.
// Our workflows hold no stored secret: each endpoint accepts only the exact workflow it expects.

const ISSUER = "https://token.actions.githubusercontent.com";
let jwks: JWTVerifyGetKey | undefined;

export interface WorkflowIdentity {
  runId: string;
  runAttempt: number;
  workflowRef: string;
  jobWorkflowRef: string;
  eventName: string;
  dev: boolean;
}

export interface WorkflowExpectation {
  /** File of the workflow that was started, e.g. "verify.yml". */
  workflow: string;
  /** File of the reusable workflow the job runs in, when it is not the workflow itself. */
  jobWorkflow?: string;
  events: string[];
}

/** For tests: use these keys instead of GitHub's. */
export function setJwksForTests(keys: JWTVerifyGetKey | undefined): void {
  jwks = keys;
}

export async function verifyWorkflowToken(token: string, expected: WorkflowExpectation): Promise<WorkflowIdentity> {
  const e = env();
  jwks ??= createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`), { cooldownDuration: 30_000, cacheMaxAge: 3_600_000 });
  let payload: Record<string, unknown>;
  try {
    ({ payload } = await jwtVerify(token, jwks, { issuer: ISSUER, audience: e.OIDC_AUDIENCE, algorithms: ["RS256"], clockTolerance: 30 }));
  } catch {
    throw new ApiError(401, "bad_token", "The workflow token is not valid.");
  }
  const claim = (name: string) => (typeof payload[name] === "string" ? (payload[name] as string) : "");
  const repository = e.GITHUB_REPOSITORY;
  const ref = (file: string) => `${repository}/.github/workflows/${file}@refs/heads/main`;
  const problems: string[] = [];
  if (!e.GITHUB_REPOSITORY_ID) problems.push("GITHUB_REPOSITORY_ID is not configured");
  else if (claim("repository_id") !== e.GITHUB_REPOSITORY_ID) problems.push("repository");
  if (claim("repository") !== repository) problems.push("repository name");
  if (claim("ref") !== "refs/heads/main") problems.push("ref");
  if (claim("workflow_ref") !== ref(expected.workflow)) problems.push("workflow");
  if (claim("job_workflow_ref") !== ref(expected.jobWorkflow ?? expected.workflow)) problems.push("job workflow");
  if (!expected.events.includes(claim("event_name"))) problems.push("event");
  const runId = claim("run_id");
  const runAttempt = Number(claim("run_attempt"));
  if (!/^\d{1,20}$/.test(runId) || !Number.isInteger(runAttempt) || runAttempt < 1) problems.push("run");
  if (problems.length) {
    throw new ApiError(403, "wrong_workflow", `This token is not from a workflow allowed here (${problems.join(", ")}).`);
  }
  return {
    runId,
    runAttempt,
    workflowRef: claim("workflow_ref"),
    jobWorkflowRef: claim("job_workflow_ref"),
    eventName: claim("event_name"),
    dev: false,
  };
}
