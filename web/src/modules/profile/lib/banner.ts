// The share banner, drawn on a canvas: the brand mark, the person's avatar and handle, what they earned
// and their numbers. A canvas (not an SVG picture) because an image made from SVG cannot load the avatar
// or the logo, and the same PNG is then shown, downloaded and copied for the post.

export interface BannerSpec {
  handle: string;
  avatarUrl: string;
  /** The small label top right, such as "Achievement unlocked". */
  eyebrow: string;
  headline: string;
  sub?: string;
  /** Short highlights under the headline, such as "Rank #4" or "Top 10". */
  chips: string[];
  /** Up to four numbers along the bottom. */
  stats: { label: string; value: string }[];
  url: string;
}

export const BANNER_WIDTH = 1200;
export const BANNER_HEIGHT = 630;

/** The rank milestone a person has passed: 1 for first place, else the smallest of 3, 10, 25 or 100 they are inside. */
export function rankMilestone(rank: number | null): number | null {
  if (!rank) return null;
  if (rank === 1) return 1;
  return [3, 10, 25, 100].find((cut) => rank <= cut) ?? null;
}

const colour = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

async function loadBitmap(url: string, init?: RequestInit): Promise<ImageBitmap | null> {
  try {
    const response = await fetch(url, init);
    if (!response.ok) return null;
    return await createImageBitmap(await response.blob());
  } catch {
    return null;
  }
}

/** The logo mark (public/icon.svg) in one colour, as an image the canvas can draw. */
async function loadLogo(fill: string): Promise<HTMLImageElement | null> {
  try {
    const response = await fetch("/icon.svg");
    if (!response.ok) return null;
    const svg = (await response.text()).replaceAll("currentColor", fill);
    return await new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
  } catch {
    return null;
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/\s*\S*$/, "")}…`;
    return kept;
  }
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export async function drawBanner(spec: BannerSpec): Promise<Blob> {
  const paper = colour("--paper", "#15131b");
  const surface = colour("--surface", "#1a1722");
  const ink = colour("--ink", "#ece8f4");
  const muted = colour("--muted-foreground", "#a59db6");
  const line = colour("--line", "#2d2838");
  const litmus = colour("--litmus", "#b48ce0");
  const proved = colour("--proved", "#7ea2ff");
  const display = `"Archivo Variable", "Archivo", Arial, sans-serif`;

  await Promise.all([document.fonts?.load(`700 40px "Archivo Variable"`), document.fonts?.load(`400 20px "Archivo Variable"`)].filter(Boolean)).catch(() => undefined);
  const [avatar, logo] = await Promise.all([loadBitmap(spec.avatarUrl, { mode: "cors" }), loadLogo(litmus)]);

  const canvas = document.createElement("canvas");
  canvas.width = BANNER_WIDTH;
  canvas.height = BANNER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");

  // Background and two soft glows.
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
  const glow = (x: number, y: number, r: number, c: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
    ctx.globalAlpha = 1;
  };
  glow(1050, 80, 520, litmus);
  glow(120, 600, 420, proved);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  roundRect(ctx, 18, 18, BANNER_WIDTH - 36, BANNER_HEIGHT - 36, 28);
  ctx.stroke();

  // Brand, top left.
  if (logo) ctx.drawImage(logo, 64, 52, 44, 44);
  ctx.fillStyle = ink;
  ctx.font = `700 26px ${display}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("PROBLEMS OF LIFE", logo ? 122 : 64, 75);

  // Eyebrow pill, top right.
  ctx.font = `700 22px ${display}`;
  const eyebrow = spec.eyebrow.toUpperCase();
  const pillW = ctx.measureText(eyebrow).width + 44;
  ctx.fillStyle = litmus;
  roundRect(ctx, BANNER_WIDTH - 64 - pillW, 54, pillW, 46, 23);
  ctx.fill();
  ctx.fillStyle = paper;
  ctx.textAlign = "center";
  ctx.fillText(eyebrow, BANNER_WIDTH - 64 - pillW / 2, 77);
  ctx.textAlign = "left";

  // Avatar with a ring.
  const ax = 64;
  const ay = 150;
  const size = 200;
  ctx.fillStyle = litmus;
  ctx.beginPath();
  ctx.arc(ax + size / 2, ay + size / 2, size / 2 + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax + size / 2, ay + size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  if (avatar) ctx.drawImage(avatar, ax, ay, size, size);
  else {
    ctx.fillStyle = surface;
    ctx.fillRect(ax, ay, size, size);
    ctx.fillStyle = ink;
    ctx.font = `700 96px ${display}`;
    ctx.textAlign = "center";
    ctx.fillText(spec.handle.slice(0, 1).toUpperCase(), ax + size / 2, ay + size / 2 + 4);
    ctx.textAlign = "left";
  }
  ctx.restore();

  // Handle, headline, sub line.
  const tx = 310;
  ctx.fillStyle = muted;
  ctx.font = `600 30px ${display}`;
  ctx.fillText(`@${spec.handle}`, tx, 168);
  ctx.fillStyle = ink;
  ctx.font = `800 64px ${display}`;
  const headline = wrap(ctx, spec.headline, BANNER_WIDTH - tx - 64, 2);
  headline.forEach((text, i) => ctx.fillText(text, tx, 226 + i * 68));
  if (spec.sub && headline.length === 1) {
    ctx.fillStyle = muted;
    ctx.font = `400 28px ${display}`;
    ctx.fillText(wrap(ctx, spec.sub, BANNER_WIDTH - tx - 64, 1)[0], tx, 282);
  }

  // Highlight chips.
  let cx = tx;
  ctx.font = `700 24px ${display}`;
  for (const chip of spec.chips.slice(0, 3)) {
    const w = ctx.measureText(chip).width + 36;
    ctx.fillStyle = surface;
    roundRect(ctx, cx, 322, w, 44, 22);
    ctx.fill();
    ctx.strokeStyle = litmus;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.fillText(chip, cx + 18, 345);
    cx += w + 12;
  }

  // The numbers.
  const stats = spec.stats.slice(0, 4);
  if (stats.length) {
    const gap = 16;
    const tileW = (BANNER_WIDTH - 128 - gap * (stats.length - 1)) / stats.length;
    stats.forEach((stat, i) => {
      const x = 64 + i * (tileW + gap);
      ctx.fillStyle = surface;
      roundRect(ctx, x, 410, tileW, 120, 18);
      ctx.fill();
      ctx.strokeStyle = line;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.font = `800 52px ${display}`;
      ctx.fillText(stat.value, x + 24, 458);
      ctx.fillStyle = muted;
      ctx.font = `500 22px ${display}`;
      ctx.fillText(stat.label, x + 24, 502);
    });
  }

  // The address.
  ctx.fillStyle = muted;
  ctx.font = `500 22px ${display}`;
  ctx.fillText(spec.url.replace(/^https?:\/\//, ""), 64, 576);

  return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png"));
}
