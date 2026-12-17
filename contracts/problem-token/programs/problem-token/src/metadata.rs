//! Metaplex Token Metadata, the one instruction this contract needs: `CreateMetadataAccountV3`.
//! Wallets and explorers read a token's name and symbol from here.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};

/// The Metaplex Token Metadata program's address (the same on every cluster).
declare_id!("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");

/// `CreateMetadataAccountV3` is variant 33 of the program's instruction enum.
const CREATE_METADATA_ACCOUNT_V3: u8 = 33;

/// Writes a string the way Borsh does: a 4-byte little-endian length, then the bytes.
fn push_str(d: &mut Vec<u8>, s: &str) {
    d.extend_from_slice(&(s.len() as u32).to_le_bytes());
    d.extend_from_slice(s.as_bytes());
}

/// Builds the call that writes a token's metadata account.
///
/// * `metadata`: the metadata PDA of `mint` (seeds `"metadata"`, this program, the mint).
/// * `mint_authority`: signs; it must be the mint's current authority.
/// * `payer`: pays the rent, and is named update authority (moot once the data is immutable).
/// * `rent`: the rent sysvar's address.
///
/// The metadata is immutable: `is_mutable` is false, so the name and symbol cannot change later.
pub fn create_ix(
    metadata: Pubkey,
    mint: Pubkey,
    mint_authority: Pubkey,
    payer: Pubkey,
    rent: Pubkey,
    name: &str,
    symbol: &str,
    uri: &str,
) -> Instruction {
    let mut data = vec![CREATE_METADATA_ACCOUNT_V3];
    // DataV2
    push_str(&mut data, name);
    push_str(&mut data, symbol);
    push_str(&mut data, uri);
    data.extend_from_slice(&0u16.to_le_bytes()); // seller_fee_basis_points
    data.push(0); // creators: None
    data.push(0); // collection: None
    data.push(0); // uses: None
    data.push(0); // is_mutable: false
    data.push(0); // collection_details: None
    Instruction {
        program_id: ID,
        accounts: vec![
            AccountMeta::new(metadata, false),
            AccountMeta::new_readonly(mint, false),
            AccountMeta::new_readonly(mint_authority, true),
            AccountMeta::new(payer, true),
            AccountMeta::new_readonly(payer, false), // update authority: the payer; moot once immutable
            AccountMeta::new_readonly(System::id(), false),
            AccountMeta::new_readonly(rent, false),
        ],
        data,
    }
}
