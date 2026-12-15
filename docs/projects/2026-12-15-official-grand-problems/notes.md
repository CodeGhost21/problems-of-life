# Official grand problems

## 2026-12-15

The owner requires the nine whole-goal Python/totum statements to be official catalog problems, not community submissions. Official programs without a pinned acceptance claim now display their full source and a Formalization incomplete badge. A theorem-name-only stored statement marks this state; proof intake rejects it until a real statement is pinned. Existing statement hashes and completed formalizations keep their meaning.

The grand-bounty cards link to their full official goals. Added the three-body goal to the bounty list. Full scientific targets remain in the database; no problem files or private reference proofs are stored in this repository.

Regression tests cover catalog conversion and the official incomplete page, its full source, raw download and absence of a proof-submission form. The server also tests that incomplete official programs are not accepted as proof submissions or answerable views.

The owner also requires the full statements to build on existing totum programs, not disconnected models. The database programs now import and consume the pinned library through use(): Kerr curvature and semiclassical/quantum programs for black holes, interacting_bodies for three-body dynamics, viscous_flow.Flow for the full 3D PDE residual, plasma and nuclear_reactions for fusion, and the chemistry, diffusion and superconductivity programs for their respective goals. Validity ranges and measured-constant uncertainty are explicit. A universal three-body force-normalization lemma was checked with totum, while global integration and scientific/evidence bridges remain open. Private test inputs and reference proofs remain outside this repository.

The toolkit now recognizes explicitly registered database-only bounty pieces offline without inventing a live status, and reads an incomplete official program from the catalog without falling back to community proposals. Both regressions were reproduced first. Native CI also exposed a ledger publisher defect: a new orphan ledger worktree inherited the workflow's sparse checkout and git add refused the first ledger file. A temporary local bare-repository regression reproduced it. Disabling sparse checkout on that new ledger worktree fixes publication without changing ledger contents or chain rules.
