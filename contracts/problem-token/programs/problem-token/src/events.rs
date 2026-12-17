//! Events the program logs. Indexers and the backend read these.
use anchor_lang::prelude::*;

/// Logged when a token is launched.
#[event]
pub struct Launched {
    pub problem_id: String,
    pub mint: Pubkey,
    pub pool: Pubkey,
    pub launcher: Pubkey,
    /// Base units the launcher prebought. 0 if none.
    pub prebought: u64,
}

/// Logged when fees are claimed and split.
#[event]
pub struct FeesSplit {
    pub problem_id: String,
    /// Wrapped SOL claimed from the pool, in lamports.
    pub claimed: u64,
    pub to_launchpad: u64,
    pub to_solvers: u64,
    pub to_other: u64,
}

/// Logged when a new Merkle root is published.
#[event]
pub struct RootSet {
    pub launch: Pubkey,
    pub root: [u8; 32],
    pub allocated_total: u64,
    pub version: u32,
}

/// Logged when a solver is paid.
#[event]
pub struct SolverClaimed {
    pub launch: Pubkey,
    pub solver: Pubkey,
    /// Paid by this claim, in lamports.
    pub amount: u64,
    /// The solver's total paid so far.
    pub cumulative: u64,
}
