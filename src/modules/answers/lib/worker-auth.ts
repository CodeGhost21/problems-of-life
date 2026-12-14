import "server-only";
import { timingSafeEqual } from "node:crypto";
import { verifyWorkflowToken, type WorkflowExpectation, type WorkflowIdentity } from "@/shared/server/auth/oidc";
import { devWorkerToken } from "@/shared/server/env";
import { ApiError, bearer } from "@/shared/server/http";

// Who may call the worker endpoints. In production: only GitHub OIDC tokens from the exact workflow
// files below, on main. In development a local runner may use DEV_WORKER_TOKEN instead.

export const CLAIM: WorkflowExpectation = { workflow: "verify.yml", events: ["workflow_dispatch"] };
export const JUDGE: WorkflowExpectation = { workflow: "verify.yml", jobWorkflow: "judge.yml", events: ["workflow_dispatch"] };
export const LEDGER: WorkflowExpectation = { workflow: "ledger.yml", events: ["schedule", "workflow_dispatch"] };
// The trusted pull-request judge, reporting an answer it merged.
export const PR_REPORT: WorkflowExpectation = { workflow: "judge-answer.yml", events: ["workflow_run"] };

export async function authenticateWorker(request: Request, expected: WorkflowExpectation): Promise<WorkflowIdentity> {
  const token = bearer(request);
  if (!token) throw new ApiError(401, "bad_token", "A workflow token is required.");
  const dev = devWorkerToken();
  if (dev && token.startsWith("dev:")) {
    const given = Buffer.from(token.slice(4));
    const wanted = Buffer.from(dev);
    if (given.length === wanted.length && timingSafeEqual(given, wanted)) {
      return { runId: "dev", runAttempt: 1, workflowRef: expected.workflow, jobWorkflowRef: expected.jobWorkflow ?? expected.workflow, eventName: "dev", dev: true };
    }
    throw new ApiError(401, "bad_token", "The development token is wrong.");
  }
  return verifyWorkflowToken(token, expected);
}
