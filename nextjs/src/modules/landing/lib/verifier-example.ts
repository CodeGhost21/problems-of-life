// Copied word for word from the litmas README ("A first program"), main at b0f0c85.
// Code and terminal output are not translated.
export const checkCommand = "uvx chemlean burn.chem.py";

export const okOutput = `CH4 + 2 O2 -> CO2 + 2 H2O
burn.chem.py: ok (1 assertions, 1 theorems)`;

export const errorOutput = `burn.chem.py:11: error: not balanced: CH4 + O2 -> CO2 + H2O
  H: 4 on the left, 2 on the right
  O: 2 on the left, 3 on the right`;

export const verifierUrl = "https://github.com/tinyhumansai/litmas";
