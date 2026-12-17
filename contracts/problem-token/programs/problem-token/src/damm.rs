//! The slice of Meteora's DAMM v2 program (`cp-amm`) this contract calls.
//!
//! Written by hand so the contract does not link `cp-amm` and its dependencies. The layouts
//! follow MeteoraAg/damm-v2 at `programs/cp-amm/src`: `instructions/initialize_pool/
//! ix_initialize_customizable_pool.rs`, `instructions/ix_claim_position_fee.rs`,
//! `params/fee_parameters.rs` and `base_fee/fee_time_scheduler.rs`. `tests/` runs these calls
//! against the real program, so a layout change on their side fails there.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};

declare_id!("cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG");

/// Anchor discriminator: first 8 bytes of sha256("global:initialize_customizable_pool").
pub const INIT_CUSTOMIZABLE_POOL: [u8; 8] = [20, 161, 241, 24, 189, 221, 180, 2];
/// Anchor discriminator: first 8 bytes of sha256("global:claim_position_fee").
pub const CLAIM_POSITION_FEE: [u8; 8] = [180, 38, 154, 17, 133, 33, 162, 211];

/// `constants::MAX_SQRT_PRICE`: the top of the range.
pub const MAX_SQRT_PRICE: u128 = 79226673521066979257578248091;
/// `constants::MIN_SQRT_PRICE`: the bottom of the range.
pub const MIN_SQRT_PRICE: u128 = 4295048016;

/// The pool fee: 2%. DAMM v2's denominator is 1,000,000,000, so 2% is 20,000,000.
/// Meteora keeps `PROTOCOL_FEE_PERCENT` (20%) of every fee, so the position earns 1.6% of volume.
pub const FEE_NUMERATOR: u64 = 20_000_000;
/// `BaseFeeMode::FeeTimeSchedulerLinear`. With no periods it is a flat fee.
const BASE_FEE_MODE_LINEAR: u8 = 0;
/// `ActivationType::Timestamp`.
const ACTIVATION_TIMESTAMP: u8 = 1;
/// `CollectFeeMode::OnlyB`: fees are taken in the quote token (wrapped SOL), whichever way a
/// trade goes.
const COLLECT_FEE_ONLY_B: u8 = 1;

pub fn pool_authority() -> Pubkey {
    Pubkey::find_program_address(&[b"pool_authority"], &ID).0
}

pub fn event_authority() -> Pubkey {
    Pubkey::find_program_address(&[b"__event_authority"], &ID).0
}

/// The 27 bytes of `BaseFeeParameters`: a flat fee, no schedule.
/// Borsh of `{ cliff_fee_numerator: u64, number_of_period: u16, period_frequency: u64,
/// reduction_factor: u64, base_fee_mode: u8 }`. The mode byte must sit at offset 26.
pub fn flat_base_fee(numerator: u64) -> [u8; 27] {
    let mut data = [0u8; 27];
    data[0..8].copy_from_slice(&numerator.to_le_bytes());
    data[26] = BASE_FEE_MODE_LINEAR;
    data
}

/// Borsh of `InitializeCustomizablePoolParameters` for a single-sided, full-range pool: the
/// price starts at `sqrt_min_price`, so only the base token goes in.
pub fn init_params(sqrt_min_price: u128, liquidity: u128) -> Vec<u8> {
    let mut d = Vec::with_capacity(128);
    // pool_fees: PoolFeeParameters { base_fee, compounding_fee_bps, padding, dynamic_fee }
    d.extend_from_slice(&flat_base_fee(FEE_NUMERATOR));
    d.extend_from_slice(&0u16.to_le_bytes()); // compounding_fee_bps
    d.push(0); // padding
    d.push(0); // dynamic_fee: None
    d.extend_from_slice(&sqrt_min_price.to_le_bytes()); // sqrt_min_price
    d.extend_from_slice(&MAX_SQRT_PRICE.to_le_bytes()); // sqrt_max_price
    d.push(0); // has_alpha_vault
    d.extend_from_slice(&liquidity.to_le_bytes()); // liquidity
    d.extend_from_slice(&sqrt_min_price.to_le_bytes()); // sqrt_price: at the floor, so one-sided
    d.push(ACTIVATION_TIMESTAMP); // activation_type
    d.push(COLLECT_FEE_ONLY_B); // collect_fee_mode
    d.push(0); // activation_point: None, so it opens now
    d
}

pub struct InitPoolAccounts {
    pub creator: Pubkey,
    pub position_nft_mint: Pubkey,
    pub position_nft_account: Pubkey,
    pub payer: Pubkey,
    pub pool: Pubkey,
    pub position: Pubkey,
    pub token_a_mint: Pubkey,
    pub token_b_mint: Pubkey,
    pub token_a_vault: Pubkey,
    pub token_b_vault: Pubkey,
    pub payer_token_a: Pubkey,
    pub payer_token_b: Pubkey,
}

pub fn initialize_customizable_pool_ix(
    a: &InitPoolAccounts,
    sqrt_min_price: u128,
    liquidity: u128,
) -> Result<Instruction> {
    require!(
        sqrt_min_price >= MIN_SQRT_PRICE && sqrt_min_price < MAX_SQRT_PRICE && liquidity > 0,
        crate::ProblemTokenError::BadPrice
    );
    let mut data = INIT_CUSTOMIZABLE_POOL.to_vec();
    data.extend(init_params(sqrt_min_price, liquidity));
    let token_program = anchor_spl::token::ID;
    let token_2022 = anchor_spl::token_2022::ID;
    Ok(Instruction {
        program_id: ID,
        accounts: vec![
            AccountMeta::new_readonly(a.creator, false),
            AccountMeta::new(a.position_nft_mint, true),
            AccountMeta::new(a.position_nft_account, false),
            AccountMeta::new(a.payer, true),
            AccountMeta::new_readonly(pool_authority(), false),
            AccountMeta::new(a.pool, false),
            AccountMeta::new(a.position, false),
            AccountMeta::new_readonly(a.token_a_mint, false),
            AccountMeta::new_readonly(a.token_b_mint, false),
            AccountMeta::new(a.token_a_vault, false),
            AccountMeta::new(a.token_b_vault, false),
            AccountMeta::new(a.payer_token_a, false),
            AccountMeta::new(a.payer_token_b, false),
            AccountMeta::new_readonly(token_program, false),
            AccountMeta::new_readonly(token_program, false),
            AccountMeta::new_readonly(token_2022, false),
            AccountMeta::new_readonly(System::id(), false),
            // `#[event_cpi]` adds these two at the end.
            AccountMeta::new_readonly(event_authority(), false),
            AccountMeta::new_readonly(ID, false),
        ],
        data,
    })
}

pub struct ClaimAccounts {
    pub pool: Pubkey,
    pub position: Pubkey,
    pub token_a_account: Pubkey,
    pub token_b_account: Pubkey,
    pub token_a_vault: Pubkey,
    pub token_b_vault: Pubkey,
    pub token_a_mint: Pubkey,
    pub token_b_mint: Pubkey,
    pub position_nft_account: Pubkey,
    pub signer: Pubkey,
}

pub fn claim_position_fee_ix(a: &ClaimAccounts) -> Instruction {
    let token_program = anchor_spl::token::ID;
    Instruction {
        program_id: ID,
        accounts: vec![
            AccountMeta::new_readonly(pool_authority(), false),
            AccountMeta::new_readonly(a.pool, false),
            AccountMeta::new(a.position, false),
            AccountMeta::new(a.token_a_account, false),
            AccountMeta::new(a.token_b_account, false),
            AccountMeta::new(a.token_a_vault, false),
            AccountMeta::new(a.token_b_vault, false),
            AccountMeta::new_readonly(a.token_a_mint, false),
            AccountMeta::new_readonly(a.token_b_mint, false),
            AccountMeta::new_readonly(a.position_nft_account, false),
            AccountMeta::new_readonly(a.signer, true),
            AccountMeta::new_readonly(token_program, false),
            AccountMeta::new_readonly(token_program, false),
            AccountMeta::new_readonly(event_authority(), false),
            AccountMeta::new_readonly(ID, false),
        ],
        data: CLAIM_POSITION_FEE.to_vec(),
    }
}

/// Off-chain helper: the liquidity that makes a single-sided pool take `amount` base units,
/// rounded down so the deposit (which DAMM v2 rounds up) never exceeds `amount`.
/// `L = amount * lo * hi / (hi - lo)`, the inverse of `get_delta_amount_a_unsigned_unchecked`.
#[cfg(feature = "client")]
pub fn liquidity_for_supply(amount: u64, sqrt_min_price: u128) -> Option<u128> {
    use ruint::aliases::U256;
    let (lo, hi) = (U256::from(sqrt_min_price), U256::from(MAX_SQRT_PRICE));
    let l = U256::from(amount).checked_mul(lo)?.checked_mul(hi)? / (hi - lo);
    let mut l = u128::try_from(l).ok()?;
    // Rounding up on deposit can overshoot by a unit; step down until it fits.
    while deposit_for_liquidity(l, sqrt_min_price)? > amount {
        l -= 1;
    }
    Some(l)
}

/// Off-chain helper: base units the pool takes for `liquidity`, rounded up as DAMM v2 does.
#[cfg(feature = "client")]
pub fn deposit_for_liquidity(liquidity: u128, sqrt_min_price: u128) -> Option<u64> {
    use ruint::aliases::U256;
    let (lo, hi) = (U256::from(sqrt_min_price), U256::from(MAX_SQRT_PRICE));
    let num = U256::from(liquidity).checked_mul(hi - lo)?;
    let den = lo.checked_mul(hi)?;
    let q = (num + den - U256::from(1u8)) / den;
    u64::try_from(q).ok()
}
