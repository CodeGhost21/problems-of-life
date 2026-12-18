//! Every error the program returns.
use anchor_lang::prelude::*;

/// Every way these instructions can refuse.
#[error_code]
pub enum ProblemTokenError {
    #[msg("The problem id must be 1 to 32 bytes.")]
    BadProblemId,
    #[msg("Name over 32 bytes, symbol over 10, or uri over 200.")]
    BadMetadata,
    #[msg("The quote token must be wrapped SOL.")]
    NotWsol,
    #[msg("The pool did not take the whole supply.")]
    SupplyNotInPool,
    #[msg("The starting price is outside DAMM v2's range, or the liquidity is zero.")]
    BadPrice,
    #[msg("The three shares must add up to 10,000 basis points.")]
    BadSplit,
    #[msg("The total allocated can only go up.")]
    AllocationShrank,
    #[msg("The total allocated is more than the distribution account has received.")]
    AllocationTooHigh,
    #[msg("The Merkle proof does not match the root.")]
    BadProof,
    #[msg("Nothing is left to claim for this solver.")]
    NothingToClaim,
    #[msg("A number overflowed.")]
    Overflow,
    #[msg("The payment would leave the receiving wallet below the rent-exempt minimum.")]
    RecipientBelowRent,
    #[msg("The distribution account would fall below its rent-exempt minimum.")]
    VaultBelowRent,
    #[msg("The prebuy would give the launcher more than the allowed share of the supply.")]
    PrebuyTooLarge,
    #[msg("The prebuy cap is in basis points, so it cannot be over 10,000.")]
    BadPrebuyCap,
    #[msg("A payment cannot go from an account to itself.")]
    SameAccount,
}
