// Copied word for word from the totum README ("A first program") at v0.3.0, the release on PyPI.
// Later READMEs name files *.totum.py, which totum 0.3.0 refuses; checked with `uvx totum` 0.3.0 on 2026-12-14.
// Code and terminal output are not translated.
export const checkCommand = "uvx totum burn.chem.py";

export const okOutput = `CH4 + 2 O2 -> CO2 + 2 H2O
burn.chem.py: ok (1 assertions, 1 theorems)`;

export const errorOutput = `burn.chem.py:11: error: not balanced: CH4 + O2 -> CO2 + H2O
  H: 4 on the left, 2 on the right
  O: 2 on the left, 3 on the right`;

export const verifierUrl = "https://github.com/tinyhumansai/totum";
