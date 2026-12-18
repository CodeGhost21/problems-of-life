//! problem-token: one token per problem, launched into a Meteora DAMM v2 pool, with the pool's
//! trading fees split between the launchpad, the problem's solvers and a third wallet.
//!
//! # The flow
//!
//! 1. `init_config` (once): the admin sets who may publish solver payouts, and how fees split.
//! 2. `launch` (once per problem): makes the token and its pool. All the supply goes into one
//!    single-sided pool, the liquidity is locked for good, and the mint is locked.
//! 3. `claim_fees` (any time, anyone): pulls the pool's fees out and splits them three ways.
//!    Fees are unwrapped and paid in plain SOL. The solvers' share waits in the problem's
//!    distribution account, which the program owns.
//! 4. `set_root` (the root authority): publishes a Merkle root that says how much of that SOL
//!    each solver has earned so far.
//! 5. `claim_solver` (each solver): proves their leaf and takes what they have not yet claimed.
//!
//! # What this program does not do
//!
//! It does not decide who solved a problem. The verifier and the review process do
//! (docs/answer-protocol.md); the root authority turns their result into a Merkle root. The
//! program only guarantees that the root authority can never hand out more than the SOL
//! received, and that nobody can pull the pool's liquidity or mint more of the token.
use anchor_lang::prelude::*;

pub mod damm;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod math;
pub mod merkle;
pub mod metadata;
pub mod state;
pub mod util;

#[cfg(feature = "certora")]
mod certora_rules;

pub use errors::ProblemTokenError;
pub use events::*;
pub use instructions::*;
pub use state::*;

// The development program id. Replace it with a fresh key before a mainnet deploy.
declare_id!("14Tpzpjo2N16cEgFAvZ1HQKrb4qEfMooAzUTtg9pWkJr");

/// The wrapped SOL mint. It is the quote token of every pool, and the token fees are paid in.
pub const WSOL_MINT: Pubkey = pubkey!("So11111111111111111111111111111111111111112");
/// Decimals of every problem token.
pub const DECIMALS: u8 = 6;
/// The whole supply, in base units: 1,000,000,000 tokens at 6 decimals. All of it goes in the pool.
pub const TOTAL_SUPPLY: u64 = 1_000_000_000 * 1_000_000;
/// Base units that may be left over after the pool takes its share (rounding). They are burned.
pub const MAX_DUST: u64 = 1_000;
/// The longest problem id, in bytes. A PDA seed is at most 32 bytes.
pub const MAX_PROBLEM_ID: usize = 32;
/// The three fee shares are in basis points and must add up to this (100%). Defined in `math`.
pub use math::BPS_TOTAL;

#[program]
pub mod problem_token {
    use super::*;

    /// Sets up the program once. The caller becomes the admin.
    pub fn init_config(
        ctx: Context<InitConfig>,
        root_authority: Pubkey,
        split: Split,
        max_prebuy_bps: u16,
    ) -> Result<()> {
        instructions::do_init_config(ctx, root_authority, split, max_prebuy_bps)
    }

    /// Changes how fees split. Admin only. It applies to fees claimed from now on; fees that are
    /// already waiting in a distribution account stay where they are.
    pub fn set_split(ctx: Context<AdminOnly>, split: Split) -> Result<()> {
        instructions::do_set_split(ctx, split)
    }

    /// Changes the most the launcher may prebuy, in basis points of the supply. Admin only.
    /// It applies to launches from now on. 0 turns the prebuy off.
    pub fn set_max_prebuy(ctx: Context<AdminOnly>, max_prebuy_bps: u16) -> Result<()> {
        instructions::do_set_max_prebuy(ctx, max_prebuy_bps)
    }

    /// Changes the key that may publish solver payouts. Admin only.
    pub fn set_root_authority(ctx: Context<AdminOnly>, root_authority: Pubkey) -> Result<()> {
        instructions::do_set_root_authority(ctx, root_authority)
    }

    /// Makes the token and its pool for one problem, in one transaction.
    pub fn launch(
        ctx: Context<Launch>,
        problem_id: String,
        name: String,
        symbol: String,
        uri: String,
        sqrt_min_price: u128,
        liquidity: u128,
        prebuy_lamports: u64,
    ) -> Result<()> {
        instructions::do_launch(
            ctx,
            problem_id,
            name,
            symbol,
            uri,
            sqrt_min_price,
            liquidity,
            prebuy_lamports,
        )
    }

    /// Pulls the position's unclaimed fees and splits them three ways. Anyone may call it.
    pub fn claim_fees(ctx: Context<ClaimFees>) -> Result<()> {
        instructions::do_claim_fees(ctx)
    }

    /// Publishes how much each solver has earned so far, as a Merkle root. Root authority only.
    pub fn set_root(ctx: Context<SetRoot>, root: [u8; 32], allocated_total: u64) -> Result<()> {
        instructions::do_set_root(ctx, root, allocated_total)
    }

    /// A solver takes what they have earned and not yet claimed, paid in plain SOL straight to
    /// their wallet. The solver signs and pays rent for their own claim record.
    pub fn claim_solver(
        ctx: Context<ClaimSolver>,
        cumulative: u64,
        proof: Vec<[u8; 32]>,
    ) -> Result<()> {
        instructions::do_claim_solver(ctx, cumulative, proof)
    }
}
