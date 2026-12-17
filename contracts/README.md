# contracts

Solana programs for Problems of Life. Each folder is its own Anchor workspace.

| Folder | What it is |
|---|---|
| `problem-token/` | Launches one token per problem into a Meteora DAMM v2 pool and sends the pool's trading fees to the bounty |

Nothing here decides who is paid for an answer. That stays with the verifier and the review
process (`docs/answer-protocol.md`). These programs only make a token and move its fees.
Copy about a token follows `docs/brand/2026-12-11-approved-claims.md`: a token is not a claim that
a problem will be solved.

## problem-token

One token per problem, in a Meteora DAMM v2 pool. The pool's trading fees are split between the
launchpad, the problem's solvers and a third wallet. Every item in `src/` has a comment; start with
the module comment at the top of `src/lib.rs`.

### Where things are

| File | What is in it |
|---|---|
| `src/lib.rs` | The program id, the constants and the `#[program]` block; each call hands off to `instructions/` |
| `src/instructions/` | One file per group of calls, each with its handler and accounts: `admin.rs`, `launch.rs`, `claim_fees.rs`, `solvers.rs` |
| `src/state.rs` | The stored accounts and the fee `Split` |
| `src/errors.rs`, `src/events.rs` | The errors the program returns and the events it logs |
| `src/util.rs` | Moving lamports and the share maths |
| `src/damm.rs`, `src/metadata.rs`, `src/merkle.rs` | Hand-built calls to Meteora and Metaplex; the Merkle tree |

### The calls

| Call | Who | What it does |
|---|---|---|
| `init_config` | The admin, once | Sets the root authority, the fee split and the prebuy cap |
| `set_split`, `set_root_authority`, `set_max_prebuy` | The admin | Changes those settings; they apply from then on |
| `launch` | Anyone (see below) | Makes the token and its pool for one problem, in one transaction |
| `claim_fees` | Anyone | Pulls the pool's fees and splits them three ways |
| `set_root` | The root authority | Publishes a Merkle root of what each solver has earned |
| `claim_solver` | Each solver | Takes what they have earned and not yet claimed, with a proof |

### What `launch` makes

1. A mint (6 decimals, 1,000,000,000 supply) and its Metaplex metadata, which is immutable.
2. A DAMM v2 pool of that token against wrapped SOL: single-sided, from a starting price up to
   the top of the range, a flat 2% fee, fees taken in SOL.
3. The whole supply goes into the pool. The program checks that at most 1,000 base units are
   left and burns them. The mint and freeze authorities are then removed.
4. The position NFT is owned by a program address (`launch`, seeded by the problem id). Nobody
   holds its key.
5. **The liquidity is locked for good** with DAMM v2's `permanent_lock_position`. Nobody can ever
   remove it, so the pool can never be drained. We lock rather than burn the NFT because burning
   it would also destroy the right to claim fees.
6. **Optional prebuy.** With `prebuy_lamports > 0` the launcher buys from the new pool in the same
   transaction, at the starting price, so no bot can be ahead. The launcher pays the normal 2% fee.
   The tokens bought may not exceed `max_prebuy_bps` of the supply (500, which is 5%, to start); over
   the cap the whole launch fails and nothing is made. The amount is saved on the launch record.

A launch needs more than the default compute budget. Send a compute budget instruction for
**400,000 units or more** before it (the tests use 600,000).

### Where the fees go

`claim_fees` pulls the position's fees into a temporary wrapped SOL account the `launch` address
owns, **unwraps them to plain SOL** by closing that account, and pays every share in SOL by the split
in `Config`, in basis points that add up to 10,000. The caller's rent for the temporary account is
refunded in the same call.

| Share | Goes to | Default |
|---|---|---|
| `launchpad_bps` | `launchpad_wallet` | 50% |
| `solver_bps` | the problem's distribution account (owned by the program), where it waits for claims | 50% |
| `other_bps` | `other_wallet` | 0% |

A wallet that gets a share must hold enough SOL to be rent-exempt once the share arrives
(about 0.00089 SOL for a plain wallet), or the call fails with `RecipientBelowRent`. Rounding
leftovers (a lamport or two) go to the launchpad. Meteora keeps 20% of the 2% fee first,
so the position earns 1.6% of volume, and 50% of that is 0.8% of volume per side.

### How solvers get paid

The program does not decide who solved a problem. The verifier and the review process do. The
root authority turns their result into a Merkle tree and publishes its root with `set_root`.

* A leaf is `(solver wallet, cumulative lamports earned)`. See `src/merkle.rs`. It is cumulative, so
  the root can be replaced as more fees arrive; `claim_solver` pays `cumulative - already claimed`.
* `set_root(root, allocated_total)`: the total can only go up, and can never exceed the SOL the
  distribution account has received for solvers. So a wrong root can split that SOL unfairly, but
  cannot pay out SOL the account lacks.
* `claim_solver(cumulative, proof)`: the solver signs, the proof is checked against the root, and the
  difference is paid in plain SOL straight to the solver's wallet. The solver pays a little rent
  (about 0.0013 SOL) for their claim record on the first claim.

The `client` feature adds `merkle::build`, which makes a root and the proofs from a list of leaves.
The backend has to build the same tree (sha256, tags `0x00` leaf and `0x01` node, sorted pairs).

### Money

A launch costs about **0.0225 SOL** in rent and fees, measured in `tests/launch.rs` against the real
programs (Dec 2026). Most of it is rent for accounts that stay open.

### What the program does not do

* It does not pay a solver by itself. The root authority decides the tree; the program caps the total.
* It does not check that the problem exists or is published. The caller (the API) does that. `launch`
  is open to any wallet, so before it goes public, add an allow-list signer. Anyone who calls it also
  gets the prebuy.
* It trusts Meteora's program and Metaplex's. The layouts in `src/damm.rs` and `src/metadata.rs`
  were written by hand from MeteoraAg/damm-v2 and the Metaplex source. The tests catch a change.

### Build and test

```sh
cd contracts/problem-token
cargo build-sbf                                   # target/deploy/problem_token.so
solana program dump -u mainnet-beta cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG /tmp/cp_amm.so
solana program dump -u mainnet-beta metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s /tmp/mpl.so
CP_AMM_SO=/tmp/cp_amm.so MPL_METADATA_SO=/tmp/mpl.so cargo test --features client
```

The `client` feature adds `damm::liquidity_for_supply` (sizes the pool so it takes the whole supply)
and `merkle::build`. The tests need the two dumps; without them they fail, unless
`POL_SKIP_CHAIN_TESTS=1`.

### CI

The `contracts` job in `.github/workflows/test.yml` checks formatting, builds for Solana and runs
these tests on every pull request and on `main`. It fetches Meteora's and Metaplex's programs from
mainnet and checks them against `problem-token/external-programs.sha256`, so a run uses the exact
bytes the tests were written for. If Meteora upgrades its program the job fails on the hash: read
their change, re-run the tests locally against the new dump, then update the file
(`shasum -a 256 cp_amm.so mpl_token_metadata.so`).

### Before a mainnet deploy

* The program id in `declare_id!` and `Anchor.toml` is a development key. Make a new keypair, keep
  it out of the repository (`*-keypair.json` is ignored), and replace the id.
* Decide who may call `launch`, and who holds the admin and root authority keys. The root authority
  can unfairly split the solver vault, so put it behind the payout review.
* Get the legal read first (see the Notion page "Problem tokens: a launchpad that funds bounties").
* Have the program audited. It holds fees, and it makes tokens that people will trade.
