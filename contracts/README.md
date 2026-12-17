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

`launch` makes everything for one problem in one transaction:

1. A mint (6 decimals, 1,000,000,000 supply) and its Metaplex metadata, which is immutable.
2. A DAMM v2 pool of that token against wrapped SOL: single-sided, from a starting price up to
   the top of the range, a flat 2% fee, fees taken in SOL.
3. The whole supply goes into the pool. The program checks that at most 1,000 base units are
   left and burns them. The mint and freeze authorities are then removed.
4. The position NFT is owned by a program address (`launch`, seeded by the problem id). Nobody
   holds its key, so nobody can pull the liquidity.

`claim_fees` is open to anyone. It sends the position's unclaimed fees to the token accounts of
the wallet set in `Config` (`init_config`, `set_bounty_authority`). Fees arrive as wrapped SOL.

Money: Meteora keeps 20% of the 2% fee, so the position earns 1.6% of volume. A launch costs about
**0.0224 SOL** in rent and fees (measured in `tests/launch.rs` against the real programs, Dec 2026).
Most of it is rent for accounts that stay open.

### What the program does not do

- It does not pay a solver. The bounty wallet pays, through the normal payout review.
- It does not check that the problem exists or is published. The caller (the API) does that and
  signs as the launcher. Add an allow-list signer before opening `launch` to the public.
- It trusts Meteora's program and Metaplex's. Layouts in `src/damm.rs` and `src/metadata.rs` were
  written by hand from MeteoraAg/damm-v2 and the Metaplex source. The tests catch a change.

### Build and test

```sh
cd contracts/problem-token
cargo build-sbf                                   # target/deploy/problem_token.so
solana program dump -u mainnet-beta cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG /tmp/cp_amm.so
solana program dump -u mainnet-beta metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s /tmp/mpl.so
CP_AMM_SO=/tmp/cp_amm.so MPL_METADATA_SO=/tmp/mpl.so cargo test --features client
```

The `client` feature adds `damm::liquidity_for_supply`, which sizes the pool so it takes the whole
supply. The tests need the two dumps; without them they fail, unless `POL_SKIP_CHAIN_TESTS=1`.

### Before a mainnet deploy

- The program id in `declare_id!` and `Anchor.toml` is a development key. Make a new keypair, keep
  it out of the repository (`*-keypair.json` is ignored), and replace the id.
- Get the legal read first (see the Notion page "Problem tokens: a launchpad that funds bounties").
- Have the program audited. It holds no funds, but it makes tokens that people will trade.
