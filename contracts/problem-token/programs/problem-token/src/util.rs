//! Small helpers: moving lamports between program-owned accounts, and the share maths.
use anchor_lang::prelude::*;

use crate::errors::ProblemTokenError;
use crate::BPS_TOTAL;

/// Moves `amount` lamports from `from` to `to` by editing both balances. Only the program that
/// owns `from` may take lamports out of it, which is why this is used on accounts this program
/// owns (`launch`, `distribution`). Anyone's account may be credited. Does nothing for zero.
pub fn move_lamports(from: &AccountInfo, to: &AccountInfo, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    // Both new balances are worked out from the old ones, so a move from an account to itself
    // would credit it and never debit it: lamports from nowhere. Refuse it by name.
    require!(from.key != to.key, ProblemTokenError::SameAccount);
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
pub fn pay_wallet(from: &AccountInfo, wallet: &AccountInfo, amount: u64) -> Result<()> {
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
pub fn share(amount: u64, bps: u16) -> u64 {
    ((amount as u128) * (bps as u128) / (BPS_TOTAL as u128)) as u64
}
