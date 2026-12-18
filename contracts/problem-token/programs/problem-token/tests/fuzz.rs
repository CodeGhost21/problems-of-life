//! A stateful fuzz test of the whole program in LiteSVM, against the real DAMM v2 and Metaplex.
//!
//! Each case launches one token, then runs a random sequence of steps: trades, `claim_fees`,
//! `set_split` (valid and invalid), `set_root` (random trees, sometimes bad totals, sometimes
//! the wrong signer), and `claim_solver` (honest claims, other solvers' leaves, replays, a
//! tweaked amount, a proof that is too long). After every step it checks the invariants in
//! `check_invariants` and compares the program with a small model of what should have happened:
//! each step must succeed exactly when the model says it should.
//!
//! The run is deterministic: a fixed seed and a fixed number of cases, so CI repeats it exactly.
//! A failure prints the seed, the case, and every step so far; set the same variables to replay.
//!
//! * `POL_FUZZ_SEED`: the seed (default 20261218).
//! * `POL_FUZZ_CASES`: how many launches to run (default 40).
//! * `POL_FUZZ_STEPS`: steps per launch (default 40).
//!
//! Run longer locally: `POL_FUZZ_CASES=500 cargo test --features client --test fuzz --release`.
mod common;

use anchor_lang::{prelude::Pubkey, AccountDeserialize};
use anchor_spl::associated_token::get_associated_token_address as ata;
use common::*;
use problem_token::{math, merkle, Distribution, SolverClaim, Split, WSOL_MINT};
use solana_keypair::Keypair;
use std::collections::HashMap;

/// The fee per signature on the test chain, in lamports.
const FEE_PER_SIG: u64 = 5_000;

/// A small seeded random number generator (splitmix64). It needs no dependency and gives the same
/// numbers on every machine.
struct Rng(u64);

impl Rng {
    /// The next 64 random bits.
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// A number in `0..n` (`n` must be above 0).
    fn below(&mut self, n: u64) -> u64 {
        self.next() % n
    }

    /// A number in `lo..=hi`.
    fn range(&mut self, lo: u64, hi: u64) -> u64 {
        lo + self.below(hi - lo + 1)
    }

    /// True with the given chance out of 100.
    fn chance(&mut self, pct: u64) -> bool {
        self.below(100) < pct
    }
}

/// What the program should hold after every step, kept by the test from its own arithmetic
/// (not read back from the program) so a program bug cannot hide in it.
struct Model {
    /// The split now in the config.
    split: Split,
    /// Solvers' SOL received into the distribution account, in lamports.
    received: u64,
    /// The allocated total of the current root.
    allocated: u64,
    /// Everything solvers have taken.
    claimed_total: u64,
    /// What each solver has taken.
    claimed: Vec<u64>,
    /// The largest leaf ever published for each solver.
    max_leaf: Vec<u64>,
    /// The leaves of the current root: `(solver index, cumulative)`.
    tree: Vec<(usize, u64)>,
    /// The current root, and each leaf's proof (same order as `tree`).
    root: [u8; 32],
    proofs: Vec<Vec<[u8; 32]>>,
    /// True once the first `claim_fees` has made the distribution account.
    dist_exists: bool,
    /// The last claim sent, for replays.
    last_claim: Option<(usize, u64, Vec<[u8; 32]>)>,
}

/// One case: the chain, the launch, the solvers, the model and the log of steps.
struct World {
    env: Env,
    l: Launched,
    solvers: Vec<Keypair>,
    /// A wallet that starts with no SOL, to hit the rent floor.
    poor: Pubkey,
    model: Model,
    /// The lamports of `launch` right after the launch. They must never change.
    launch_lamports: u64,
    /// The byte offsets in the pool account where the locked liquidity is stored.
    liquidity_at: Vec<usize>,
    /// A description of every step so far, printed when something fails.
    log: Vec<String>,
    /// The seed and case, printed when something fails.
    tag: String,
    /// The full error text (with program logs) of the last step that was refused.
    last_err: String,
    /// For each kind of step, how many succeeded and how many were refused.
    stats: HashMap<String, (u32, u32)>,
}

impl World {
    /// Stops the run and prints the seed, the case, every step so far and what went wrong.
    fn fail(&self, msg: &str) -> ! {
        panic!(
            "FUZZ FAILURE [{}] {}\nsteps so far:\n  {}",
            self.tag,
            msg,
            self.log.join("\n  ")
        );
    }

    /// Fails with `msg` unless `ok`.
    fn check(&self, ok: bool, msg: impl FnOnce() -> String) {
        if !ok {
            self.fail(&msg());
        }
    }

    /// Every account that can hold SOL or state in this world.
    fn watched(&self) -> Vec<Pubkey> {
        let l = &self.l;
        let mut keys = vec![
            l.launch,
            dist_key(l),
            self.env.launchpad_wallet,
            self.env.other_wallet,
            self.poor,
            pk(&self.env.payer),
            config_key(),
            l.pool,
            l.vault_a,
            l.vault_b,
            l.mint,
            l.payer_token_a,
            self.env.payer_wsol,
            ata(&l.launch, &WSOL_MINT),
            ata(&l.launch, &l.mint),
        ];
        for s in &self.solvers {
            keys.push(pk(s));
            keys.push(claim_key(l, s));
        }
        keys
    }

    /// The accounts whose lamports must add up (see `check_conservation`): everything that can
    /// hold SOL the program moves. The pool's vaults and the payer's wrapped SOL are outside.
    fn money_keys(&self) -> Vec<Pubkey> {
        let skip = [
            self.l.pool,
            self.l.vault_a,
            self.l.vault_b,
            self.l.mint,
            self.l.payer_token_a,
            self.env.payer_wsol,
            config_key(),
        ];
        self.watched()
            .into_iter()
            .filter(|k| !skip.contains(k))
            .collect()
    }

    /// The lamports and data of every watched account (`None` if it does not exist).
    fn snapshot(&self) -> HashMap<Pubkey, Option<(u64, Vec<u8>)>> {
        self.watched()
            .into_iter()
            .map(|k| {
                let a = self.env.svm.get_account(&k.to_bytes().into());
                (k, a.map(|a| (a.lamports, a.data)))
            })
            .collect()
    }

    /// The total lamports across the money accounts.
    fn total(&self) -> u128 {
        self.money_keys()
            .iter()
            .map(|k| lamports(&self.env, *k) as u128)
            .sum()
    }

    /// The distribution account's saved state, if it exists.
    fn dist(&self) -> Option<Distribution> {
        let a = self
            .env
            .svm
            .get_account(&dist_key(&self.l).to_bytes().into())?;
        Some(Distribution::try_deserialize(&mut &a.data[..]).expect("dist decodes"))
    }

    /// What a solver's claim record says they have taken (0 if there is no record yet).
    fn recorded(&self, i: usize) -> u64 {
        match self
            .env
            .svm
            .get_account(&claim_key(&self.l, &self.solvers[i]).to_bytes().into())
        {
            Some(a) => {
                SolverClaim::try_deserialize(&mut &a.data[..])
                    .expect("claim decodes")
                    .claimed
            }
            None => 0,
        }
    }

    /// The rent-exempt minimum for the distribution account.
    fn dist_rent(&self) -> u64 {
        self.env.svm.minimum_balance_for_rent_exemption(
            8 + <Distribution as anchor_lang::Space>::INIT_SPACE,
        )
    }
}

/// The claim record's address for a solver.
fn claim_key(l: &Launched, s: &Keypair) -> Pubkey {
    Pubkey::find_program_address(
        &[b"solver_claim", dist_key(l).as_ref(), pk(s).as_ref()],
        &problem_token::ID,
    )
    .0
}

/// Runs `step` once and checks everything. `fee_sigs` is how many signatures the transaction
/// carries (each costs `FEE_PER_SIG`). `expect_ok` is what the model says should happen.
/// Returns whether the transaction succeeded.
fn run_checked(
    w: &mut World,
    what: String,
    fee_sigs: u64,
    expect_ok: Option<bool>,
    act: impl FnOnce(&mut World) -> Result<u64, String>,
) -> bool {
    let (before, total_before) = (w.snapshot(), w.total());
    let payer = pk(&w.env.payer);
    let fee = FEE_PER_SIG * fee_sigs;
    // A new blockhash each step, so an identical step is not refused as already processed.
    w.env.svm.expire_blockhash();
    let r = act(w);
    let ok = r.is_ok();
    if let Err(e) = &r {
        w.last_err = e.clone();
    }
    let kind = what.split_whitespace().next().unwrap_or("").to_string();
    let entry = w.stats.entry(kind).or_default();
    if ok {
        entry.0 += 1;
    } else {
        entry.1 += 1;
    }
    w.log.push(format!(
        "{what} -> {}",
        match &r {
            Ok(_) => "ok".to_string(),
            Err(e) => format!("err: {}", e.lines().next().unwrap_or("")),
        }
    ));
    if let Some(want) = expect_ok {
        w.check(ok == want, || {
            format!(
                "{what}: the model expected {} but the program {}: {:?}",
                if want { "success" } else { "a refusal" },
                if ok { "succeeded" } else { "refused" },
                r.as_ref().err()
            )
        });
    }
    if !ok {
        // (f) A failed step changes nothing, except that the payer may have paid the fee.
        let after = w.snapshot();
        for (k, b) in &before {
            let a = &after[k];
            if *k == payer {
                let (bl, al) = (b.as_ref().unwrap().0, a.as_ref().unwrap().0);
                w.check(al == bl || al + fee == bl, || {
                    format!("{what}: failed but the payer's lamports went {bl} -> {al}")
                });
            } else {
                w.check(a == b, || format!("{what}: failed but account {k} changed"));
            }
        }
        // So the money total moved by nothing, or by the fee alone.
        let moved = w.total() as i128 - total_before as i128;
        w.check(moved == 0 || moved == -(fee as i128), || {
            format!("{what}: failed but the money total moved by {moved}")
        });
    }
    ok
}

/// Fails unless the lamports over the money accounts moved by exactly `expected` (a signed
/// number: fees are burned, claimed fees come in from the pool).
fn check_total(w: &World, what: &str, before: u128, expected: i128) {
    let after = w.total() as i128;
    w.check(after - before as i128 == expected, || {
        format!(
            "{what}: lamports not conserved: moved {} but expected {expected}",
            after - before as i128
        )
    });
}

/// The checks that hold after every step, whatever it was.
fn check_invariants(w: &World) {
    let m = &w.model;
    // (b) The launch account never gains or loses a lamport.
    w.check(lamports(&w.env, w.l.launch) == w.launch_lamports, || {
        format!(
            "launch lamports changed: {} -> {}",
            w.launch_lamports,
            lamports(&w.env, w.l.launch)
        )
    });
    // (g) The temporary wrapped SOL account never stays open.
    w.check(
        w.env
            .svm
            .get_account(&ata(&w.l.launch, &WSOL_MINT).to_bytes().into())
            .is_none(),
        || "the temporary wrapped SOL account is still open".into(),
    );
    // (h) The locked liquidity in the pool does not change.
    let pool = w
        .env
        .svm
        .get_account(&w.l.pool.to_bytes().into())
        .unwrap()
        .data;
    let needle = w.l.liquidity.to_le_bytes();
    for at in &w.liquidity_at {
        w.check(pool[*at..*at + 16] == needle, || {
            format!("the locked liquidity at byte {at} of the pool changed")
        });
    }
    // (c) and (d): the distribution account.
    match w.dist() {
        None => w.check(!m.dist_exists, || {
            "the distribution account vanished".into()
        }),
        Some(d) => {
            w.check(m.dist_exists, || {
                "dist exists but the model has none".into()
            });
            w.check(d.received_total == m.received, || {
                format!(
                    "received_total {} != model {}",
                    d.received_total, m.received
                )
            });
            w.check(d.allocated_total == m.allocated, || {
                format!(
                    "allocated_total {} != model {}",
                    d.allocated_total, m.allocated
                )
            });
            w.check(d.claimed_total == m.claimed_total, || {
                format!(
                    "claimed_total {} != model {}",
                    d.claimed_total, m.claimed_total
                )
            });
            w.check(
                d.claimed_total <= d.allocated_total && d.allocated_total <= d.received_total,
                || "claimed <= allocated <= received is broken".into(),
            );
            let rent = w.dist_rent();
            let held = lamports(&w.env, dist_key(&w.l));
            w.check(held >= rent, || format!("dist {held} below rent {rent}"));
            // The account holds its rent plus exactly what came in and has not gone out.
            w.check(held == rent + d.received_total - d.claimed_total, || {
                format!(
                    "dist holds {held}, expected {}",
                    rent + d.received_total - d.claimed_total
                )
            });
        }
    }
    // (e) Nobody has taken more than the largest leaf published for them, and the records add up.
    let mut sum = 0u64;
    for i in 0..w.solvers.len() {
        let rec = w.recorded(i);
        w.check(rec == m.claimed[i], || {
            format!("solver {i}: record {rec} != model {}", m.claimed[i])
        });
        w.check(rec <= m.max_leaf[i], || {
            format!(
                "solver {i} took {rec}, above their largest leaf {}",
                m.max_leaf[i]
            )
        });
        sum += rec;
    }
    w.check(sum == m.claimed_total, || {
        format!(
            "records add up to {sum}, claimed_total is {}",
            m.claimed_total
        )
    });
}

/// One random `trade`: a buy of random size, which earns the pool fees.
fn step_trade(w: &mut World, rng: &mut Rng) {
    let size = match rng.below(5) {
        0 => rng.range(1, 10_000),
        1 => rng.range(10_000, 1_000_000),
        2 => 50_000_000,
        _ => rng.range(1_000_000, 300_000_000),
    };
    let total = w.total();
    let l = Launched {
        ..clone_launched(&w.l)
    };
    let ok = run_checked(w, format!("trade {size}"), 1, None, |w| {
        try_trade(&mut w.env, &l, size)
    });
    if ok {
        check_total(w, "trade", total, -(FEE_PER_SIG as i128));
    }
}

/// A copy of a `Launched` (it has no `Clone`).
fn clone_launched(l: &Launched) -> Launched {
    Launched {
        mint: l.mint,
        launch: l.launch,
        pool: l.pool,
        position: l.position,
        nft_acct: l.nft_acct,
        vault_a: l.vault_a,
        vault_b: l.vault_b,
        payer_token_a: l.payer_token_a,
        liquidity: l.liquidity,
        cost: l.cost,
    }
}

/// The wallets `set_split` may pick: two funded ones, one with no SOL, the payer, and the
/// `launch` account itself (a payment to it must be refused).
fn wallet_choices(w: &World) -> [Pubkey; 5] {
    [
        w.env.launchpad_wallet,
        w.env.other_wallet,
        w.poor,
        pk(&w.env.payer),
        w.l.launch,
    ]
}

/// Whether `claim_fees` should succeed with `claimed` lamports and the model's split: a wallet
/// that gets a share must not be `launch`, and must end at or above the rent floor. `pre` holds
/// the two wallets' lamports from before the call.
fn claim_fees_should_succeed(w: &World, claimed: u64, pre: &HashMap<Pubkey, u64>) -> bool {
    let s = math::split_amounts(claimed, w.model.split.solver_bps, w.model.split.other_bps)
        .expect("valid split");
    let mut held: HashMap<Pubkey, u64> = HashMap::new();
    for (wallet, amount) in [
        (w.model.split.launchpad_wallet, s.launchpad),
        (w.model.split.other_wallet, s.other),
    ] {
        if amount == 0 {
            continue;
        }
        if wallet == w.l.launch {
            return false;
        }
        let data_len = w
            .env
            .svm
            .get_account(&wallet.to_bytes().into())
            .map(|a| a.data.len())
            .unwrap_or(0);
        let floor = w.env.svm.minimum_balance_for_rent_exemption(data_len);
        let now = *held.entry(wallet).or_insert_with(|| pre[&wallet]);
        if now + amount < floor {
            return false;
        }
        held.insert(wallet, now + amount);
    }
    true
}

/// `claim_fees`, then the checks on where the money went.
fn step_claim_fees(w: &mut World) {
    let l = clone_launched(&w.l);
    let split = w.model.split;
    let total = w.total();
    let vault_before = balance(&w.env, l.vault_b);
    let (lp0, ot0, dist0) = (
        lamports(&w.env, split.launchpad_wallet),
        lamports(&w.env, split.other_wallet),
        lamports(&w.env, dist_key(&l)),
    );
    let first = !w.model.dist_exists;
    // The fees waiting are not known to the test, so it cannot say in advance whether the wallets
    // can take them. It reads them from the pool's vault after the call and checks the model then.
    let ok = run_checked(w, "claim_fees".into(), 1, None, |w| {
        claim_fees(&mut w.env, &l, &split)
    });
    let pre: HashMap<Pubkey, u64> = [(split.launchpad_wallet, lp0), (split.other_wallet, ot0)]
        .into_iter()
        .collect();
    if !ok {
        // A refusal must be for a reason the model knows: a wallet that cannot take its share.
        let reason = w.last_err.clone();
        let known = reason.contains("RecipientBelowRent") || reason.contains("SameAccount");
        w.check(known, || {
            format!("claim_fees refused for an unknown reason: {reason}")
        });
        return;
    }
    let claimed = vault_before - balance(&w.env, l.vault_b);
    w.check(claim_fees_should_succeed(w, claimed, &pre), || {
        format!("claim_fees of {claimed} succeeded but the model says a wallet could not take it")
    });
    let s = math::split_amounts(claimed, split.solver_bps, split.other_bps).unwrap();
    let dist_rent = if first { w.dist_rent() } else { 0 };
    let dist1 = lamports(&w.env, dist_key(&l));
    w.check(dist1 - dist0 == s.solvers + dist_rent, || {
        format!(
            "dist got {} but the split says {} (+{dist_rent} rent)",
            dist1 - dist0,
            s.solvers
        )
    });
    // A wallet that is neither the payer nor `launch` gets exactly its share (both shares if the
    // two wallets are the same account).
    let payer = pk(&w.env.payer);
    let mut want: HashMap<Pubkey, u64> = HashMap::new();
    *want.entry(split.launchpad_wallet).or_default() += s.launchpad;
    *want.entry(split.other_wallet).or_default() += s.other;
    for (k, amount) in want {
        if k == payer {
            continue;
        }
        let before = if k == split.launchpad_wallet {
            lp0
        } else {
            ot0
        };
        let got = lamports(&w.env, k).saturating_sub(before);
        w.check(got == amount || k == w.l.launch, || {
            format!("wallet {k} got {got}, the split says {amount}")
        });
    }
    // Money in = fees out of the pool, less the transaction fee, over all the accounts.
    check_total(
        w,
        "claim_fees",
        total,
        claimed as i128 - FEE_PER_SIG as i128,
    );
    w.model.received += s.solvers;
    w.model.dist_exists = true;
}

/// A random `set_split`, valid or not, with random wallets.
fn step_set_split(w: &mut World, rng: &mut Rng) {
    let valid = rng.chance(70);
    let (l, s, o) = if valid {
        let a = rng.below(10_001) as u16;
        let b = rng.below(10_001) as u16;
        let (lo, hi) = (a.min(b), a.max(b));
        let mut t = [lo, hi - lo, 10_000 - hi];
        if rng.chance(30) {
            // Often a plain two-way split, the case the third wallet's 0 share matters for.
            t = [lo, 10_000 - lo, 0];
        }
        (t[0], t[1], t[2])
    } else {
        loop {
            let t = (
                rng.below(12_000) as u16,
                rng.below(12_000) as u16,
                rng.below(3) as u16,
            );
            if t.0 as u32 + t.1 as u32 + t.2 as u32 != 10_000 {
                break t;
            }
        }
    };
    let ch = wallet_choices(w);
    // Mostly the two funded wallets; the odd ones (no SOL, the payer, `launch`) now and then.
    let mut pick = |rng: &mut Rng| {
        ch[if rng.chance(70) {
            rng.below(2)
        } else {
            rng.below(5)
        } as usize]
    };
    let new = Split {
        launchpad_wallet: pick(rng),
        other_wallet: pick(rng),
        launchpad_bps: l,
        solver_bps: s,
        other_bps: o,
    };
    let total = w.total();
    let ok = run_checked(w, format!("set_split {l}/{s}/{o}"), 1, Some(valid), |w| {
        set_split(&mut w.env, new)
    });
    if ok {
        check_total(w, "set_split", total, -(FEE_PER_SIG as i128));
    }
    if ok {
        w.model.split = new;
    }
}

/// A random `set_root`: a random tree, with a total that is usually fine and sometimes not,
/// signed by the root authority or (rarely) by someone else.
fn step_set_root(w: &mut World, rng: &mut Rng) {
    let m = &w.model;
    let target = match rng.below(10) {
        0 => m.received.saturating_add(rng.range(1, 1_000_000)),
        1 if m.allocated > 0 => rng.below(m.allocated),
        2 => m.allocated,
        _ => {
            if m.received >= m.allocated {
                rng.range(m.allocated, m.received)
            } else {
                m.received
            }
        }
    };
    let n = rng.range(1, w.solvers.len() as u64) as usize;
    let mut picked: Vec<usize> = (0..w.solvers.len()).collect();
    for i in (1..picked.len()).rev() {
        picked.swap(i, rng.below(i as u64 + 1) as usize);
    }
    picked.truncate(n);
    let weights: Vec<u64> = picked.iter().map(|_| rng.range(1, 100)).collect();
    let wsum: u64 = weights.iter().sum();
    let tree: Vec<(usize, u64)> = picked
        .iter()
        .zip(&weights)
        .map(|(i, wt)| {
            (
                *i,
                ((target as u128) * (*wt as u128) / (wsum as u128)) as u64,
            )
        })
        .collect();
    let leaf_sum: u64 = tree.iter().map(|(_, c)| *c).sum();
    // The stated total: the sum of the leaves, or off by a little (a "bad total").
    let allocated = match rng.below(10) {
        0 => leaf_sum.saturating_add(rng.range(1, 50)),
        1 => leaf_sum.saturating_sub(rng.range(1, 50)),
        _ => leaf_sum,
    };
    let leaves: Vec<[u8; 32]> = tree
        .iter()
        .map(|(i, c)| merkle::leaf(&pk(&w.solvers[*i]), *c))
        .collect();
    let (root, proofs) = merkle::build(&leaves);
    let by_authority = rng.chance(92);
    let expect =
        by_authority && m.dist_exists && allocated >= m.allocated && allocated <= m.received;
    let total = w.total();
    let l = clone_launched(&w.l);
    let stranger = Keypair::new();
    let signer_i = rng.below(w.solvers.len() as u64) as usize;
    let what = format!(
        "set_root total {allocated} ({} leaves, authority {by_authority})",
        tree.len()
    );
    let ok = run_checked(w, what, 2, Some(expect), |w| {
        if by_authority {
            let auth = Keypair::try_from(&w.env.root_authority.to_bytes()[..]).unwrap();
            set_root(&mut w.env, &l, &auth, root, allocated)
        } else {
            let _ = &stranger;
            let s = Keypair::try_from(&w.solvers[signer_i].to_bytes()[..]).unwrap();
            set_root(&mut w.env, &l, &s, root, allocated)
        }
    });
    if ok {
        check_total(w, "set_root", total, -2 * FEE_PER_SIG as i128);
    }
    if ok {
        let m = &mut w.model;
        m.allocated = allocated;
        for (i, c) in &tree {
            m.max_leaf[*i] = m.max_leaf[*i].max(*c);
        }
        m.tree = tree;
        m.root = root;
        m.proofs = proofs;
    }
}

/// A random `claim_solver`: honest, someone else's leaf, a tweaked amount, a replay, or a bad proof.
fn step_claim_solver(w: &mut World, rng: &mut Rng) {
    let i = rng.below(w.solvers.len() as u64) as usize;
    let mine = w.model.tree.iter().position(|(s, _)| *s == i);
    let others: Vec<usize> = (0..w.model.tree.len())
        .filter(|j| w.model.tree[*j].0 != i)
        .collect();
    let (mode, cum, proof): (&str, u64, Vec<[u8; 32]>) = match rng.below(10) {
        0..=4 if mine.is_some() => {
            let j = mine.unwrap();
            ("honest", w.model.tree[j].1, w.model.proofs[j].clone())
        }
        5 if !others.is_empty() => {
            let j = others[rng.below(others.len() as u64) as usize];
            (
                "another solver's leaf",
                w.model.tree[j].1,
                w.model.proofs[j].clone(),
            )
        }
        6 if mine.is_some() => {
            let j = mine.unwrap();
            let c = if rng.chance(50) {
                w.model.tree[j].1.wrapping_add(1)
            } else {
                w.model.tree[j].1.wrapping_sub(1)
            };
            ("tweaked amount", c, w.model.proofs[j].clone())
        }
        7 if w.model.last_claim.is_some() => {
            let (_, c, p) = w.model.last_claim.clone().unwrap();
            ("replay", c, p)
        }
        8 => (
            "proof over the limit",
            rng.next(),
            (0..21).map(|_| [rng.next() as u8; 32]).collect(),
        ),
        _ => ("empty proof", rng.next() % 1_000_000, vec![]),
    };
    // The model: valid only if this exact (solver, amount, proof) is a leaf of the current tree.
    let leaf_ix = w
        .model
        .tree
        .iter()
        .enumerate()
        .position(|(j, (s, c))| *s == i && *c == cum && w.model.proofs[j] == proof);
    let claimed_so_far = w.model.claimed[i];
    let expect = match leaf_ix {
        Some(_) => {
            cum > claimed_so_far
                && w.model.claimed_total + (cum - claimed_so_far) <= w.model.allocated
        }
        None => false,
    } && w.model.dist_exists;
    let owed = cum.saturating_sub(claimed_so_far);
    let total = w.total();
    let l = clone_launched(&w.l);
    let solver_key = pk(&w.solvers[i]);
    let (sol0, dist0) = (lamports(&w.env, solver_key), lamports(&w.env, dist_key(&l)));
    let first = lamports(&w.env, claim_key(&l, &w.solvers[i])) == 0;
    let what = format!(
        "claim_solver solver {i} amount {cum} ({mode}, {} proof hashes)",
        proof.len()
    );
    let p2 = proof.clone();
    let ok = run_checked(w, what, 2, Some(expect), |w| {
        let s = Keypair::try_from(&w.solvers[i].to_bytes()[..]).unwrap();
        claim_solver(&mut w.env, &l, &s, cum, p2)
    });
    if ok {
        check_total(w, "claim_solver", total, -2 * FEE_PER_SIG as i128);
    }
    if ok {
        let rent = if first {
            lamports(&w.env, claim_key(&l, &w.solvers[i]))
        } else {
            0
        };
        let got = lamports(&w.env, solver_key) as i128 - sol0 as i128 + rent as i128;
        w.check(got == owed as i128, || {
            format!("solver got {got}, owed {owed}")
        });
        let dist1 = lamports(&w.env, dist_key(&l));
        w.check(dist0 - dist1 == owed, || {
            format!("dist paid {}, owed {owed}", dist0 - dist1)
        });
        w.model.claimed[i] = cum;
        w.model.claimed_total += owed;
        w.model.last_claim = Some((i, cum, proof));
    } else if mode != "replay" {
        w.model.last_claim = Some((i, cum, proof));
    }
}

/// Runs one case from `seed`: a launch, then `steps` random steps.
fn run_case(seed: u64, case: u64, steps: u64, totals: &mut HashMap<String, (u32, u32)>) -> bool {
    let Some((mut env, l, split)) = launched_world() else {
        return false;
    };
    let mut rng = Rng(seed ^ case.wrapping_mul(0xA24B_AED4_963E_E407));
    let solvers: Vec<Keypair> = (0..4).map(|_| solver(&mut env)).collect();
    let poor = Pubkey::new_unique();
    let launch_lamports = lamports(&env, l.launch);
    let pool = env.svm.get_account(&l.pool.to_bytes().into()).unwrap().data;
    let needle = l.liquidity.to_le_bytes();
    let liquidity_at: Vec<usize> = (0..pool.len().saturating_sub(15))
        .filter(|i| pool[*i..*i + 16] == needle)
        .collect();
    let n = solvers.len();
    let mut w = World {
        env,
        l,
        solvers,
        poor,
        model: Model {
            split,
            received: 0,
            allocated: 0,
            claimed_total: 0,
            claimed: vec![0; n],
            max_leaf: vec![0; n],
            tree: vec![],
            root: [0; 32],
            proofs: vec![],
            dist_exists: false,
            last_claim: None,
        },
        launch_lamports,
        liquidity_at,
        log: vec![],
        tag: format!("seed {seed} case {case}"),
        last_err: String::new(),
        stats: HashMap::new(),
    };
    w.check(w.liquidity_at.len() >= 2, || {
        "no locked liquidity found in the pool".into()
    });
    for _ in 0..steps {
        match rng.below(100) {
            0..=24 => step_trade(&mut w, &mut rng),
            25..=44 => step_claim_fees(&mut w),
            45..=52 => step_set_split(&mut w, &mut rng),
            53..=67 => step_set_root(&mut w, &mut rng),
            _ => step_claim_solver(&mut w, &mut rng),
        }
        check_invariants(&w);
    }
    for (k, (a, b)) in &w.stats {
        let t = totals.entry(k.clone()).or_default();
        t.0 += a;
        t.1 += b;
    }
    true
}

/// Reads an environment variable as a number, or uses `default`.
fn var(name: &str, default: u64) -> u64 {
    std::env::var(name)
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(default)
}

/// The fuzz test: `POL_FUZZ_CASES` launches of `POL_FUZZ_STEPS` random steps each.
#[test]
fn random_sequences_keep_every_invariant() {
    let (seed, cases, steps) = (
        var("POL_FUZZ_SEED", 20_261_218),
        var("POL_FUZZ_CASES", 40),
        var("POL_FUZZ_STEPS", 40),
    );
    let mut totals = HashMap::new();
    for case in 0..cases {
        if !run_case(seed, case, steps, &mut totals) {
            return;
        }
    }
    let mut kinds: Vec<_> = totals.into_iter().collect();
    kinds.sort();
    for (k, (ok, refused)) in kinds {
        eprintln!("{k}: {ok} succeeded, {refused} refused");
    }
}
