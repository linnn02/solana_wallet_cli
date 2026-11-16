use anchor_lang::prelude::*;
use anchor_spl::memo::Memo;
use anchor_spl::token::Token;
use anchor_spl::token_2022::Token2022;
use anchor_spl::token_interface::{Mint, TokenAccount};
use raydium_clmm_cpi::{
    cpi,
    states::{ObservationState, PoolState},
};

use crate::{math::validate_swap_limit, CryptoGardenError, GardenState};

#[derive(Accounts)]
pub struct SwapGardenTokens<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        mut,
        seeds = [b"garden", garden_state.harvest_mint.as_ref()],
        bump = garden_state.bump,
        constraint = garden_state.is_authorized_admin(admin.key()) @ CryptoGardenError::Unauthorized,
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        mut,
        seeds = [b"garden_vault", garden_state.key().as_ref()],
        bump,
        token::mint = garden_state.harvest_mint,
        token::authority = garden_state,
    )]
    pub vault_harvest_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        seeds = [b"garden_vault_second", garden_state.key().as_ref()],
        bump,
        token::mint = garden_state.second_mint,
        token::authority = garden_state,
    )]
    pub vault_second_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(address = garden_state.second_mint)]
    pub second_mint: Box<InterfaceAccount<'info, Mint>>,

    // ─── Raydium CLMM Swap Accounts ───────────────────────────────────────
    #[account(mut)]
    pub pool_state: AccountLoader<'info, PoolState>,

    /// CHECK: Checked by Raydium
    #[account(address = pool_state.load()?.amm_config)]
    pub amm_config: Box<Account<'info, raydium_clmm_cpi::states::AmmConfig>>,

    #[account(mut)]
    pub input_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub output_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub input_vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub output_vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut, address = pool_state.load()?.observation_key)]
    pub observation_state: AccountLoader<'info, ObservationState>,

    pub input_vault_mint: Box<InterfaceAccount<'info, Mint>>,
    pub output_vault_mint: Box<InterfaceAccount<'info, Mint>>,

    /// CHECK: Checked via raydium_clmm_cpi::id()
    #[account(address = raydium_clmm_cpi::id())]
    pub clmm_program: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub token_program_2022: Program<'info, Token2022>,
    pub memo_program: Program<'info, Memo>,
}

pub fn handle_swap_garden_tokens<'a, 'b, 'c: 'info, 'info>(
    ctx: Context<'a, 'b, 'c, 'info, SwapGardenTokens<'info>>,
    amount_in: u64,
    other_amount_threshold: u64,
    sqrt_price_limit_x64: u128,
    is_base_input: bool,
) -> Result<()> {
    require!(is_base_input, CryptoGardenError::InvalidSwapMode);
    require!(
        other_amount_threshold > 0,
        CryptoGardenError::MissingSlippageLimit
    );
    let input_key = ctx.accounts.input_token_account.key();
    let output_key = ctx.accounts.output_token_account.key();
    let (input_balance, expected_output_mint) =
        if input_key == ctx.accounts.vault_harvest_account.key() {
            (
                ctx.accounts.vault_harvest_account.amount,
                ctx.accounts.second_mint.key(),
            )
        } else if input_key == ctx.accounts.vault_second_account.key() {
            (
                ctx.accounts.vault_second_account.amount,
                ctx.accounts.garden_state.harvest_mint,
            )
        } else {
            return err!(CryptoGardenError::InvalidVaultAccount);
        };
    require!(
        output_key != input_key
            && ctx.accounts.output_token_account.owner == ctx.accounts.garden_state.key()
            && ctx.accounts.output_token_account.mint == expected_output_mint,
        CryptoGardenError::InvalidVaultAccount
    );
    validate_swap_limit(input_balance, amount_in)?;

    let pool = ctx.accounts.pool_state.load()?;
    require!(
        (pool.token_mint_0 == ctx.accounts.garden_state.harvest_mint
            && pool.token_mint_1 == ctx.accounts.garden_state.second_mint)
            || (pool.token_mint_1 == ctx.accounts.garden_state.harvest_mint
                && pool.token_mint_0 == ctx.accounts.garden_state.second_mint),
        CryptoGardenError::InvalidPoolMints
    );
    let expected_input_vault = if ctx.accounts.input_token_account.mint == pool.token_mint_0 {
        pool.token_vault_0
    } else {
        pool.token_vault_1
    };
    let expected_output_vault = if ctx.accounts.output_token_account.mint == pool.token_mint_0 {
        pool.token_vault_0
    } else {
        pool.token_vault_1
    };
    require!(
        ctx.accounts.input_vault.key() == expected_input_vault
            && ctx.accounts.output_vault.key() == expected_output_vault,
        CryptoGardenError::InvalidPoolVault
    );
    drop(pool);

    let harvest_mint_key = ctx.accounts.garden_state.harvest_mint;
    let bump = ctx.accounts.garden_state.bump;
    let garden_seeds: &[&[&[u8]]] = &[&[b"garden", harvest_mint_key.as_ref(), &[bump]]];

    let remaining = ctx.remaining_accounts.to_vec();

    let cpi_accounts = cpi::accounts::SwapSingleV2 {
        payer: ctx.accounts.garden_state.to_account_info(),
        amm_config: ctx.accounts.amm_config.to_account_info(),
        pool_state: ctx.accounts.pool_state.to_account_info(),
        input_token_account: ctx.accounts.input_token_account.to_account_info(),
        output_token_account: ctx.accounts.output_token_account.to_account_info(),
        input_vault: ctx.accounts.input_vault.to_account_info(),
        output_vault: ctx.accounts.output_vault.to_account_info(),
        observation_state: ctx.accounts.observation_state.to_account_info(),
        token_program: ctx.accounts.token_program.to_account_info(),
        token_program_2022: ctx.accounts.token_program_2022.to_account_info(),
        memo_program: ctx.accounts.memo_program.to_account_info(),
        input_vault_mint: ctx.accounts.input_vault_mint.to_account_info(),
        output_vault_mint: ctx.accounts.output_vault_mint.to_account_info(),
    };

    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.clmm_program.to_account_info(),
        cpi_accounts,
        garden_seeds,
    )
    .with_remaining_accounts(remaining);

    cpi::swap_v2(
        cpi_ctx,
        amount_in,
        other_amount_threshold,
        sqrt_price_limit_x64,
        is_base_input,
    )?;

    msg!("Garden swap completed: amount_in={}", amount_in);
    Ok(())
}
