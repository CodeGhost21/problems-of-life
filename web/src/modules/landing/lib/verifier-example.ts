// The example from the totum README ("A first program") at v0.4.0, our pin (verifier/totum.txt), with
// its output copied word for word from a run of that release on 2026-12-14, passing and with the
// reaction's two numbers left out. One change: the README says `uvx totum burn.totum.py`; the command
// here names the release the judges run. Without it uv may pick an older Python, and on Python below
// 3.14 it quietly gets totum 0.3.0, which refuses *.totum.py.
// Code and terminal output are not translated.
/** burn.totum.py, word for word from that README. */
export const exampleProgram = "# Build molecules from atoms. `H * 4` is four hydrogen atoms.\nmethane = molecule(C + H * 4)\noxygen = molecule(O * 2)\ncarbon_dioxide = molecule(C + O * 2)\nwater = molecule(H * 2 + O)\n\n# `>>` is the arrow of a reaction. This line is an error unless both sides have\n# the same atoms and the same charge.\nburn = reaction(methane + 2 * oxygen >> carbon_dioxide + 2 * water)\n\n# An assert is a claim on one line. `exact` keeps 18.015 from being rounded.\nassert mass(water) == exact(\"18.015\")\n\n\n# A theorem is a claim with a name, and can take several steps.\n@theorem\ndef oxygen_runs_out():\n    \"\"\"5 methane burn in 6 oxygen until the oxygen is gone. 2 are left.\"\"\"\n    # Start with 5 methane and 6 oxygen, and let the reaction happen until it stops.\n    after = simulate([burn], 5 * methane + 6 * oxygen, steps=100)\n    # Each methane uses two oxygen, so three burn and two are left over.\n    return amount(oxygen, after) == 0 and amount(methane, after) == 2\n\n\n# The program starts here, but only if every claim above is true.\n@main\ndef burn_methane():\n    \"\"\"Print the reaction balanced, with the smallest whole numbers.\"\"\"\n    # `balance` finds the numbers for you.\n    print(balance(methane + oxygen >> carbon_dioxide + water))  # CH4 + 2 O2 -> CO2 + 2 H2O\n";

/** The command, naming the release the judges run (`totumVersion` from GET /api/catalog/site). */
export const checkCommand = (totumVersion: string) => `uvx totum@${totumVersion} burn.totum.py`;

export const okOutput = `CH4 + 2 O2 -> CO2 + 2 H2O
burn.totum.py: ok (1 assertions, 1 theorems)`;

export const errorOutput = `burn.totum.py:9: error: not balanced: CH4 + O2 -> CO2 + H2O
  H: 4 on the left, 2 on the right
  O: 2 on the left, 3 on the right`;

export const verifierUrl = "https://github.com/tinyhumansai/totum";
