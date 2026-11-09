# Liquidity Vault Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven development; each workstream owns the files listed below and must verify its tests before handoff.

**Goal:** Complete the Solana Liquidity Vault coursework through week 14 with real, verifiable Devnet workflows and README evidence, while preparing the week 15 demo checklist.

**Architecture:** Keep Anchor as the on-chain source of truth for vault state, SPL token deposits and withdrawals, and admin-only Raydium CPI operations. Replace browser-side simulated balances with wallet-signed Anchor instructions and RPC account reads. Make Devnet setup scripts perform real token, pool, position, swap, fee collection, close, and rebalance operations; document every deployed address and transaction only after it exists.

**Tech Stack:** Rust, Anchor, Solana CLI, SPL Token / Token-2022, Raydium CLMM CPI and SDK, TypeScript, React, Vite, Wallet Adapter, Mocha.

**Spec:** `/Users/justalim/Downloads/Методичка_Solana_недели_8-15.pdf`, requirements for weeks 8–15.

## Global Constraints

- Work only on Solana localnet/devnet; no real-money operations.
- Never commit wallet keypairs, seed phrases, or other secrets.
- Admin-only operations must verify the configured garden administrator on-chain.
- User deposits and withdrawals must use actual SPL token accounts and actual CPI instructions.
- Swap instructions must enforce a caller-supplied minimum output; position liquidity must enforce caller-supplied maximum inputs and minimum outputs.
- Only record verified Devnet addresses and transaction links in documentation.
- Do not claim weeks 8–15 are complete when Devnet prerequisites, live transactions, Demo Day rehearsal, or student contribution evidence remain unavailable.

## Review Focus

- A wallet holding a different mint or a token account owned by another wallet cannot deposit, withdraw, or redirect vault funds; exercise invalid account constraints in Anchor tests.
- Deposits at zero, below minimum, rounding to zero shares, or overflowing arithmetic fail without changing balances; exercise boundary values.
- Withdrawals for zero, more shares than owned, or a rounding-to-zero token amount fail atomically; test these paths.
- Swap with output below the requested threshold, wrong pool/mints, or over the allowed amount fails; run a local or Devnet integration test.
- Position open/close with mismatched pool accounts or non-admin signer fails; test authorization and account constraints.
- Wallet rejection, disconnected wallet, unavailable account, and failed RPC must be displayed as failures and must never mutate displayed on-chain balances; test the UI state transitions.

---

### Task 1: Audit and stabilize Anchor vault contract (weeks 8–10)

**Files:** `week8/crypto_garden/programs/crypto_garden/src/lib.rs`, `week9/crypto_garden/programs/crypto_garden/src/lib.rs`, `week10/crypto_garden/programs/crypto_garden/src/lib.rs`, their Anchor configs and tests.

- Add actual Anchor integration tests for initialize, create card, deposit, partial withdraw, withdraw all, pause, close-card constraints, and invalid account ownership.
- Fix account constraints, checked arithmetic, PDA seeds and state accounting exposed by tests.
- Preserve backward-compatible lesson snapshots where practical; state clearly which program version is canonical for capstone integration.
- Build and run tests against local validator; deploy canonical version to Devnet only after verification and available wallet funding.

### Task 2: Implement Raydium CLMM setup and lifecycle (weeks 11–13)

**Files:** `week11/scripts/*`, `week11/README.md`, `week12-13/crypto_garden/programs/crypto_garden/src/*`, `week12-13/crypto_garden/tests/*`, `week12-13/README.md`.

- Write failing tests for admin enforcement, swap threshold, tick range, position amount limits and fee accounting before implementation changes.
- Make the Week 11 scripts create both test mints, pool, and an initial user-owned liquidity position using Raydium SDK methods; persist public addresses and transaction signatures without secrets.
- Validate every mint, token account, pool, NFT, vault, tick array, and program account in CPI contexts.
- Route user shares and pool fee proceeds into a verifiable accounting model; collect fees via Raydium CPI instead of accepting an arbitrary `fees_amount` counter update.
- Test a round trip: open position, swap with another signer, collect fees, close, and rebalance; provide a deterministic local test where devnet liquidity is unavailable.

### Task 3: Replace simulated browser actions with real Anchor/RPC state (week 14)

**Files:** `week14/src/solana/*`, `week14/src/App.tsx`, `week14/src/ui/*`, `week14/src/components/*`, `week14/package.json`, UI tests.

- Add failing tests for wallet error handling, live account parsing, transaction confirmation links, and ensuring failures do not mutate balances.
- Add a typed Anchor client and canonical IDL/config; query wallet SPL balances, garden PDA, gardener card, vault totals and shares from Devnet.
- Implement real deposit, withdraw, swap and admin position/fee instructions using explicit wallet signing; remove fake balances, fixed exchange rates, fake transaction signatures, and swallowed transaction failures.
- Render a transaction signature and Solana Explorer link only after successful confirmation; show pending, rejected, failed and disconnected states.
- Wire admin controls to real on-chain methods and hide/disable them for non-admin wallets.

### Task 4: Produce coursework evidence and truthful README (weeks 8–15)

**Files:** root `README.md`, `week8/README.md` through `week14/README.md`, `week15` demo materials in an existing documentation location.

- Correct nonexistent paths and commands.
- Document build/run instructions, canonical program and account schemas, Devnet setup, security constraints, and verified links for mints, pool, position, deposits, withdrawals, successful/rejected slippage swaps, fee collection, and close/rebalance transactions.
- Add a 5–7 minute Demo Day script, live demo sequence, roles, and a rehearsal/video checklist. Leave actual rehearsal completion and student-specific contributions explicitly unclaimed until performed by the students.
- Scan tracked and untracked files for secrets before committing.

### Task 5: Verify full deliverable and prepare commits

**Files:** all files changed above.

- Run Rust formatting/build, Anchor tests, script typecheck, UI typecheck/build/tests, secret scan, and a final requirement-by-requirement audit.
- Commit in reviewable conventional commits attributed only to verified Git identities; do not push unless separately authorized.
- Do not manufacture author identity or claim a second account authored changes without that account's authenticated commit workflow.
