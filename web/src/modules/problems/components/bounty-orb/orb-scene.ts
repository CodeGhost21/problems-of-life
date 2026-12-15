// The three.js side of a bounty orb: one renderer per canvas, a morphing glossy blob, and the moving
// decoration its config names. Loaded with import() by BountyOrb, so three stays out of the main bundle.

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";
import { orbTokens, type OrbConfig, type OrbToken } from "./orb-config";
import { blobShader, pointFragment, pointVertex } from "./orb-shaders";

export type Palette = Record<OrbToken, Color>;

/** Reads a --orb-* token's value from the page. */
export type ReadToken = (token: OrbToken) => string;

export interface Orb {
  /** Draws the scene at this many seconds. */
  frame(seconds: number): void;
  /** Rereads the colours (after a theme change). */
  recolour(): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

const TAU = Math.PI * 2;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const fract = (x: number) => x - Math.floor(x);

/** A small seeded random, so each card's decoration is the same on every visit. */
function random(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function readPalette(read: ReadToken): Palette {
  const palette = {} as Palette;
  for (const token of orbTokens) {
    const colour = new Color();
    const value = read(token).trim();
    if (value) colour.setStyle(value);
    palette[token] = colour;
  }
  return palette;
}

// ---- Building blocks ----

interface Stage {
  palette: Palette;
  /** Materials whose uTime moves with the clock. */
  timed: ShaderMaterial[];
  points: ShaderMaterial;
  rand: () => number;
}

function blobMaterial(rim: readonly [Color, Color], palette: Palette, morph: OrbConfig["morph"], seed: number, body = 1, heat = 0, edge = 3.4) {
  return new ShaderMaterial({
    vertexShader: blobShader.vertex,
    fragmentShader: blobShader.fragment,
    transparent: body < 1,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: morph.amount },
      uScale: { value: morph.scale },
      uSpeed: { value: morph.speed },
      uSeed: { value: seed },
      uRimA: { value: rim[0] },
      uRimB: { value: rim[1] },
      uBodyColour: { value: palette.body },
      uSpark: { value: palette.spark },
      uBody: { value: body },
      uHeat: { value: heat },
      uEdge: { value: edge },
    },
  });
}

/** Soft points whose positions, colours and sizes are written each frame. */
class Dots {
  readonly object: Points;
  private readonly position: BufferAttribute;
  private readonly colour: BufferAttribute;
  private readonly size: BufferAttribute;

  constructor(count: number, material: ShaderMaterial) {
    const geometry = new BufferGeometry();
    this.position = new BufferAttribute(new Float32Array(count * 3), 3);
    this.colour = new BufferAttribute(new Float32Array(count * 4), 4);
    this.size = new BufferAttribute(new Float32Array(count), 1);
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("aColour", this.colour);
    geometry.setAttribute("aSize", this.size);
    this.object = new Points(geometry, material);
    this.object.frustumCulled = false;
  }

  set(i: number, x: number, y: number, z: number, colour: Color, alpha: number, size: number) {
    this.position.setXYZ(i, x, y, z);
    this.colour.setXYZW(i, colour.r, colour.g, colour.b, alpha);
    this.size.setX(i, size);
  }

  commit() {
    this.position.needsUpdate = true;
    this.colour.needsUpdate = true;
    this.size.needsUpdate = true;
  }
}

/** A thin line whose points and per-point colour and alpha are written each frame. */
class Strand {
  readonly object: Line;
  private readonly position: BufferAttribute;
  private readonly colour: BufferAttribute;

  constructor(count: number, kind: "loop" | "line" | "segments") {
    const geometry = new BufferGeometry();
    this.position = new BufferAttribute(new Float32Array(count * 3), 3);
    this.colour = new BufferAttribute(new Float32Array(count * 4), 4);
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("color", this.colour);
    const material = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    this.object = kind === "loop" ? new LineLoop(geometry, material) : kind === "segments" ? new LineSegments(geometry, material) : new Line(geometry, material);
    this.object.frustumCulled = false;
  }

  set(i: number, x: number, y: number, z: number, colour: Color, alpha: number) {
    this.position.setXYZ(i, x, y, z);
    this.colour.setXYZW(i, colour.r, colour.g, colour.b, alpha);
  }

  commit() {
    this.position.needsUpdate = true;
    this.colour.needsUpdate = true;
  }
}

const beadGeometry = () => new IcosahedronGeometry(1, 4);

interface Decoration {
  object: Object3D;
  update(t: number): void;
}

// ---- The eight decorations ----

/** Cancer: cells on tilted orbits; each buds a daughter cell that drifts off and fades, again and again. */
function cells(stage: Stage, config: OrbConfig, accent: Color): Decoration {
  const { palette, rand } = stage;
  const group = new Group();
  const geometry = beadGeometry();
  const material = blobMaterial([accent, palette[config.rim[1]]], palette, { amount: 0.22, scale: 1.1, speed: 0.9 }, rand() * 10);
  stage.timed.push(material);
  const list = Array.from({ length: 6 }, (_, i) => {
    const orbit = new Group();
    orbit.rotation.set((rand() - 0.5) * 1.1, rand() * TAU, (rand() - 0.5) * 0.9);
    const mother = new Mesh(geometry, material);
    const daughter = new Mesh(geometry, material);
    orbit.add(mother, daughter);
    group.add(orbit);
    return { mother, daughter, radius: 1.3 + rand() * 0.3, speed: (0.28 + rand() * 0.22) * (i % 2 ? -1 : 1), phase: rand() * TAU, size: 0.1 + rand() * 0.05, beat: 5 + rand() * 3 };
  });
  return {
    object: group,
    update(t) {
      list.forEach((c, i) => {
        const a = c.phase + t * c.speed;
        const x = Math.cos(a) * c.radius;
        const z = Math.sin(a) * c.radius;
        const p = fract(t / c.beat + i / list.length);
        const split = smooth(0.3, 0.62, p);
        const gone = 1 - smooth(0.8, 1, p);
        const dx = -Math.sin(a) * split * c.size * 2.4;
        const dz = Math.cos(a) * split * c.size * 2.4;
        c.mother.position.set(x, 0, z);
        c.mother.scale.setScalar(c.size * (1 - 0.14 * split));
        c.daughter.position.set(x + dx, split * c.size * 0.6, z + dz);
        c.daughter.scale.setScalar(Math.max(0.0001, c.size * 0.9 * Math.min(1, split * 1.4) * gone));
      });
    },
  };
}

/** Brain tumours: thin wavy rings, each with a signal running round it. */
function signals(stage: Stage, config: OrbConfig, accent: Color): Decoration {
  const { palette, points } = stage;
  const group = new Group();
  const other = palette[config.rim[1]];
  const steps = 180;
  const rings = Array.from({ length: 4 }, (_, k) => {
    const strand = new Strand(steps, "loop");
    const holder = new Group();
    holder.rotation.set(0.35 + k * 0.38, k * 0.9, 0.25 - k * 0.2);
    holder.add(strand.object);
    group.add(holder);
    return { strand, holder, radius: 1.22 + k * 0.12, way: k % 2 ? -1 : 1, k };
  });
  // Each signal's head sits in its ring's own frame.
  const headDots = rings.map((r) => {
    const d = new Dots(1, points);
    r.holder.add(d.object);
    return d;
  });
  const mixed = new Color();
  return {
    object: group,
    update(t) {
      for (const r of rings) {
        const head = r.way * t * 1.3 + r.k * 1.7;
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * TAU;
          const rad = r.radius + 0.05 * Math.sin(6 * a - t * 2.2 + r.k);
          const y = 0.07 * Math.sin(4 * a + t * 1.6 + r.k * 2);
          const near = Math.pow(Math.max(0, Math.cos(a - head)), 30);
          mixed.copy(accent).lerp(other, 0.5 + 0.5 * Math.sin(a + r.k));
          r.strand.set(i, Math.cos(a) * rad, y, Math.sin(a) * rad, mixed, 0.22 + 0.78 * near);
        }
        r.strand.commit();
        const rad = r.radius + 0.05 * Math.sin(6 * head - t * 2.2 + r.k);
        headDots[r.k].set(0, Math.cos(head) * rad, 0.07 * Math.sin(4 * head + t * 1.6 + r.k * 2), Math.sin(head) * rad, palette.hot, 1, 26);
        headDots[r.k].commit();
      }
    },
  };
}

/** A new drug: a ring of atoms joined by bonds, with side groups, turning round the blob. */
function molecule(stage: Stage, config: OrbConfig, accent: Color): Decoration {
  const { palette } = stage;
  const group = new Group();
  const spinner = new Group();
  group.rotation.set(0.5, 0, 0.3);
  group.add(spinner);
  const geometry = beadGeometry();
  const main = blobMaterial([accent, palette[config.rim[1]]], palette, { amount: 0.1, scale: 1.5, speed: 0.6 }, 3.1);
  const side = blobMaterial([palette[config.rim[1]], palette.hot], palette, { amount: 0.1, scale: 1.5, speed: 0.6 }, 7.3);
  stage.timed.push(main, side);
  const count = 10;
  const atoms: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const lift = i % 2 ? 0.18 : -0.18;
    atoms.push([Math.cos(a) * 1.34, lift, Math.sin(a) * 1.34]);
  }
  const branches = [1, 4, 7].map((i) => {
    const [x, y, z] = atoms[i];
    return [x * 1.24, y * 1.6, z * 1.24] as [number, number, number];
  });
  atoms.forEach(([x, y, z]) => {
    const atom = new Mesh(geometry, main);
    atom.position.set(x, y, z);
    atom.scale.setScalar(0.105);
    spinner.add(atom);
  });
  branches.forEach(([x, y, z]) => {
    const atom = new Mesh(geometry, side);
    atom.position.set(x, y, z);
    atom.scale.setScalar(0.075);
    spinner.add(atom);
  });
  const bonds = new Strand((count + branches.length) * 2, "segments");
  let n = 0;
  const bond = (a: number[], b: number[]) => {
    bonds.set(n++, a[0], a[1], a[2], accent, 0.7);
    bonds.set(n++, b[0], b[1], b[2], accent, 0.7);
  };
  atoms.forEach((a, i) => bond(a, atoms[(i + 1) % count]));
  [1, 4, 7].forEach((i, k) => bond(atoms[i], branches[k]));
  bonds.commit();
  spinner.add(bonds.object);
  return {
    object: group,
    update(t) {
      spinner.rotation.y = t * 0.45;
      group.rotation.z = 0.3 + Math.sin(t * 0.4) * 0.12;
    },
  };
}

/** Black holes: a tilted disk of points, fast inside and slow outside, and a thin ring of bent light. */
function accretion(stage: Stage, config: OrbConfig, accent: Color): Decoration {
  const { palette, points, rand } = stage;
  const group = new Group();
  const disk = new Group();
  disk.rotation.set(0.3, 0, 0.24);
  group.add(disk);
  const count = 900;
  const dots = new Dots(count, points);
  disk.add(dots.object);
  const items = Array.from({ length: count }, () => {
    const u = rand();
    const r = 0.95 + 1.05 * Math.pow(u, 1.5);
    return { r, a: rand() * TAU, h: (rand() - 0.5) * 0.04 * r, w: 1.9 * Math.pow(r, -1.5), mix: smooth(0.95, 2.0, r) };
  });
  const colour = new Color();
  const outer = palette[config.rim[1]];
  const lensing = new Strand(160, "loop");
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * TAU;
    lensing.set(i, Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0, palette.hot, 0.5);
  }
  lensing.commit();
  group.add(lensing.object);
  return {
    object: group,
    update(t) {
      items.forEach((p, i) => {
        const a = p.a + t * p.w;
        colour.copy(palette.hot).lerp(accent, Math.min(1, p.mix * 4)).lerp(outer, smooth(0.35, 1, p.mix));
        const flicker = 0.85 + 0.15 * Math.sin(t * 5 + i);
        dots.set(i, Math.cos(a) * p.r, p.h, Math.sin(a) * p.r, colour, (0.95 - p.mix * 0.7) * flicker, 20 - p.mix * 9);
      });
      dots.commit();
    },
  };
}

/** Dark matter: a cloud of faint points drifting and fading in and out round a blob that is all rim. */
function cloud(stage: Stage, config: OrbConfig, accent: Color): Decoration {
  const { palette, points, rand } = stage;
  const group = new Group();
  const count = 320;
  const dots = new Dots(count, points);
  group.add(dots.object);
  const hues = [accent, palette[config.rim[1]], palette.hot];
  const items = Array.from({ length: count }, () => {
    const z = rand() * 2 - 1;
    const a = rand() * TAU;
    const s = Math.sqrt(1 - z * z);
    const r = 1.0 + Math.pow(rand(), 0.7) * 1.3;
    return {
      base: [Math.cos(a) * s * r, z * r * 0.78, Math.sin(a) * s * r],
      f: [0.2 + rand() * 0.4, 0.2 + rand() * 0.4, 0.2 + rand() * 0.4, 0.3 + rand() * 0.9],
      p: [rand() * TAU, rand() * TAU, rand() * TAU, rand() * TAU],
      hue: hues[Math.floor(rand() * 2.3)],
      size: 10 + rand() * 14,
    };
  });
  return {
    object: group,
    update(t) {
      group.rotation.y = t * 0.08;
      items.forEach((d, i) => {
        const x = d.base[0] + 0.16 * Math.sin(t * d.f[0] + d.p[0]);
        const y = d.base[1] + 0.16 * Math.sin(t * d.f[1] + d.p[1]);
        const z = d.base[2] + 0.16 * Math.sin(t * d.f[2] + d.p[2]);
        const glow = Math.pow(0.5 + 0.5 * Math.sin(t * d.f[3] + d.p[3]), 2);
        dots.set(i, x, y, z, d.hue, 0.08 + 0.6 * glow, d.size);
      });
      dots.commit();
    },
  };
}

/** Superconductor: a wire lattice cage, with two current pulses running round it, one each way. */
function lattice(stage: Stage, config: OrbConfig, accent: Color): Decoration {
  const { palette, points } = stage;
  const group = new Group();
  const cage = new Group();
  cage.rotation.set(0.42, 0.6, 0);
  group.add(cage);
  const h = 0.86;
  const grid = [-h, 0, h];
  const segments: number[][] = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const b of grid) {
      for (const c of grid) {
        if (Math.abs(b) !== h && Math.abs(c) !== h) continue;
        for (const [from, to] of [[-h, 0], [0, h]]) {
          const p = [0, 0, 0];
          const q = [0, 0, 0];
          p[axis] = from;
          q[axis] = to;
          p[(axis + 1) % 3] = q[(axis + 1) % 3] = b;
          p[(axis + 2) % 3] = q[(axis + 2) % 3] = c;
          segments.push(p, q);
        }
      }
    }
  }
  const wires = new Strand(segments.length, "segments");
  segments.forEach((p, i) => wires.set(i, p[0], p[1], p[2], accent, 0.45));
  wires.commit();
  cage.add(wires.object);
  const nodes: number[][] = [];
  for (const x of grid) for (const y of grid) for (const z of grid) if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === h) nodes.push([x, y, z]);
  const nodeDots = new Dots(nodes.length, points);
  nodes.forEach((p, i) => nodeDots.set(i, p[0], p[1], p[2], palette[config.rim[1]], 0.75, 14));
  nodeDots.commit();
  cage.add(nodeDots.object);
  // Two loops round the cage: its middle, flat, and its middle, upright.
  const loops = [
    [[h, 0, h], [h, 0, -h], [-h, 0, -h], [-h, 0, h]],
    [[0, h, h], [0, -h, h], [0, -h, -h], [0, h, -h]],
  ];
  const trail = 22;
  const pulses = new Dots(loops.length * trail, points);
  cage.add(pulses.object);
  const along = (loop: number[][], u: number) => {
    const s = fract(u) * loop.length;
    const i = Math.floor(s);
    const f = s - i;
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };
  return {
    object: group,
    update(t) {
      cage.rotation.y = 0.6 + t * 0.22;
      loops.forEach((loop, k) => {
        const head = (k ? -1 : 1) * t * 0.28 + k * 0.5;
        for (let j = 0; j < trail; j++) {
          const p = along(loop, head - (k ? -1 : 1) * j * 0.01);
          const fade = 1 - j / trail;
          pulses.set(k * trail + j, p[0], p[1], p[2], j < 2 ? palette.spark : palette[config.rim[1]], j < 2 ? 1 : fade * 0.9, j < 2 ? 40 : 10 + 22 * fade);
        }
      });
      pulses.commit();
    },
  };
}

/** Fusion: a torus of plasma points spiralling round the hot core. */
function plasma(stage: Stage, config: OrbConfig, accent: Color): Decoration {
  const { palette, points, rand } = stage;
  const group = new Group();
  const torus = new Group();
  torus.rotation.set(0.5, 0, -0.2);
  group.add(torus);
  const count = 1000;
  const dots = new Dots(count, points);
  torus.add(dots.object);
  const items = Array.from({ length: count }, () => ({
    phi: rand() * TAU,
    theta: rand() * TAU,
    r: 0.12 + rand() * 0.16,
    w: 0.7 + rand() * 0.5,
    hue: rand(),
    size: 10 + rand() * 12,
  }));
  const colour = new Color();
  const other = palette[config.rim[1]];
  const R = 1.36;
  return {
    object: group,
    update(t) {
      items.forEach((p, i) => {
        const phi = p.phi + t * p.w;
        const theta = p.theta + t * 3.1;
        const ring = R + p.r * Math.cos(theta);
        colour.copy(accent).lerp(other, p.hue).lerp(palette.hot, Math.max(0, Math.sin(t * 6 + i * 1.3)) * 0.35);
        const alpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 4 + i * 0.37));
        dots.set(i, Math.cos(phi) * ring, p.r * Math.sin(theta), Math.sin(phi) * ring, colour, alpha, p.size);
      });
      dots.commit();
    },
  };
}

/** Turbulence: streamlines that part round the blob and break into eddies behind it. */
function streamlines(stage: Stage, config: OrbConfig, accent: Color): Decoration {
  const { palette } = stage;
  const group = new Group();
  group.rotation.set(0.25, -0.45, 0);
  const steps = 110;
  const other = palette[config.rim[1]];
  const offsets = [-1.25, -0.92, -0.6, -0.28, 0.0, 0.28, 0.6, 0.92, 1.25];
  const lines = offsets.map((y0, i) => {
    const strand = new Strand(steps, "line");
    group.add(strand.object);
    return { strand, y0, z0: Math.sin(i * 2.3) * 0.5, side: y0 === 0 ? (i % 2 ? 1 : -1) : Math.sign(y0), i };
  });
  const colour = new Color();
  const a2 = 0.95 * 0.95;
  return {
    object: group,
    update(t) {
      group.rotation.z = Math.sin(t * 0.3) * 0.08;
      for (const l of lines) {
        const pulse = fract(t * 0.22 + l.i * 0.13);
        for (let s = 0; s < steps; s++) {
          const u = s / (steps - 1);
          const x = -2.5 + 5 * u;
          const bend = Math.exp(-(x * x) / 0.9);
          let y = l.side * Math.sqrt(l.y0 * l.y0 + a2 * bend);
          const wake = 0.16 * smooth(0, 1.6, x) * Math.exp(-Math.abs(l.y0) * 1.1);
          y += wake * Math.sin(x * 4.4 - t * 3.2 + l.i * 1.7);
          const z = l.z0 * (1 - bend * 0.5) + wake * 0.7 * Math.cos(x * 3.3 - t * 2.4 + l.i);
          const glow = Math.exp(-Math.pow((u - pulse) * 12, 2));
          colour.copy(accent).lerp(other, u);
          l.strand.set(s, x, y, z, colour, Math.pow(Math.sin(Math.PI * u), 0.8) * (0.55 + 0.45 * glow));
        }
        l.strand.commit();
      }
    },
  };
}

const decorations: Record<OrbConfig["decoration"], (stage: Stage, config: OrbConfig, accent: Color) => Decoration> = {
  cells,
  signals,
  molecule,
  accretion,
  cloud,
  lattice,
  plasma,
  streamlines,
};

function disposeTree(object: Object3D) {
  object.traverse((node) => {
    const thing = node as Partial<Mesh>;
    thing.geometry?.dispose();
    const material = thing.material as Material | Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else material?.dispose();
  });
}

/**
 * Builds the orb on a canvas. Throws if WebGL cannot start; the caller keeps its fallback then.
 * The seed varies the decoration's random parts and the blob's noise between cards.
 */
export function createOrb(canvas: HTMLCanvasElement, config: OrbConfig, read: ReadToken, seed: number): Orb {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0, 0);
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(ratio);
  const camera = new PerspectiveCamera(30, 4 / 3, 0.1, 50);
  camera.position.set(0, 0, 6.2);
  const scene = new Scene();
  const points = new ShaderMaterial({
    vertexShader: pointVertex,
    fragmentShader: pointFragment,
    transparent: true,
    depthWrite: false,
    uniforms: { uPixels: { value: ratio } },
  });

  let root = new Group();
  let timed: ShaderMaterial[] = [];
  let update: (t: number) => void = () => {};

  const build = () => {
    const palette = readPalette(read);
    const stage: Stage = { palette, timed: [], points, rand: random(seed * 7919 + 17) };
    root = new Group();
    const blob = new Mesh(new IcosahedronGeometry(1, 28), blobMaterial([palette[config.rim[0]], palette[config.rim[1]]], palette, config.morph, seed * 3.7, config.body, config.heat, config.edge));
    blob.scale.setScalar(config.radius);
    stage.timed.push(blob.material);
    const decoration = decorations[config.decoration](stage, config, palette[config.accent]);
    root.add(blob, decoration.object);
    scene.add(root);
    timed = stage.timed;
    update = (t) => {
      blob.rotation.y = t * 0.18;
      blob.rotation.x = Math.sin(t * 0.21) * 0.25;
      root.rotation.z = Math.sin(t * 0.17 + seed) * 0.05;
      decoration.update(t);
    };
  };

  const teardown = () => {
    scene.remove(root);
    // The shared points material survives a recolour; everything else goes.
    root.traverse((node) => {
      const thing = node as Partial<Mesh>;
      thing.geometry?.dispose();
      const material = thing.material as Material | undefined;
      if (material && material !== points) material.dispose();
    });
  };

  build();

  return {
    frame(seconds) {
      for (const m of timed) m.uniforms.uTime.value = seconds;
      update(seconds);
      renderer.render(scene, camera);
    },
    recolour() {
      teardown();
      build();
    },
    resize(width, height) {
      if (width <= 0 || height <= 0) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // Point sizes follow the canvas, so a dot is the same share of the picture at either size.
      points.uniforms.uPixels.value = ratio * (height / 132);
    },
    dispose() {
      teardown();
      disposeTree(scene);
      points.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
