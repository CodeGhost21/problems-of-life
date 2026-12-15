// What each grand bounty's 3D object looks like: the colours of its glossy blob's rim, how the blob
// morphs, and the moving thing around it. Pure data, so it can be tested without WebGL. The colours are
// names of --orb-* tokens (tokens.css), read from the page at run time: no colour value lives here.

/** The moving decoration around the blob, one per subject. */
export type OrbDecoration =
  | "cells" // cancer: small cells orbiting and dividing
  | "signals" // brain tumours: wavy rings, signals travelling round them
  | "molecule" // a new drug: atoms joined by bonds, turning
  | "accretion" // black holes: a tilted disk, fast inside, slow outside
  | "cloud" // dark matter: faint points drifting in and out
  | "lattice" // superconductor: a wire cage with a current pulse running round it
  | "plasma" // fusion: a torus of points round a hot core
  | "streamlines"; // turbulence: lines bending round the blob

/** A colour, by its token: --orb-litmus, --orb-proved, ... */
export type OrbHue = "litmus" | "proved" | "refuted" | "hot";

/** Every --orb-* token the scene reads. */
export const orbTokens = ["litmus", "proved", "refuted", "hot", "spark", "body"] as const;
export type OrbToken = (typeof orbTokens)[number];

export interface OrbConfig {
  decoration: OrbDecoration;
  /** The rim's two colours, one on each side of the blob. */
  rim: readonly [OrbHue, OrbHue];
  /** The decoration's colour. */
  accent: OrbHue;
  /** How much of the body shows: 1 is a solid glossy blob, near 0 leaves only the rim. */
  body: number;
  /** A glow from inside, for a hot core: 0 is none. */
  heat: number;
  /** How thin the rim is: higher is thinner. 3.4 when not set. */
  edge?: number;
  /** The blob's size, in scene units (the canvas shows about 4.4 across and 3.3 down). */
  radius: number;
  /** How far, how finely and how fast the surface moves. */
  morph: { amount: number; scale: number; speed: number };
}

const calm = { amount: 0.16, scale: 0.95, speed: 0.3 };

export const orbConfigs: Record<string, OrbConfig> = {
  cancer: { decoration: "cells", rim: ["refuted", "litmus"], accent: "refuted", body: 1, heat: 0, radius: 0.9, morph: { amount: 0.2, scale: 1.1, speed: 0.38 } },
  "brain-tumours": { decoration: "signals", rim: ["litmus", "proved"], accent: "litmus", body: 1, heat: 0, radius: 0.88, morph: { amount: 0.18, scale: 1.25, speed: 0.34 } },
  "new-drug": { decoration: "molecule", rim: ["proved", "litmus"], accent: "proved", body: 1, heat: 0, radius: 0.86, morph: calm },
  "black-holes": { decoration: "accretion", rim: ["refuted", "litmus"], accent: "refuted", body: 1, heat: 0, edge: 5, radius: 0.72, morph: { amount: 0.1, scale: 0.9, speed: 0.25 } },
  "dark-matter": { decoration: "cloud", rim: ["litmus", "proved"], accent: "litmus", body: 0.12, heat: 0, radius: 0.92, morph: { amount: 0.22, scale: 0.9, speed: 0.22 } },
  "room-temperature-superconductor": { decoration: "lattice", rim: ["proved", "litmus"], accent: "proved", body: 1, heat: 0, radius: 0.74, morph: { amount: 0.13, scale: 1.0, speed: 0.3 } },
  fusion: { decoration: "plasma", rim: ["refuted", "litmus"], accent: "refuted", body: 1, heat: 0.3, radius: 0.7, morph: { amount: 0.16, scale: 1.2, speed: 0.55 } },
  turbulence: { decoration: "streamlines", rim: ["proved", "litmus"], accent: "proved", body: 1, heat: 0, radius: 0.8, morph: { amount: 0.18, scale: 1.15, speed: 0.42 } },
};

/** For a grand bounty added to the data before it has an object of its own. */
export const orbFallback: OrbConfig = { decoration: "signals", rim: ["litmus", "proved"], accent: "litmus", body: 1, heat: 0, radius: 0.88, morph: calm };

export function orbConfig(id: string): OrbConfig {
  return orbConfigs[id] ?? orbFallback;
}
