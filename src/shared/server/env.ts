import "server-only";
import { z } from "zod";

// All server configuration, read once from the environment and checked. Nothing here is ever sent to
// a browser. Secrets come from `.env.local` on the server (deploy/README.md lists every variable).

const bool = z
  .enum(["1", "0", "true", "false", "yes", "no", "on", "off"])
  .transform((v) => ["1", "true", "yes", "on"].includes(v));
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  SITE_URL: z.url().default("http://localhost:3000"),

  MONGODB_URI: z.string().min(1),
  MONGODB_DB: z.string().regex(/^[A-Za-z0-9_-]{1,63}$/).default("problems_of_life"),

  S3_BUCKET: z.string().min(3),
  S3_REGION: z.string().min(1).default("ap-south-1"),
  // Only for S3-compatible stores (MinIO in development). Unset on AWS.
  S3_ENDPOINT: z.url().optional(),
  S3_FORCE_PATH_STYLE: bool.default(false),

  // Ed25519 private key (PKCS#8 PEM) that signs receipts, and the secret behind read tokens.
  RECEIPT_SIGNING_KEY: z.string().optional(),
  READ_TOKEN_SECRET: z.string().min(32).optional(),

  GITHUB_REPOSITORY: z.string().regex(/^[\w.-]+\/[\w.-]+$/).default("tinyhumansai/problems-of-life"),
  // The repository's numeric id: OIDC tokens are matched on it, so a renamed or re-created repo cannot pass.
  GITHUB_REPOSITORY_ID: z.string().regex(/^\d+$/).optional(),
  GITHUB_APP_ID: z.string().regex(/^\d+$/).optional(),
  GITHUB_APP_PRIVATE_KEY: z.string().optional(),
  GITHUB_APP_INSTALLATION_ID: z.string().regex(/^\d+$/).optional(),
  // The App's bot login, e.g. "problems-of-life[bot]": only runs it started may claim a batch.
  GITHUB_APP_BOT_LOGIN: z.string().optional(),
  OIDC_AUDIENCE: z.string().min(1).default("problems-of-life"),

  // How batches get checked: "github" (workflow_dispatch), "local" (a runner on this machine, development
  // only) or "off" (answers wait in the queue).
  CHECK_BACKEND: z.enum(["github", "local", "off"]).default("github"),
  SCHEDULER: z.enum(["on", "off"]).default("on"),

  BATCH_SIZE: int(1, 50).default(20),
  BATCH_WAIT_SECONDS: int(5, 3600).default(60),
  MAX_BATCHES_IN_FLIGHT: int(1, 100).default(10),
  RUNNER_PARALLEL: int(1, 32).default(4),
  // Summed CPU limits one parallel slot may hold in a batch (default 15 minutes).
  BATCH_SLOT_CPU_SECONDS: int(60, 7200).default(900),
  // Answers waiting site-wide before intake answers 503 "busy"; new accounts may fill at most half.
  // Size it to a few hours of checking: MAX_BATCHES_IN_FLIGHT × RUNNER_PARALLEL slots, each answer
  // taking up to its problem's wall limit.
  MAX_PENDING: int(50, 1_000_000).default(3_000),

  // Development only: lets a local runner use the worker endpoints without GitHub OIDC, and stands in
  // for github.com/<handle>.keys. Both are ignored when NODE_ENV is "production".
  DEV_WORKER_TOKEN: z.string().min(16).optional(),
  DEV_KEYS_FILE: z.string().optional(),
}).superRefine((e, ctx) => {
  // Production refuses to start without what it would otherwise fail on later, after writing something.
  if (e.NODE_ENV !== "production") return;
  const need = (name: keyof typeof e) => {
    if (!e[name]) ctx.addIssue({ code: "custom", path: [name], message: "required in production" });
  };
  need("RECEIPT_SIGNING_KEY");
  need("READ_TOKEN_SECRET");
  need("GITHUB_REPOSITORY_ID");
  if (e.CHECK_BACKEND === "github") {
    need("GITHUB_APP_ID");
    need("GITHUB_APP_PRIVATE_KEY");
    need("GITHUB_APP_INSTALLATION_ID");
    need("GITHUB_APP_BOT_LOGIN");
  }
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

/** The checked configuration. Throws a plain error naming every bad variable (never their values). */
export function env(): ServerEnv {
  if (cached) return cached;
  // An empty value (`NAME=` in a .env file) means unset, as .env.example writes optional variables.
  const given = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== undefined && value !== ""));
  const parsed = schema.safeParse(given);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(`Server configuration is missing or invalid: ${names.join(", ")}. See deploy/README.md.`);
  }
  cached = parsed.data;
  return cached;
}

export const isProduction = () => env().NODE_ENV === "production";

/** Development-only switches are dead in production, whatever the environment says. */
export function devWorkerToken(): string | undefined {
  const e = env();
  return e.NODE_ENV === "production" ? undefined : e.DEV_WORKER_TOKEN;
}

export function devKeysFile(): string | undefined {
  const e = env();
  return e.NODE_ENV === "production" ? undefined : e.DEV_KEYS_FILE;
}

/** For tests: forget the cached configuration so a changed process.env is read again. */
export function resetEnvForTests(): void {
  cached = undefined;
}
