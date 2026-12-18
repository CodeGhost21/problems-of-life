//! The program's pure arithmetic: no Solana types, no accounts, no syscalls.
//!
//! It lives apart so Kani can prove things about it for every input (see `proofs` below and
//! `FORMAL.md`), and so property tests can hammer it without a chain. Everything here is
//! called by the instructions; none of the rules are written twice.
//!
//! This file must stay free of `use crate::...` and of any dependency, so that
//! `kani src/math.rs` can check it on its own.

/// The three fee shares are in basis points and must add up to this (100%).
pub const BPS_TOTAL: u16 = 10_000;

/// A tree of 2^20 leaves is a million solvers. A longer proof is refused, to bound the compute.
pub const MAX_PROOF_LEN: usize = 20;

/// The body of `share_parts`, written once for any unsigned width `$t`. The program uses it at
/// u64; the Kani proofs also run it at u32 (see `proofs`), where the solver can finish.
macro_rules! share_body {
    ($t:ty, $q:expr, $r:expr, $bps:expr) => {
        $q * $bps as $t + $r * $bps as $t / BPS_TOTAL as $t
    };
}

/// `amount * bps / 10_000`, rounded down, for `bps <= 10_000`.
///
/// It splits `amount = q * 10_000 + r` and adds `q * bps` to `r * bps / 10_000`. That is exactly
/// `floor(amount * bps / 10_000)`, because the `q` part has no remainder, and it stays in u64:
/// `q * bps` is at most `amount` and `r * bps` is under 10^8. A u128 product gives the same answer
/// (`tests/props.rs` checks that), but a symbolic 128-bit product and division is too heavy for
/// Kani to prove over every input. A `bps` over 10,000 would overflow, so callers must pass
/// validated shares (`bps_add_up`).
pub fn share(amount: u64, bps: u16) -> u64 {
    share_parts(amount / BPS_TOTAL as u64, amount % BPS_TOTAL as u64, bps)
}

/// The body of `share`, given `amount` already cut into `q = amount / 10_000` and
/// `r = amount % 10_000`. Kani proves the properties here, where the only division is of a
/// number under 10^8, then relies on the identity `amount == q * 10_000 + r`.
pub fn share_parts(q: u64, r: u64, bps: u16) -> u64 {
    share_body!(u64, q, r, bps)
}

/// True if the three shares add up to exactly 100%. Summed in u32, so it cannot overflow.
pub fn bps_add_up(launchpad_bps: u16, solver_bps: u16, other_bps: u16) -> bool {
    launchpad_bps as u32 + solver_bps as u32 + other_bps as u32 == BPS_TOTAL as u32
}

/// What each of the three recipients gets from one claim of fees, in lamports.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Shares {
    /// The launchpad's part. It takes the rounding remainder.
    pub launchpad: u64,
    /// The solvers' part, which goes into the distribution account.
    pub solvers: u64,
    /// The third wallet's part. Exactly 0 when its basis points are 0.
    pub other: u64,
}

/// Splits `claimed` lamports three ways. The solvers and the third wallet get their share rounded
/// down; the launchpad gets what is left, so the three always add up to `claimed`.
/// `None` only if `solver_bps + other_bps` is over 100%, which a valid split never is.
pub fn split_amounts(claimed: u64, solver_bps: u16, other_bps: u16) -> Option<Shares> {
    combine(
        claimed,
        share(claimed, solver_bps),
        share(claimed, other_bps),
    )
}

/// Gives the launchpad what is left of `claimed` after the two rounded-down shares. `None` if the
/// two shares are together more than `claimed`, so a bad share can refuse the call but can never
/// wrap around or mint lamports. When it is `Some`, the three parts add up to `claimed` exactly.
pub fn combine(claimed: u64, solvers: u64, other: u64) -> Option<Shares> {
    let launchpad = claimed.checked_sub(solvers)?.checked_sub(other)?;
    Some(Shares {
        launchpad,
        solvers,
        other,
    })
}

/// Why `check_root` refused a new allocated total.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RootError {
    /// The new total is below the old one.
    Shrank,
    /// The new total is more than the distribution account has received.
    TooHigh,
}

/// The two rules for a new allocated total: it never shrinks, and never passes what was received.
pub fn check_root(new_total: u64, old_total: u64, received_total: u64) -> Result<(), RootError> {
    if new_total < old_total {
        return Err(RootError::Shrank);
    }
    if new_total > received_total {
        return Err(RootError::TooHigh);
    }
    Ok(())
}

/// Why `plan_claim` refused a solver's claim.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ClaimError {
    /// The leaf is not above what the solver already took.
    NothingToClaim,
    /// Adding the amount to the running total overflowed.
    Overflow,
    /// The payment would pass the total the root allocated.
    TooHigh,
    /// The distribution account would drop below its rent-exempt minimum.
    VaultBelowRent,
}

/// What a valid claim pays, and the running total after it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Claim {
    /// Lamports paid to the solver now: `cumulative - already_claimed`.
    pub owed: u64,
    /// The distribution account's `claimed_total` after this payment.
    pub paid_total: u64,
}

/// Works out one solver claim, with the same checks in the same order as `claim_solver`.
///
/// * `cumulative`: the solver's leaf amount. `already`: what they have taken before.
/// * `claimed_total`, `allocated_total`: the distribution account's running totals.
/// * `vault_lamports`, `floor`: its balance and its rent-exempt minimum.
pub fn plan_claim(
    cumulative: u64,
    already: u64,
    claimed_total: u64,
    allocated_total: u64,
    vault_lamports: u64,
    floor: u64,
) -> Result<Claim, ClaimError> {
    let owed = cumulative
        .checked_sub(already)
        .filter(|n| *n > 0)
        .ok_or(ClaimError::NothingToClaim)?;
    let paid_total = claimed_total
        .checked_add(owed)
        .ok_or(ClaimError::Overflow)?;
    if paid_total > allocated_total {
        return Err(ClaimError::TooHigh);
    }
    // `floor + owed` over u64 can never be covered, so it is refused too (a saturating add
    // would let a vault of exactly `u64::MAX` pass, and pay it below its floor).
    match floor.checked_add(owed) {
        Some(need) if vault_lamports >= need => {}
        _ => return Err(ClaimError::VaultBelowRent),
    }
    Ok(Claim { owed, paid_total })
}

/// The two children of a node in the order they are hashed: smaller first.
pub fn sorted<'a>(a: &'a [u8; 32], b: &'a [u8; 32]) -> (&'a [u8; 32], &'a [u8; 32]) {
    if a <= b {
        (a, b)
    } else {
        (b, a)
    }
}

/// True if walking `proof` up from `leaf` reaches `root`, hashing each step with `node`.
/// A proof over `MAX_PROOF_LEN` hashes is refused before any hashing. The hash is a parameter so
/// the proofs can stand in a stub for it.
pub fn verify_proof<F>(root: &[u8; 32], proof: &[[u8; 32]], leaf: [u8; 32], node: F) -> bool
where
    F: Fn(&[u8; 32], &[u8; 32]) -> [u8; 32],
{
    proof.len() <= MAX_PROOF_LEN && proof.iter().fold(leaf, |acc, p| node(&acc, p)) == *root
}

/// Kani proofs. Run with `kani programs/problem-token/src/math.rs` (see `FORMAL.md`).
#[cfg(kani)]
mod proofs {
    use super::*;

    /// `share_parts` at 32 bits: the same body (`share_body!`), a narrower number. A symbolic
    /// 64-bit product is beyond what the SAT solver can finish (it ran over five minutes), so the
    /// properties below are proven at 32 bits for every input, and tested at 64 bits by
    /// `tests/props.rs`. The algorithm does not depend on the width; the width only bounds `q`.
    fn share_parts_32(q: u32, r: u32, bps: u16) -> u32 {
        share_body!(u32, q, r, bps)
    }

    /// Any 32-bit amount as `(amount, q, r)` with `amount = q * 10_000 + r` and `r < 10_000`,
    /// picked without a division. `share` computes the same pair with `/` and `%`.
    fn any_amount() -> (u32, u32, u32) {
        let (q, r): (u32, u32) = (kani::any(), kani::any());
        kani::assume(r < BPS_TOTAL as u32);
        kani::assume(q <= (u32::MAX - r) / BPS_TOTAL as u32);
        (q * BPS_TOTAL as u32 + r, q, r)
    }

    /// `share` never panics (no overflow) and never pays more than the amount, for every
    /// 32-bit amount and every valid bps.
    #[kani::proof]
    fn share_is_at_most_the_amount() {
        let (amount, q, r) = any_amount();
        let bps: u16 = kani::any();
        kani::assume(bps <= BPS_TOTAL);
        assert!(share_parts_32(q, r, bps) <= amount);
    }

    /// 0 basis points is exactly 0, and 100% is exactly the amount.
    #[kani::proof]
    fn share_at_the_ends() {
        let (amount, q, r) = any_amount();
        assert_eq!(share_parts_32(q, r, 0), 0);
        assert_eq!(share_parts_32(q, r, BPS_TOTAL), amount);
    }

    /// `combine` never panics, for every `claimed` and every pair of shares. When it returns
    /// parts, they add up to `claimed` exactly and none is over it; when the two shares are
    /// together more than `claimed`, it refuses. So the launchpad's remainder can never wrap
    /// around, whatever `share` returns.
    #[kani::proof]
    fn combine_adds_up_or_refuses() {
        let (claimed, solvers, other): (u64, u64, u64) = (kani::any(), kani::any(), kani::any());
        match combine(claimed, solvers, other) {
            Some(r) => {
                assert_eq!((r.solvers, r.other), (solvers, other));
                assert!(r.launchpad <= claimed && r.solvers <= claimed && r.other <= claimed);
                let sum = r.launchpad as u128 + r.solvers as u128 + r.other as u128;
                assert_eq!(sum, claimed as u128);
            }
            None => assert!(solvers as u128 + other as u128 > claimed as u128),
        }
    }

    /// A valid split's two zero cases: 0 bps gives exactly 0, for any `(q, r)`.
    #[kani::proof]
    fn zero_bps_pays_nothing() {
        let (_, q, r) = any_amount();
        assert_eq!(share_parts_32(q, r, 0), 0);
    }

    /// `bps_add_up` is exact: true only when the sum is 10,000, for every u16 triple.
    #[kani::proof]
    fn bps_add_up_is_exact() {
        let (l, s, o): (u16, u16, u16) = (kani::any(), kani::any(), kani::any());
        let sum = l as u64 + s as u64 + o as u64;
        assert_eq!(bps_add_up(l, s, o), sum == BPS_TOTAL as u64);
    }

    /// `check_root` accepts exactly the totals that did not shrink and are within what was received.
    #[kani::proof]
    fn check_root_is_exact() {
        let (new, old, recv): (u64, u64, u64) = (kani::any(), kani::any(), kani::any());
        let ok = check_root(new, old, recv).is_ok();
        assert_eq!(ok, new >= old && new <= recv);
    }

    /// A claim that passes never underflows or overflows, pays exactly `cumulative - already`,
    /// stays within the allocated total, and leaves the vault at or above its rent floor.
    #[kani::proof]
    fn a_valid_claim_is_safe() {
        let (cumulative, already, claimed_total, allocated): (u64, u64, u64, u64) =
            (kani::any(), kani::any(), kani::any(), kani::any());
        let (vault, floor): (u64, u64) = (kani::any(), kani::any());
        if let Ok(c) = plan_claim(cumulative, already, claimed_total, allocated, vault, floor) {
            assert!(c.owed > 0);
            assert_eq!(c.owed as u128, cumulative as u128 - already as u128);
            assert_eq!(c.paid_total as u128, claimed_total as u128 + c.owed as u128);
            assert!(c.paid_total <= allocated);
            assert!(vault as u128 - c.owed as u128 >= floor as u128);
        }
    }

    /// Starting from `claimed_total <= allocated_total`, a run of two claims keeps the invariant
    /// and the solver's own total never exceeds their latest leaf.
    #[kani::proof]
    fn two_claims_keep_the_totals_in_order() {
        let (c1, c2, allocated): (u64, u64, u64) = (kani::any(), kani::any(), kani::any());
        let (vault, floor): (u64, u64) = (kani::any(), kani::any());
        let mut claimed_total = 0u64;
        let mut already = 0u64;
        if let Ok(a) = plan_claim(c1, already, claimed_total, allocated, vault, floor) {
            claimed_total = a.paid_total;
            already = c1;
            assert!(claimed_total <= allocated);
            if let Ok(b) = plan_claim(c2, already, claimed_total, allocated, vault, floor) {
                assert!(b.paid_total <= allocated);
                assert!(b.paid_total >= claimed_total);
                // What the solver took in all is `already + owed`, which is the new leaf.
                assert_eq!(already as u128 + b.owed as u128, c2 as u128);
            }
        }
    }

    /// Replaying the same leaf pays nothing the second time.
    #[kani::proof]
    fn replaying_a_claim_is_refused() {
        let (cumulative, claimed_total, allocated, vault, floor): (u64, u64, u64, u64, u64) = (
            kani::any(),
            kani::any(),
            kani::any(),
            kani::any(),
            kani::any(),
        );
        let r = plan_claim(
            cumulative,
            cumulative,
            claimed_total,
            allocated,
            vault,
            floor,
        );
        assert_eq!(r, Err(ClaimError::NothingToClaim));
    }

    /// A stand-in for the node hash: any function of the two children. The real one is sha256,
    /// which Kani cannot unroll; the proof below holds for every possible hash function.
    fn stub_node(_: &[u8; 32], _: &[u8; 32]) -> [u8; 32] {
        kani::any()
    }

    /// `verify_proof` never panics, and refuses every proof over `MAX_PROOF_LEN` hashes, whatever
    /// the root and leaf are. (The proof is a slice of any length up to 21 here, the bound that
    /// matters; the hash is abstracted.)
    #[kani::proof]
    #[kani::unwind(23)]
    fn long_proofs_are_refused() {
        let proof: [[u8; 32]; MAX_PROOF_LEN + 1] = kani::any();
        let len: usize = kani::any();
        kani::assume(len > MAX_PROOF_LEN && len <= MAX_PROOF_LEN + 1);
        let (root, leaf): ([u8; 32], [u8; 32]) = (kani::any(), kani::any());
        assert!(!verify_proof(&root, &proof[..len], leaf, stub_node));
    }

    /// `verify_proof` on a short proof never panics (with the hash abstracted).
    #[kani::proof]
    #[kani::unwind(34)]
    fn short_proofs_do_not_panic() {
        let proof: [[u8; 32]; 3] = kani::any();
        let len: usize = kani::any();
        kani::assume(len <= 3);
        let (root, leaf): ([u8; 32], [u8; 32]) = (kani::any(), kani::any());
        let _ = verify_proof(&root, &proof[..len], leaf, stub_node);
    }

    /// An empty proof is valid exactly when the leaf is the root.
    #[kani::proof]
    fn an_empty_proof_means_leaf_is_root() {
        let (root, leaf): ([u8; 32], [u8; 32]) = (kani::any(), kani::any());
        assert_eq!(verify_proof(&root, &[], leaf, stub_node), root == leaf);
    }

    /// `sorted` returns the same pair for either argument order.
    #[kani::proof]
    #[kani::unwind(34)]
    fn sorted_ignores_argument_order() {
        let (a, b): ([u8; 32], [u8; 32]) = (kani::any(), kani::any());
        assert_eq!(sorted(&a, &b), sorted(&b, &a));
    }
}
