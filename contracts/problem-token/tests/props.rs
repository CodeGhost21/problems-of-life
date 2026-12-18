//! Property tests for the pure logic: the fee maths, `Split::validate`, the claim arithmetic and
//! the Merkle code. No chain, so they run in a second or two.
//!
//! Set `POL_PROP_CASES` to run more cases per property (default 256; try 100000 locally).
//! Run: `cargo test --features client --test props`.
use anchor_lang::prelude::Pubkey;
use problem_token::math::{self, ClaimError, RootError, BPS_TOTAL, MAX_PROOF_LEN};
use problem_token::{merkle, Split};
use proptest::prelude::*;

/// How many cases each property runs: `POL_PROP_CASES`, or 256.
fn cases() -> u32 {
    std::env::var("POL_PROP_CASES")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(256)
}

/// A proptest config with the case count from the environment and a fixed seed, so a CI run
/// is the same every time.
fn config() -> ProptestConfig {
    ProptestConfig {
        cases: cases(),
        rng_algorithm: proptest::test_runner::RngAlgorithm::ChaCha,
        failure_persistence: None,
        ..ProptestConfig::default()
    }
}

/// Three basis-point values that add up to exactly 10,000.
fn valid_bps() -> impl Strategy<Value = (u16, u16, u16)> {
    (0..=BPS_TOTAL, 0..=BPS_TOTAL).prop_map(|(a, b)| {
        let (lo, hi) = (a.min(b), a.max(b));
        (lo, hi - lo, BPS_TOTAL - hi)
    })
}

/// Amounts that mix the edges (0, 1, u64::MAX) with the whole range.
fn amount() -> impl Strategy<Value = u64> {
    prop_oneof![
        Just(0u64),
        Just(1),
        Just(u64::MAX),
        Just(u64::MAX - 1),
        any::<u64>()
    ]
}

/// A split with the given basis points and throwaway wallets.
fn split(l: u16, s: u16, o: u16) -> Split {
    Split {
        launchpad_wallet: Pubkey::new_unique(),
        other_wallet: Pubkey::new_unique(),
        launchpad_bps: l,
        solver_bps: s,
        other_bps: o,
    }
}

/// A leaf for a random solver and amount, from 32 bytes of key.
fn leaf_of(key: [u8; 32], amount: u64) -> [u8; 32] {
    merkle::leaf(&Pubkey::new_from_array(key), amount)
}

proptest! {
    #![proptest_config(config())]

    /// `share` is the u128 formula `amount * bps / 10_000` for every amount and valid bps.
    #[test]
    fn share_matches_the_wide_formula(a in amount(), bps in 0..=BPS_TOTAL) {
        let wide = ((a as u128) * (bps as u128) / 10_000) as u64;
        prop_assert_eq!(math::share(a, bps), wide);
        prop_assert!(math::share(a, bps) <= a);
    }

    /// The three shares add up to `claimed` exactly and none passes it; the third is 0 when its
    /// bps is 0.
    #[test]
    fn the_three_shares_add_up_to_the_claim(a in amount(), (l, s, o) in valid_bps()) {
        let r = math::split_amounts(a, s, o).expect("a valid split never fails");
        prop_assert_eq!(r.launchpad as u128 + r.solvers as u128 + r.other as u128, a as u128);
        prop_assert!(r.launchpad <= a && r.solvers <= a && r.other <= a);
        if o == 0 { prop_assert_eq!(r.other, 0); }
        if s == 0 { prop_assert_eq!(r.solvers, 0); }
        // The launchpad never gets less than its own rounded-down share.
        prop_assert!(r.launchpad >= math::share(a, l));
    }

    /// `Split::validate` accepts exactly the triples that add up to 10,000.
    #[test]
    fn validate_accepts_only_splits_that_add_to_100_percent(
        l in any::<u16>(), s in any::<u16>(), o in any::<u16>()
    ) {
        let want = l as u64 + s as u64 + o as u64 == 10_000;
        prop_assert_eq!(split(l, s, o).validate().is_ok(), want);
    }

    /// `Split::validate` accepts every triple built to add up.
    #[test]
    fn validate_accepts_every_valid_split((l, s, o) in valid_bps()) {
        prop_assert!(split(l, s, o).validate().is_ok());
    }

    /// `check_root` accepts exactly the totals that did not shrink and are within what came in.
    #[test]
    fn a_root_total_never_shrinks_and_never_passes_what_was_received(
        new in amount(), old in amount(), recv in amount()
    ) {
        let got = math::check_root(new, old, recv);
        match got {
            Ok(()) => prop_assert!(new >= old && new <= recv),
            Err(RootError::Shrank) => prop_assert!(new < old),
            Err(RootError::TooHigh) => prop_assert!(new >= old && new > recv),
        }
    }

    /// `plan_claim` matches a plain u128 model, and a paid claim never breaks the totals.
    #[test]
    fn a_claim_pays_the_difference_and_keeps_the_totals_in_order(
        cum in amount(), already in amount(), claimed_total in amount(),
        allocated in amount(), vault in amount(), floor in amount()
    ) {
        let got = math::plan_claim(cum, already, claimed_total, allocated, vault, floor);
        match got {
            Ok(c) => {
                prop_assert_eq!(c.owed as u128, cum as u128 - already as u128);
                prop_assert!(c.owed > 0);
                prop_assert_eq!(c.paid_total as u128, claimed_total as u128 + c.owed as u128);
                prop_assert!(c.paid_total <= allocated);
                prop_assert!(vault as u128 >= floor as u128 + c.owed as u128);
            }
            Err(ClaimError::NothingToClaim) => prop_assert!(cum <= already),
            Err(ClaimError::Overflow) => {
                prop_assert!(claimed_total as u128 + (cum - already) as u128 > u64::MAX as u128)
            }
            Err(ClaimError::TooHigh) => prop_assert!(
                claimed_total as u128 + (cum - already) as u128 > allocated as u128),
            Err(ClaimError::VaultBelowRent) => prop_assert!(
                (vault as u128) < floor as u128 + (cum - already) as u128),
        }
    }

    /// Build then verify: every leaf of any tree (1 leaf, odd counts, many) proves, and its proof
    /// is never longer than `MAX_PROOF_LEN`.
    #[test]
    fn every_leaf_of_every_built_tree_verifies(
        entries in prop::collection::vec((any::<[u8; 32]>(), any::<u64>()), 1..70)
    ) {
        let leaves: Vec<[u8; 32]> = entries.iter().map(|(k, a)| leaf_of(*k, *a)).collect();
        let (root, proofs) = merkle::build(&leaves);
        for (leaf, proof) in leaves.iter().zip(&proofs) {
            prop_assert!(proof.len() <= MAX_PROOF_LEN);
            prop_assert!(merkle::verify(&root, proof, *leaf));
        }
    }

    /// Flipping any single bit of a leaf, a proof element or the root makes verification fail.
    #[test]
    fn any_single_bit_change_fails(
        entries in prop::collection::vec((any::<[u8; 32]>(), any::<u64>()), 1..40),
        pick in any::<prop::sample::Index>(),
        which in 0usize..3,
        byte in 0usize..32,
        bit in 0u8..8,
        elem in any::<prop::sample::Index>(),
    ) {
        let leaves: Vec<[u8; 32]> = entries.iter().map(|(k, a)| leaf_of(*k, *a)).collect();
        let (root, proofs) = merkle::build(&leaves);
        let i = pick.index(leaves.len());
        let (mut leaf, mut proof, mut root) = (leaves[i], proofs[i].clone(), root);
        match which {
            0 => leaf[byte] ^= 1 << bit,
            1 if !proof.is_empty() => { let e = elem.index(proof.len()); proof[e][byte] ^= 1 << bit }
            _ => root[byte] ^= 1 << bit,
        }
        prop_assert!(!merkle::verify(&root, &proof, leaf));
    }

    /// A proof over `MAX_PROOF_LEN` hashes fails even when it genuinely folds up to the root.
    #[test]
    fn a_proof_over_the_limit_is_refused(
        leaf in any::<[u8; 32]>(),
        extra in 1usize..8,
        seed in any::<[u8; 32]>(),
    ) {
        let proof: Vec<[u8; 32]> = (0..MAX_PROOF_LEN + extra)
            .map(|i| merkle::node(&seed, &[i as u8; 32]))
            .collect();
        let root = proof.iter().fold(leaf, |acc, p| merkle::node(&acc, p));
        prop_assert!(!merkle::verify(&root, &proof, leaf));
        // The same proof cut to the limit is judged on its merits, not refused for its length.
        let cut = &proof[..MAX_PROOF_LEN];
        let cut_root = cut.iter().fold(leaf, |acc, p| merkle::node(&acc, p));
        prop_assert!(merkle::verify(&cut_root, cut, leaf));
    }

    /// A leaf hash never equals a node hash over the same bytes (the tags keep them apart), and a
    /// node hash is not a valid single-leaf tree for any solver and amount.
    #[test]
    fn a_leaf_hash_is_never_a_node_hash(a in any::<[u8; 32]>(), b in any::<[u8; 32]>(), n in any::<u64>()) {
        let as_node = merkle::node(&a, &b);
        prop_assert_ne!(leaf_of(a, n), as_node);
        // A leaf made of `a` and the first 8 bytes of `b` is not the node of `a` and `b` either.
        let first8 = u64::from_le_bytes(b[..8].try_into().unwrap());
        prop_assert_ne!(leaf_of(a, first8), as_node);
        // So a node hash used as the root with an empty proof does not match any leaf of ours.
        prop_assert!(!merkle::verify(&as_node, &[], leaf_of(a, first8)));
    }

    /// The order of the two children does not matter to `node`.
    #[test]
    fn a_node_hash_ignores_child_order(a in any::<[u8; 32]>(), b in any::<[u8; 32]>()) {
        prop_assert_eq!(merkle::node(&a, &b), merkle::node(&b, &a));
    }

    /// Replacing a tree's root with another tree's root never lets the old proofs pass
    /// (a proof is bound to its tree).
    #[test]
    fn a_proof_from_one_tree_fails_in_another(
        a in prop::collection::vec((any::<[u8; 32]>(), any::<u64>()), 2..20),
        b in prop::collection::vec((any::<[u8; 32]>(), any::<u64>()), 2..20),
    ) {
        let la: Vec<[u8; 32]> = a.iter().map(|(k, x)| leaf_of(*k, *x)).collect();
        let lb: Vec<[u8; 32]> = b.iter().map(|(k, x)| leaf_of(*k, *x)).collect();
        let (ra, pa) = merkle::build(&la);
        let (rb, _) = merkle::build(&lb);
        prop_assume!(ra != rb);
        prop_assert!(!merkle::verify(&rb, &pa[0], la[0]));
    }
}

/// The case `plan_claim` once got wrong: `floor + owed` over u64 saturated to `u64::MAX`, so a
/// vault holding exactly `u64::MAX` passed the rent check and would have been paid below its floor.
#[test]
fn a_vault_cannot_pay_past_its_rent_floor_at_the_top_of_u64() {
    let r = math::plan_claim(u64::MAX, 0, 0, u64::MAX, u64::MAX, 1);
    assert_eq!(r, Err(ClaimError::VaultBelowRent));
}
