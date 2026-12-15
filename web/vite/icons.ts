// The site's icons, all drawn from public/icon.svg. Browsers that take an SVG icon use that file;
// the rest get PNGs and an ICO made from it at build time.

import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const webRoot = path.resolve(import.meta.dirname, "..");
export const iconSvg = (): string => readFileSync(path.join(webRoot, "public/icon.svg"), "utf8");

/** Keep the mark's transparent background; platform icon masks handle its shape. */
export function fullBleed(svg: string): string {
  if (!/<svg[^>]*viewBox="0 0 512 512"/.test(svg)) throw new Error("public/icon.svg: expected a 512x512 viewBox");
  return svg;
}

const BADGE_PAPER = "#15131b"; // --paper in tokens.css, the dark theme
const BADGE_INK = "#ece8f4"; // --ink, the dark theme

/**
 * The mark on a dark tile, for places that show an icon on a background we do not choose (browser
 * tabs, home screens). The bare mark is black (currentColor) and vanishes on a dark tab. `radius` is
 * the tile's corner radius out of 512; 0 gives a full square, for platforms that round it themselves.
 * `scale` is the mark's share of the tile.
 */
export function badge(svg: string, radius = 112, scale = 0.64): string {
  const source = fullBleed(svg);
  const open = /<svg[^>]*>/.exec(source)?.[0] ?? "";
  const inner = source.slice(source.indexOf(open) + open.length, source.lastIndexOf("</svg>"));
  const at = (512 * (1 - scale)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Problems of Life"><rect width="512" height="512" rx="${radius}" fill="${BADGE_PAPER}"/><g transform="translate(${at} ${at}) scale(${scale})" fill="${BADGE_INK}" color="${BADGE_INK}">${inner}</g></svg>`;
}

/** For Android's maskable icon: shrink the mark into the middle 80%, its safe zone. */
export function maskable(svg: string): string {
  const source = fullBleed(svg);
  const open = /<svg[^>]*>/.exec(source)?.[0] ?? "<svg viewBox=\"0 0 512 512\">";
  const inner = source.slice(source.indexOf(open) + open.length, source.lastIndexOf("</svg>"));
  return `${open}<g transform="translate(51.2 51.2) scale(0.8)">${inner}</g></svg>`;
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
  const tile = badge(svg);
  const square = badge(svg, 0); // Apple and Android round it themselves
  return {
    "favicon.svg": Buffer.from(tile),
    "favicon.ico": await ico(await Promise.all([16, 32, 48].map((s) => png(badge(svg, 112, 0.7), s)))),
    "apple-touch-icon.png": await png(square, 180),
    "icon-192.png": await png(tile, 192),
    "icon-512.png": await png(tile, 512),
    "icon-maskable-512.png": await png(badge(svg, 0, 0.5), 512),
  };
}

/** The manifest's icon list, for the files above and the SVG. */
export const manifestIcons = [
  { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
  { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

/** The head tags: the ICO first for browsers without SVG icons, the SVG for the rest, then Apple's. All are the mark on a dark tile, so they read on any tab. */
export const iconTags = [
  `<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />`,
  `<link rel="icon" href="/favicon.svg" type="image/svg+xml" />`,
  `<link rel="apple-touch-icon" href="/apple-touch-icon.png" />`,
];
