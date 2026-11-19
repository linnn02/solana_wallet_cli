use anchor_lang::prelude::*;
use anchor_spl::memo::Memo;
use anchor_spl::token::Token;
use anchor_spl::token_2022::Token2022;
use anchor_spl::token_interface::{Mint, TokenAccount};
use raydium_clmm_cpi::{
    cpi,
    states::{PersonalPositionState, PoolState, TickArrayState},
};

use crate::{CryptoGardenError, GardenState};

#[derive(Accounts)]
pub struct CloseGardenPosition<'info> {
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

    // ─── Raydium CLMM Accounts ───────────────────────────────────────────
    #[account(mut)]
    pub pool_state: AccountLoader<'info, PoolState>,

    #[account(mut)]
    pub position_nft_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(
        mut,
        token::mint = position_nft_mint,
        token::authority = garden_state,
    )]
    pub position_nft_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = personal_position.pool_id == pool_state.key(),
    )]
    pub personal_position: Box<Account<'info, PersonalPositionState>>,

    #[account(mut)]
    pub token_vault_0: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub token_vault_1: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub tick_array_lower: AccountLoader<'info, TickArrayState>,

    #[account(mut)]
    pub tick_array_upper: AccountLoader<'info, TickArrayState>,

    pub vault_0_mint: Box<InterfaceAccount<'info, Mint>>,
    pub vault_1_mint: Box<InterfaceAccount<'info, Mint>>,

    /// CHECK: Checked via raydium_clmm_cpi::id()
    #[account(address = raydium_clmm_cpi::id())]
    pub clmm_program: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub token_program_2022: Program<'info, Token2022>,
    pub memo_program: Program<'info, Memo>,
    pub system_program: Program<'info, System>,
}

pub fn handle_close_position<'a, 'b, 'c: 'info, 'info>(
    ctx: Context<'a, 'b, 'c, 'info, CloseGardenPosition<'info>>,
    amount_0_min: u64,
    amount_1_min: u64,
) -> Result<()> {
    let remaining = ctx.remaining_accounts.to_vec();

    let harvest_mint_key = ctx.accounts.garden_state.harvest_mint;
    let bump = ctx.accounts.garden_state.bump;
    let garden_seeds: &[&[&[u8]]] = &[&[b"garden", harvest_mint_key.as_ref(), &[bump]]];

    let liquidity = ctx.accounts.personal_position.liquidity;

    let pool_mint_0 = ctx.accounts.vault_0_mint.key();
    let (recipient_0, recipient_1) = if pool_mint_0 == harvest_mint_key {
        (
            ctx.accounts.vault_harvest_account.to_account_info(),
            ctx.accounts.vault_wsol_account.to_account_info(),
        )
    } else {
        (
            ctx.accounts.vault_wsol_account.to_account_info(),
            ctx.accounts.vault_harvest_account.to_account_info(),
        )
    };

    if liquidity > 0 {
        let decrease_accounts = cpi::accounts::DecreaseLiquidityV2 {
            nft_owner: ctx.accounts.garden_state.to_account_info(),
            nft_account: ctx.accounts.position_nft_account.to_account_info(),
            personal_position: ctx.accounts.personal_position.to_account_info(),
            pool_state: ctx.accounts.pool_state.to_account_info(),
            protocol_position: ctx.accounts.personal_position.to_account_info(),
            token_vault_0: ctx.accounts.token_vault_0.to_account_info(),
            token_vault_1: ctx.accounts.token_vault_1.to_account_info(),
            tick_array_lower: ctx.accounts.tick_array_lower.to_account_info(),
            tick_array_upper: ctx.accounts.tick_array_upper.to_account_info(),
            recipient_token_account_0: recipient_0,
            recipient_token_account_1: recipient_1,
            token_program: ctx.accounts.token_program.to_account_info(),
            token_program_2022: ctx.accounts.token_program_2022.to_account_info(),
            memo_program: ctx.accounts.memo_program.to_account_info(),
            vault_0_mint: ctx.accounts.vault_0_mint.to_account_info(),
            vault_1_mint: ctx.accounts.vault_1_mint.to_account_info(),
        };

        let decrease_ctx = CpiContext::new_with_signer(
            ctx.accounts.clmm_program.to_account_info(),
            decrease_accounts,
            garden_seeds,
        )
        .with_remaining_accounts(remaining);

        cpi::decrease_liquidity_v2(decrease_ctx, liquidity, amount_0_min, amount_1_min)?;
    }

    let close_accounts = cpi::accounts::ClosePosition {
        nft_owner: ctx.accounts.garden_state.to_account_info(),
        position_nft_mint: ctx.accounts.position_nft_mint.to_account_info(),
        position_nft_account: ctx.accounts.position_nft_account.to_account_info(),
        personal_position: ctx.accounts.personal_position.to_account_info(),
        system_program: ctx.accounts.system_program.to_account_info(),
        token_program: ctx.accounts.token_program_2022.to_account_info(),
    };

    let close_ctx = CpiContext::new_with_signer(
        ctx.accounts.clmm_program.to_account_info(),
        close_accounts,
        garden_seeds,
    );

    cpi::close_position(close_ctx)?;

    let garden = &mut ctx.accounts.garden_state;
    garden.active_positions_count = garden.active_positions_count.saturating_sub(1);

    msg!("Garden position closed successfully: liquidity={}", liquidity);
    Ok(())
}
