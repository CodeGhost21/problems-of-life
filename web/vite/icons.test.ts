import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { badge, fullBleed, iconFiles, iconSvg, ico, maskable, png } from "./icons";

describe("icons", () => {
  it("draws every icon from public/icon.svg at its stated size", async () => {
    const files = await iconFiles();
    const sizes: Record<string, number> = {
      "apple-touch-icon.png": 180,
      "icon-192.png": 192,
      "icon-512.png": 512,
      "icon-maskable-512.png": 512,
    };
    for (const [name, size] of Object.entries(sizes)) {
      const meta = await sharp(files[name]).metadata();
      expect([name, meta.format, meta.width, meta.height]).toEqual([
        name,
        "png",
        size,
        size,
      ]);
    }
  });

  it("writes an ICO that holds a 16, 32 and 48 pixel PNG, each where its entry says", async () => {
    const file = await ico(await Promise.all([16, 32, 48].map((size) => png(iconSvg(), size))));
    expect(file.readUInt16LE(2)).toBe(1);
    expect(file.readUInt16LE(4)).toBe(3);
    const found = [];
    for (let i = 0; i < 3; i++) {
      const at = 6 + 16 * i;
      const [size, offset] = [file.readUInt32LE(at + 8), file.readUInt32LE(at + 12)];
      const meta = await sharp(file.subarray(offset, offset + size)).metadata();
      found.push([file.readUInt8(at), meta.width]);
    }
    expect(found).toEqual([
      [16, 16],
      [32, 32],
      [48, 48],
    ]);
  });

  it("preserves the transparent mark and puts its maskable rendering inside the safe zone", async () => {
    const source = iconSvg();
    expect(fullBleed(source)).toBe(source);

    const pixels = async (svg: string) =>
      sharp(await png(svg, 512)).ensureAlpha().raw().toBuffer();
    const bounds = (rgba: Buffer) => {
      let left = 512;
      let top = 512;
      let right = -1;
      let bottom = -1;
      let visible = 0;
      for (let y = 0; y < 512; y++) {
        for (let x = 0; x < 512; x++) {
          if (rgba[(y * 512 + x) * 4 + 3] === 0) continue;
          visible++;
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x);
          bottom = Math.max(bottom, y);
        }
      }
      return { left, top, right, bottom, visible };
    };

    const fullSize = await pixels(fullBleed(source));
    const fullBounds = bounds(fullSize);
    expect(fullSize[3]).toBe(0);
    expect(fullBounds.visible).toBeGreaterThan(0);
    expect(fullBounds.visible).toBeLessThan(512 * 512);

    const maskableSvg = maskable(source);
    expect(maskableSvg).toContain('viewBox="0 0 512 512"');
    expect(maskableSvg).toContain('translate(51.2 51.2) scale(0.8)');
    const maskBounds = bounds(await pixels(maskableSvg));
    expect(maskBounds.visible).toBeGreaterThan(0);
    expect(maskBounds.left).toBeGreaterThanOrEqual(50);
    expect(maskBounds.top).toBeGreaterThanOrEqual(50);
    expect(maskBounds.right).toBeLessThanOrEqual(462);
    expect(maskBounds.bottom).toBeLessThanOrEqual(462);
  });

  it("puts the mark on an opaque dark tile so it shows on any browser tab", async () => {
    const files = await iconFiles();
    for (const name of ["icon-192.png", "icon-512.png", "apple-touch-icon.png", "icon-maskable-512.png"]) {
      const { data, info } = await sharp(files[name]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const at = (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
      const mid = Math.floor(info.width / 2);
      expect([name, at(mid, 4)]).toEqual([name, [0x15, 0x13, 0x1b, 255]]); // tile, not transparent
    }
    expect(files["favicon.svg"].toString()).toContain('fill="#ece8f4"');
    expect(badge(iconSvg())).not.toContain("currentColor\"/>");
  });

  it("rejects an icon whose viewBox is not the expected 512 by 512 canvas", () => {
    expect(() => fullBleed('<svg viewBox="0 0 64 64"><circle r="3"/></svg>')).toThrow(
      /expected a 512x512 viewBox/
    );
  });
});
