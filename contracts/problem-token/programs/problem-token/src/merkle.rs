//! The Merkle tree that lets problem solvers claim their share of a token's fees.
//!
//! Leaf: `sha256(0x00 || solver || cumulative_amount_le)`. Node: `sha256(0x01 || min || max)`,
//! the two children sorted, so a proof is a list of hashes with no left/right flags. The tag byte
//! keeps a leaf from ever being read as a node. The amount is **cumulative**: the total the solver
//! has earned so far, not the latest increment. That lets the root be replaced as more fees arrive
//! without an old claim being paid twice: `claim_solver` pays `cumulative - already_claimed`.
use anchor_lang::prelude::*;
use solana_sha256_hasher::hashv;

/// A tree of 2^20 leaves is a million solvers. A longer proof is refused, to bound the compute.
pub const MAX_PROOF_LEN: usize = 20;

/// The hash of one leaf: this solver has earned `cumulative` lamports so far.
/// The `0x00` tag marks it as a leaf, so a leaf can never pass for a node.
pub fn leaf(solver: &Pubkey, cumulative: u64) -> [u8; 32] {
    hashv(&[&[0u8][..], solver.as_ref(), &cumulative.to_le_bytes()[..]]).to_bytes()
}

/// The hash of two children. They are sorted first, so the order a proof lists them in does not
/// matter. The `0x01` tag marks it as a node.
pub fn node(a: &[u8; 32], b: &[u8; 32]) -> [u8; 32] {
    let (lo, hi) = if a <= b { (a, b) } else { (b, a) };
    hashv(&[&[1u8][..], &lo[..], &hi[..]]).to_bytes()
}

/// True if walking `proof` up from `leaf` reaches `root`. A proof over 20 hashes is refused.
pub fn verify(root: &[u8; 32], proof: &[[u8; 32]], leaf: [u8; 32]) -> bool {
    proof.len() <= MAX_PROOF_LEN && proof.iter().fold(leaf, |acc, p| node(&acc, p)) == *root
}

/// Off-chain: the root and each leaf's proof. An odd node is carried up unchanged.
#[cfg(feature = "client")]
pub fn build(leaves: &[[u8; 32]]) -> ([u8; 32], Vec<Vec<[u8; 32]>>) {
    assert!(!leaves.is_empty(), "no leaves");
    let mut proofs = vec![Vec::new(); leaves.len()];
    // `groups[i]` is the set of leaf indexes under the i-th node of the current level.
    let mut level: Vec<[u8; 32]> = leaves.to_vec();
    let mut groups: Vec<Vec<usize>> = (0..leaves.len()).map(|i| vec![i]).collect();
    while level.len() > 1 {
        let (mut next, mut next_groups) = (Vec::new(), Vec::new());
        for pair in level.chunks(2).zip(groups.chunks(2)) {
            match pair {
                ([a, b], [ga, gb]) => {
                    ga.iter().for_each(|&i| proofs[i].push(*b));
                    gb.iter().for_each(|&i| proofs[i].push(*a));
                    next.push(node(a, b));
                    next_groups.push([ga.clone(), gb.clone()].concat());
                }
                ([a], [ga]) => {
                    next.push(*a);
                    next_groups.push(ga.clone());
                }
                _ => unreachable!(),
            }
        }
        level = next;
        groups = next_groups;
    }
    (level[0], proofs)
}
