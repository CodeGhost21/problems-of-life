#![allow(dead_code)]
//! The LiteSVM test world shared by `launch.rs` and `fuzz.rs`: a chain with the three programs
//! loaded, and helpers that build and send every instruction.
//!
//! It needs three `.so` files:
//! * `PROBLEM_TOKEN_SO`: this program. Defaults to `target/deploy/problem_token.so`, made by
//!   `cargo build-sbf`.
//! * `CP_AMM_SO` and `MPL_METADATA_SO`: Meteora's and Metaplex's programs. Dump them with
//!   `solana program dump -u mainnet-beta <id> <file>`; the ids are `damm::ID` and `metadata::ID`.
//!
//! Without them the tests fail. Set `POL_SKIP_CHAIN_TESTS=1` to skip on purpose: a test that
//! quietly does nothing looks green, so skipping has to be asked for.
use anchor_lang::{prelude::Pubkey, InstructionData, ToAccountMetas};
use anchor_spl::associated_token::get_associated_token_address as ata;
use anchor_spl::token::spl_token::{
    self,
    state::{Account as TokenAcct, AccountState, Mint},
};
use litesvm::LiteSVM;
use problem_token::{accounts, damm, instruction, metadata, Split, TOTAL_SUPPLY, WSOL_MINT};
use solana_keypair::Keypair;
use solana_message::Message;
use solana_program_pack::Pack;
use solana_signer::Signer;
use solana_transaction::Transaction;
use std::path::PathBuf;

/// The rent reserve of a token account (165 bytes). A wrapped SOL account holds this many
/// lamports on top of its balance.
pub const TOKEN_ACCOUNT_RENT: u64 = 2_039_280;

/// An instruction in anchor's types (the type the program crate uses).
pub type Ix = anchor_lang::solana_program::instruction::Instruction;

/// `sha256("global:swap")[..8]`: the first bytes of DAMM v2's `swap` instruction.
pub const SWAP: [u8; 8] = [248, 198, 158, 145, 225, 117, 135, 200];

/// The path in an environment variable, or `default`, if a file is there.
pub fn path(var: &str, default: &str) -> Option<PathBuf> {
    let p = PathBuf::from(std::env::var(var).unwrap_or_else(|_| default.to_string()));
    p.exists().then_some(p)
}

/// A keypair's public key, in anchor's `Pubkey` type (litesvm uses a newer one, so we go by bytes).
pub fn pk(k: &Keypair) -> Pubkey {
    Pubkey::new_from_array(k.pubkey().to_bytes())
}

/// An account meta, for the hand-built `swap` call.
pub fn meta(
    k: Pubkey,
    writable: bool,
    signer: bool,
) -> anchor_lang::solana_program::instruction::AccountMeta {
    anchor_lang::solana_program::instruction::AccountMeta {
        pubkey: k,
        is_signer: signer,
        is_writable: writable,
    }
}

/// The test world: a chain, the account that pays, and the payer's wrapped SOL account.
pub struct Env {
    pub svm: LiteSVM,
    pub payer: Keypair,
    pub payer_wsol: Pubkey,
    /// Key of the admin of the program's config. Same as `payer`.
    pub root_authority: Keypair,
    pub launchpad_wallet: Pubkey,
    pub other_wallet: Pubkey,
}

/// Puts an account on the chain with the given data and owner.
pub fn put(svm: &mut LiteSVM, key: Pubkey, lamports: u64, data: Vec<u8>, owner: Pubkey) {
    svm.set_account(
        key.to_bytes().into(),
        solana_account::Account {
            lamports,
            data,
            owner: owner.to_bytes().into(),
            executable: false,
            rent_epoch: 0,
        },
    )
    .unwrap();
}

/// Starts a chain with the three programs loaded, a funded payer, the native mint, and a wrapped
/// SOL account holding 2,000,000,000 lamports. `None` means the `.so` files are missing and the
/// caller asked to skip.
pub fn setup() -> Option<Env> {
    let built = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../target/deploy/problem_token.so"
    );
    let (pt, amm, mpl) = (
        path("PROBLEM_TOKEN_SO", built),
        path("CP_AMM_SO", ""),
        path("MPL_METADATA_SO", ""),
    );
    let (Some(pt), Some(amm), Some(mpl)) = (pt, amm, mpl) else {
        assert!(
            std::env::var("POL_SKIP_CHAIN_TESTS").is_ok(),
            "missing .so files: build the program and set CP_AMM_SO and MPL_METADATA_SO (see the file header), or set POL_SKIP_CHAIN_TESTS=1"
        );
        eprintln!("skipped: POL_SKIP_CHAIN_TESTS is set");
        return None;
    };
    let mut svm = LiteSVM::new();
    svm.add_program_from_file(problem_token::ID.to_bytes(), pt)
        .unwrap();
    svm.add_program_from_file(damm::ID.to_bytes(), amm).unwrap();
    svm.add_program_from_file(metadata::ID.to_bytes(), mpl)
        .unwrap();

    let payer = Keypair::new();
    svm.airdrop(&payer.pubkey(), 10_000_000_000).unwrap();

    // The native mint: wrapped SOL's token, with 9 decimals and no authorities.
    let mut mint = vec![0u8; Mint::LEN];
    Mint::pack(
        Mint {
            mint_authority: None.into(),
            supply: 0,
            decimals: 9,
            is_initialized: true,
            freeze_authority: None.into(),
        },
        &mut mint,
    )
    .unwrap();
    put(&mut svm, WSOL_MINT, 10_000_000, mint, spl_token::ID);

    // The payer's wrapped SOL account. A real one is "native": its lamports are the rent reserve
    // plus its balance, and moving tokens moves lamports.
    let payer_wsol = Pubkey::new_unique();
    let balance = 2_000_000_000u64;
    let mut acct = vec![0u8; TokenAcct::LEN];
    TokenAcct::pack(
        TokenAcct {
            mint: WSOL_MINT,
            owner: pk(&payer),
            amount: balance,
            delegate: None.into(),
            state: AccountState::Initialized,
            is_native: Some(TOKEN_ACCOUNT_RENT).into(),
            delegated_amount: 0,
            close_authority: None.into(),
        },
        &mut acct,
    )
    .unwrap();
    put(
        &mut svm,
        payer_wsol,
        TOKEN_ACCOUNT_RENT + balance,
        acct,
        spl_token::ID,
    );

    // The launchpad and third wallets get plain SOL, so they must already hold enough to be
    // rent-exempt. 1 SOL each.
    let (launchpad_wallet, other_wallet) = (Pubkey::new_unique(), Pubkey::new_unique());
    svm.airdrop(&launchpad_wallet.to_bytes().into(), 1_000_000_000)
        .unwrap();
    svm.airdrop(&other_wallet.to_bytes().into(), 1_000_000_000)
        .unwrap();

    Some(Env {
        svm,
        payer,
        payer_wsol,
        root_authority: Keypair::new(),
        launchpad_wallet,
        other_wallet,
    })
}

/// Sends one transaction signed by the payer (who also pays the fee) and any `extra` signers.
/// Returns how many lamports the payer lost, or the error and the program logs as text.
pub fn send(env: &mut Env, ixs: &[Ix], extra: &[&Keypair]) -> Result<u64, String> {
    // litesvm uses newer Solana types than anchor, so each instruction is rebuilt by bytes.
    let ixs: Vec<solana_transaction::Instruction> = ixs
        .iter()
        .map(|i| solana_transaction::Instruction {
            program_id: i.program_id.to_bytes().into(),
            accounts: i
                .accounts
                .iter()
                .map(|a| solana_transaction::AccountMeta {
                    pubkey: a.pubkey.to_bytes().into(),
                    is_signer: a.is_signer,
                    is_writable: a.is_writable,
                })
                .collect(),
            data: i.data.clone(),
        })
        .collect();
    let msg = Message::new(&ixs, Some(&env.payer.pubkey()));
    let mut signers: Vec<&dyn Signer> = vec![&env.payer];
    signers.extend(extra.iter().map(|k| *k as &dyn Signer));
    let tx = Transaction::new(&signers, msg, env.svm.latest_blockhash());
    let before = env.svm.get_balance(&env.payer.pubkey()).unwrap();
    env.svm
        .send_transaction(tx)
        .map_err(|e| format!("{:?}\n{}", e.err, e.meta.logs.join("\n")))?;
    Ok(before.saturating_sub(env.svm.get_balance(&env.payer.pubkey()).unwrap()))
}

/// The token balance of an account, or 0 if the account does not exist yet.
pub fn balance(env: &Env, key: Pubkey) -> u64 {
    env.svm
        .get_account(&key.to_bytes().into())
        .map(|a| TokenAcct::unpack(&a.data).unwrap().amount)
        .unwrap_or(0)
}

/// The lamports an account holds, or 0 if it does not exist.
pub fn lamports(env: &Env, key: Pubkey) -> u64 {
    env.svm.get_balance(&key.to_bytes().into()).unwrap_or(0)
}

/// The SOL a distribution account holds for solvers: its lamports less its own rent.
pub fn solver_sol(env: &Env, l: &Launched) -> u64 {
    let key = dist_key(l);
    match env.svm.get_account(&key.to_bytes().into()) {
        Some(a) => a.lamports - env.svm.minimum_balance_for_rent_exemption(a.data.len()),
        None => 0,
    }
}

/// The default split the launchpad asked for: 50% launchpad, 50% solvers, nothing to the third.
pub fn fifty_fifty(env: &Env) -> Split {
    Split {
        launchpad_wallet: env.launchpad_wallet,
        other_wallet: env.other_wallet,
        launchpad_bps: 5_000,
        solver_bps: 5_000,
        other_bps: 0,
    }
}

/// Where the program keeps its settings.
pub fn config_key() -> Pubkey {
    Pubkey::find_program_address(&[b"config"], &problem_token::ID).0
}

/// Everything the tests need to know about one launched token.
#[derive(Debug)]
pub struct Launched {
    pub mint: Pubkey,
    pub launch: Pubkey,
    pub pool: Pubkey,
    pub position: Pubkey,
    pub nft_acct: Pubkey,
    pub vault_a: Pubkey,
    pub vault_b: Pubkey,
    pub payer_token_a: Pubkey,
    /// The liquidity the pool was made with.
    pub liquidity: u128,
    /// Lamports the payer paid in rent and fees.
    pub cost: u64,
}

/// Sets the program up once: the admin is the payer, the root authority is `env.root_authority`.
pub fn init_config(env: &mut Env, split: Split) {
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::InitConfig {
            admin: pk(&env.payer),
            config: config_key(),
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::InitConfig {
            root_authority: pk(&env.root_authority),
            split,
            // Prebuy is capped at 5% of the supply.
            max_prebuy_bps: 500,
        }
        .data(),
    };
    send(env, &[ix], &[]).expect("init_config");
}

/// Launches a token for `problem_id`, working out every address the way the programs do.
pub fn launch(env: &mut Env, problem_id: &str, prebuy_lamports: u64) -> Result<Launched, String> {
    let payer = pk(&env.payer);
    let id = problem_id.as_bytes();
    // Addresses this program makes.
    let launch = Pubkey::find_program_address(&[b"launch", id], &problem_token::ID).0;
    let mint = Pubkey::find_program_address(&[b"mint", id], &problem_token::ID).0;
    // The Metaplex metadata account of the mint.
    let meta_acct = Pubkey::find_program_address(
        &[b"metadata", metadata::ID.as_ref(), mint.as_ref()],
        &metadata::ID,
    )
    .0;
    // The position NFT's mint is a fresh keypair; DAMM v2 derives the rest from it.
    let nft = Keypair::new();
    let nft_key = pk(&nft);
    let nft_acct =
        Pubkey::find_program_address(&[b"position_nft_account", nft_key.as_ref()], &damm::ID).0;
    let position = Pubkey::find_program_address(&[b"position", nft_key.as_ref()], &damm::ID).0;
    // The pool is seeded by the two mints, larger key first.
    let (hi, lo) = if mint.as_ref() > WSOL_MINT.as_ref() {
        (mint, WSOL_MINT)
    } else {
        (WSOL_MINT, mint)
    };
    let pool = Pubkey::find_program_address(&[b"cpool", hi.as_ref(), lo.as_ref()], &damm::ID).0;
    let vault = |m: Pubkey| {
        Pubkey::find_program_address(&[b"token_vault", m.as_ref(), pool.as_ref()], &damm::ID).0
    };
    let payer_token_a = ata(&payer, &mint);

    // Start at 1e-8 SOL per whole token: sqrt(1e-5 lamports per base unit) in Q64.64.
    let sqrt_min_price: u128 = 58_328_000_000_000_000;
    // Size the pool so it takes the whole supply.
    let liquidity = damm::liquidity_for_supply(TOTAL_SUPPLY, sqrt_min_price).expect("liquidity");

    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::Launch {
            payer,
            config: config_key(),
            launch,
            mint,
            payer_token_a,
            payer_token_b: env.payer_wsol,
            token_b_mint: WSOL_MINT,
            metadata: meta_acct,
            metadata_program: metadata::ID,
            position_nft_mint: nft_key,
            position_nft_account: nft_acct,
            pool_authority: damm::pool_authority(),
            pool,
            position,
            token_a_vault: vault(mint),
            token_b_vault: vault(WSOL_MINT),
            event_authority: damm::event_authority(),
            damm_program: damm::ID,
            token_2022_program: anchor_spl::token_2022::ID,
            token_program: anchor_spl::token::ID,
            associated_token_program: anchor_spl::associated_token::ID,
            system_program: anchor_lang::system_program::ID,
            rent: anchor_lang::prelude::pubkey!("SysvarRent111111111111111111111111111111111"),
        }
        .to_account_metas(None),
        data: instruction::Launch {
            problem_id: problem_id.into(),
            name: "Test problem".into(),
            symbol: "POL1".into(),
            uri: "https://problemsoflife.xyz/problems/pol-test-1".into(),
            sqrt_min_price,
            liquidity,
            prebuy_lamports,
        }
        .data(),
    };
    // A launch makes a pool, locks it and may swap, so it needs more than the default 200,000
    // compute units. Ask for 600,000.
    let budget = Ix {
        program_id: anchor_lang::prelude::pubkey!("ComputeBudget111111111111111111111111111111"),
        accounts: vec![],
        // Instruction 2 is `SetComputeUnitLimit`, followed by the limit as a u32.
        data: [vec![2u8], 600_000u32.to_le_bytes().to_vec()].concat(),
    };
    let cost = send(env, &[budget, ix], &[&nft])?;
    Ok(Launched {
        mint,
        launch,
        pool,
        position,
        nft_acct,
        vault_a: vault(mint),
        vault_b: vault(WSOL_MINT),
        payer_token_a,
        liquidity,
        cost,
    })
}

/// Buys the token with `lamports` of wrapped SOL, so the pool earns a 2% fee on it. Returns the
/// error text if the pool refused.
pub fn try_trade(env: &mut Env, l: &Launched, lamports: u64) -> Result<u64, String> {
    // Data: the `swap` discriminator, the amount in, and the smallest amount out we accept.
    let mut data = SWAP.to_vec();
    data.extend_from_slice(&lamports.to_le_bytes());
    data.extend_from_slice(&0u64.to_le_bytes());
    let swap = Ix {
        program_id: damm::ID,
        accounts: vec![
            meta(damm::pool_authority(), false, false),
            meta(l.pool, true, false),
            // We pay in wrapped SOL and receive the problem token.
            meta(env.payer_wsol, true, false),
            meta(l.payer_token_a, true, false),
            meta(l.vault_a, true, false),
            meta(l.vault_b, true, false),
            meta(l.mint, false, false),
            meta(WSOL_MINT, false, false),
            meta(pk(&env.payer), false, true),
            meta(anchor_spl::token::ID, false, false),
            meta(anchor_spl::token::ID, false, false),
            // No referral account: DAMM v2 reads its own address as "none".
            meta(damm::ID, false, false),
            meta(damm::event_authority(), false, false),
            meta(damm::ID, false, false),
        ],
        data,
    };
    send(env, &[swap], &[])
}

/// Buys the token with `lamports` of wrapped SOL, so the pool earns a 2% fee on it.
pub fn trade(env: &mut Env, l: &Launched, lamports: u64) {
    try_trade(env, l, lamports).expect("swap");
}

/// The distribution account (the solvers' side) of a launch.
pub fn dist_key(l: &Launched) -> Pubkey {
    Pubkey::find_program_address(&[b"dist", l.launch.as_ref()], &problem_token::ID).0
}

/// Calls `claim_fees` for a launch.
pub fn claim_fees(env: &mut Env, l: &Launched, split: &Split) -> Result<u64, String> {
    let dist = dist_key(l);
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::ClaimFees {
            payer: pk(&env.payer),
            config: config_key(),
            launch: l.launch,
            mint: l.mint,
            token_b_mint: WSOL_MINT,
            launch_token_a: ata(&l.launch, &l.mint),
            launch_token_b: ata(&l.launch, &WSOL_MINT),
            distribution: dist,
            launchpad_wallet: split.launchpad_wallet,
            other_wallet: split.other_wallet,
            pool_authority: damm::pool_authority(),
            pool: l.pool,
            position: l.position,
            token_a_vault: l.vault_a,
            token_b_vault: l.vault_b,
            position_nft_account: l.nft_acct,
            event_authority: damm::event_authority(),
            damm_program: damm::ID,
            token_program: anchor_spl::token::ID,
            associated_token_program: anchor_spl::associated_token::ID,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::ClaimFees {}.data(),
    };
    send(env, &[ix], &[])
}

/// Calls `set_root` as `signer`.
pub fn set_root(
    env: &mut Env,
    l: &Launched,
    signer: &Keypair,
    root: [u8; 32],
    allocated_total: u64,
) -> Result<u64, String> {
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::SetRoot {
            root_authority: pk(signer),
            config: config_key(),
            distribution: dist_key(l),
        }
        .to_account_metas(None),
        data: instruction::SetRoot {
            root,
            allocated_total,
        }
        .data(),
    };
    send(env, &[ix], &[signer])
}

/// Calls `claim_solver` as `solver`, who must already have some SOL.
pub fn claim_solver(
    env: &mut Env,
    l: &Launched,
    solver: &Keypair,
    cumulative: u64,
    proof: Vec<[u8; 32]>,
) -> Result<u64, String> {
    let dist = dist_key(l);
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::ClaimSolver {
            solver: pk(solver),
            distribution: dist,
            solver_claim: Pubkey::find_program_address(
                &[b"solver_claim", dist.as_ref(), pk(solver).as_ref()],
                &problem_token::ID,
            )
            .0,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::ClaimSolver { cumulative, proof }.data(),
    };
    send(env, &[ix], &[solver])
}

/// The rent a solver paid for their claim record, which stays in that account.
pub fn claim_record_rent(env: &Env, l: &Launched, solver: &Keypair) -> u64 {
    let key = Pubkey::find_program_address(
        &[b"solver_claim", dist_key(l).as_ref(), pk(solver).as_ref()],
        &problem_token::ID,
    )
    .0;
    lamports(env, key)
}

/// A new keypair with 1 SOL, to act as a solver.
pub fn solver(env: &mut Env) -> Keypair {
    let k = Keypair::new();
    env.svm.airdrop(&k.pubkey(), 1_000_000_000).unwrap();
    k
}

/// Launches a token on a fresh chain with the 50/50 split, and returns everything.
pub fn launched_world() -> Option<(Env, Launched, Split)> {
    let mut env = setup()?;
    let split = fifty_fifty(&env);
    init_config(&mut env, split);
    let l = launch(&mut env, "pol-test-1", 0).expect("launch");
    Some((env, l, split))
}

/// Sends `set_split` as the admin.
pub fn set_split(env: &mut Env, split: Split) -> Result<u64, String> {
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::AdminOnly {
            admin: pk(&env.payer),
            config: config_key(),
        }
        .to_account_metas(None),
        data: instruction::SetSplit { split }.data(),
    };
    send(env, &[ix], &[])
}
