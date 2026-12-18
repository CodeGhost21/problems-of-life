//! One file per group of instructions. Each holds the handlers and the accounts they take.
//!
//! The handlers are called from the `#[program]` block in `lib.rs`. They have unique names
//! (`do_launch`, ...) so the glob re-exports below never clash.
pub mod admin;
pub mod claim_fees;
pub mod launch;
pub mod solvers;

pub use admin::*;
pub use claim_fees::*;
pub use launch::*;
pub use solvers::*;
