import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
  IBM_Plex_Mono,
  Instrument_Sans,
  JetBrains_Mono,
  Newsreader,
  Public_Sans,
  Schibsted_Grotesk,
} from "next/font/google";

// Each design has its own voice in type. tokens.css picks the set for the active theme by
// pointing --font-display / --font-body / --font-code at these variables.
// Only Paper (the default) is preloaded; the others download when their theme is chosen.

// Paper: a lab label. Tight grotesk headings, open sans text, plain mono for commands.
const paperDisplay = Schibsted_Grotesk({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-paper-display" });
const paperBody = Instrument_Sans({ subsets: ["latin"], variable: "--font-paper-body" });
const paperCode = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-paper-code" });

// Ink: an observatory logbook at night. A reading serif for headings, a calm sans for text.
const inkDisplay = Newsreader({ subsets: ["latin"], variable: "--font-ink-display", preload: false });
const inkBody = Public_Sans({ subsets: ["latin"], variable: "--font-ink-body", preload: false });
const inkCode = JetBrains_Mono({ subsets: ["latin"], variable: "--font-ink-code", preload: false });

// High contrast: Atkinson Hyperlegible, drawn by the Braille Institute for low vision.
const contrastText = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-contrast-text", preload: false });
const contrastCode = Atkinson_Hyperlegible_Mono({ subsets: ["latin"], variable: "--font-contrast-code", preload: false });

/** Class names that define every design's font variables. Put on <html>. */
export const fontVariables = [
  paperDisplay, paperBody, paperCode,
  inkDisplay, inkBody, inkCode,
  contrastText, contrastCode,
].map((font) => font.variable).join(" ");
