import { Archivo, JetBrains_Mono } from "next/font/google";

// Two families, one job each. Archivo, variable in weight and width, for all text: headings bold and
// condensed (font-display, tokens.css), body regular. JetBrains Mono for code, commands and output.
const sans = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-sans-family" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-family" });

/** Class names that define the font variables. Put on <html>. */
export const fontVariables = `${sans.variable} ${mono.variable}`;
