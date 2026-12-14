import "server-only";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../env";

// Answer files and check results live in one private S3 bucket. Nothing here makes an object public:
// readers get short-lived presigned links. Keys never contain anything a user chose except hex hashes
// and ids the server made.

let client: S3Client | undefined;

function s3(): S3Client {
  if (client) return client;
  const e = env();
  client = new S3Client({
    region: e.S3_REGION,
    endpoint: e.S3_ENDPOINT,
    forcePathStyle: e.S3_FORCE_PATH_STYLE,
    // The SDK reads AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY (or a role) from the environment.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    maxAttempts: 3,
  });
  return client;
}

const bucket = () => env().S3_BUCKET;

export const keys = {
  answer: (sha256: string) => `answers/sha256/${sha256.slice(0, 2)}/${sha256.slice(2, 4)}/${sha256}`,
  result: (submissionId: string, attempt: number, file: "proofs.json" | "run.log" | "meta.json") =>
    `results/${submissionId}/${attempt}/${file}`,
};

function isNotFound(error: unknown): boolean {
  return (
    error instanceof NotFound ||
    (error instanceof S3ServiceException && (error.$metadata?.httpStatusCode === 404 || error.name === "NotFound"))
  );
}

/**
 * Stores an answer under its own SHA-256. Always written, never skipped when it looks present: the bytes
 * are the same (the key is the hash), and a purge of the same object can then never leave a new answer
 * pointing at nothing. S3 checks the SHA-256 on upload.
 */
export async function putAnswer(sha256: string, body: Buffer): Promise<string> {
  const key = keys.answer(sha256);
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: "text/plain; charset=utf-8",
      ChecksumAlgorithm: "SHA256",
      ChecksumSHA256: Buffer.from(sha256, "hex").toString("base64"),
    }),
  );
  return key;
}

/** A link to read one object, valid for `seconds`. */
export async function presignGet(key: string, seconds: number): Promise<string> {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn: seconds });
}

/** A form to upload exactly one object at `key`, at most `maxBytes`, valid for `seconds`. */
export async function presignPost(key: string, maxBytes: number, seconds: number): Promise<{ url: string; fields: Record<string, string> }> {
  return createPresignedPost(s3(), {
    Bucket: bucket(),
    Key: key,
    Conditions: [["content-length-range", 0, maxBytes]],
    Expires: seconds,
  });
}

/** Reads a small object as text, or null when it does not exist. */
export async function getText(key: string, maxBytes: number): Promise<string | null> {
  try {
    const out = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key, Range: `bytes=0-${maxBytes - 1}` }));
    return (await out.Body?.transformToString("utf-8")) ?? null;
  } catch (error) {
    if (isNotFound(error) || (error instanceof S3ServiceException && error.name === "NoSuchKey")) return null;
    throw error;
  }
}

/** Deletes up to 1000 objects; missing ones are fine. */
export async function deleteKeys(keyList: string[]): Promise<void> {
  for (let i = 0; i < keyList.length; i += 1000) {
    const chunk = keyList.slice(i, i + 1000);
    if (!chunk.length) continue;
    await s3().send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true } }));
  }
}

/** For the health check: can we reach the bucket? */
export async function storageReachable(): Promise<boolean> {
  try {
    await s3().send(new HeadBucketCommand({ Bucket: bucket() }));
    return true;
  } catch {
    return false;
  }
}
