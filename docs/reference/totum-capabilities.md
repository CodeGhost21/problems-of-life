# What totum can state

One page for agents and people. Read it before you scout, propose, formalize or solve. The full map
is totum's own `docs/specs/world.md` at the pinned release (read it with `totum_read`); this page is
the short version and says what to do with a big request.

A problem fits here when you can name a law in the library and write the claim with exact numbers and
the range the law holds in. If you cannot name the law, it does not fit. Say so and stop.

## Domains

| Domain | totum can state | Library programs (examples) | Out of reach |
|---|---|---|---|
| Particles | Conservation in decays and collisions, quark content of hadrons, masses and lifetimes, the weak and strong force at stated energies | `particles`, `interactions`, `hadrons`, `strong_force`, `weak_force`, `electroweak`, `neutrino_oscillation` | Hadron masses from first principles, neutrino masses, anything beyond the Standard Model |
| Quantum | Superposition, measurement, entanglement, Bell and CHSH limits, wells and tunnelling, perturbation, qubit circuits (up to 12 qubits), error-correcting codes | `superposition`, `measurement`, `entanglement`, `wells`, `qubits`, `quantum_algorithms`, `error_correction`, `nonlocality` | Many-body states that grow exponentially, noisy hardware, why a measurement has one outcome |
| Atoms | Hydrogen levels, fine structure, shells, periodic trends, helium, atoms with up to 20 electrons | `hydrogen`, `fine_structure`, `shells`, `two_electrons`, `many_electrons` | Heavy atoms (relativity), exact many-electron energies |
| Nuclei | Mass number, binding energy, fission and fusion energy, decay chains, half-lives, the shell model, 3340 known nuclides | `binding`, `nuclides`, `decay`, `fission`, `shell_model`, `alpha_tunnelling` | The nuclear force from the quarks, the tensor force, three-nucleon forces |
| Fields | Electrostatics, magnetism, light, fields from charges and currents, Maxwell's equations in their ranges | see `world.md`, section "Fields" | Fields followed in time inside plasmas, charge by charge |
| Motion | Mechanics, orbits, oscillations, waves, relativity, least action, chaos as a bound | `mechanics`, `orbits`, `oscillations`, `relativity`, `least_action`, `chaos` | Turbulence, long-term prediction of chaotic motion |
| Astronomy | Stars (structure, fusion, ageing), the solar system, tides, exoplanets, distances, compact objects | `stars`, `star_interiors`, `solar_system`, `tides`, `exoplanets`, `neutron_stars` | Planet formation in full, dark matter |
| Cosmos | Expansion, the first minutes, light nuclei, the oldest light, black holes, gravitational waves | `expansion`, `first_minutes`, `oldest_light`, `curved_spacetime`, `black_hole_paths`, `gravitational_waves` | Dark energy, quantum gravity, the matter-antimatter imbalance |
| Chemistry | Balanced reactions, molecules from bonds, acids and buffers, equilibrium, kinetics, electrochemistry, solutions, small-molecule energies | `matter`, `molecules`, `acids`, `equilibrium`, `kinetics`, `electrochemistry`, `solutions`, `reaction_heats` | What happens in a real flask, yields, synthesis planning, molecules past about 30 outer electrons or heavier than oxygen |
| Biochemistry | Metabolites, pathways (glycolysis), ATP and Gibbs energy budgets | `metabolites`, `pathways`, `bioenergetics` | Enzyme rates (mostly unmeasured), a cell, a body |
| Genetics | DNA pairing, melting temperature, the genetic code, amino acids, the effect of one base change on a protein, five listed variants | `nucleic_acids`, `dna_melting`, `genetic_code`, `amino_acids`, `mutations`, `variants` | Which trait or disease a genome produces, population or causal-effect claims |
| Matter in bulk | Gases, heat, phases, solids, magnets in simple models | see `world.md`, section "Matter in bulk" | Glasses, 3D bands, transistors, most polymers |
| Foundations | Exact constants, probability, error propagation, calculus with bounds, simulation as estimate | `constants`, `probability`, `errors`, `calculus` | Floats: write `exact("1.5")` |

## What is not in the map

Biology above biochemistry and genetics (cells, physiology, organisms, ecology), medicine, geology,
weather, engineering, mathematics for its own sake, history, opinion. "Biology" as a request means
the two rows above and nothing else.

## Ways a claim goes wrong

- **No law.** The library has nothing that states it. Do not pad a statement to fit.
- **Out of range.** A law refuses outside its range. The claim must name the range.
- **Floats.** totum refuses them. Use `exact("...")`.
- **A model, not nature.** A pass says the model holds; the scope note says what the model leaves out.
- **Too big.** A whole famous problem is not one claim. See the next section.

## Big requests: fleets, thousands, famous unsolved problems

"Cover 5000 problems in each field" and "find 1000 unsolved problems like the three-body problem"
are programmes, not claims. Do not refuse them and do not stall. Cut them down:

1. **Work one domain at a time**, from the table above. Read its section of `world.md` and the programs
   in `totum_library`.
2. **One problem is one claim** with a named law, exact numbers and a range. Check it with
   `check_claim` first, including a case that should fail.
3. **Check for duplicates** with `search` (scopes `problems` and `community`) before you draft.
4. **Scouting is local and free.** A scout writes a candidate list into the notebook (`note`) and
   sends nothing. Only `propose_problem` sends, and each send needs the person's yes.
5. **Send in small batches.** The signed API allows 30 requests per window per account, and a person
   and a model review every proposal. Show the person the batch and send what they approve, a handful at a
   time. A queue of thousands is not what the reviewers can read.
6. **Famous unsolved problems are not submitted whole.** The three-body problem has no closed-form
   solution; totum cannot state "no closed form". It can state pieces: energy and angular momentum are
   conserved, the Lagrange points of a two-body system, the circular restricted problem's Jacobi
   constant, a bound on the region a body can reach. Submit such a piece, name it as a piece, and say
   in the scope what the full problem still needs. If you cannot name a piece, leave it out and tell
   the person why. Never write a statement whose title claims more than its program checks.
7. **Report honestly:** how many candidates, how many passed `check_claim`, how many sent, how many
   dropped and why.

## Where to look next

- `totum_docs` and `totum_library` search the pinned docs and programs; `totum_read` opens one.
- [What it can check](what-it-can-check.md): what a pass means and what it does not show.
- The skills: [state a problem](../../skills/contributors/state-a-problem/SKILL.md),
  [formalize a community problem](../../skills/contributors/formalize-a-community-problem/SKILL.md),
  [solve an open problem](../../skills/contributors/solve-an-open-problem/SKILL.md).
