//! Runs the whole program in LiteSVM, against the real DAMM v2 and Metaplex programs.
//!
//! The chain and the helpers are in `common/mod.rs`; its header says which `.so` files it needs
//! and how to build them. Without them the tests fail. Set `POL_SKIP_CHAIN_TESTS=1` to skip on
//! purpose: a test that quietly does nothing looks green, so skipping has to be asked for.
mod common;

use anchor_lang::{prelude::Pubkey, InstructionData, ToAccountMetas};
use anchor_spl::associated_token::get_associated_token_address as ata;
use anchor_spl::token::spl_token::state::Mint;
use common::*;
use problem_token::{accounts, instruction, merkle, Split, TOTAL_SUPPLY, WSOL_MINT};
use solana_keypair::Keypair;
use solana_program_pack::Pack;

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
fn the_planned_split_is_40_percent_treasury_50_percent_solvers_10_percent_buyback() {
    let Some((mut env, l, _)) = launched_world() else {
        return;
    };
    // `launchpad_wallet` is the treasury and `other_wallet` is the buyback-and-burn wallet.
    let planned = Split {
        launchpad_bps: 4_000,
        solver_bps: 5_000,
        other_bps: 1_000,
        ..fifty_fifty(&env)
    };
    let ix = Ix {
        program_id: problem_token::ID,
        accounts: accounts::AdminOnly {
            admin: pk(&env.payer),
            config: config_key(),
        }
        .to_account_metas(None),
        data: instruction::SetSplit { split: planned }.data(),
    };
    send(&mut env, &[ix], &[]).expect("set_split");

    let (treasury0, buyback0) = (
        lamports(&env, planned.launchpad_wallet),
        lamports(&env, planned.other_wallet),
    );
    // A 50,000,000 lamport buy pays 1,000,000 in fees. The position keeps 800,000 of that.
    trade(&mut env, &l, 50_000_000);
    claim_fees(&mut env, &l, &planned).expect("claim_fees");
    let treasury = lamports(&env, planned.launchpad_wallet) - treasury0;
    let solvers = solver_sol(&env, &l);
    let buyback = lamports(&env, planned.other_wallet) - buyback0;
    assert!(
        (319_990..=320_010).contains(&treasury),
        "treasury {treasury}"
    );
    assert!((399_990..=400_010).contains(&solvers), "solvers {solvers}");
    assert!((79_990..=80_010).contains(&buyback), "buyback {buyback}");
    // Nothing is lost: the three add up to what the pool paid.
    assert!((799_990..=800_010).contains(&(treasury + solvers + buyback)));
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

#[test]
fn a_root_cannot_be_set_before_the_first_claim_of_fees() {
    let Some((mut env, l, _)) = launched_world() else {
        return;
    };
    // The distribution account is made by the first `claim_fees`. Before that, there is nothing
    // for a root to belong to, so `set_root` must refuse and make nothing.
    let auth = Keypair::try_from(&env.root_authority.to_bytes()[..]).unwrap();
    let err = set_root(&mut env, &l, &auth, [7u8; 32], 0).expect_err("must refuse");
    assert!(err.contains("AccountNotInitialized"), "{err}");
    assert!(env
        .svm
        .get_account(&dist_key(&l).to_bytes().into())
        .is_none());
}

#[test]
fn a_stranger_cannot_block_claim_fees_by_making_and_funding_the_wrapped_sol_account() {
    let Some((mut env, l, split)) = launched_world() else {
        return;
    };
    // Anyone can make the launch's wrapped SOL account ahead of time and send it SOL. The claim
    // must still work, and the extra lamports go to the caller with the rent refund.
    let temp = ata(&l.launch, &WSOL_MINT);
    let make = anchor_spl::associated_token::spl_associated_token_account::instruction::create_associated_token_account(
        &pk(&env.payer),
        &l.launch,
        &WSOL_MINT,
        &anchor_spl::token::ID,
    );
    let gift =
        anchor_lang::solana_program::system_instruction::transfer(&pk(&env.payer), &temp, 123_456);
    send(&mut env, &[make, gift], &[]).expect("make and fund");
    trade(&mut env, &l, 50_000_000);
    let launch_before = lamports(&env, l.launch);
    claim_fees(&mut env, &l, &split).expect("claim_fees must still work");
    assert_eq!(lamports(&env, l.launch), launch_before);
    assert!(env.svm.get_account(&temp.to_bytes().into()).is_none());
}

#[test]
fn both_fee_wallets_can_be_the_payer_who_calls_claim_fees() {
    let Some((mut env, l, _)) = launched_world() else {
        return;
    };
    // The same account is the launchpad wallet, the third wallet and the caller. Every payment
    // lands on one account that is also the fee payer; nothing may be lost or made.
    let me = pk(&env.payer);
    let all_me = Split {
        launchpad_wallet: me,
        other_wallet: me,
        launchpad_bps: 5_000,
        solver_bps: 3_000,
        other_bps: 2_000,
    };
    set_split(&mut env, all_me).expect("set_split");
    trade(&mut env, &l, 50_000_000);
    let launch_before = lamports(&env, l.launch);
    let payer_before = lamports(&env, me);
    let fee = claim_fees(&mut env, &l, &all_me).expect("claim_fees");
    assert_eq!(lamports(&env, l.launch), launch_before);
    // The payer is paid 70% of ~800,000, pays the rent of the two accounts this call makes (they
    // keep it) and the 5,000 transaction fee; the rent for the wrapped SOL account came back.
    let gained = lamports(&env, me) as i128 - payer_before as i128;
    let rents = lamports(&env, dist_key(&l)) as i128 - solver_sol(&env, &l) as i128
        + lamports(&env, ata(&l.launch, &l.mint)) as i128;
    assert_eq!(
        fee as i128, -gained,
        "the returned cost is the payer's loss"
    );
    let expect = 560_000 - rents - 5_000;
    assert!(
        (gained - expect).abs() <= 20,
        "gained {gained}, expected {expect}"
    );
}

#[test]
fn a_prebuy_of_the_largest_possible_amount_is_refused_and_makes_nothing() {
    let Some((mut env, _, _)) = launched_world() else {
        return;
    };
    // At the top of u64 the swap cannot be paid for. The whole launch must fail, with nothing made.
    let err = launch(&mut env, "pol-test-max", u64::MAX).expect_err("must refuse");
    assert!(!err.is_empty());
    let launch_key =
        Pubkey::find_program_address(&[b"launch", b"pol-test-max"], &problem_token::ID).0;
    assert!(env.svm.get_account(&launch_key.to_bytes().into()).is_none());
}
