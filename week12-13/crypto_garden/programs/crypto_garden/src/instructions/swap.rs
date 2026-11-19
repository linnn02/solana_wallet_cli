use anchor_lang::prelude::*;
use anchor_spl::memo::Memo;
use anchor_spl::token::Token;
use anchor_spl::token_2022::Token2022;
use anchor_spl::token_interface::{Mint, TokenAccount};
use raydium_clmm_cpi::{
    cpi,
    states::{ObservationState, PoolState},
};

use crate::{CryptoGardenError, GardenState};

#[derive(Accounts)]
pub struct SwapGardenTokens<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        mut,
        seeds = [b"garden", garden_state.harvest_mint.as_ref()],
        bump = garden_state.bump,
        constraint = garden_state.admin == admin.key() @ CryptoGardenError::Unauthorized,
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
        token::mint = wsol_mint,
        token::authority = garden_state,
    )]
    pub vault_wsol_account: Box<InterfaceAccount<'info, TokenAccount>>,

    pub wsol_mint: Box<InterfaceAccount<'info, Mint>>,

    // ─── Raydium CLMM Swap Accounts ───────────────────────────────────────
    #[account(mut)]
    pub pool_state: AccountLoader<'info, PoolState>,

    /// CHECK: Checked by Raydium
    pub amm_config: UncheckedAccount<'info>,

    #[account(mut)]
    pub input_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub output_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub input_vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub output_vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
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
    require!(amount_in > 0, CryptoGardenError::ZeroAmount);

    // Практическое задание: лимит на своп не более 50% от текущего баланса хранилища
    let vault_balance = ctx.accounts.vault_harvest_account.amount;
    let max_swap_allowed = vault_balance / 2;
    require!(
        amount_in <= max_swap_allowed,
        CryptoGardenError::SwapExceedsLimit
    );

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
