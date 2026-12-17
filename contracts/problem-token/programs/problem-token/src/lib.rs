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
use anchor_lang::solana_program::program::{invoke, invoke_signed};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{
    self, Burn, CloseAccount, Mint, MintTo, SetAuthority, Token, TokenAccount,
};

pub mod damm;
pub mod merkle;
pub mod metadata;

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
/// The three fee shares are in basis points and must add up to this (100%).
pub const BPS_TOTAL: u16 = 10_000;

#[program]
pub mod problem_token {
    use super::*;

    /// Sets up the program once. The caller becomes the admin.
    ///
    /// `root_authority` is the key that publishes solver payouts (`set_root`). `split` says where
    /// claimed fees go. `max_prebuy_bps` caps the launcher's prebuy (500 is 5% of the supply).
    /// The admin can change all three later.
    pub fn init_config(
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
    pub fn set_split(ctx: Context<AdminOnly>, split: Split) -> Result<()> {
        split.validate()?;
        ctx.accounts.config.split = split;
        Ok(())
    }

    /// Changes the most the launcher may prebuy, in basis points of the supply. Admin only.
    /// It applies to launches from now on. 0 turns the prebuy off.
    pub fn set_max_prebuy(ctx: Context<AdminOnly>, max_prebuy_bps: u16) -> Result<()> {
        require!(max_prebuy_bps <= BPS_TOTAL, ProblemTokenError::BadPrebuyCap);
        ctx.accounts.config.max_prebuy_bps = max_prebuy_bps;
        Ok(())
    }

    /// Changes the key that may publish solver payouts. Admin only.
    pub fn set_root_authority(ctx: Context<AdminOnly>, root_authority: Pubkey) -> Result<()> {
        ctx.accounts.config.root_authority = root_authority;
        Ok(())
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
    pub fn claim_fees(ctx: Context<ClaimFees>) -> Result<()> {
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
        let to_solvers = share(claimed, split.solver_bps);
        let to_other = share(claimed, split.other_bps);
        let to_launchpad = claimed - to_solvers - to_other;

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

    /// Publishes how much each solver has earned so far, as a Merkle root. Root authority only.
    ///
    /// * `root`: the Merkle root over leaves `(solver, cumulative_amount)` (see `merkle.rs`).
    /// * `allocated_total`: the sum of every leaf's amount.
    ///
    /// The program cannot check the tree, but it can check the total: `allocated_total` may never
    /// shrink, and may never exceed the SOL the distribution account has received for solvers. So a
    /// wrong or hostile root can at worst split that SOL unfairly; it can never pay out SOL the
    /// account lacks.
    pub fn set_root(ctx: Context<SetRoot>, root: [u8; 32], allocated_total: u64) -> Result<()> {
        let dist = &mut ctx.accounts.distribution;
        require!(
            allocated_total >= dist.allocated_total,
            ProblemTokenError::AllocationShrank
        );
        require!(
            allocated_total <= dist.received_total,
            ProblemTokenError::AllocationTooHigh
        );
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
    pub fn claim_solver(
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

        // Pay only the part not yet paid.
        let claim = &mut ctx.accounts.solver_claim;
        let owed = cumulative
            .checked_sub(claim.claimed)
            .filter(|n| *n > 0)
            .ok_or(ProblemTokenError::NothingToClaim)?;

        // A second guard on top of the root: never pay past the total the root said it allocated.
        let paid = dist
            .claimed_total
            .checked_add(owed)
            .ok_or(ProblemTokenError::Overflow)?;
        require!(
            paid <= dist.allocated_total,
            ProblemTokenError::AllocationTooHigh
        );

        // The solvers' SOL sits in the distribution account itself, which this program owns, so
        // it can pay from there directly. It must stay rent-exempt after paying.
        let dist_info = ctx.accounts.distribution.to_account_info();
        let floor = Rent::get()?.minimum_balance(dist_info.data_len());
        require!(
            dist_info.lamports() >= floor.saturating_add(owed),
            ProblemTokenError::VaultBelowRent
        );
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
}

/// Moves `amount` lamports from `from` to `to` by editing both balances. Only the program that
/// owns `from` may take lamports out of it, which is why this is used on accounts this program
/// owns (`launch`, `distribution`). Anyone's account may be credited. Does nothing for zero.
fn move_lamports(from: &AccountInfo, to: &AccountInfo, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    // Take the new balances first, so a failure leaves both untouched.
    let new_from = from
        .lamports()
        .checked_sub(amount)
        .ok_or(ProblemTokenError::Overflow)?;
    let new_to = to
        .lamports()
        .checked_add(amount)
        .ok_or(ProblemTokenError::Overflow)?;
    **from.try_borrow_mut_lamports()? = new_from;
    **to.try_borrow_mut_lamports()? = new_to;
    Ok(())
}

/// Like `move_lamports`, for a wallet: refuses a payment that would leave the wallet with less
/// than the rent-exempt minimum, because the runtime would reject the whole transaction anyway.
fn pay_wallet(from: &AccountInfo, wallet: &AccountInfo, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    let floor = Rent::get()?.minimum_balance(wallet.data_len());
    require!(
        wallet.lamports().saturating_add(amount) >= floor,
        ProblemTokenError::RecipientBelowRent
    );
    move_lamports(from, wallet, amount)
}

/// `amount * bps / 10_000`, rounded down. Done in u128 so a large amount cannot overflow.
fn share(amount: u64, bps: u16) -> u64 {
    ((amount as u128) * (bps as u128) / (BPS_TOTAL as u128)) as u64
}

/// Where claimed fees go. The three shares are in basis points and add up to 10,000 (100%).
#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, Copy, Debug, PartialEq, Eq)]
pub struct Split {
    /// The launchpad's wallet. It receives plain SOL.
    pub launchpad_wallet: Pubkey,
    /// The third wallet (a treasury, or the token's creator).
    pub other_wallet: Pubkey,
    /// The launchpad's share, in basis points.
    pub launchpad_bps: u16,
    /// The solvers' share, in basis points. It goes to the problem's distribution account.
    pub solver_bps: u16,
    /// The third share, in basis points. Set it to 0 for a plain two-way split.
    pub other_bps: u16,
}

impl Split {
    /// The shares must add up to exactly 100%, or fees would be lost or over-paid.
    fn validate(&self) -> Result<()> {
        let sum = self.launchpad_bps as u32 + self.solver_bps as u32 + self.other_bps as u32;
        require!(sum == BPS_TOTAL as u32, ProblemTokenError::BadSplit);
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
}
