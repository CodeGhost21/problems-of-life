//! `claim_fees`: pulls the pool's fees, unwraps them and pays the three shares in SOL.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::program::invoke_signed;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, CloseAccount, Mint, Token, TokenAccount};

use crate::errors::ProblemTokenError;
use crate::events::*;
use crate::math;
use crate::state::*;
use crate::util::{move_lamports, pay_wallet};
use crate::{damm, WSOL_MINT};

/// Accounts for `claim_fees`.
#[derive(Accounts)]
pub struct ClaimFees<'info> {
    /// Whoever calls it. Pays rent for any token account that does not exist yet.
    #[account(mut)]
    pub payer: Signer<'info>,
    /// The settings, which hold the split.
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    /// The problem's launch record. Its `mint`, `pool` and `position` must match what is passed.
    /// It is writable because the unwrapped SOL lands here before it is paid out.
    #[account(
        mut,
        seeds = [b"launch", launch.problem_id.as_bytes()], bump = launch.bump,
        has_one = mint, has_one = pool, has_one = position
    )]
    pub launch: Account<'info, LaunchRecord>,
    /// The problem's token.
    pub mint: Account<'info, Mint>,
    /// Wrapped SOL, the token fees are paid in.
    #[account(address = WSOL_MINT)]
    pub token_b_mint: Account<'info, Mint>,

    /// Where the pool pays fees in the problem token. Always empty here, because the pool takes
    /// fees in wrapped SOL only, but DAMM v2 requires the account.
    #[account(
        init_if_needed, payer = payer,
        associated_token::mint = mint, associated_token::authority = launch
    )]
    pub launch_token_a: Account<'info, TokenAccount>,
    /// Where the pool pays fees in wrapped SOL. It is closed again in the same call, which
    /// turns the wrapped SOL into plain SOL, so it only lives for one instruction.
    #[account(
        init_if_needed, payer = payer,
        associated_token::mint = token_b_mint, associated_token::authority = launch
    )]
    pub launch_token_b: Account<'info, TokenAccount>,

    /// This problem's solver side. Made on the first claim. It holds the solvers' SOL.
    #[account(
        init_if_needed, payer = payer, space = 8 + Distribution::INIT_SPACE,
        seeds = [b"dist", launch.key().as_ref()], bump
    )]
    pub distribution: Account<'info, Distribution>,

    /// CHECK: must be the launchpad wallet saved in the config. It is paid plain SOL.
    #[account(mut, address = config.split.launchpad_wallet)]
    pub launchpad_wallet: UncheckedAccount<'info>,
    /// CHECK: must be the third wallet saved in the config. It is paid plain SOL.
    #[account(mut, address = config.split.other_wallet)]
    pub other_wallet: UncheckedAccount<'info>,

    // DAMM v2 accounts. DAMM v2 checks each against the pool.
    /// CHECK: DAMM v2's pool authority PDA.
    pub pool_authority: UncheckedAccount<'info>,
    /// CHECK: matches `launch.pool`.
    #[account(address = launch.pool)]
    pub pool: UncheckedAccount<'info>,
    /// CHECK: matches `launch.position`.
    #[account(mut, address = launch.position)]
    pub position: UncheckedAccount<'info>,
    /// CHECK: the pool's vault for the problem token.
    #[account(mut)]
    pub token_a_vault: UncheckedAccount<'info>,
    /// CHECK: the pool's vault for wrapped SOL.
    #[account(mut)]
    pub token_b_vault: UncheckedAccount<'info>,
    /// CHECK: the account holding the position NFT; DAMM v2 checks `launch` owns it.
    pub position_nft_account: UncheckedAccount<'info>,
    /// CHECK: DAMM v2's event authority PDA.
    pub event_authority: UncheckedAccount<'info>,
    /// CHECK: checked against the DAMM v2 program id.
    #[account(address = damm::ID)]
    pub damm_program: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

/// Pulls the position's unclaimed fees and splits them three ways. Anyone may call it.
///
/// The pool pays fees in wrapped SOL into an account the `launch` address owns. This call
/// **unwraps it to plain SOL** (closing a wrapped SOL account turns it back into SOL) and pays
/// every share in SOL: to the launchpad wallet, to the third wallet, and into the problem's
/// distribution account, where the solvers' share waits for their claims. The launchpad takes
/// the rounding remainder (a lamport or two), so nothing is left behind and a wallet with a 0%
/// share never gets anything. The rent the caller put up for the temporary account is refunded.
///
/// A wallet that gets a share must already hold enough SOL to be rent-exempt, or hold enough
/// after the share arrives. Otherwise the call fails with `RecipientBelowRent`.
pub fn do_claim_fees(ctx: Context<ClaimFees>) -> Result<()> {
    let launch = &ctx.accounts.launch;
    let launch_seeds: &[&[u8]] = &[b"launch", launch.problem_id.as_bytes(), &[launch.bump]];

    // Claim from the pool. `launch` owns the position, so it signs.
    let ix = damm::claim_position_fee_ix(&damm::ClaimAccounts {
        pool: ctx.accounts.pool.key(),
        position: ctx.accounts.position.key(),
        token_a_account: ctx.accounts.launch_token_a.key(),
        token_b_account: ctx.accounts.launch_token_b.key(),
        token_a_vault: ctx.accounts.token_a_vault.key(),
        token_b_vault: ctx.accounts.token_b_vault.key(),
        token_a_mint: ctx.accounts.mint.key(),
        token_b_mint: ctx.accounts.token_b_mint.key(),
        position_nft_account: ctx.accounts.position_nft_account.key(),
        signer: launch.key(),
    });
    invoke_signed(
        &ix,
        &[
            ctx.accounts.pool_authority.to_account_info(),
            ctx.accounts.pool.to_account_info(),
            ctx.accounts.position.to_account_info(),
            ctx.accounts.launch_token_a.to_account_info(),
            ctx.accounts.launch_token_b.to_account_info(),
            ctx.accounts.token_a_vault.to_account_info(),
            ctx.accounts.token_b_vault.to_account_info(),
            ctx.accounts.mint.to_account_info(),
            ctx.accounts.token_b_mint.to_account_info(),
            ctx.accounts.position_nft_account.to_account_info(),
            ctx.accounts.launch.to_account_info(),
            ctx.accounts.token_program.to_account_info(),
            ctx.accounts.event_authority.to_account_info(),
            ctx.accounts.damm_program.to_account_info(),
        ],
        &[launch_seeds],
    )?;

    // What the pool paid, and the rent that was put up to hold it. The account is a wrapped
    // SOL account, so its lamports are its token balance plus its rent reserve.
    ctx.accounts.launch_token_b.reload()?;
    let claimed = ctx.accounts.launch_token_b.amount;
    let rent_reserve = ctx
        .accounts
        .launch_token_b
        .to_account_info()
        .lamports()
        .saturating_sub(claimed);

    // Unwrap: closing a wrapped SOL account sends all its lamports (the balance and the rent
    // reserve) to the destination. The destination is `launch`, which this program owns, so
    // it can move the lamports on from there.
    token::close_account(CpiContext::new_with_signer(
        ctx.accounts.token_program.key(),
        CloseAccount {
            account: ctx.accounts.launch_token_b.to_account_info(),
            destination: ctx.accounts.launch.to_account_info(),
            authority: ctx.accounts.launch.to_account_info(),
        },
        &[launch_seeds],
    ))?;

    // First use of this problem's distribution account: remember which launch it belongs to.
    let dist = &mut ctx.accounts.distribution;
    if dist.launch == Pubkey::default() {
        dist.launch = launch.key();
        dist.bump = ctx.bumps.distribution;
    }

    // Work out the shares. Integer maths rounds down, so the launchpad takes what is left.
    let split = ctx.accounts.config.split;
    let math::Shares {
        launchpad: to_launchpad,
        solvers: to_solvers,
        other: to_other,
    } = math::split_amounts(claimed, split.solver_bps, split.other_bps)
        .ok_or(ProblemTokenError::Overflow)?;

    // Pay out in plain SOL. Everything that came into `launch` goes back out, so `launch`
    // stays exactly as rich as it was (and so stays rent-exempt).
    let from = ctx.accounts.launch.to_account_info();
    move_lamports(&from, &ctx.accounts.payer.to_account_info(), rent_reserve)?;
    pay_wallet(
        &from,
        &ctx.accounts.launchpad_wallet.to_account_info(),
        to_launchpad,
    )?;
    pay_wallet(
        &from,
        &ctx.accounts.other_wallet.to_account_info(),
        to_other,
    )?;
    move_lamports(
        &from,
        &ctx.accounts.distribution.to_account_info(),
        to_solvers,
    )?;

    // The distribution account's running total is the most `set_root` may hand out.
    let dist = &mut ctx.accounts.distribution;
    dist.received_total = dist
        .received_total
        .checked_add(to_solvers)
        .ok_or(ProblemTokenError::Overflow)?;

    emit!(FeesSplit {
        problem_id: launch.problem_id.clone(),
        claimed,
        to_launchpad,
        to_solvers,
        to_other,
    });
    Ok(())
}
