import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { fullBleed, iconFiles, iconSvg, ico, maskable, png } from "./icons";

describe("icons", () => {
  it("draws every icon from public/icon.svg at its stated size", async () => {
    const files = await iconFiles();
    const sizes: Record<string, number> = { "apple-touch-icon.png": 180, "icon-192.png": 192, "icon-512.png": 512, "icon-maskable-512.png": 512 };
    for (const [name, size] of Object.entries(sizes)) {
      const meta = await sharp(files[name]).metadata();
      expect([name, meta.format, meta.width, meta.height]).toEqual([name, "png", size, size]);
    }
  });

  it("writes an ICO that holds a 16, 32 and 48 pixel PNG, each where its entry says", async () => {
    const file = await ico(await Promise.all([16, 32, 48].map((s) => png(iconSvg(), s))));
    expect(file.readUInt16LE(2)).toBe(1);
    expect(file.readUInt16LE(4)).toBe(3);
    const found = [];
    for (let i = 0; i < 3; i++) {
      const at = 6 + 16 * i;
      const [size, offset] = [file.readUInt32LE(at + 8), file.readUInt32LE(at + 12)];
      const meta = await sharp(file.subarray(offset, offset + size)).metadata();
      found.push([file.readUInt8(at), meta.width]);
    }
    expect(found).toEqual([[16, 16], [32, 32], [48, 48]]);
  });

  it("squares the corners for Apple and Android, and keeps the strip inside the maskable safe zone", async () => {
    expect(fullBleed(iconSvg())).toContain('rx="0"');
    // A corner pixel is transparent on the rounded icon and filled on the square one.
    const corner = async (svg: string) => (await sharp(await png(svg, 64)).ensureAlpha().raw().toBuffer())[3];
    expect(await corner(iconSvg())).toBe(0);
    expect(await corner(fullBleed(iconSvg()))).toBe(255);
    expect(maskable(iconSvg())).toContain('scale(0.8)');
  });

  it("refuses an icon whose tile it cannot find, rather than writing a rounded one for iOS", () => {
    expect(() => fullBleed('<svg viewBox="0 0 64 64"><circle r="3"/></svg>')).toThrow(/no 64x64 tile/);
  });
});
