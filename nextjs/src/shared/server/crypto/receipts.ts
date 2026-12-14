import "server-only";
import { createHash, createHmac, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign, timingSafeEqual, type KeyObject } from "node:crypto";
import { env, isProduction } from "../env";
import { log } from "../log";

// Receipts are signed with an Ed25519 key so anyone can check one offline against GET /api/receipt-key.
// Read tokens are an HMAC of the submission id: nothing to store, and they cannot be guessed.

export function sha256Hex(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

/** JSON with object keys sorted at every level and no spaces: the exact bytes a receipt signature covers. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

let signing: { key: KeyObject; publicKey: KeyObject; keyId: string } | undefined;
let readSecret: Buffer | undefined;

function signingKey() {
  if (signing) return signing;
  const pem = env().RECEIPT_SIGNING_KEY?.replace(/\\n/g, "\n");
  let key: KeyObject;
  if (pem) {
    key = createPrivateKey(pem);
    if (key.asymmetricKeyType !== "ed25519") throw new Error("RECEIPT_SIGNING_KEY must be an Ed25519 private key.");
  } else if (isProduction()) {
    throw new Error("RECEIPT_SIGNING_KEY is not configured. See deploy/README.md.");
  } else {
    key = generateKeyPairSync("ed25519").privateKey;
    log.warn("RECEIPT_SIGNING_KEY is not set: using a throwaway key for this process (development only)");
  }
  const publicKey = createPublicKey(key);
  const keyId = sha256Hex(publicKey.export({ type: "spki", format: "der" })).slice(0, 16);
  signing = { key, publicKey, keyId };
  return signing;
}

export function signReceipt(receipt: object): { alg: "Ed25519"; keyId: string; sig: string } {
  const { key, keyId } = signingKey();
  return { alg: "Ed25519", keyId, sig: sign(null, Buffer.from(canonicalJson(receipt), "utf8"), key).toString("base64") };
}

export function receiptPublicKey(): { alg: "Ed25519"; keyId: string; publicKeyPem: string } {
  const { publicKey, keyId } = signingKey();
  return { alg: "Ed25519", keyId, publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString() };
}

function readTokenSecret(): Buffer {
  if (readSecret) return readSecret;
  const configured = env().READ_TOKEN_SECRET;
  if (configured) readSecret = Buffer.from(configured, "utf8");
  else if (isProduction()) throw new Error("READ_TOKEN_SECRET is not configured. See deploy/README.md.");
  else {
    readSecret = randomBytes(32);
    log.warn("READ_TOKEN_SECRET is not set: read tokens last only for this process (development only)");
  }
  return readSecret;
}

/** The read token for a submission: shown once, in the response that created it. */
export function readTokenFor(submissionId: string): string {
  return createHmac("sha256", readTokenSecret()).update(`read:${submissionId}`).digest("base64url");
}

export function checkReadToken(submissionId: string, token: string): boolean {
  const expected = Buffer.from(readTokenFor(submissionId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
