//! One token per problem, launched into a Meteora DAMM v2 pool, with the pool's trading fees
//! sent to the problem's bounty.
//!
//! `launch` does everything in one call: it makes the mint, writes its metadata, mints the whole
//! supply, puts all of it into a single-sided pool (full range, a flat 2% fee, fees collected in
//! the quote token), gives the position to a program address, and revokes the mint authority.
//! Nobody holds the position key, so nobody can pull the liquidity. `claim_fees` is open to
//! anyone: it moves the position's fees to the bounty wallet set in `Config`.
//!
//! Nothing here decides who is paid for an answer. That stays with the verifier and the review
//! process (docs/answer-protocol.md).
use anchor_lang::prelude::*;
use anchor_lang::solana_program::program::{invoke, invoke_signed};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Burn, Mint, MintTo, SetAuthority, Token, TokenAccount};

pub mod damm;
pub mod metadata;

declare_id!("14Tpzpjo2N16cEgFAvZ1HQKrb4qEfMooAzUTtg9pWkJr");

/// The wrapped SOL mint, the quote token of every pool.
pub const WSOL_MINT: Pubkey = pubkey!("So11111111111111111111111111111111111111112");
/// Decimals of every problem token.
pub const DECIMALS: u8 = 6;
/// Whole supply, in base units: 1,000,000,000 tokens.
pub const TOTAL_SUPPLY: u64 = 1_000_000_000 * 1_000_000;
/// Base units that may be left over after the pool takes its share (rounding). They are burned.
pub const MAX_DUST: u64 = 1_000;
/// Longest problem id, in bytes (a PDA seed is at most 32 bytes).
pub const MAX_PROBLEM_ID: usize = 32;

#[program]
pub mod problem_token {
    use super::*;

    /// Sets who may change the bounty wallet and where claimed fees go. Runs once.
    pub fn init_config(ctx: Context<InitConfig>, bounty_authority: Pubkey) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.bounty_authority = bounty_authority;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    /// Points claimed fees at a new bounty wallet. Admin only. Applies to later claims only.
    pub fn set_bounty_authority(
        ctx: Context<SetBountyAuthority>,
        bounty_authority: Pubkey,
    ) -> Result<()> {
        ctx.accounts.config.bounty_authority = bounty_authority;
        Ok(())
    }

    /// Makes the token and its pool for one problem.
    ///
    /// `sqrt_min_price` is where the price starts (Q64.64 sqrt of quote per base unit); the
    /// range runs from there to the top of DAMM v2's range. `liquidity` is sized by the caller so
    /// the pool takes the whole supply (`damm::liquidity_for_supply`). The program checks that at
    /// most `MAX_DUST` is left and burns it, so a launcher cannot keep a share of the supply.
    pub fn launch(
        ctx: Context<Launch>,
        problem_id: String,
        name: String,
        symbol: String,
        uri: String,
        sqrt_min_price: u128,
        liquidity: u128,
    ) -> Result<()> {
        require!(
            !problem_id.is_empty() && problem_id.len() <= MAX_PROBLEM_ID,
            ProblemTokenError::BadProblemId
        );
        require!(
            name.len() <= 32 && symbol.len() <= 10 && uri.len() <= 200,
            ProblemTokenError::BadMetadata
        );
        require!(
            ctx.accounts.token_b_mint.key() == WSOL_MINT,
            ProblemTokenError::NotWsol
        );

        let launch_bump = ctx.bumps.launch;
        let launch_key = ctx.accounts.launch.key();
        let launch_seeds: &[&[u8]] = &[b"launch", problem_id.as_bytes(), &[launch_bump]];

        // 1. Metadata. The launch address is the mint authority, so it signs.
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

        // 2. Mint the whole supply to the payer, who signs the deposit into the pool below.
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

        // 3. Make the pool. The launch address owns the position NFT.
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

        // 4. The pool must hold (nearly) the whole supply. Burn the rounding dust.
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

        // 5. Nobody can mint more, ever. The freeze authority goes too.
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

        let launch = &mut ctx.accounts.launch;
        launch.problem_id = problem_id.clone();
        launch.mint = ctx.accounts.mint.key();
        launch.pool = ctx.accounts.pool.key();
        launch.position = ctx.accounts.position.key();
        launch.position_nft_mint = ctx.accounts.position_nft_mint.key();
        launch.launcher = ctx.accounts.payer.key();
        launch.launched_at = Clock::get()?.unix_timestamp;
        launch.bump = launch_bump;

        emit!(Launched {
            problem_id,
            mint: launch.mint,
            pool: launch.pool,
            launcher: launch.launcher,
        });
        Ok(())
    }

    /// Moves the position's unclaimed fees to the bounty wallet. Anyone may call it.
    pub fn claim_fees(ctx: Context<ClaimFees>) -> Result<()> {
        let launch = &ctx.accounts.launch;
        let launch_seeds: &[&[u8]] = &[b"launch", launch.problem_id.as_bytes(), &[launch.bump]];

        let before = ctx.accounts.bounty_token_b.amount;
        let ix = damm::claim_position_fee_ix(&damm::ClaimAccounts {
            pool: ctx.accounts.pool.key(),
            position: ctx.accounts.position.key(),
            token_a_account: ctx.accounts.bounty_token_a.key(),
            token_b_account: ctx.accounts.bounty_token_b.key(),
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
                ctx.accounts.bounty_token_a.to_account_info(),
                ctx.accounts.bounty_token_b.to_account_info(),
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

        ctx.accounts.bounty_token_b.reload()?;
        emit!(FeesClaimed {
            problem_id: launch.problem_id.clone(),
            quote_amount: ctx.accounts.bounty_token_b.amount.saturating_sub(before),
        });
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// The wallet that owns the token accounts claimed fees land in.
    pub bounty_authority: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct LaunchRecord {
    #[max_len(32)]
    pub problem_id: String,
    pub mint: Pubkey,
    pub pool: Pubkey,
    pub position: Pubkey,
    pub position_nft_mint: Pubkey,
    pub launcher: Pubkey,
    pub launched_at: i64,
    pub bump: u8,
}

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetBountyAuthority<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
}

#[derive(Accounts)]
#[instruction(problem_id: String)]
pub struct Launch<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    /// One launch per problem id: a second `launch` for the same id fails here.
    #[account(
        init, payer = payer, space = 8 + LaunchRecord::INIT_SPACE,
        seeds = [b"launch", problem_id.as_bytes()], bump
    )]
    pub launch: Account<'info, LaunchRecord>,

    #[account(
        init, payer = payer,
        mint::decimals = DECIMALS, mint::authority = launch, mint::freeze_authority = launch,
        seeds = [b"mint", problem_id.as_bytes()], bump
    )]
    pub mint: Account<'info, Mint>,

    /// The payer's account for the new token; it holds the supply for one instruction.
    #[account(init, payer = payer, associated_token::mint = mint, associated_token::authority = payer)]
    pub payer_token_a: Account<'info, TokenAccount>,

    /// The payer's wrapped SOL account. DAMM v2 takes 1 lamport of each token to prove ownership.
    #[account(mut, token::mint = token_b_mint, token::authority = payer)]
    pub payer_token_b: Account<'info, TokenAccount>,

    pub token_b_mint: Account<'info, Mint>,

    /// CHECK: the Metaplex metadata PDA of `mint`; Metaplex checks it.
    #[account(mut)]
    pub metadata: UncheckedAccount<'info>,
    /// CHECK: checked against the Metaplex program id.
    #[account(address = metadata::ID)]
    pub metadata_program: UncheckedAccount<'info>,

    // Accounts the DAMM v2 program checks itself. Their addresses are fixed by seeds there.
    #[account(mut)]
    pub position_nft_mint: Signer<'info>,
    /// CHECK: DAMM v2 creates it.
    #[account(mut)]
    pub position_nft_account: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 checks it.
    pub pool_authority: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 creates it.
    #[account(mut)]
    pub pool: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 creates it.
    #[account(mut)]
    pub position: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 creates it.
    #[account(mut)]
    pub token_a_vault: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 creates it.
    #[account(mut)]
    pub token_b_vault: UncheckedAccount<'info>,
    /// CHECK: DAMM v2's event authority.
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

#[derive(Accounts)]
pub struct ClaimFees<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        seeds = [b"launch", launch.problem_id.as_bytes()], bump = launch.bump,
        has_one = mint, has_one = pool, has_one = position
    )]
    pub launch: Account<'info, LaunchRecord>,
    pub mint: Account<'info, Mint>,
    #[account(address = WSOL_MINT)]
    pub token_b_mint: Account<'info, Mint>,

    /// Fees in the problem token. Always empty in this pool's fee mode, but DAMM v2 wants it.
    #[account(
        init_if_needed, payer = payer,
        associated_token::mint = mint, associated_token::authority = bounty_authority
    )]
    pub bounty_token_a: Account<'info, TokenAccount>,
    /// Fees in wrapped SOL. This is where the bounty's money arrives.
    #[account(
        init_if_needed, payer = payer,
        associated_token::mint = token_b_mint, associated_token::authority = bounty_authority
    )]
    pub bounty_token_b: Account<'info, TokenAccount>,
    /// CHECK: must be the wallet set in `Config`.
    #[account(address = config.bounty_authority)]
    pub bounty_authority: UncheckedAccount<'info>,

    /// CHECK: DAMM v2 checks it.
    pub pool_authority: UncheckedAccount<'info>,
    /// CHECK: matches `launch.pool`; DAMM v2 checks the rest.
    #[account(address = launch.pool)]
    pub pool: UncheckedAccount<'info>,
    /// CHECK: matches `launch.position`.
    #[account(mut, address = launch.position)]
    pub position: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 checks it against the pool.
    #[account(mut)]
    pub token_a_vault: UncheckedAccount<'info>,
    /// CHECK: DAMM v2 checks it against the pool.
    #[account(mut)]
    pub token_b_vault: UncheckedAccount<'info>,
    /// CHECK: the NFT account that holds the position; DAMM v2 checks its owner is `launch`.
    pub position_nft_account: UncheckedAccount<'info>,
    /// CHECK: DAMM v2's event authority.
    pub event_authority: UncheckedAccount<'info>,
    /// CHECK: checked against the DAMM v2 program id.
    #[account(address = damm::ID)]
    pub damm_program: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[event]
pub struct Launched {
    pub problem_id: String,
    pub mint: Pubkey,
    pub pool: Pubkey,
    pub launcher: Pubkey,
}

#[event]
pub struct FeesClaimed {
    pub problem_id: String,
    pub quote_amount: u64,
}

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
}
