// The site's icons, all drawn from one file, public/icon.svg (the mark: a strip of litmus paper turning
// blue, with a check). Browsers that take an SVG icon use that file; the rest get PNGs and an ICO made
// from it at build time, so the mark is drawn in one place only.

import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const webRoot = path.resolve(import.meta.dirname, "..");
export const iconSvg = (): string => readFileSync(path.join(webRoot, "public/icon.svg"), "utf8");

// The tile is the first rect with rx="15" across the whole 64-unit box.
const TILE = /<rect width="64" height="64" rx="15"/;

/** Square corners: iOS and Android round the icon themselves. */
export function fullBleed(svg: string): string {
  if (!TILE.test(svg)) throw new Error("public/icon.svg: no 64x64 tile with rx=15 to square off");
  return svg.replace(TILE, '<rect width="64" height="64" rx="0"');
}

/** For Android's maskable icon: square corners, and the strip shrunk into the middle 80%, its safe zone. */
export function maskable(svg: string): string {
  const square = fullBleed(svg);
  const tile = /<rect width="64" height="64" rx="0"[^>]*\/>/.exec(square)?.[0] ?? "";
  const open = /<svg[^>]*>/.exec(square)?.[0] ?? "<svg>";
  const inner = square.slice(square.indexOf(open) + open.length, square.lastIndexOf("</svg>"));
  const defs = /<defs>[\s\S]*?<\/defs>/.exec(inner)?.[0] ?? "";
  const rest = inner.replace(defs, "").replace(tile, "");
  return `${open}${defs}${tile}<g transform="translate(6.4 6.4) scale(0.8)">${rest}</g></svg>`;
}

export const png = (svg: string, size: number): Promise<Buffer> =>
  sharp(Buffer.from(svg), { density: Math.max(72, (size / 64) * 72 * 2) }).resize(size, size).png().toBuffer();

/** An ICO holding PNGs (Windows Vista and later, every current browser). Each PNG must be square. */
export async function ico(pngs: Buffer[]): Promise<Buffer> {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // 1: an icon
  header.writeUInt16LE(pngs.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * pngs.length;
  for (const data of pngs) {
    const { width = 0, height = 0 } = await sharp(data).metadata();
    const entry = Buffer.alloc(16);
    entry.writeUInt8(width >= 256 ? 0 : width, 0);
    entry.writeUInt8(height >= 256 ? 0 : height, 1);
    entry.writeUInt8(0, 2); // no palette
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...pngs]);
}

/** Every icon file the build writes into dist/, by name. */
export async function iconFiles(svg = iconSvg()): Promise<Record<string, Buffer>> {
  const square = fullBleed(svg);
  return {
    "favicon.ico": await ico(await Promise.all([16, 32, 48].map((s) => png(svg, s)))),
    "apple-touch-icon.png": await png(square, 180),
    "icon-192.png": await png(svg, 192),
    "icon-512.png": await png(svg, 512),
    "icon-maskable-512.png": await png(maskable(svg), 512),
  };
}

/** The manifest's icon list, for the files above and the SVG. */
export const manifestIcons = [
  { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
  { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

/** The head tags: the ICO first for browsers without SVG icons, the SVG for the rest, then Apple's. */
export const iconTags = [
  `<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />`,
  `<link rel="icon" href="/icon.svg" type="image/svg+xml" />`,
  `<link rel="apple-touch-icon" href="/apple-touch-icon.png" />`,
];
