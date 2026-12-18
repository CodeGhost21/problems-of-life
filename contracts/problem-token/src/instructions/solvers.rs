//! Solver payouts: the root authority publishes a Merkle root, solvers claim against it.
use anchor_lang::prelude::*;

use crate::errors::ProblemTokenError;
use crate::events::*;
use crate::math;
use crate::merkle;
use crate::state::*;
use crate::util::move_lamports;

/// Accounts for `set_root`.
#[derive(Accounts)]
pub struct SetRoot<'info> {
    /// Must be the root authority saved in the config.
    pub root_authority: Signer<'info>,
    /// The settings.
    #[account(seeds = [b"config"], bump = config.bump, has_one = root_authority)]
    pub config: Account<'info, Config>,
    /// The problem's distribution account, whose root changes.
    #[account(mut, seeds = [b"dist", distribution.launch.as_ref()], bump = distribution.bump)]
    pub distribution: Account<'info, Distribution>,
}

/// Accounts for `claim_solver`.
#[derive(Accounts)]
pub struct ClaimSolver<'info> {
    /// The solver. Signs, pays rent for their claim record, and is the one paid, in plain SOL.
    #[account(mut)]
    pub solver: Signer<'info>,
    /// The problem's distribution account. It holds the root and the solvers' SOL.
    #[account(mut, seeds = [b"dist", distribution.launch.as_ref()], bump = distribution.bump)]
    pub distribution: Account<'info, Distribution>,
    /// What this solver has taken so far from this problem. Made on their first claim.
    #[account(
        init_if_needed, payer = solver, space = 8 + SolverClaim::INIT_SPACE,
        seeds = [b"solver_claim", distribution.key().as_ref(), solver.key().as_ref()], bump
    )]
    pub solver_claim: Account<'info, SolverClaim>,
    pub system_program: Program<'info, System>,
}

/// Publishes how much each solver has earned so far, as a Merkle root. Root authority only.
///
/// * `root`: the Merkle root over leaves `(solver, cumulative_amount)` (see `merkle.rs`).
/// * `allocated_total`: the sum of every leaf's amount.
///
/// The program cannot check the tree, but it can check the total: `allocated_total` may never
/// shrink, and may never exceed the SOL the distribution account has received for solvers. So a
/// wrong or hostile root can at worst split that SOL unfairly; it can never pay out SOL the
/// account lacks.
pub fn do_set_root(ctx: Context<SetRoot>, root: [u8; 32], allocated_total: u64) -> Result<()> {
    let dist = &mut ctx.accounts.distribution;
    math::check_root(allocated_total, dist.allocated_total, dist.received_total).map_err(|e| {
        match e {
            math::RootError::Shrank => ProblemTokenError::AllocationShrank,
            math::RootError::TooHigh => ProblemTokenError::AllocationTooHigh,
        }
    })?;
    dist.root = root;
    dist.allocated_total = allocated_total;
    dist.root_version = dist.root_version.saturating_add(1);

    emit!(RootSet {
        launch: dist.launch,
        root,
        allocated_total,
        version: dist.root_version,
    });
    Ok(())
}

/// A solver takes what they have earned and not yet claimed, paid in plain SOL straight to
/// their wallet. The solver signs and pays rent for their own claim record.
///
/// * `cumulative`: the total this solver has earned so far, as written in their leaf.
/// * `proof`: the sibling hashes from their leaf up to the root.
///
/// The amount paid is `cumulative - already_claimed`, so claiming twice pays nothing the
/// second time, and a newer root that raises `cumulative` pays only the difference.
pub fn do_claim_solver(
    ctx: Context<ClaimSolver>,
    cumulative: u64,
    proof: Vec<[u8; 32]>,
) -> Result<()> {
    let dist = &ctx.accounts.distribution;
    let solver = ctx.accounts.solver.key();

    // The leaf binds the solver's key to the amount, so one solver cannot claim another's.
    let leaf = merkle::leaf(&solver, cumulative);
    require!(
        merkle::verify(&dist.root, &proof, leaf),
        ProblemTokenError::BadProof
    );

    // Work out what is owed and check it against the totals and the vault's rent floor.
    let claim = &mut ctx.accounts.solver_claim;
    let dist_info = ctx.accounts.distribution.to_account_info();
    let floor = Rent::get()?.minimum_balance(dist_info.data_len());
    let plan = math::plan_claim(
        cumulative,
        claim.claimed,
        dist.claimed_total,
        dist.allocated_total,
        dist_info.lamports(),
        floor,
    )
    .map_err(|e| match e {
        math::ClaimError::NothingToClaim => ProblemTokenError::NothingToClaim,
        math::ClaimError::Overflow => ProblemTokenError::Overflow,
        math::ClaimError::TooHigh => ProblemTokenError::AllocationTooHigh,
        math::ClaimError::VaultBelowRent => ProblemTokenError::VaultBelowRent,
    })?;
    let (owed, paid) = (plan.owed, plan.paid_total);

    // The solvers' SOL sits in the distribution account itself, which this program owns, so
    // it can pay from there directly.
    let launch_key = dist.launch;
    move_lamports(&dist_info, &ctx.accounts.solver.to_account_info(), owed)?;

    // Record the payment. The solver's record is created on their first claim.
    if claim.solver == Pubkey::default() {
        claim.solver = solver;
        claim.distribution = ctx.accounts.distribution.key();
    }
    claim.claimed = cumulative;
    ctx.accounts.distribution.claimed_total = paid;

    emit!(SolverClaimed {
        launch: launch_key,
        solver,
        amount: owed,
        cumulative,
    });
    Ok(())
}
