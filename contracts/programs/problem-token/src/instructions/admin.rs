//! Admin instructions: set up the program, and change its settings later.
use anchor_lang::prelude::*;

use crate::errors::ProblemTokenError;
use crate::state::*;
use crate::BPS_TOTAL;

/// Accounts for `init_config`.
#[derive(Accounts)]
pub struct InitConfig<'info> {
    /// The admin. Pays for the config account, and becomes its admin.
    #[account(mut)]
    pub admin: Signer<'info>,
    /// The config account, made here. Making it twice fails, so this runs once.
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

/// Accounts for the admin-only changes (`set_split`, `set_root_authority`).
#[derive(Accounts)]
pub struct AdminOnly<'info> {
    /// Must be the admin saved in the config.
    pub admin: Signer<'info>,
    /// The config account to change.
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
}

/// Sets up the program once. The caller becomes the admin.
///
/// `root_authority` is the key that publishes solver payouts (`set_root`). `split` says where
/// claimed fees go. `max_prebuy_bps` caps the launcher's prebuy (500 is 5% of the supply).
/// The admin can change all three later.
pub fn do_init_config(
    ctx: Context<InitConfig>,
    root_authority: Pubkey,
    split: Split,
    max_prebuy_bps: u16,
) -> Result<()> {
    split.validate()?;
    require!(max_prebuy_bps <= BPS_TOTAL, ProblemTokenError::BadPrebuyCap);
    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.root_authority = root_authority;
    config.split = split;
    config.max_prebuy_bps = max_prebuy_bps;
    config.bump = ctx.bumps.config;
    Ok(())
}

/// Changes how fees split. Admin only. It applies to fees claimed from now on; fees that are
/// already waiting in a distribution account stay where they are.
pub fn do_set_split(ctx: Context<AdminOnly>, split: Split) -> Result<()> {
    split.validate()?;
    ctx.accounts.config.split = split;
    Ok(())
}

/// Changes the most the launcher may prebuy, in basis points of the supply. Admin only.
/// It applies to launches from now on. 0 turns the prebuy off.
pub fn do_set_max_prebuy(ctx: Context<AdminOnly>, max_prebuy_bps: u16) -> Result<()> {
    require!(max_prebuy_bps <= BPS_TOTAL, ProblemTokenError::BadPrebuyCap);
    ctx.accounts.config.max_prebuy_bps = max_prebuy_bps;
    Ok(())
}

/// Changes the key that may publish solver payouts. Admin only.
pub fn do_set_root_authority(ctx: Context<AdminOnly>, root_authority: Pubkey) -> Result<()> {
    ctx.accounts.config.root_authority = root_authority;
    Ok(())
}
