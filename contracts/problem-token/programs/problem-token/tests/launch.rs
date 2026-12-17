//! Runs the whole program in LiteSVM, against the real DAMM v2 and Metaplex programs.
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
use problem_token::{
    accounts, damm, instruction, merkle, metadata, Split, TOTAL_SUPPLY, WSOL_MINT,
};
use solana_keypair::Keypair;
use solana_message::Message;
use solana_program_pack::Pack;
use solana_signer::Signer;
use solana_transaction::Transaction;
use std::path::PathBuf;

/// The rent reserve of a token account (165 bytes). A wrapped SOL account holds this many
/// lamports on top of its balance.
const TOKEN_ACCOUNT_RENT: u64 = 2_039_280;

/// An instruction in anchor's types (the type the program crate uses).
type Ix = anchor_lang::solana_program::instruction::Instruction;

/// `sha256("global:swap")[..8]`: the first bytes of DAMM v2's `swap` instruction.
const SWAP: [u8; 8] = [248, 198, 158, 145, 225, 117, 135, 200];

/// The path in an environment variable, or `default`, if a file is there.
fn path(var: &str, default: &str) -> Option<PathBuf> {
    let p = PathBuf::from(std::env::var(var).unwrap_or_else(|_| default.to_string()));
    p.exists().then_some(p)
}

/// A keypair's public key, in anchor's `Pubkey` type (litesvm uses a newer one, so we go by bytes).
fn pk(k: &Keypair) -> Pubkey {
    Pubkey::new_from_array(k.pubkey().to_bytes())
}

/// An account meta, for the hand-built `swap` call.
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

/// The test world: a chain, the account that pays, and the payer's wrapped SOL account.
struct Env {
    svm: LiteSVM,
    payer: Keypair,
    payer_wsol: Pubkey,
    /// Key of the admin of the program's config. Same as `payer`.
    root_authority: Keypair,
    launchpad_wallet: Pubkey,
    other_wallet: Pubkey,
}

/// Puts an account on the chain with the given data and owner.
fn put(svm: &mut LiteSVM, key: Pubkey, lamports: u64, data: Vec<u8>, owner: Pubkey) {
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
fn setup() -> Option<Env> {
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
fn send(env: &mut Env, ixs: &[Ix], extra: &[&Keypair]) -> Result<u64, String> {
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
fn balance(env: &Env, key: Pubkey) -> u64 {
    env.svm
        .get_account(&key.to_bytes().into())
        .map(|a| TokenAcct::unpack(&a.data).unwrap().amount)
        .unwrap_or(0)
}

/// The lamports an account holds, or 0 if it does not exist.
fn lamports(env: &Env, key: Pubkey) -> u64 {
    env.svm.get_balance(&key.to_bytes().into()).unwrap_or(0)
}

/// The SOL a distribution account holds for solvers: its lamports less its own rent.
fn solver_sol(env: &Env, l: &Launched) -> u64 {
    let key = dist_key(l);
    match env.svm.get_account(&key.to_bytes().into()) {
        Some(a) => a.lamports - env.svm.minimum_balance_for_rent_exemption(a.data.len()),
        None => 0,
    }
}

/// The default split the launchpad asked for: 50% launchpad, 50% solvers, nothing to the third.
fn fifty_fifty(env: &Env) -> Split {
    Split {
        launchpad_wallet: env.launchpad_wallet,
        other_wallet: env.other_wallet,
        launchpad_bps: 5_000,
        solver_bps: 5_000,
        other_bps: 0,
    }
}

/// Where the program keeps its settings.
fn config_key() -> Pubkey {
    Pubkey::find_program_address(&[b"config"], &problem_token::ID).0
}

/// Everything the tests need to know about one launched token.
#[derive(Debug)]
struct Launched {
    mint: Pubkey,
    launch: Pubkey,
    pool: Pubkey,
    position: Pubkey,
    nft_acct: Pubkey,
    vault_a: Pubkey,
    vault_b: Pubkey,
    payer_token_a: Pubkey,
    /// The liquidity the pool was made with.
    liquidity: u128,
    /// Lamports the payer paid in rent and fees.
    cost: u64,
}

/// Sets the program up once: the admin is the payer, the root authority is `env.root_authority`.
fn init_config(env: &mut Env, split: Split) {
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
fn launch(env: &mut Env, problem_id: &str, prebuy_lamports: u64) -> Result<Launched, String> {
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

/// Buys the token with `lamports` of wrapped SOL, so the pool earns a 2% fee on it.
fn trade(env: &mut Env, l: &Launched, lamports: u64) {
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
    send(env, &[swap], &[]).expect("swap");
}

/// The distribution account (the solvers' side) of a launch.
fn dist_key(l: &Launched) -> Pubkey {
    Pubkey::find_program_address(&[b"dist", l.launch.as_ref()], &problem_token::ID).0
}

/// Calls `claim_fees` for a launch.
fn claim_fees(env: &mut Env, l: &Launched, split: &Split) -> Result<u64, String> {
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
fn set_root(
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
fn claim_solver(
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
fn claim_record_rent(env: &Env, l: &Launched, solver: &Keypair) -> u64 {
    let key = Pubkey::find_program_address(
        &[b"solver_claim", dist_key(l).as_ref(), pk(solver).as_ref()],
        &problem_token::ID,
    )
    .0;
    lamports(env, key)
}

/// A new keypair with 1 SOL, to act as a solver.
fn solver(env: &mut Env) -> Keypair {
    let k = Keypair::new();
    env.svm.airdrop(&k.pubkey(), 1_000_000_000).unwrap();
    k
}

/// Launches a token on a fresh chain with the 50/50 split, and returns everything.
fn launched_world() -> Option<(Env, Launched, Split)> {
    let mut env = setup()?;
    let split = fifty_fifty(&env);
    init_config(&mut env, split);
    let l = launch(&mut env, "pol-test-1", 0).expect("launch");
    Some((env, l, split))
}

#[test]
fn launch_puts_the_whole_supply_in_a_single_sided_pool_and_locks_the_mint() {
    let Some((env, l, _)) = launched_world() else {
        return;
    };
    eprintln!(
        "launch cost (rent plus fee) = {} lamports = {:.5} SOL",
        l.cost,
        l.cost as f64 / 1e9
    );

    // The pool holds the supply (less a little rounding dust that was burned).
    let held = balance(&env, l.vault_a);
    assert!(
        TOTAL_SUPPLY - held <= problem_token::MAX_DUST,
        "pool holds {held}"
    );
    // Nobody can mint more or freeze accounts.
    let m = Mint::unpack(&env.svm.get_account(&l.mint.to_bytes().into()).unwrap().data).unwrap();
    assert!(m.mint_authority.is_none() && m.freeze_authority.is_none());
    // The launcher holds no tokens.
    assert_eq!(balance(&env, l.payer_token_a), 0);
}

#[test]
fn launch_locks_the_liquidity_for_good() {
    let Some((env, l, _)) = launched_world() else {
        return;
    };
    // The pool stores its liquidity, and a second figure for the part that is locked for good.
    // After a launch both equal the liquidity we added, so its bytes show up twice in the pool.
    // (We look for the bytes because the pool's layout is not part of this crate.)
    let pool = env.svm.get_account(&l.pool.to_bytes().into()).unwrap().data;
    let needle = l.liquidity.to_le_bytes();
    let hits = pool.windows(16).filter(|w| *w == needle).count();
    assert!(
        hits >= 2,
        "liquidity bytes found {hits} times; the lock did not register"
    );
}

#[test]
fn a_second_launch_for_the_same_problem_is_refused() {
    let Some((mut env, _, _)) = launched_world() else {
        return;
    };
    // The launch account for this id exists, so making it again must fail at `launch`.
    let err = launch(&mut env, "pol-test-1", 0).expect_err("a second launch must fail");
    assert!(err.contains("already in use"), "{err}");
}

#[test]
fn claim_fees_splits_half_to_the_launchpad_and_half_to_the_solvers() {
    let Some((mut env, l, split)) = launched_world() else {
        return;
    };
    // A 50,000,000 lamport buy pays a 2% fee (1,000,000). Meteora keeps 20% of it, so the
    // position earns 800,000, which splits 400,000 and 400,000.
    // Each wallet holds 1 SOL already; the shares arrive on top, as plain SOL.
    let (launchpad_before, other_before) = (
        lamports(&env, split.launchpad_wallet),
        lamports(&env, split.other_wallet),
    );
    trade(&mut env, &l, 50_000_000);
    claim_fees(&mut env, &l, &split).expect("claim_fees");

    let launchpad = lamports(&env, split.launchpad_wallet) - launchpad_before;
    let vault = solver_sol(&env, &l);
    let other = lamports(&env, split.other_wallet) - other_before;
    eprintln!("launchpad {launchpad}, solver SOL {vault}, third wallet {other} (lamports)");
    assert!(
        (399_990..=400_010).contains(&launchpad),
        "launchpad got {launchpad}"
    );
    assert!((399_990..=400_010).contains(&vault), "solvers got {vault}");
    assert_eq!(other, 0, "the third share is 0%");
    // The temporary wrapped SOL account is closed again: the fees were unwrapped, not left.
    let temp = ata(&l.launch, &WSOL_MINT);
    assert!(
        env.svm.get_account(&temp.to_bytes().into()).is_none(),
        "wrapped SOL account left open"
    );
}

#[test]
fn the_split_can_be_changed_to_three_ways() {
    let Some((mut env, l, _)) = launched_world() else {
        return;
    };
    // 50% launchpad, 30% solvers, 20% third wallet.
    let three = Split {
        launchpad_bps: 5_000,
        solver_bps: 3_000,
        other_bps: 2_000,
        ..fifty_fifty(&env)
    };
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::AdminOnly {
            admin: pk(&env.payer),
            config: config_key(),
        }
        .to_account_metas(None),
        data: instruction::SetSplit { split: three }.data(),
    };
    send(&mut env, &[ix], &[]).expect("set_split");

    let (lp0, ot0) = (
        lamports(&env, three.launchpad_wallet),
        lamports(&env, three.other_wallet),
    );
    trade(&mut env, &l, 50_000_000);
    claim_fees(&mut env, &l, &three).expect("claim_fees");
    assert!((399_990..=400_010).contains(&(lamports(&env, three.launchpad_wallet) - lp0)));
    assert!((239_990..=240_010).contains(&solver_sol(&env, &l)));
    assert!((159_990..=160_010).contains(&(lamports(&env, three.other_wallet) - ot0)));
}

#[test]
fn a_split_that_does_not_add_up_to_100_percent_is_refused() {
    let Some((mut env, _, _)) = launched_world() else {
        return;
    };
    let bad = Split {
        launchpad_bps: 5_000,
        solver_bps: 4_000,
        other_bps: 0,
        ..fifty_fifty(&env)
    };
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::AdminOnly {
            admin: pk(&env.payer),
            config: config_key(),
        }
        .to_account_metas(None),
        data: instruction::SetSplit { split: bad }.data(),
    };
    let err = send(&mut env, &[ix], &[]).expect_err("must refuse");
    assert!(err.contains("BadSplit"), "{err}");
}

#[test]
fn only_the_admin_can_change_the_split() {
    let Some((mut env, _, _)) = launched_world() else {
        return;
    };
    let stranger = solver(&mut env);
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::AdminOnly {
            admin: pk(&stranger),
            config: config_key(),
        }
        .to_account_metas(None),
        data: instruction::SetSplit {
            split: fifty_fifty(&env),
        }
        .data(),
    };
    let err = send(&mut env, &[ix], &[&stranger]).expect_err("must refuse");
    assert!(
        err.contains("ConstraintHasOne") || err.contains("has_one"),
        "{err}"
    );
}

#[test]
fn solvers_claim_their_share_with_a_merkle_proof_and_cannot_claim_twice() {
    let Some((mut env, l, split)) = launched_world() else {
        return;
    };
    trade(&mut env, &l, 50_000_000);
    claim_fees(&mut env, &l, &split).expect("claim_fees");
    // The distribution account now holds about 400,000 lamports for solvers.

    let (alice, bob) = (solver(&mut env), solver(&mut env));
    let leaves = [
        merkle::leaf(&pk(&alice), 250_000),
        merkle::leaf(&pk(&bob), 100_000),
    ];
    let (root, proofs) = merkle::build(&leaves);
    let root_authority = Keypair::try_from(&env.root_authority.to_bytes()[..]).unwrap();
    set_root(&mut env, &l, &root_authority, root, 350_000).expect("set_root");

    // Alice claims and is paid exactly her leaf.
    let alice_before = lamports(&env, pk(&alice));
    claim_solver(&mut env, &l, &alice, 250_000, proofs[0].clone()).expect("alice claims");
    // She is paid in plain SOL. She also paid rent for her claim record, which stays there.
    assert_eq!(
        lamports(&env, pk(&alice)) + claim_record_rent(&env, &l, &alice),
        alice_before + 250_000
    );

    // Claiming again pays nothing, so it is refused.
    env.svm.expire_blockhash();
    let err =
        claim_solver(&mut env, &l, &alice, 250_000, proofs[0].clone()).expect_err("second claim");
    assert!(err.contains("NothingToClaim"), "{err}");

    // Bob cannot use Alice's proof or her amount.
    let err = claim_solver(&mut env, &l, &bob, 250_000, proofs[0].clone()).expect_err("wrong leaf");
    assert!(err.contains("BadProof"), "{err}");
    // Bob cannot claim more than his own leaf says.
    let err =
        claim_solver(&mut env, &l, &bob, 400_000, proofs[1].clone()).expect_err("inflated amount");
    assert!(err.contains("BadProof"), "{err}");
    // Bob claims his own.
    let bob_before = lamports(&env, pk(&bob));
    claim_solver(&mut env, &l, &bob, 100_000, proofs[1].clone()).expect("bob claims");
    assert_eq!(
        lamports(&env, pk(&bob)) + claim_record_rent(&env, &l, &bob),
        bob_before + 100_000
    );
}

#[test]
fn a_newer_root_pays_only_the_difference() {
    let Some((mut env, l, split)) = launched_world() else {
        return;
    };
    trade(&mut env, &l, 50_000_000);
    claim_fees(&mut env, &l, &split).expect("first claim_fees");
    let alice = solver(&mut env);
    let root_authority = Keypair::try_from(&env.root_authority.to_bytes()[..]).unwrap();

    let alice_start = lamports(&env, pk(&alice));
    // Round one: Alice has earned 250,000, and takes it.
    let (root, proofs) = merkle::build(&[merkle::leaf(&pk(&alice), 250_000)]);
    set_root(&mut env, &l, &root_authority, root, 250_000).expect("set_root 1");
    claim_solver(&mut env, &l, &alice, 250_000, proofs[0].clone()).expect("claim 1");

    // More fees arrive, and Alice's total goes up to 300,000.
    env.svm.expire_blockhash();
    trade(&mut env, &l, 50_000_000);
    claim_fees(&mut env, &l, &split).expect("second claim_fees");
    let (root, proofs) = merkle::build(&[merkle::leaf(&pk(&alice), 300_000)]);
    set_root(&mut env, &l, &root_authority, root, 300_000).expect("set_root 2");

    // She is paid only the 50,000 she has not had.
    claim_solver(&mut env, &l, &alice, 300_000, proofs[0].clone()).expect("claim 2");
    assert_eq!(
        lamports(&env, pk(&alice)) + claim_record_rent(&env, &l, &alice),
        alice_start + 300_000
    );
}

#[test]
fn the_root_cannot_allocate_more_than_the_vault_received() {
    let Some((mut env, l, split)) = launched_world() else {
        return;
    };
    trade(&mut env, &l, 50_000_000);
    claim_fees(&mut env, &l, &split).expect("claim_fees");
    let received = solver_sol(&env, &l);
    let alice = solver(&mut env);
    let root_authority = Keypair::try_from(&env.root_authority.to_bytes()[..]).unwrap();

    // One lamport more than the vault holds is refused, however the tree looks.
    let (root, _) = merkle::build(&[merkle::leaf(&pk(&alice), received + 1)]);
    let err = set_root(&mut env, &l, &root_authority, root, received + 1).expect_err("too high");
    assert!(err.contains("AllocationTooHigh"), "{err}");

    // The total can go up but never down.
    let (root, _) = merkle::build(&[merkle::leaf(&pk(&alice), 100)]);
    set_root(&mut env, &l, &root_authority, root, 100).expect("set 100");
    let err = set_root(&mut env, &l, &root_authority, root, 50).expect_err("shrink");
    assert!(err.contains("AllocationShrank"), "{err}");
}

#[test]
fn only_the_root_authority_can_publish_a_root() {
    let Some((mut env, l, split)) = launched_world() else {
        return;
    };
    trade(&mut env, &l, 50_000_000);
    claim_fees(&mut env, &l, &split).expect("claim_fees");
    // The payer is the admin but not the root authority, so it may not publish a root.
    let payer = Keypair::try_from(&env.payer.to_bytes()[..]).unwrap();
    let err = set_root(&mut env, &l, &payer, [7u8; 32], 1).expect_err("not the root authority");
    assert!(
        err.contains("ConstraintHasOne") || err.contains("has_one"),
        "{err}"
    );
}

/// 5% of the supply in base units, which is the default prebuy cap.
const FIVE_PERCENT: u64 = TOTAL_SUPPLY / 20;

/// Sends a `set_max_prebuy` as the admin.
fn set_max_prebuy(env: &mut Env, bps: u16) -> Result<u64, String> {
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::AdminOnly {
            admin: pk(&env.payer),
            config: config_key(),
        }
        .to_account_metas(None),
        data: instruction::SetMaxPrebuy {
            max_prebuy_bps: bps,
        }
        .data(),
    };
    send(env, &[ix], &[])
}

#[test]
fn the_launcher_can_prebuy_in_the_launch_transaction() {
    let Some(mut env) = setup() else { return };
    let split = fifty_fifty(&env);
    init_config(&mut env, split);
    // At the starting price (1e-8 SOL a token), 100,000,000 lamports (0.1 SOL) buys about 1%.
    let l = launch(&mut env, "pol-prebuy-1", 100_000_000).expect("launch with prebuy");
    let bought = balance(&env, l.payer_token_a);
    eprintln!(
        "prebought {bought} base units = {:.3}% of supply",
        bought as f64 * 100.0 / TOTAL_SUPPLY as f64
    );
    // About 1% less the 2% fee, so a little under 1% and well over 0.9%.
    assert!(
        bought > TOTAL_SUPPLY / 100 * 9 / 10 && bought <= TOTAL_SUPPLY / 100,
        "bought {bought}"
    );
    assert!(bought <= FIVE_PERCENT);
    // The record keeps what was bought, so anyone can see it.
    let rec = env
        .svm
        .get_account(&l.launch.to_bytes().into())
        .unwrap()
        .data;
    assert!(
        rec.windows(8).any(|w| w == bought.to_le_bytes()),
        "launch record lacks the prebuy"
    );
    // The pool gave those tokens up.
    assert!(balance(&env, l.vault_a) <= TOTAL_SUPPLY - bought + problem_token::MAX_DUST);
}

#[test]
fn a_prebuy_over_the_cap_cancels_the_whole_launch() {
    let Some(mut env) = setup() else { return };
    let split = fifty_fifty(&env);
    init_config(&mut env, split);
    // 700,000,000 lamports buys about 6.9% at the starting price, over the 5% cap.
    let err = launch(&mut env, "pol-prebuy-2", 700_000_000).expect_err("over the cap");
    assert!(err.contains("PrebuyTooLarge"), "{err}");
    // Nothing was made: the launch account does not exist.
    let launch_key =
        Pubkey::find_program_address(&[b"launch", b"pol-prebuy-2"], &problem_token::ID).0;
    assert!(env.svm.get_account(&launch_key.to_bytes().into()).is_none());
}

#[test]
fn the_admin_can_change_the_prebuy_cap() {
    let Some(mut env) = setup() else { return };
    let split = fifty_fifty(&env);
    init_config(&mut env, split);
    // Cap at 0: even a tiny prebuy is refused.
    set_max_prebuy(&mut env, 0).expect("set 0");
    let err = launch(&mut env, "pol-prebuy-3", 1_000_000).expect_err("cap is 0");
    assert!(err.contains("PrebuyTooLarge"), "{err}");
    // Raise it to 10%: a 6.9% prebuy now goes through.
    set_max_prebuy(&mut env, 1_000).expect("set 10%");
    env.svm.expire_blockhash();
    let l = launch(&mut env, "pol-prebuy-4", 700_000_000).expect("under the new cap");
    assert!(balance(&env, l.payer_token_a) > FIVE_PERCENT);
}

#[test]
fn a_prebuy_cap_over_100_percent_is_refused() {
    let Some(mut env) = setup() else { return };
    let split = fifty_fifty(&env);
    init_config(&mut env, split);
    let err = set_max_prebuy(&mut env, 10_001).expect_err("over 100%");
    assert!(err.contains("BadPrebuyCap"), "{err}");
}

/// Sends `set_split` as the admin.
fn set_split(env: &mut Env, split: Split) -> Result<u64, String> {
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

#[test]
fn a_fee_wallet_that_is_the_launch_account_is_refused_by_name() {
    let Some((mut env, l, split)) = launched_world() else {
        return;
    };
    // The admin points the launchpad wallet at the `launch` account itself. Paying it would move
    // lamports from `launch` to `launch`: both new balances come from the old one, so the
    // program would credit `launch` and never debit it. The program must refuse in plain words
    // and not leave it to the runtime's balance check.
    let bad = Split {
        launchpad_wallet: l.launch,
        ..split
    };
    set_split(&mut env, bad).expect("set_split");
    trade(&mut env, &l, 50_000_000);
    let before = lamports(&env, l.launch);
    let err = claim_fees(&mut env, &l, &bad).expect_err("must refuse");
    assert!(err.contains("SameAccount"), "{err}");
    assert_eq!(lamports(&env, l.launch), before);
}
