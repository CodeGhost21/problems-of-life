//! Runs `launch` and `claim_fees` against the real DAMM v2 and Metaplex programs in LiteSVM.
//!
//! Needs three .so files. Set `PROBLEM_TOKEN_SO` (default `target/deploy/problem_token.so`,
//! made by `cargo build-sbf`), `CP_AMM_SO` and `MPL_METADATA_SO` (both from
//! `solana program dump -u mainnet-beta <id> <file>`; ids in `damm::ID` and `metadata::ID`).
//! Without them the test fails; set `POL_SKIP_CHAIN_TESTS=1` to skip it on purpose.
use anchor_lang::{prelude::Pubkey, InstructionData, ToAccountMetas};
use anchor_spl::token::spl_token::{
    self,
    state::{Account as TokenAcct, AccountState, Mint},
};
use litesvm::LiteSVM;
use problem_token::{accounts, damm, instruction, metadata, TOTAL_SUPPLY, WSOL_MINT};
use solana_keypair::Keypair;
use solana_message::Message;
use solana_program_pack::Pack;
use solana_signer::Signer;
use solana_transaction::Transaction;
use std::path::PathBuf;

fn path(var: &str, default: &str) -> Option<PathBuf> {
    let p = PathBuf::from(std::env::var(var).unwrap_or_else(|_| default.to_string()));
    p.exists().then_some(p)
}

fn pk(k: &Keypair) -> Pubkey {
    Pubkey::new_from_array(k.pubkey().to_bytes())
}

struct Env {
    svm: LiteSVM,
    payer: Keypair,
    payer_wsol: Pubkey,
}

fn setup() -> Option<Env> {
    let built = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../target/deploy/problem_token.so"
    );
    let pt = path("PROBLEM_TOKEN_SO", built);
    let amm = path("CP_AMM_SO", "");
    let mpl = path("MPL_METADATA_SO", "");
    let (Some(pt), Some(amm), Some(mpl)) = (pt, amm, mpl) else {
        // A test that silently does nothing looks green, so a missing file fails unless asked.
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

    // The native mint, and the payer's wrapped SOL account holding 1 unit.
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
    put(&mut svm, WSOL_MINT, mint, spl_token::ID);
    let payer_wsol = Pubkey::new_unique();
    let mut acct = vec![0u8; TokenAcct::LEN];
    TokenAcct::pack(
        TokenAcct {
            mint: WSOL_MINT,
            owner: pk(&payer),
            amount: 100_000_000,
            delegate: None.into(),
            state: AccountState::Initialized,
            is_native: Some(2_039_280u64).into(),
            delegated_amount: 0,
            close_authority: None.into(),
        },
        &mut acct,
    )
    .unwrap();
    // A real wrapped SOL account: its lamports are the rent reserve plus the balance.
    svm.set_account(
        payer_wsol.to_bytes().into(),
        solana_account::Account {
            lamports: 2_039_280 + 100_000_000,
            data: acct,
            owner: spl_token::ID.to_bytes().into(),
            executable: false,
            rent_epoch: 0,
        },
    )
    .unwrap();
    Some(Env {
        svm,
        payer,
        payer_wsol,
    })
}

fn put(svm: &mut LiteSVM, key: Pubkey, data: Vec<u8>, owner: Pubkey) {
    svm.set_account(
        key.to_bytes().into(),
        solana_account_shim::account(data, owner.to_bytes()),
    )
    .unwrap();
}

/// `LiteSVM::set_account` takes `solana_account::Account`; build it without naming that crate.
mod solana_account_shim {
    pub fn account(data: Vec<u8>, owner: [u8; 32]) -> solana_account::Account {
        solana_account::Account {
            lamports: 10_000_000,
            data,
            owner: owner.into(),
            executable: false,
            rent_epoch: 0,
        }
    }
}

fn send(
    env: &mut Env,
    ixs: &[anchor_lang::solana_program::instruction::Instruction],
    extra: &[&Keypair],
) -> Result<u64, String> {
    use solana_transaction::Instruction as Ix;
    let ixs: Vec<Ix> = ixs
        .iter()
        .map(|i| Ix {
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
    Ok(before - env.svm.get_balance(&env.payer.pubkey()).unwrap())
}

#[derive(Debug)]
struct Launched {
    config: Pubkey,
    bounty_authority: Pubkey,
    mint: Pubkey,
    launch: Pubkey,
    pool: Pubkey,
    position: Pubkey,
    nft_acct: Pubkey,
    payer_token_a: Pubkey,
    vault_a: Pubkey,
    vault_b: Pubkey,
    cost: u64,
}

fn launch_one(env: &mut Env, init: bool) -> Launched {
    let payer = pk(&env.payer);
    let (config, _) = Pubkey::find_program_address(&[b"config"], &problem_token::ID);
    let bounty_authority = Pubkey::new_unique();
    let init_ix = anchor_lang::solana_program::instruction::Instruction {
        program_id: problem_token::ID,
        accounts: accounts::InitConfig {
            admin: payer,
            config,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: instruction::InitConfig { bounty_authority }.data(),
    };
    if init {
        send(env, &[init_ix], &[]).expect("init_config");
    }

    let problem_id = "pol-test-1".to_string();
    let (launch, _) =
        Pubkey::find_program_address(&[b"launch", problem_id.as_bytes()], &problem_token::ID);
    let (mint, _) =
        Pubkey::find_program_address(&[b"mint", problem_id.as_bytes()], &problem_token::ID);
    let (meta, _) = Pubkey::find_program_address(
        &[b"metadata", metadata::ID.as_ref(), mint.as_ref()],
        &metadata::ID,
    );
    let nft = Keypair::new();
    let nft_key = pk(&nft);
    let (nft_acct, _) =
        Pubkey::find_program_address(&[b"position_nft_account", nft_key.as_ref()], &damm::ID);
    let (position, _) = Pubkey::find_program_address(&[b"position", nft_key.as_ref()], &damm::ID);
    let (hi, lo) = if mint.as_ref() > WSOL_MINT.as_ref() {
        (mint, WSOL_MINT)
    } else {
        (WSOL_MINT, mint)
    };
    let (pool, _) = Pubkey::find_program_address(&[b"cpool", hi.as_ref(), lo.as_ref()], &damm::ID);
    let vault = |m: Pubkey| {
        Pubkey::find_program_address(&[b"token_vault", m.as_ref(), pool.as_ref()], &damm::ID).0
    };
    let payer_token_a = anchor_spl::associated_token::get_associated_token_address(&payer, &mint);

    // 1e-8 SOL per whole token to start: sqrt(1e-5 lamports per base unit) in Q64.64.
    let sqrt_min_price: u128 = 58_328_000_000_000_000;
    let liquidity = damm::liquidity_for_supply(TOTAL_SUPPLY, sqrt_min_price).expect("liquidity");

    let ix = anchor_lang::solana_program::instruction::Instruction {
        program_id: problem_token::ID,
        accounts: accounts::Launch {
            payer,
            launch,
            mint,
            payer_token_a,
            payer_token_b: env.payer_wsol,
            token_b_mint: WSOL_MINT,
            metadata: meta,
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
            problem_id,
            name: "Test problem".into(),
            symbol: "POL1".into(),
            uri: "https://problemsoflife.xyz/problems/pol-test-1".into(),
            sqrt_min_price,
            liquidity,
        }
        .data(),
    };
    let cost = send(env, &[ix], &[&nft]).expect("launch");
    Launched {
        config,
        bounty_authority,
        mint,
        launch,
        pool,
        position,
        nft_acct,
        payer_token_a,
        vault_a: vault(mint),
        vault_b: vault(WSOL_MINT),
        cost,
    }
}

#[test]
fn launch_puts_the_whole_supply_in_a_single_sided_pool_and_locks_the_mint() {
    let Some(mut env) = setup() else { return };
    let l = launch_one(&mut env, true);
    eprintln!(
        "launch cost (rent plus fee) = {} lamports = {:.5} SOL",
        l.cost,
        l.cost as f64 / 1e9
    );

    // The pool holds the supply, the mint is locked, the payer holds nothing.
    let vault_a = env.svm.get_account(&l.vault_a.to_bytes().into()).unwrap();
    let held = TokenAcct::unpack(&vault_a.data).unwrap().amount;
    assert!(
        TOTAL_SUPPLY - held <= problem_token::MAX_DUST,
        "pool holds {held}"
    );
    let m = Mint::unpack(&env.svm.get_account(&l.mint.to_bytes().into()).unwrap().data).unwrap();
    assert!(m.mint_authority.is_none() && m.freeze_authority.is_none());
    let mine = env
        .svm
        .get_account(&l.payer_token_a.to_bytes().into())
        .unwrap();
    assert_eq!(TokenAcct::unpack(&mine.data).unwrap().amount, 0);
}

#[test]
fn a_second_launch_for_the_same_problem_is_refused() {
    let Some(mut env) = setup() else { return };
    launch_one(&mut env, true);
    // Same problem id again: the launch account already exists, so it must fail at `launch`.
    let again =
        std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| launch_one(&mut env, false)));
    let msg = *again
        .expect_err("a second launch for one problem id must fail")
        .downcast::<String>()
        .unwrap();
    assert!(
        msg.contains("launch:") && msg.contains("already in use"),
        "{msg}"
    );
}

#[test]
fn claim_fees_sends_the_pools_trading_fees_to_the_bounty_wallet() {
    let Some(mut env) = setup() else { return };
    let l = launch_one(&mut env, true);
    let payer = pk(&env.payer);

    // Buy the token with 50,000,000 lamports of wrapped SOL: a 2% fee is 1,000,000.
    let mut data = SWAP.to_vec();
    data.extend_from_slice(&50_000_000u64.to_le_bytes());
    data.extend_from_slice(&0u64.to_le_bytes());
    let swap = anchor_lang::solana_program::instruction::Instruction {
        program_id: damm::ID,
        accounts: vec![
            meta(damm::pool_authority(), false, false),
            meta(l.pool, true, false),
            meta(env.payer_wsol, true, false),
            meta(l.payer_token_a, true, false),
            meta(l.vault_a, true, false),
            meta(l.vault_b, true, false),
            meta(l.mint, false, false),
            meta(WSOL_MINT, false, false),
            meta(payer, false, true),
            meta(anchor_spl::token::ID, false, false),
            meta(anchor_spl::token::ID, false, false),
            meta(damm::ID, false, false), // no referral account
            meta(damm::event_authority(), false, false),
            meta(damm::ID, false, false),
        ],
        data,
    };
    send(&mut env, &[swap], &[]).expect("swap");

    let bounty_a =
        anchor_spl::associated_token::get_associated_token_address(&l.bounty_authority, &l.mint);
    let bounty_b =
        anchor_spl::associated_token::get_associated_token_address(&l.bounty_authority, &WSOL_MINT);
    let claim = anchor_lang::solana_program::instruction::Instruction {
        program_id: problem_token::ID,
        accounts: accounts::ClaimFees {
            payer,
            config: l.config,
            launch: l.launch,
            mint: l.mint,
            token_b_mint: WSOL_MINT,
            bounty_token_a: bounty_a,
            bounty_token_b: bounty_b,
            bounty_authority: l.bounty_authority,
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
    send(&mut env, &[claim], &[]).expect("claim_fees");

    let got = TokenAcct::unpack(
        &env.svm
            .get_account(&bounty_b.to_bytes().into())
            .unwrap()
            .data,
    )
    .unwrap()
    .amount;
    // 2% of 50,000,000 is 1,000,000. Meteora keeps 20% of it, so the position earns 800,000.
    eprintln!("bounty wallet received {got} lamports of wrapped SOL from a 50,000,000 trade");
    assert!((799_990..=800_010).contains(&got), "got {got}");
}

/// `sha256("global:swap")[..8]`.
const SWAP: [u8; 8] = [248, 198, 158, 145, 225, 117, 135, 200];

fn meta(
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
