// Each design has its own voice in type. tokens.css picks the set for the active theme by naming these
// families in --type-display / --type-body / --type-code. The CSS is bundled with the site (no Google
// request); the browser fetches a font file only when a page uses that family, so only the active
// theme's fonts download.
import "@fontsource-variable/schibsted-grotesk"; // Paper: tight grotesk headings
import "@fontsource-variable/instrument-sans"; // Paper: open sans text
import "@fontsource/ibm-plex-mono/400.css"; // Paper: plain mono for commands
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource-variable/newsreader"; // Ink: a reading serif for headings
import "@fontsource-variable/public-sans"; // Ink: a calm sans for text
import "@fontsource-variable/jetbrains-mono"; // Ink: code
import "@fontsource-variable/atkinson-hyperlegible-next"; // High contrast: drawn by the Braille Institute for low vision
import "@fontsource/atkinson-hyperlegible-mono/400.css";
import "@fontsource/atkinson-hyperlegible-mono/700.css";
