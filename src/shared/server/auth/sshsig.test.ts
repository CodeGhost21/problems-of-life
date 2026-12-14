import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SUBMIT_NAMESPACE, fingerprint, parseAuthorizedKeys, sigDigest, verifySshSignature } from "./sshsig";

// The fixtures were made once with OpenSSH 10.3; only public keys were kept.
//   ssh-keygen -t ed25519 | -t ecdsa -b 256/384/521 | -t rsa -b 1024/2048/4096  -N '' -C fixture-<name> -f <name>
//   ssh-keygen -Y sign -f <name> -n problems-of-life-submit < message.txt > <name>.sig        (hash sha512)
//   ssh-keygen -Y sign -f ed25519 -n problems-of-life-submit -O hashalg=sha256 < message.txt > ed25519-sha256.sig
//   ssh-keygen -Y sign -f ed25519 -n git < message.txt > ed25519-namespace-git.sig
//   ssh-keygen -l -E sha256 -f <name>.pub                                  -> fingerprints.txt
//   sed '1d;$d' <file>.sig | tr -d '\n' | base64 -d | shasum -a 256        -> sigdigests.txt
// ssh-keygen always signs RSA with rsa-sha2-512, so rsa2048-rsa-sha2-256.sig was built with node:crypto from the
// rsa2048 private key (made with -m PEM so node could read it); ecdsa256-short-scalar.sig (an r or s of 31 bytes or
// fewer) likewise from ecdsa256, and sk-ed25519.pub is a well-formed security-key public key. Every .sig passed
// `ssh-keygen -Y verify` against its own .pub before the private keys were deleted. github-keys.txt is a .keys body
// with blank and junk lines.

const FIXTURES = new URL("./__fixtures__/", import.meta.url);
const text = (name: string) => readFileSync(new URL(name, FIXTURES), "utf8");
const bytes = (name: string) => readFileSync(new URL(name, FIXTURES));

const message = bytes("message.txt");
const messageText = text("message.txt");

function pub(name: string): { type: string; key: string } {
  const [type, key] = text(`${name}.pub`).trim().split(" ");
  return { type, key };
}
function pubBlob(name: string): Buffer {
  return Buffer.from(pub(name).key, "base64");
}

/** file -> second field of `ssh-keygen -l -E sha256` ("SHA256:…"). */
const FINGERPRINTS = new Map(
  text("fingerprints.txt")
    .trim()
    .split("\n")
    .map((line) => {
      const [file, , fp] = line.split(" ");
      return [file, fp] as const;
    }),
);

/** file -> sha256 of the base64-decoded signature, from the shell. */
const DIGESTS = new Map(
  text("sigdigests.txt")
    .trim()
    .split("\n")
    .map((line) => {
      const [file, digest] = line.split(" ");
      return [file, digest] as const;
    }),
);

const KEY_TYPES: Record<string, string> = {
  ed25519: "ssh-ed25519",
  ecdsa256: "ecdsa-sha2-nistp256",
  ecdsa384: "ecdsa-sha2-nistp384",
  ecdsa521: "ecdsa-sha2-nistp521",
  rsa1024: "ssh-rsa",
  rsa2048: "ssh-rsa",
  rsa4096: "ssh-rsa",
};

/** [signature file, key it was made with] for every signature that must verify. */
const VALID: [string, string][] = [
  ["ed25519.sig", "ed25519"],
  ["ed25519-sha256.sig", "ed25519"],
  ["ecdsa256.sig", "ecdsa256"],
  ["ecdsa256-short-scalar.sig", "ecdsa256"],
  ["ecdsa384.sig", "ecdsa384"],
  ["ecdsa521.sig", "ecdsa521"],
  ["rsa2048.sig", "rsa2048"],
  ["rsa2048-rsa-sha2-256.sig", "rsa2048"],
  ["rsa4096.sig", "rsa4096"],
];
const VALID_FILES = VALID.map(([file]) => file);

// SSH wire format, written apart from the code under test.
function u32(n: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function str(value: string | Buffer): Buffer {
  const b = typeof value === "string" ? Buffer.from(value, "utf8") : value;
  return Buffer.concat([u32(b.length), b]);
}
/** The consecutive strings in buf from offset to the end. */
function strings(buf: Buffer, offset = 0): Buffer[] {
  const out: Buffer[] = [];
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    out.push(buf.subarray(offset + 4, offset + 4 + length));
    offset += 4 + length;
  }
  return out;
}

const BEGIN = "-----BEGIN SSH SIGNATURE-----";
const END = "-----END SSH SIGNATURE-----";

function armor(blob: Buffer, width = 70, eol = "\n"): string {
  const b64 = blob.toString("base64");
  const lines = width > 0 ? (b64.match(new RegExp(`.{1,${width}}`, "g")) ?? []) : [b64];
  return [BEGIN, ...lines, END, ""].join(eol);
}
function decode(armored: string): Buffer {
  return Buffer.from(armored.trim().split("\n").slice(1, -1).join(""), "base64");
}

interface Sig {
  version: number;
  publicKey: Buffer;
  namespace: Buffer;
  reserved: Buffer;
  hashAlgorithm: Buffer;
  signature: Buffer;
}
function unpack(armored: string): Sig {
  const blob = decode(armored);
  expect(blob.subarray(0, 6).toString("latin1")).toBe("SSHSIG");
  const fields = strings(blob, 10);
  expect(fields).toHaveLength(5);
  const [publicKey, namespace, reserved, hashAlgorithm, signature] = fields;
  return { version: blob.readUInt32BE(6), publicKey, namespace, reserved, hashAlgorithm, signature };
}
function pack(sig: Sig, trailing: Buffer = Buffer.alloc(0)): string {
  return armor(
    Buffer.concat([
      Buffer.from("SSHSIG", "latin1"),
      u32(sig.version),
      str(sig.publicKey),
      str(sig.namespace),
      str(sig.reserved),
      str(sig.hashAlgorithm),
      str(sig.signature),
      trailing,
    ]),
  );
}
/** A fixture signature with some fields replaced. */
function edit(file: string, change: (sig: Sig) => Partial<Sig>, trailing?: Buffer): string {
  const sig = unpack(text(file));
  return pack({ ...sig, ...change(sig) }, trailing);
}
/** A key blob or signature blob with its leading type name replaced. */
function retype(blob: Buffer, type: string): Buffer {
  const [, ...rest] = strings(blob);
  return Buffer.concat([str(type), ...rest.map((field) => str(field))]);
}
function flipLastByte(buf: Buffer): Buffer {
  const copy = Buffer.from(buf);
  copy[copy.length - 1] ^= 0x01;
  return copy;
}

const verify = (armored: string, msg: Uint8Array | string = message, ns = SUBMIT_NAMESPACE) =>
  verifySshSignature(armored, msg, ns);
const reason = (armored: string, msg: Uint8Array | string = message, ns = SUBMIT_NAMESPACE) => {
  const result = verify(armored, msg, ns);
  return result.ok ? "ok" : result.reason;
};

/** Deterministic pseudo-random numbers (mulberry32) for the mutated-signature test. */
function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("fixtures", () => {
  it("are what the tests take them for", () => {
    expect(SUBMIT_NAMESPACE).toBe("problems-of-life-submit");
    expect(messageText).toContain("café");
    expect(unpack(text("ed25519.sig")).hashAlgorithm.toString()).toBe("sha512");
    expect(unpack(text("ed25519-sha256.sig")).hashAlgorithm.toString()).toBe("sha256");
    expect(unpack(text("ed25519-namespace-git.sig")).namespace.toString()).toBe("git");
    expect(strings(unpack(text("rsa2048.sig")).signature)[0].toString()).toBe("rsa-sha2-512");
    expect(strings(unpack(text("rsa2048-rsa-sha2-256.sig")).signature)[0].toString()).toBe("rsa-sha2-256");
    const [, scalars] = strings(unpack(text("ecdsa256-short-scalar.sig")).signature);
    expect(Math.min(...strings(scalars).map((mpint) => mpint.length))).toBeLessThan(32);
    for (const name of Object.keys(KEY_TYPES)) expect(pub(name).type).toBe(KEY_TYPES[name]);
  });
});

describe("verifySshSignature", () => {
  it.each(VALID)("accepts %s with the key, type and fingerprint of %s.pub", (file, keyName) => {
    const { type, key } = pub(keyName);
    const expected = {
      ok: true,
      keyType: KEY_TYPES[keyName],
      publicKey: key,
      fingerprint: FINGERPRINTS.get(`${keyName}.pub`),
    };
    expect(type).toBe(KEY_TYPES[keyName]);
    expect(expected.fingerprint).toMatch(/^SHA256:[A-Za-z0-9+/]{43}$/);
    expect(verify(text(file), message)).toEqual(expected);
    expect(verify(text(file), messageText)).toEqual(expected);
    expect(verify(text(file), new Uint8Array(message))).toEqual(expected);
  });

  it("reads a message that is a view into a larger buffer", () => {
    const backing = Buffer.concat([Buffer.from("xyz"), message, Buffer.from("!")]);
    const view = new Uint8Array(backing.buffer, backing.byteOffset + 3, message.length);
    expect(reason(text("ed25519.sig"), view)).toBe("ok");
    expect(reason(text("rsa4096.sig"), backing.subarray(3, 3 + message.length))).toBe("ok");
  });

  it("takes a string message as UTF-8", () => {
    expect(reason(text("ed25519.sig"), messageText)).toBe("ok");
    expect(reason(text("ed25519.sig"), message.toString("latin1"))).toBe("bad_signature");
  });

  it("accepts CRLF, other line widths and surrounding whitespace", () => {
    for (const file of VALID_FILES) {
      const blob = decode(text(file));
      expect(reason(armor(blob, 70, "\r\n"))).toBe("ok");
      expect(reason(armor(blob, 0))).toBe("ok");
      expect(reason(armor(blob, 64))).toBe("ok");
      expect(reason(`\n  ${armor(blob).trim()}  \n\n`)).toBe("ok");
    }
  });

  it("refuses another namespace", () => {
    expect(reason(text("ed25519-namespace-git.sig"))).toBe("wrong_namespace");
    expect(reason(text("ed25519-namespace-git.sig"), message, "git")).toBe("ok");
    expect(reason(text("ed25519.sig"), message, "git")).toBe("wrong_namespace");
    expect(reason(text("ed25519.sig"), message, `${SUBMIT_NAMESPACE} `)).toBe("wrong_namespace");
    expect(reason(text("ed25519.sig"), message, "Problems-of-life-submit")).toBe("wrong_namespace");
    expect(reason(text("ed25519.sig"), message, "")).toBe("wrong_namespace");
  });

  it.each(VALID_FILES)("refuses %s over a changed message", (file) => {
    const changed = Buffer.from(message);
    changed[changed.length - 2] ^= 0x01;
    expect(reason(text(file), changed)).toBe("bad_signature");
    expect(reason(text(file), `${messageText}\n`)).toBe("bad_signature");
    expect(reason(text(file), messageText.trimEnd())).toBe("bad_signature");
    expect(reason(text(file), "")).toBe("bad_signature");
  });

  it.each(VALID_FILES)("refuses %s with one signature byte changed", (file) => {
    expect(reason(edit(file, (sig) => ({ signature: flipLastByte(sig.signature) })))).toBe("bad_signature");
  });

  it("refuses a signature presented with another key of the same type", () => {
    expect(reason(edit("rsa2048.sig", () => ({ publicKey: pubBlob("rsa4096") })))).toBe("bad_signature");
    // sk-ed25519.pub holds a real Ed25519 point; offer it as a plain ssh-ed25519 key.
    const [, point] = strings(pubBlob("sk-ed25519"));
    const otherEd25519 = Buffer.concat([str("ssh-ed25519"), str(point)]);
    expect(reason(edit("ed25519.sig", () => ({ publicKey: otherEd25519 })))).toBe("bad_signature");
  });

  it("accepts an RSA signature shorter than the modulus, as OpenSSH does, and refuses a longer one", () => {
    // ssh-keygen always writes the full length; other signers may drop a leading zero byte.
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const { n, e } = publicKey.export({ format: "jwk" });
    if (!n || !e) throw new Error("no RSA JWK");
    const mpint = (b64url: string) => {
      const b = Buffer.from(b64url, "base64url");
      return b[0] & 0x80 ? Buffer.concat([Buffer.from([0]), b]) : b;
    };
    const keyBlob = Buffer.concat([str("ssh-rsa"), str(mpint(e)), str(mpint(n))]);
    const withSignature = (signature: Buffer) =>
      pack({
        version: 1,
        publicKey: keyBlob,
        namespace: Buffer.from(SUBMIT_NAMESPACE),
        reserved: Buffer.alloc(0),
        hashAlgorithm: Buffer.from("sha512"),
        signature: Buffer.concat([str("rsa-sha2-512"), str(signature)]),
      });
    for (let i = 0; i < 5000; i++) {
      const msg = `message ${i}\n`;
      const digest = createHash("sha512").update(msg).digest();
      const signed = Buffer.concat([Buffer.from("SSHSIG"), str(SUBMIT_NAMESPACE), str(""), str("sha512"), str(digest)]);
      const signature = sign("sha512", signed, privateKey);
      if (signature[0] !== 0) continue;
      expect(reason(withSignature(signature), msg)).toBe("ok");
      expect(reason(withSignature(signature.subarray(1)), msg)).toBe("ok");
      expect(reason(withSignature(Buffer.concat([Buffer.from([0]), signature])), msg)).toBe("bad_signature");
      return;
    }
    throw new Error("no signature with a leading zero byte in 5000 tries");
  });

  it("refuses RSA signatures of type ssh-rsa (SHA-1)", () => {
    for (const file of ["rsa2048.sig", "rsa2048-rsa-sha2-256.sig", "rsa4096.sig"]) {
      expect(reason(edit(file, (sig) => ({ signature: retype(sig.signature, "ssh-rsa") })))).toBe("unsupported_hash");
    }
  });

  it("refuses a signature type that does not match the key", () => {
    const cases: [string, string][] = [
      ["rsa2048.sig", "rsa-sha2-256"],
      ["rsa2048-rsa-sha2-256.sig", "rsa-sha2-512"],
      ["rsa2048.sig", "rsa-sha2-384"],
      ["rsa2048.sig", "ssh-ed25519"],
      ["ed25519.sig", "ecdsa-sha2-nistp256"],
      ["ed25519.sig", "sk-ssh-ed25519@openssh.com"],
      ["ecdsa384.sig", "ecdsa-sha2-nistp256"],
      ["ecdsa256.sig", "ecdsa-sha2-nistp521"],
    ];
    for (const [file, type] of cases) {
      expect(reason(edit(file, (sig) => ({ signature: retype(sig.signature, type) })))).toBe("bad_signature");
    }
  });

  it("refuses security keys, DSA and certificates as unsupported_key_type", () => {
    const cases: [string, string][] = [
      ["ed25519.sig", "sk-ssh-ed25519@openssh.com"],
      ["ecdsa256.sig", "sk-ecdsa-sha2-nistp256@openssh.com"],
      ["ed25519.sig", "ssh-dss"],
      ["ed25519.sig", "ssh-ed25519-cert-v01@openssh.com"],
      ["rsa2048.sig", "rsa-sha2-512"],
    ];
    for (const [file, type] of cases) {
      expect(reason(edit(file, (sig) => ({ publicKey: retype(sig.publicKey, type) })))).toBe("unsupported_key_type");
    }
  });

  it("refuses RSA keys under 2048 bits as weak_key", () => {
    expect(reason(text("rsa1024.sig"))).toBe("weak_key");
  });

  it("refuses hash algorithms other than sha256 and sha512", () => {
    for (const hash of ["sha1", "sha384", "SHA512", "sha512 ", ""]) {
      expect(reason(edit("ed25519.sig", () => ({ hashAlgorithm: Buffer.from(hash) })))).toBe("unsupported_hash");
    }
  });

  it("refuses broken structure as malformed", () => {
    const cases: string[] = [
      edit("ed25519.sig", () => ({ version: 2 })),
      edit("ed25519.sig", () => ({ version: 0 })),
      edit("ed25519.sig", () => ({ reserved: Buffer.from("x") })),
      edit("ed25519.sig", () => ({}), Buffer.from([0])), // trailing byte after the signature field
      edit("ed25519.sig", (sig) => ({ publicKey: Buffer.concat([sig.publicKey, Buffer.from([0])]) })),
      edit("ed25519.sig", (sig) => ({ signature: Buffer.concat([sig.signature, str("")]) })),
      edit("ed25519.sig", (sig) => ({ signature: sig.signature.subarray(0, sig.signature.length - 1) })),
      edit("ed25519.sig", (sig) => ({ publicKey: sig.publicKey.subarray(0, sig.publicKey.length - 1) })),
      edit("ed25519.sig", () => ({ publicKey: Buffer.alloc(0) })),
      edit("ed25519.sig", () => ({ signature: Buffer.alloc(0) })),
      edit("ed25519.sig", (sig) => ({ publicKey: retype(sig.publicKey, "ecdsa-sha2-nistp256") })),
      edit("ed25519.sig", (sig) => ({ publicKey: retype(sig.publicKey, "ssh\0ed25519") })),
      edit("ed25519.sig", (sig) => ({ signature: retype(sig.signature, "") })),
      // A 63-byte Ed25519 signature.
      edit("ed25519.sig", (sig) => {
        const [type, data] = strings(sig.signature);
        return { signature: Buffer.concat([str(type), str(data.subarray(1))]) };
      }),
      // ECDSA: compressed point, wrong curve name, point off the curve, trailing data after s.
      edit("ecdsa256.sig", (sig) => {
        const [type, curve, point] = strings(sig.publicKey);
        const compressed = Buffer.concat([Buffer.from([2]), point.subarray(1, 33)]);
        return { publicKey: Buffer.concat([str(type), str(curve), str(compressed)]) };
      }),
      edit("ecdsa256.sig", (sig) => {
        const [type, , point] = strings(sig.publicKey);
        return { publicKey: Buffer.concat([str(type), str("nistp384"), str(point)]) };
      }),
      edit("ecdsa256.sig", (sig) => {
        const [type, curve, point] = strings(sig.publicKey);
        const wrongPrefix = Buffer.from(point);
        wrongPrefix[0] = 0x05;
        return { publicKey: Buffer.concat([str(type), str(curve), str(wrongPrefix)]) };
      }),
      edit("ecdsa256.sig", (sig) => {
        const [type, curve, point] = strings(sig.publicKey);
        return { publicKey: Buffer.concat([str(type), str(curve), str(flipLastByte(point))]) };
      }),
      edit("ecdsa256.sig", (sig) => {
        const [type, scalars] = strings(sig.signature);
        return { signature: Buffer.concat([str(type), str(Buffer.concat([scalars, Buffer.from([0])]))]) };
      }),
      // RSA: a negative modulus (leading zero byte dropped), an even modulus, an even exponent, e equal to n,
      // and a modulus of 16385 bits.
      edit("rsa2048.sig", (sig) => {
        const [type, e, n] = strings(sig.publicKey);
        return { publicKey: Buffer.concat([str(type), str(e), str(n.subarray(1))]) };
      }),
      edit("rsa2048.sig", (sig) => {
        const [type, e, n] = strings(sig.publicKey);
        return { publicKey: Buffer.concat([str(type), str(e), str(flipLastByte(n))]) };
      }),
      edit("rsa2048.sig", (sig) => {
        const [type, , n] = strings(sig.publicKey);
        return { publicKey: Buffer.concat([str(type), str(Buffer.from([0x01, 0x00, 0x00])), str(n)]) };
      }),
      edit("rsa2048.sig", (sig) => {
        const [type, , n] = strings(sig.publicKey);
        return { publicKey: Buffer.concat([str(type), str(n), str(n)]) };
      }),
      edit("rsa2048.sig", (sig) => {
        const [type, e] = strings(sig.publicKey);
        const huge = Buffer.alloc(2049, 0xff);
        huge[0] = 0x01;
        return { publicKey: Buffer.concat([str(type), str(e), str(huge)]) };
      }),
    ];
    for (const armored of cases) expect(reason(armored)).toBe("malformed");
  });

  it("refuses bad armor as malformed", () => {
    const good = text("ed25519.sig");
    const blob = decode(good);
    const cases: unknown[] = [
      "",
      "   \n",
      "garbage",
      `${BEGIN}\n${END}\n`,
      `${BEGIN}${END}`,
      good.slice(0, good.length / 2),
      good.replace(END, ""),
      good.replace(`${BEGIN}\n`, ""),
      `${good}trailing garbage\n`,
      `garbage before\n${good}`,
      `${good}${good}`,
      good.replace(BEGIN, "-----BEGIN SSH SIGNATURE----- "),
      good.replace(BEGIN, "-----BEGIN PGP SIGNATURE-----"),
      good.replace("U1NIU0lH", "U1NI*0lH"), // a character outside base64
      `${BEGIN}\n${blob.toString("base64").replace(/=+$/, "")}\n${END}\n`, // padding left off
      armor(Buffer.from("SSHSIG", "latin1")),
      `${BEGIN}\n${"AAAA\n".repeat(3300)}${END}\n`, // over 16 KB
      `${good}${" ".repeat(16 * 1024)}`, // a good signature padded past 16 KB
      null,
      undefined,
      42,
      {},
      Buffer.from(good),
    ];
    for (const armored of cases) {
      expect(reason(armored as string)).toBe("malformed");
      expect(sigDigest(armored as string)).toBeNull();
    }
  });

  it("refuses base64 with non-zero padding bits", () => {
    // An Ed25519 signature blob is 193 bytes, so its base64 ends in "==" and the last letter carries 4 spare bits.
    const b64 = decode(text("ed25519.sig")).toString("base64");
    const last = /([A-Za-z0-9+/])(=+)$/.exec(b64);
    if (!last) throw new Error("expected padding");
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const tweaked = `${b64.slice(0, last.index)}${alphabet[alphabet.indexOf(last[1]) ^ 1]}${last[2]}`;
    expect(Buffer.from(tweaked, "base64")).toEqual(Buffer.from(b64, "base64")); // same bytes to a lax decoder
    expect(reason(`${BEGIN}\n${b64}\n${END}\n`)).toBe("ok");
    expect(reason(`${BEGIN}\n${tweaked}\n${END}\n`)).toBe("malformed");
  });

  it("refuses bad arguments without throwing", () => {
    expect(reason(text("ed25519.sig"), 42 as unknown as string)).toBe("malformed");
    expect(reason(text("ed25519.sig"), null as unknown as string)).toBe("malformed");
    expect(verifySshSignature(text("ed25519.sig"), message, undefined as unknown as string)).toEqual({
      ok: false,
      reason: "malformed",
    });
  });

  it("never throws or accepts a truncated or mutated signature", () => {
    for (const file of ["ed25519.sig", "ecdsa521.sig", "rsa2048.sig"]) {
      const blob = decode(text(file));
      for (let length = 0; length < blob.length; length++) {
        expect(reason(armor(blob.subarray(0, length)))).not.toBe("ok");
      }
      const next = random(blob.length);
      for (let round = 0; round < 400; round++) {
        const mutated = Buffer.from(blob);
        const changes = 1 + Math.floor(next() * 3);
        for (let i = 0; i < changes; i++) mutated[Math.floor(next() * mutated.length)] ^= 1 + Math.floor(next() * 255);
        if (mutated.equals(blob)) continue;
        expect(() => verify(armor(mutated))).not.toThrow();
        expect(reason(armor(mutated))).not.toBe("ok");
      }
    }
  });
});

describe("parseAuthorizedKeys", () => {
  const expected = [pub("ed25519"), pub("rsa4096"), pub("ecdsa256"), pub("sk-ed25519"), pub("ecdsa521")];

  it("reads a github.com/<handle>.keys body and skips blank and junk lines", () => {
    expect(parseAuthorizedKeys(text("github-keys.txt"))).toEqual(expected);
  });

  it("reads CRLF lines, comments and indentation", () => {
    const body = text("github-keys.txt").replace(/\n/g, "\r\n");
    expect(parseAuthorizedKeys(body)).toEqual(expected);
    expect(parseAuthorizedKeys(`# keys\n\t${pub("ed25519").type}   ${pub("ed25519").key}  me@laptop \n`)).toEqual([
      pub("ed25519"),
    ]);
  });

  it("skips keys whose blob is cut short, re-labelled or not canonical base64", () => {
    const rsa = pub("rsa2048");
    const ecdsa = pub("ecdsa256");
    const lines = [
      `${rsa.type} ${rsa.key.slice(0, -8)}`,
      `ssh-ed25519 ${rsa.key}`,
      `${ecdsa.type} ${ecdsa.key.replace(/=$/, "")}`,
      `${ecdsa.type} ${ecdsa.key}=`,
      `${ecdsa.type}`,
      `${ecdsa.key}`,
      `<!DOCTYPE html>`,
    ];
    expect(parseAuthorizedKeys(lines.join("\n"))).toEqual([]);
  });

  it("returns nothing for empty or non-text input", () => {
    expect(parseAuthorizedKeys("")).toEqual([]);
    expect(parseAuthorizedKeys("\n\n")).toEqual([]);
    expect(parseAuthorizedKeys(undefined as unknown as string)).toEqual([]);
  });

  it("matches what verifySshSignature returns for the signing key", () => {
    const listed = parseAuthorizedKeys(text("github-keys.txt")).map((k) => `${k.type} ${k.key}`);
    for (const file of ["ed25519.sig", "ecdsa256.sig", "rsa4096.sig", "ecdsa521.sig"]) {
      const result = verify(text(file));
      if (!result.ok) throw new Error(`${file}: ${result.reason}`);
      expect(listed).toContain(`${result.keyType} ${result.publicKey}`);
    }
    const rsa2048 = verify(text("rsa2048.sig"));
    expect(rsa2048.ok && listed.includes(`${rsa2048.keyType} ${rsa2048.publicKey}`)).toBe(false);
  });
});

describe("fingerprint", () => {
  it.each([...Object.keys(KEY_TYPES), "sk-ed25519"])("matches ssh-keygen -l for %s.pub", (name) => {
    expect(fingerprint(pub(name).key)).toBe(FINGERPRINTS.get(`${name}.pub`));
  });

  it("throws for text that is not base64", () => {
    expect(() => fingerprint("not base64!")).toThrow(TypeError);
    expect(() => fingerprint("")).toThrow(TypeError);
  });
});

describe("sigDigest", () => {
  it.each([...DIGESTS.keys()])("matches the shell's sha256 of %s", (file) => {
    expect(sigDigest(text(file))).toBe(DIGESTS.get(file));
    expect(sigDigest(text(file))).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is the same for any wrapping of the same signature", () => {
    const blob = decode(text("rsa4096.sig"));
    const digest = DIGESTS.get("rsa4096.sig");
    expect(sigDigest(armor(blob, 70, "\r\n"))).toBe(digest);
    expect(sigDigest(armor(blob, 0))).toBe(digest);
    expect(sigDigest(`  ${armor(blob, 76).trim()}\n\n`)).toBe(digest);
  });

  it("differs between signatures", () => {
    expect(new Set([...DIGESTS.values()]).size).toBe(DIGESTS.size);
    expect(sigDigest(text("ed25519.sig"))).not.toBe(sigDigest(text("ed25519-sha256.sig")));
  });

  it("is null for structure that does not parse", () => {
    expect(sigDigest(edit("ed25519.sig", () => ({ version: 2 })))).toBeNull();
    expect(sigDigest(edit("ed25519.sig", () => ({}), Buffer.from([0])))).toBeNull();
    expect(sigDigest(armor(decode(text("ed25519.sig")).subarray(0, 40)))).toBeNull();
  });
});
