# Formal verification of problem-token

What Kani proves, what was abstracted, and what is left. The commands are in `../README.md`
("Verification"). Every claim here is one a tool checked; a "not covered" line means no tool did.

## Kani (proven for all inputs, on `programs/problem-token/src/math.rs`)

`math.rs` holds the program's pure arithmetic and has no Solana types, so Kani can check it. The
instructions call it; no rule is written twice. `scripts/kani.sh` runs the 13 harnesses in about
100 seconds (Kani 0.67.0, CBMC). All pass.

| Harness | What it proves, for every input |
|---|---|
| `share_is_at_most_the_amount` | `share` never overflows or panics and never pays more than the amount (bps up to 10,000) |
| `share_at_the_ends` | 0 bps pays exactly 0; 10,000 bps pays exactly the amount |
| `zero_bps_pays_nothing` | the third wallet gets exactly 0 when `other_bps` is 0 |
| `combine_adds_up_or_refuses` | for any `claimed` and any two shares: either the three parts add up to `claimed` exactly with none over it, or the call is refused. The launchpad's remainder can never wrap around |
| `bps_add_up_is_exact` | `Split::validate` accepts exactly the triples that sum to 10,000 (summed in u32, no overflow) |
| `check_root_is_exact` | `set_root` accepts a total exactly when it did not shrink and is not above `received_total` |
| `a_valid_claim_is_safe` | a claim that passes pays exactly `cumulative - already` (never underflows), `claimed_total + owed` never overflows and stays within `allocated_total`, and the vault keeps its rent floor |
| `two_claims_keep_the_totals_in_order` | two claims in a row keep `claimed_total <= allocated_total` and pay a solver no more than their leaf |
| `replaying_a_claim_is_refused` | claiming the same leaf again pays nothing (`NothingToClaim`) |
| `long_proofs_are_refused` | a proof over `MAX_PROOF_LEN` (20) hashes is refused, whatever the root and leaf |
| `short_proofs_do_not_panic` | `verify` never panics on proofs of 0 to 3 hashes |
| `an_empty_proof_means_leaf_is_root` | an empty proof passes exactly when the leaf is the root |
| `sorted_ignores_argument_order` | a node hashes its two children in the same order whichever way they are passed |

### What was abstracted, and what that costs

1. **The hash.** sha256 is replaced by `kani::any()` in the Merkle harnesses (`stub_node`). The
   results hold for every possible hash function, so they say nothing about sha256 itself: that a
   leaf cannot pass for a node (the `0x00` and `0x01` tags) and that a changed leaf, proof element
   or root fails are *tested* in `tests/props.rs`, not proven.
2. **Width of `share`.** The proof of `share` runs at 32 bits. At 64 bits the solver did not finish
   in five minutes, because it must reason about a symbolic 64-bit product and division. `share`
   is written once as `share_body!` and used at u64 by the program and at u32 by the proof, so the
   algorithm is the same text; but the 64-bit result is *tested* (`share_matches_the_wide_formula`
   against a u128 formula, 256 cases by default) and not proven. The proof also takes
   `amount = q * 10_000 + r` as given instead of computing `/` and `%`.
3. **The two-share sum.** That `solvers + other <= claimed` when the bps add up to 10,000 is the
   fact that keeps the launchpad's remainder from being cut short. Kani could not finish it (two
   symbolic products in one proof ran past ten minutes), so it is *tested*
   (`the_three_shares_add_up_to_the_claim`, with edge amounts such as `u64::MAX`). What *is*
   proven is the safety part: `combine` refuses instead of wrapping, so a wrong share could refuse
   a call but never mint lamports. The paper argument is: with `claimed = q*10_000 + r`, the whole
   units give `q*s + q*o <= q*10_000` and the remainders give
   `floor(r*s/10_000) + floor(r*o/10_000) <= floor(r*(s+o)/10_000) <= r`.
4. **Proofs run on a copy.** `scripts/kani.sh` copies `math.rs` into `target/kani/` and checks that
   copy as a crate of its own (Kani cannot build Anchor). `math.rs` must therefore stay free of
   `use crate::` and of dependencies.

### A real edge case the checks found

`plan_claim` used `floor.saturating_add(owed)`, so with a vault of exactly `u64::MAX` lamports a
claim could pass the rent check and leave the vault below its floor. It is now `checked_add`,
and an overflow is refused as `VaultBelowRent`. It cannot happen on chain (the total supply of SOL
is far below `u64::MAX`), so this is hardening, not a live bug. The property test
`a_claim_pays_the_difference_and_keeps_the_totals_in_order` found it, and
`a_vault_cannot_pay_past_its_rent_floor_at_the_top_of_u64` pins it.

## Not provable with Kani

* `move_lamports`, `pay_wallet` and every instruction: they use `AccountInfo`, syscalls and CPIs.
  The same-account rule (a move from an account to itself would credit it and never debit it) is
  checked by `a_fee_wallet_that_is_the_launch_account_is_refused_by_name` and by the fuzz test,
  which picks the `launch` account as a fee wallet at random.
* Anything inside DAMM v2, Metaplex, the token program or the Solana runtime.

## Certora Solana Prover

Not run. We tried to set it up and stopped, so nothing here is claimed. If someone runs it later,
the properties below are the ones to prove. They are written here so they are not lost; none of them is claimed.

1. `claim_fees` leaves the `launch` account's lamports unchanged.
2. `claim_fees` never moves lamports from an account to itself, whatever the fee wallets are.
3. After `claim_fees`, `distribution.received_total` grew by exactly `share(claimed, solver_bps)`
   and the distribution account's lamports grew by the same amount (plus its rent on first use).
4. `claim_solver` lowers the distribution account's lamports by exactly `owed`, raises the
   solver's by `owed`, and sets `claimed_total` to its old value plus `owed`.
5. `claimed_total <= allocated_total <= received_total` holds before and after every instruction.
6. `allocated_total` never decreases; `set_root` is the only instruction that writes it.
7. The distribution account's lamports never fall below its rent-exempt minimum.
8. Only the signer named in `config.root_authority` can run `set_root`; only the solver named in
   the leaf can claim it (the leaf contains the solver's key and the solver must sign).
9. No instruction other than `launch` changes the pool's locked liquidity (the program never
   calls anything on DAMM v2 except `claim_position_fee`, `swap` and `permanent_lock_position`).
