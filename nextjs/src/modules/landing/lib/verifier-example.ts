// The example from the totum README ("A first program") at 3ae335d, our pin (verifier/totum.txt), with
// its output copied word for word from that commit: run on 2026-12-14, passing and with the reaction's
// two numbers left out. One change: the README says `uvx totum burn.totum.py`, which installs totum
// 0.3.0 from PyPI, and 0.3.0 refuses *.totum.py ("the name of a program must end in '.chem.py'"). So
// the command names the pinned commit. Once PyPI has a totum that takes *.totum.py, use the README's.
// Code and terminal output are not translated.
export const checkCommand = "uvx --from git+https://github.com/tinyhumansai/totum@3ae335d totum burn.totum.py";

export const okOutput = `CH4 + 2 O2 -> CO2 + 2 H2O
burn.totum.py: ok (1 assertions, 1 theorems)`;

export const errorOutput = `burn.totum.py:9: error: not balanced: CH4 + O2 -> CO2 + H2O
  H: 4 on the left, 2 on the right
  O: 2 on the left, 3 on the right`;

export const verifierUrl = "https://github.com/tinyhumansai/totum";
