//! The accounts this program stores, and the `Split` they use.
use anchor_lang::prelude::*;

use crate::errors::ProblemTokenError;

/// Where claimed fees go. The three shares are in basis points and add up to 10,000 (100%).
#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, Copy, Debug, PartialEq, Eq)]
pub struct Split {
    /// The treasury wallet, which gets the launchpad's share (named for the launchpad). It
    /// receives plain SOL.
    pub launchpad_wallet: Pubkey,
    /// The third wallet. The plan is the buyback-and-burn destination: for now a plain wallet,
    /// until a contract does the buying and burning.
    pub other_wallet: Pubkey,
    /// The treasury's share, in basis points.
    pub launchpad_bps: u16,
    /// The solvers' share, in basis points. It goes to the problem's distribution account.
    pub solver_bps: u16,
    /// The third share, in basis points (buyback and burn). Set it to 0 for a plain two-way split.
    pub other_bps: u16,
}

impl Split {
    /// The shares must add up to exactly 100%, or fees would be lost or over-paid.
    pub fn validate(&self) -> Result<()> {
        require!(
            crate::math::bps_add_up(self.launchpad_bps, self.solver_bps, self.other_bps),
            ProblemTokenError::BadSplit
        );
        Ok(())
    }
}

/// Program-wide settings. One account, at the PDA `["config"]`.
#[account]
#[derive(InitSpace)]
pub struct Config {
    /// May change the split and the root authority.
    pub admin: Pubkey,
    /// May publish solver payouts with `set_root`.
    pub root_authority: Pubkey,
    /// Where claimed fees go.
    pub split: Split,
    /// The most of the supply the launcher may buy in the launch transaction, in basis points
    /// (500 is 5%). 0 turns the prebuy off.
    pub max_prebuy_bps: u16,
    /// The PDA bump, saved so it is not searched for again.
    pub bump: u8,
}

/// What `launch` made for one problem. One account per problem, at `["launch", problem_id]`.
/// It also owns the pool's position, so it signs for the position.
#[account]
#[derive(InitSpace)]
pub struct LaunchRecord {
    /// The problem's id, as the site names it. At most 32 bytes.
    #[max_len(32)]
    pub problem_id: String,
    /// The problem's token.
    pub mint: Pubkey,
    /// The DAMM v2 pool.
    pub pool: Pubkey,
    /// The DAMM v2 position that holds the liquidity and earns the fees.
    pub position: Pubkey,
    /// The mint of the position's NFT.
    pub position_nft_mint: Pubkey,
    /// Who paid for the launch.
    pub launcher: Pubkey,
    /// When it was launched, as a Unix time in seconds.
    pub launched_at: i64,
    /// Base units the launcher prebought in the launch transaction. 0 if none.
    pub prebought: u64,
    /// The PDA bump.
    pub bump: u8,
}

/// The solvers' side of one problem's fees. One account per problem, at `["dist", launch]`.
/// It holds the solvers' SOL (as its own lamports, above its rent) and the current Merkle root.
#[account]
#[derive(InitSpace)]
pub struct Distribution {
    /// The `LaunchRecord` this belongs to. Empty until the first `claim_fees`.
    pub launch: Pubkey,
    /// The current Merkle root over `(solver, cumulative_amount)` leaves. All zeros until set.
    pub root: [u8; 32],
    /// How many times the root has been set.
    pub root_version: u32,
    /// The sum of all leaves in the current root. Never shrinks. Never above `received_total`.
    pub allocated_total: u64,
    /// All the SOL this account has ever received for solvers from `claim_fees`, in lamports.
    pub received_total: u64,
    /// Everything solvers have taken out so far.
    pub claimed_total: u64,
    /// The PDA bump.
    pub bump: u8,
}

/// What one solver has already taken from one problem. At `["solver_claim", distribution, solver]`.
#[account]
#[derive(InitSpace)]
pub struct SolverClaim {
    /// The distribution this record is for.
    pub distribution: Pubkey,
    /// The solver.
    pub solver: Pubkey,
    /// The cumulative amount this solver has been paid. A new root pays only the difference.
    pub claimed: u64,
}
