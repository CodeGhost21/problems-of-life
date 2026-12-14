import "server-only";
import { Buffer } from "node:buffer";
import { constants, createHash, createPublicKey, verify, type JsonWebKey, type KeyObject } from "node:crypto";

// Checks signatures made by `ssh-keygen -Y sign` (the SSHSIG format, PROTOCOL.sshsig in the OpenSSH sources)
// with the rules of docs/answer-protocol.md section 2.1.
//
// Armored text: "-----BEGIN SSH SIGNATURE-----", base64 lines, "-----END SSH SIGNATURE-----". The base64 is:
//   byte[6] "SSHSIG", uint32 version (1), string publickey, string namespace, string reserved (empty),
//   string hash_algorithm ("sha256" or "sha512"), string signature
// The key signs: byte[6] "SSHSIG", string namespace, string reserved, string hash_algorithm, string H(message).
// "string" is a uint32 big-endian length and that many bytes; "mpint" is a string holding a big-endian
// two's-complement integer (RFC 4251 section 5).

export const SUBMIT_NAMESPACE = "problems-of-life-submit";

export type SshSigResult =
  | {
      ok: true;
      /** The key's type as in authorized_keys: "ssh-ed25519", "ecdsa-sha2-nistp256", "ssh-rsa", … */
      keyType: string;
      /** The key blob in base64, as in authorized_keys and github.com/<handle>.keys. */
      publicKey: string;
      /** "SHA256:…" as `ssh-keygen -l` prints it (base64, no padding). */
      fingerprint: string;
    }
  | {
      ok: false;
      reason:
        | "malformed"
        | "unsupported_key_type"
        | "unsupported_hash"
        | "wrong_namespace"
        | "weak_key"
        | "bad_signature";
    };

type Reason = Extract<SshSigResult, { ok: false }>["reason"];

const MAX_ARMOR_LENGTH = 16 * 1024;
const BEGIN = "-----BEGIN SSH SIGNATURE-----";
const END = "-----END SSH SIGNATURE-----";
const MAGIC = Buffer.from("SSHSIG", "latin1");
const VERSION = 1;
const HASH_ALGORITHMS = new Set(["sha256", "sha512"]);
const MIN_RSA_BITS = 2048;
const MAX_RSA_BITS = 16384; // OpenSSH refuses larger moduli (SSHBUF_MAX_BIGNUM).
const ED25519_KEY_BYTES = 32;
const ED25519_SIG_BYTES = 64;
/** Authorized-keys lines longer than this are skipped (a 16384-bit RSA key is about 2.8 KB). */
const MAX_KEY_LINE = 16 * 1024;

interface Curve {
  /** The curve's name inside the key blob. */
  name: string;
  /** The curve's name in a JWK. */
  crv: string;
  /** Bytes per coordinate and per signature scalar. */
  size: number;
  /** The hash ECDSA uses with this curve (RFC 5656 section 6.2.1). */
  hash: string;
}

const CURVES = new Map<string, Curve>([
  ["ecdsa-sha2-nistp256", { name: "nistp256", crv: "P-256", size: 32, hash: "sha256" }],
  ["ecdsa-sha2-nistp384", { name: "nistp384", crv: "P-384", size: 48, hash: "sha384" }],
  ["ecdsa-sha2-nistp521", { name: "nistp521", crv: "P-521", size: 66, hash: "sha512" }],
]);

/** RSA signature types and their hashes (RFC 8332). "ssh-rsa" (SHA-1) is refused separately. */
const RSA_SIGNATURE_HASHES = new Map([
  ["rsa-sha2-256", "sha256"],
  ["rsa-sha2-512", "sha512"],
]);

type ParsedKey =
  | { kind: "ed25519"; type: string; jwk: JsonWebKey }
  | { kind: "ecdsa"; type: string; curve: Curve; jwk: JsonWebKey }
  | { kind: "rsa"; type: string; bits: number; modulusBytes: number; jwk: JsonWebKey };

/** Thrown for any structural fault while parsing; the exported functions never let it out. */
class Malformed extends Error {}

/** Reads SSH wire-format fields, checking every length against what is left. */
class Reader {
  private offset = 0;

  constructor(private readonly bytes: Buffer) {}

  take(length: number): Buffer {
    if (length > this.bytes.length - this.offset) throw new Malformed();
    const out = this.bytes.subarray(this.offset, this.offset + length);
    this.offset += length;
    return out;
  }

  uint32(): number {
    return this.take(4).readUInt32BE(0);
  }

  string(): Buffer {
    return this.take(this.uint32());
  }

  /** An algorithm or curve name: 1–64 printable ASCII characters. */
  name(): string {
    const bytes = this.string();
    if (bytes.length === 0 || bytes.length > 64 || !bytes.every((c) => c > 0x20 && c < 0x7f)) throw new Malformed();
    return bytes.toString("latin1");
  }

  /** A non-negative mpint, returned without leading zero bytes. */
  mpint(): Buffer {
    const bytes = this.string();
    if (bytes.length > 0 && (bytes[0] & 0x80) !== 0) throw new Malformed();
    let start = 0;
    while (start < bytes.length && bytes[start] === 0) start++;
    return bytes.subarray(start);
  }

  end(): void {
    if (this.offset !== this.bytes.length) throw new Malformed();
  }
}

/**
 * Checks an armored SSH signature of `message` (a string is taken as UTF-8) made in `namespace`. Never throws.
 * - malformed: not SSHSIG armor, bad base64, over 16 KB, a length out of bounds, trailing bytes, version not 1,
 *   reserved not empty, a broken key or signature encoding, an EC point off its curve, or bad arguments.
 * - unsupported_key_type: security keys (sk-…), ssh-dss, certificates, anything not in protocol section 2.1.
 * - weak_key: an RSA key under 2048 bits.
 * - unsupported_hash: a message hash other than sha256 or sha512, or an RSA signature of type ssh-rsa (SHA-1).
 * - wrong_namespace: signed for another namespace.
 * - bad_signature: the signature does not match the key and message, or its type does not match the key.
 */
export function verifySshSignature(armored: string, message: Uint8Array | string, namespace: string): SshSigResult {
  try {
    if (typeof namespace !== "string" || (typeof message !== "string" && !ArrayBuffer.isView(message))) {
      return fail("malformed");
    }
    const blob = dearmor(armored);
    if (!blob) return fail("malformed");
    const sig = parseSignatureBlob(blob);
    const key = parseKey(sig.publicKey);
    if (!key) return fail("unsupported_key_type");
    const publicKey = createPublicKey({ key: key.jwk, format: "jwk" }); // Throws for a point off the curve.
    const inner = new Reader(sig.signature);
    const signatureType = inner.name();
    const signature = inner.string();
    inner.end();

    if (key.kind === "rsa" && key.bits < MIN_RSA_BITS) return fail("weak_key");
    if (!HASH_ALGORITHMS.has(sig.hashAlgorithm)) return fail("unsupported_hash");
    if (!sig.namespace.equals(Buffer.from(namespace, "utf8"))) return fail("wrong_namespace");

    const bytes = typeof message === "string" ? Buffer.from(message, "utf8") : message;
    const signed = Buffer.concat([
      MAGIC,
      sshString(sig.namespace),
      sshString(Buffer.alloc(0)),
      sshString(Buffer.from(sig.hashAlgorithm, "latin1")),
      sshString(createHash(sig.hashAlgorithm).update(bytes).digest()),
    ]);
    const failure = checkSignature(key, publicKey, signatureType, signature, signed);
    if (failure) return fail(failure);
    return {
      ok: true,
      keyType: key.type,
      publicKey: sig.publicKey.toString("base64"),
      fingerprint: fingerprintOf(sig.publicKey),
    };
  } catch {
    return fail("malformed");
  }
}

/**
 * The keys in an authorized_keys-style text such as github.com/<handle>.keys: one "type base64 [comment]"
 * per line. Blank lines, comments and lines that are not a well-formed key of their stated type are skipped.
 * Types this file cannot verify (sk-…, ssh-dss) are kept; verifySshSignature refuses them.
 */
export function parseAuthorizedKeys(text: string): { type: string; key: string }[] {
  const keys: { type: string; key: string }[] = [];
  if (typeof text !== "string") return keys;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#") || line.length > MAX_KEY_LINE) continue;
    const [type, key] = line.split(/\s+/, 2);
    if (type && key && isKeyBlob(key, type)) keys.push({ type, key });
  }
  return keys;
}

/** "SHA256:…" for a base64 key blob, as `ssh-keygen -l -E sha256` prints it. Throws if it is not base64. */
export function fingerprint(base64Blob: string): string {
  const blob = typeof base64Blob === "string" ? decodeBase64(base64Blob) : null;
  if (!blob || blob.length === 0) throw new TypeError("fingerprint: not a base64 key blob");
  return fingerprintOf(blob);
}

/** SHA-256 (lowercase hex) of the decoded signature blob, or null when the armored text is malformed. */
export function sigDigest(armored: string): string | null {
  try {
    const blob = dearmor(armored);
    if (!blob) return null;
    parseSignatureBlob(blob);
    return createHash("sha256").update(blob).digest("hex");
  } catch {
    return null;
  }
}

function fail(reason: Reason): SshSigResult {
  return { ok: false, reason };
}

/** The bytes inside the armor, or null. Tolerates CRLF, any line wrapping and surrounding whitespace. */
function dearmor(armored: unknown): Buffer | null {
  if (typeof armored !== "string" || armored.length > MAX_ARMOR_LENGTH) return null;
  const text = armored.trim();
  if (!text.startsWith(BEGIN) || !text.endsWith(END)) return null;
  const body = text.slice(BEGIN.length, text.length - END.length);
  if (!/^\r?\n/.test(body) || !body.endsWith("\n")) return null;
  const blob = decodeBase64(body.replace(/[\t\n\r ]/g, ""));
  return blob && blob.length > 0 ? blob : null;
}

/** Strict base64: the alphabet, correct padding, and nothing a re-encode would change. */
function decodeBase64(text: string): Buffer | null {
  if (text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null;
  const bytes = Buffer.from(text, "base64");
  return bytes.toString("base64") === text ? bytes : null;
}

function parseSignatureBlob(blob: Buffer): {
  publicKey: Buffer;
  namespace: Buffer;
  hashAlgorithm: string;
  signature: Buffer;
} {
  const r = new Reader(blob);
  if (!r.take(MAGIC.length).equals(MAGIC) || r.uint32() !== VERSION) throw new Malformed();
  const publicKey = r.string();
  const namespace = r.string();
  const reserved = r.string();
  const hashAlgorithm = r.string().toString("latin1");
  const signature = r.string();
  r.end();
  // PROTOCOL.sshsig leaves "reserved" for later use; ssh-keygen writes it empty and signs it empty.
  if (reserved.length !== 0) throw new Malformed();
  return { publicKey, namespace, hashAlgorithm, signature };
}

/** The key in a key blob; null for a type this file does not accept. Throws Malformed for a broken key. */
function parseKey(blob: Buffer): ParsedKey | null {
  const r = new Reader(blob);
  const type = r.name();
  if (type === "ssh-ed25519") {
    const point = r.string();
    r.end();
    if (point.length !== ED25519_KEY_BYTES) throw new Malformed();
    return { kind: "ed25519", type, jwk: { kty: "OKP", crv: "Ed25519", x: point.toString("base64url") } };
  }
  const curve = CURVES.get(type);
  if (curve) {
    const name = r.name();
    const point = r.string();
    r.end();
    // Uncompressed point: 0x04, then x and y at the full coordinate size.
    if (name !== curve.name || point.length !== 1 + 2 * curve.size || point[0] !== 0x04) throw new Malformed();
    const x = point.subarray(1, 1 + curve.size).toString("base64url");
    const y = point.subarray(1 + curve.size).toString("base64url");
    return { kind: "ecdsa", type, curve, jwk: { kty: "EC", crv: curve.crv, x, y } };
  }
  if (type === "ssh-rsa") {
    const e = r.mpint();
    const n = r.mpint();
    r.end();
    const bits = bitLength(n);
    // n odd and at most 16384 bits; e odd, at least 3 and below n.
    if (bits === 0 || bits > MAX_RSA_BITS || (n[n.length - 1] & 1) === 0) throw new Malformed();
    if (bitLength(e) < 2 || (e[e.length - 1] & 1) === 0 || !lessThan(e, n)) throw new Malformed();
    const jwk = { kty: "RSA", n: n.toString("base64url"), e: e.toString("base64url") };
    return { kind: "rsa", type, bits, modulusBytes: n.length, jwk };
  }
  return null;
}

/** Null when the signature checks out, else why not. Throws Malformed for a broken ECDSA signature. */
function checkSignature(
  key: ParsedKey,
  publicKey: KeyObject,
  signatureType: string,
  signature: Buffer,
  signed: Buffer,
): Reason | null {
  switch (key.kind) {
    case "ed25519": {
      if (signatureType !== key.type) return "bad_signature";
      if (signature.length !== ED25519_SIG_BYTES) throw new Malformed();
      return verifies(() => verify(null, signed, publicKey, signature));
    }
    case "ecdsa": {
      if (signatureType !== key.type) return "bad_signature";
      const r = new Reader(signature);
      const sigR = r.mpint();
      const sigS = r.mpint();
      r.end();
      const size = key.curve.size;
      if (sigR.length > size || sigS.length > size) return "bad_signature";
      const p1363 = Buffer.concat([leftPad(sigR, size), leftPad(sigS, size)]);
      return verifies(() => verify(key.curve.hash, signed, { key: publicKey, dsaEncoding: "ieee-p1363" }, p1363));
    }
    case "rsa": {
      if (signatureType === "ssh-rsa") return "unsupported_hash";
      const hash = RSA_SIGNATURE_HASHES.get(signatureType);
      if (!hash || signature.length > key.modulusBytes) return "bad_signature";
      // OpenSSH accepts a signature shorter than the modulus and pads it; OpenSSL wants the full length.
      const padded = leftPad(signature, key.modulusBytes);
      return verifies(() => verify(hash, signed, { key: publicKey, padding: constants.RSA_PKCS1_PADDING }, padded));
    }
  }
}

function verifies(check: () => boolean): Reason | null {
  try {
    return check() ? null : "bad_signature";
  } catch {
    return "bad_signature";
  }
}

function isKeyBlob(base64: string, type: string): boolean {
  try {
    const blob = decodeBase64(base64);
    if (!blob || blob.length === 0 || new Reader(blob).name() !== type) return false;
    parseKey(blob); // Throws for a broken key of a type this file verifies.
    return true;
  } catch {
    return false;
  }
}

function fingerprintOf(blob: Buffer): string {
  return `SHA256:${createHash("sha256").update(blob).digest("base64").replace(/=+$/, "")}`;
}

function sshString(bytes: Uint8Array): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(bytes.length, 0);
  return Buffer.concat([length, bytes]);
}

/** Bits in an unsigned big-endian integer without leading zero bytes. */
function bitLength(n: Buffer): number {
  return n.length === 0 ? 0 : (n.length - 1) * 8 + (32 - Math.clz32(n[0]));
}

/** a < b for unsigned big-endian integers without leading zero bytes. */
function lessThan(a: Buffer, b: Buffer): boolean {
  return a.length !== b.length ? a.length < b.length : Buffer.compare(a, b) < 0;
}

function leftPad(bytes: Buffer, size: number): Buffer {
  return bytes.length >= size ? bytes : Buffer.concat([Buffer.alloc(size - bytes.length), bytes]);
}
