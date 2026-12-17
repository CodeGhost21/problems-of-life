//! `launch`: makes a problem's token and its pool, in one transaction.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::program::{invoke, invoke_signed};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Burn, Mint, MintTo, SetAuthority, Token, TokenAccount};

use crate::errors::ProblemTokenError;
use crate::events::*;
use crate::state::*;
use crate::{
    damm, metadata, BPS_TOTAL, DECIMALS, MAX_DUST, MAX_PROBLEM_ID, TOTAL_SUPPLY, WSOL_MINT,
};

/// Accounts for `launch`.
#[derive(Accounts)]
#[instruction(problem_id: String)]
pub struct Launch<'info> {
    /// Pays for everything, supplies the 1 unit of wrapped SOL DAMM v2 asks for, and is the
    /// "owner" who may prebuy.
    #[account(mut)]
    pub payer: Signer<'info>,

    /// The settings. `launch` reads the prebuy cap from here.
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,

    /// The launch record. One per problem id: a second `launch` for the same id fails here.
    #[account(
        init, payer = payer, space = 8 + LaunchRecord::INIT_SPACE,
        seeds = [b"launch", problem_id.as_bytes()], bump
    )]
    pub launch: Account<'info, LaunchRecord>,

    /// The problem's token, made here at a fixed address. `launch` is its mint authority until
    /// the end of this instruction.
    #[account(
        init, payer = payer,
        mint::decimals = DECIMALS, mint::authority = launch, mint::freeze_authority = launch,
        seeds = [b"mint", problem_id.as_bytes()], bump
    )]
    pub mint: Account<'info, Mint>,

    /// The payer's account for the new token. It holds the whole supply for one instruction,
    /// then is empty. The payer may close it afterwards to get its rent back.
    #[account(init, payer = payer, associated_token::mint = mint, associated_token::authority = payer)]
    pub payer_token_a: Account<'info, TokenAccount>,

    /// The payer's wrapped SOL account. DAMM v2 takes 1 unit of each token to prove ownership.
    #[account(mut, token::mint = token_b_mint, token::authority = payer)]
    pub payer_token_b: Account<'info, TokenAccount>,

    /// The quote token's mint. Checked to be wrapped SOL in the instruction.
    pub token_b_mint: Account<'info, Mint>,

    /// CHECK: the Metaplex metadata PDA of `mint`; Metaplex checks it.
    #[account(mut)]
    pub metadata: UncheckedAccount<'info>,
    /// CHECK: checked against the Metaplex program id.
    #[account(address = metadata::ID)]
    pub metadata_program: UncheckedAccount<'info>,

    // The accounts below belong to DAMM v2. It checks each one itself, from its own seeds.
    /// The position NFT's mint. A fresh keypair that signs the transaction.
    #[account(mut)]
    pub position_nft_mint: Signer<'info>,
    /// CHECK: DAMM v2 creates it. It holds the position NFT, owned by `launch`.
    #[account(mut)]
    pub position_nft_account: UncheckedAccount<'info>,
    /// CHECK: DAMM v2's pool authority PDA; DAMM v2 checks it.
    pub pool_authority: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 creates the pool.
    #[account(mut)]
    pub pool: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 creates the position.
    #[account(mut)]
    pub position: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 creates the pool's vault for the problem token.
    #[account(mut)]
    pub token_a_vault: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 creates the pool's vault for wrapped SOL.
    #[account(mut)]
    pub token_b_vault: UncheckedAccount<'info>,
    /// CHECK: DAMM v2's event authority PDA; DAMM v2 checks it.
    pub event_authority: UncheckedAccount<'info>,
    /// CHECK: checked against the DAMM v2 program id.
    #[account(address = damm::ID)]
    pub damm_program: UncheckedAccount<'info>,
    /// CHECK: the Token-2022 program, which DAMM v2 uses for the position NFT.
    pub token_2022_program: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

/// Makes the token and its pool for one problem, in one transaction.
///
/// Steps, in order:
/// 1. Write the token's name and symbol (Metaplex metadata, immutable).
/// 2. Mint the whole supply to the payer.
/// 3. Create the DAMM v2 pool. The `launch` account owns the position.
/// 4. Lock the position's liquidity for good, so it can never be taken out.
/// 5. Check the pool took the whole supply; burn the rounding dust.
/// 6. Remove the mint and freeze authorities, so no more tokens can ever exist.
/// 7. Prebuy, if asked: the launcher buys from the new pool, in this same transaction, at the
///    starting price. Nobody can get in front of it. The launcher pays the normal 2% fee, and
///    may end up with at most `config.max_prebuy_bps` of the supply, or the whole launch fails.
///
/// * `sqrt_min_price`: where the price starts, as the square root of (lamports per base unit)
///   in Q64.64. The price can only go up from here, to the top of DAMM v2's range.
/// * `liquidity`: how much liquidity to add, sized so the pool takes the whole supply (see
///   `damm::liquidity_for_supply`, behind the `client` feature).
/// * `prebuy_lamports`: wrapped SOL the launcher spends on the prebuy. 0 means no prebuy.
///
/// This needs more than the default compute budget. Add a compute budget instruction for
/// 400,000 units or more before it.
pub fn do_launch(
    ctx: Context<Launch>,
    problem_id: String,
    name: String,
    symbol: String,
    uri: String,
    sqrt_min_price: u128,
    liquidity: u128,
    prebuy_lamports: u64,
) -> Result<()> {
    // Reject input that cannot be a seed, or that Metaplex would refuse, before spending compute.
    require!(
        !problem_id.is_empty() && problem_id.len() <= MAX_PROBLEM_ID,
        ProblemTokenError::BadProblemId
    );
    require!(
        name.len() <= 32 && symbol.len() <= 10 && uri.len() <= 200,
        ProblemTokenError::BadMetadata
    );
    // The pool's quote token must be wrapped SOL: fees are paid in it and split in it.
    require!(
        ctx.accounts.token_b_mint.key() == WSOL_MINT,
        ProblemTokenError::NotWsol
    );

    // The `launch` account is a PDA, so it signs for itself with these seeds.
    let launch_bump = ctx.bumps.launch;
    let launch_key = ctx.accounts.launch.key();
    let launch_seeds: &[&[u8]] = &[b"launch", problem_id.as_bytes(), &[launch_bump]];

    // 1. Metadata. `launch` is the mint authority, so it signs.
    let ix = metadata::create_ix(
        ctx.accounts.metadata.key(),
        ctx.accounts.mint.key(),
        launch_key,
        ctx.accounts.payer.key(),
        ctx.accounts.rent.key(),
        &name,
        &symbol,
        &uri,
    );
    invoke_signed(
        &ix,
        &[
            ctx.accounts.metadata.to_account_info(),
            ctx.accounts.mint.to_account_info(),
            ctx.accounts.launch.to_account_info(),
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.system_program.to_account_info(),
            ctx.accounts.rent.to_account_info(),
            ctx.accounts.metadata_program.to_account_info(),
        ],
        &[launch_seeds],
    )?;

    // 2. Mint the whole supply to the payer. The payer signs the deposit into the pool next,
    //    and DAMM v2 takes the tokens from this account.
    token::mint_to(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            MintTo {
                mint: ctx.accounts.mint.to_account_info(),
                to: ctx.accounts.payer_token_a.to_account_info(),
                authority: ctx.accounts.launch.to_account_info(),
            },
            &[launch_seeds],
        ),
        TOTAL_SUPPLY,
    )?;

    // 3. Create the pool. `creator` is `launch`, so the position NFT is owned by this program.
    let ix = damm::initialize_customizable_pool_ix(
        &damm::InitPoolAccounts {
            creator: launch_key,
            position_nft_mint: ctx.accounts.position_nft_mint.key(),
            position_nft_account: ctx.accounts.position_nft_account.key(),
            payer: ctx.accounts.payer.key(),
            pool: ctx.accounts.pool.key(),
            position: ctx.accounts.position.key(),
            token_a_mint: ctx.accounts.mint.key(),
            token_b_mint: ctx.accounts.token_b_mint.key(),
            token_a_vault: ctx.accounts.token_a_vault.key(),
            token_b_vault: ctx.accounts.token_b_vault.key(),
            payer_token_a: ctx.accounts.payer_token_a.key(),
            payer_token_b: ctx.accounts.payer_token_b.key(),
        },
        sqrt_min_price,
        liquidity,
    )?;
    // The payer and the position NFT mint signed the outer transaction, so their signatures
    // carry through this call.
    invoke(
        &ix,
        &[
            ctx.accounts.launch.to_account_info(),
            ctx.accounts.position_nft_mint.to_account_info(),
            ctx.accounts.position_nft_account.to_account_info(),
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.pool_authority.to_account_info(),
            ctx.accounts.pool.to_account_info(),
            ctx.accounts.position.to_account_info(),
            ctx.accounts.mint.to_account_info(),
            ctx.accounts.token_b_mint.to_account_info(),
            ctx.accounts.token_a_vault.to_account_info(),
            ctx.accounts.token_b_vault.to_account_info(),
            ctx.accounts.payer_token_a.to_account_info(),
            ctx.accounts.payer_token_b.to_account_info(),
            ctx.accounts.token_program.to_account_info(),
            ctx.accounts.token_2022_program.to_account_info(),
            ctx.accounts.system_program.to_account_info(),
            ctx.accounts.event_authority.to_account_info(),
            ctx.accounts.damm_program.to_account_info(),
        ],
    )?;

    // 4. Lock the liquidity for good. DAMM v2 keeps earning fees on locked liquidity, and the
    //    position owner can still claim them, but nobody can ever remove the liquidity.
    //    This is the "burned LP": the pool can never be drained. (Burning the position NFT
    //    would also destroy the right to claim fees, so we lock instead.)
    let ix = damm::permanent_lock_position_ix(
        &damm::LockAccounts {
            pool: ctx.accounts.pool.key(),
            position: ctx.accounts.position.key(),
            position_nft_account: ctx.accounts.position_nft_account.key(),
            signer: launch_key,
        },
        liquidity,
    );
    invoke_signed(
        &ix,
        &[
            ctx.accounts.pool.to_account_info(),
            ctx.accounts.position.to_account_info(),
            ctx.accounts.position_nft_account.to_account_info(),
            ctx.accounts.launch.to_account_info(),
            ctx.accounts.event_authority.to_account_info(),
            ctx.accounts.damm_program.to_account_info(),
        ],
        &[launch_seeds],
    )?;

    // 5. The pool must hold (nearly) the whole supply, or a launcher could keep a share of it.
    //    The pool rounds its deposit up, so a few base units can be left; burn those.
    ctx.accounts.payer_token_a.reload()?;
    let left = ctx.accounts.payer_token_a.amount;
    require!(left <= MAX_DUST, ProblemTokenError::SupplyNotInPool);
    if left > 0 {
        token::burn(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                Burn {
                    mint: ctx.accounts.mint.to_account_info(),
                    from: ctx.accounts.payer_token_a.to_account_info(),
                    authority: ctx.accounts.payer.to_account_info(),
                },
            ),
            left,
        )?;
    }

    // 6. Nobody can mint more, ever. The freeze authority goes too, so nobody can freeze a
    //    holder's account.
    for kind in [
        token::spl_token::instruction::AuthorityType::MintTokens,
        token::spl_token::instruction::AuthorityType::FreezeAccount,
    ] {
        token::set_authority(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                SetAuthority {
                    current_authority: ctx.accounts.launch.to_account_info(),
                    account_or_mint: ctx.accounts.mint.to_account_info(),
                },
                &[launch_seeds],
            ),
            kind,
            None,
        )?;
    }

    // 7. Prebuy. The pool is open the moment it is made, and this runs in the same
    //    transaction, so the launcher is the first buyer and no bot can be ahead.
    let mut prebought = 0u64;
    if prebuy_lamports > 0 {
        let ix = damm::swap_ix(
            &damm::SwapAccounts {
                pool: ctx.accounts.pool.key(),
                input_account: ctx.accounts.payer_token_b.key(),
                output_account: ctx.accounts.payer_token_a.key(),
                token_a_vault: ctx.accounts.token_a_vault.key(),
                token_b_vault: ctx.accounts.token_b_vault.key(),
                token_a_mint: ctx.accounts.mint.key(),
                token_b_mint: ctx.accounts.token_b_mint.key(),
                payer: ctx.accounts.payer.key(),
            },
            prebuy_lamports,
            // Any amount out is accepted here; the cap below is the real limit.
            0,
        );
        invoke(
            &ix,
            &[
                ctx.accounts.pool_authority.to_account_info(),
                ctx.accounts.pool.to_account_info(),
                ctx.accounts.payer_token_b.to_account_info(),
                ctx.accounts.payer_token_a.to_account_info(),
                ctx.accounts.token_a_vault.to_account_info(),
                ctx.accounts.token_b_vault.to_account_info(),
                ctx.accounts.mint.to_account_info(),
                ctx.accounts.token_b_mint.to_account_info(),
                ctx.accounts.payer.to_account_info(),
                ctx.accounts.token_program.to_account_info(),
                ctx.accounts.event_authority.to_account_info(),
                ctx.accounts.damm_program.to_account_info(),
            ],
        )?;
        // The launcher's token account was empty before, so its balance is what it bought.
        ctx.accounts.payer_token_a.reload()?;
        prebought = ctx.accounts.payer_token_a.amount;
        let cap = ((TOTAL_SUPPLY as u128) * (ctx.accounts.config.max_prebuy_bps as u128)
            / (BPS_TOTAL as u128)) as u64;
        // Over the cap: undo the whole launch. The launcher can try again with less.
        require!(prebought <= cap, ProblemTokenError::PrebuyTooLarge);
    }

    // Record what was made, so `claim_fees` can find it and check it later.
    let launch = &mut ctx.accounts.launch;
    launch.problem_id = problem_id.clone();
    launch.mint = ctx.accounts.mint.key();
    launch.pool = ctx.accounts.pool.key();
    launch.position = ctx.accounts.position.key();
    launch.position_nft_mint = ctx.accounts.position_nft_mint.key();
    launch.launcher = ctx.accounts.payer.key();
    launch.launched_at = Clock::get()?.unix_timestamp;
    launch.prebought = prebought;
    launch.bump = launch_bump;

    emit!(Launched {
        problem_id,
        mint: launch.mint,
        pool: launch.pool,
        launcher: launch.launcher,
        prebought,
    });
    Ok(())
}
