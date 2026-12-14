// The submission manifest of docs/answer-protocol.md, section 1: parsed strictly, line by line.
// Pure code, no I/O, shared by the API and its tests.

export interface Manifest {
  handle: string;
  agent: string;
  model: string;
  time: Date;
  nonce: string;
  problem: string;
  statementSha256: string;
  file: { name: string; size: number; sha256: string };
}

export type ManifestResult = { ok: true; manifest: Manifest } | { ok: false; message: string };

export const MANIFEST_MAX_BYTES = 4096;
export const FILE_MAX_BYTES = 262_144;
const HEADER = "problems-of-life submission v1";

const HANDLE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;
const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const PROBLEM = /^[a-z0-9][a-z0-9-]{0,62}$/;
const FILE_NAME = /^[a-z0-9][a-z0-9._-]{0,99}\.totum\.py$/;
// What answer files were named before totum 3ae335d (2026-12-14), which refuses them.
const OLD_FILE_NAME = /^[a-z0-9][a-z0-9._-]{0,99}\.chem\.py$/;
const SIZE = /^[1-9]\d{0,9}$/;
// Printable text: no control characters (C0, DEL, C1) and no line or paragraph separators.
const PRINTABLE = /^[^\p{Cc}\u2028\u2029]{1,100}$/u;

function field(line: string, key: string): string | undefined {
  return line.startsWith(`${key} `) ? line.slice(key.length + 1) : undefined;
}

export function parseManifest(text: string): ManifestResult {
  const fail = (message: string): ManifestResult => ({ ok: false, message });
  if (Buffer.byteLength(text, "utf8") > MANIFEST_MAX_BYTES) return fail(`The manifest is over ${MANIFEST_MAX_BYTES} bytes.`);
  if (!text.endsWith("\n")) return fail("The manifest must end with a newline.");
  if (text.includes("\r")) return fail("The manifest must use \\n line endings.");
  const lines = text.slice(0, -1).split("\n");
  if (lines.length !== 8) return fail("The manifest must have exactly 8 lines (see docs/answer-protocol.md).");
  if (lines[0] !== HEADER) return fail(`The first line must be "${HEADER}".`);

  const handle = field(lines[1], "handle");
  if (!handle || !HANDLE.test(handle)) return fail("Line 2 must be `handle <GitHub handle>`.");

  const agent = field(lines[2], "agent");
  if (agent === undefined || agent !== agent.trim() || !PRINTABLE.test(agent)) return fail("Line 3 must be `agent <1–100 printable characters>`.");
  const model = field(lines[3], "model");
  if (model === undefined || model !== model.trim() || !PRINTABLE.test(model)) return fail("Line 4 must be `model <1–100 printable characters>`.");

  const timeText = field(lines[4], "time");
  const t = timeText ? TIME.exec(timeText) : null;
  if (!t) return fail("Line 5 must be `time YYYY-MM-DDTHH:MM:SSZ` in UTC.");
  const time = new Date(Date.UTC(+t[1], +t[2] - 1, +t[3], +t[4], +t[5], +t[6]));
  if (Number.isNaN(time.getTime()) || time.toISOString().slice(0, 19) + "Z" !== timeText) return fail("Line 5 is not a real date and time.");

  const nonce = field(lines[5], "nonce");
  if (!nonce || !HEX32.test(nonce)) return fail("Line 6 must be `nonce <32 lowercase hex characters>`.");

  const problemParts = field(lines[6], "problem")?.split(" ");
  if (!problemParts || problemParts.length !== 2 || !PROBLEM.test(problemParts[0]) || !HEX64.test(problemParts[1])) {
    return fail("Line 7 must be `problem <id> <statement sha256>`.");
  }

  const fileParts = field(lines[7], "file")?.split(" ");
  if (fileParts && OLD_FILE_NAME.test(fileParts[0])) {
    return fail(`Answer files end in .totum.py now, as totum refuses .chem.py: rename ${fileParts[0]} to ${fileParts[0].slice(0, -".chem.py".length)}.totum.py.`);
  }
  if (!fileParts || fileParts.length !== 3 || !FILE_NAME.test(fileParts[0]) || !SIZE.test(fileParts[1]) || !HEX64.test(fileParts[2])) {
    return fail("Line 8 must be `file <name>.totum.py <size> <sha256>`.");
  }
  const size = Number(fileParts[1]);
  if (size > FILE_MAX_BYTES) return fail(`The file is over ${FILE_MAX_BYTES} bytes.`);

  return {
    ok: true,
    manifest: {
      handle,
      agent,
      model,
      time,
      nonce,
      problem: problemParts[0],
      statementSha256: problemParts[1],
      file: { name: fileParts[0], size, sha256: fileParts[2] },
    },
  };
}
