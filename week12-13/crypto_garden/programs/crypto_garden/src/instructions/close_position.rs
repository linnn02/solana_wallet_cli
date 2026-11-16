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
        constraint = garden_state.is_authorized_admin(admin.key()) @ CryptoGardenError::Unauthorized,
        constraint = garden_state.active_positions_count == 1 @ CryptoGardenError::PositionNotOpen,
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

    #[account(mut)]
    pub pool_state: AccountLoader<'info, PoolState>,

    #[account(
        mut,
        address = garden_state.position_nft_mint,
    )]
    pub position_nft_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(
        mut,
        associated_token::mint = position_nft_mint,
        associated_token::authority = garden_state,
        associated_token::token_program = token_program_2022,
        constraint = position_nft_account.amount == 1 @ CryptoGardenError::PositionNotOwned,
    )]
    pub position_nft_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = personal_position.pool_id == pool_state.key(),
        constraint = personal_position.nft_mint == position_nft_mint.key(),
    )]
    pub personal_position: Box<Account<'info, PersonalPositionState>>,

    /// CHECK: Validated against the position's pool and tick range below.
    #[account(mut)]
    pub protocol_position: UncheckedAccount<'info>,

    #[account(mut)]
    pub token_vault_0: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub token_vault_1: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(address = token_vault_0.mint)]
    pub vault_0_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(address = token_vault_1.mint)]
    pub vault_1_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut)]
    pub tick_array_lower: AccountLoader<'info, TickArrayState>,

    #[account(mut)]
    pub tick_array_upper: AccountLoader<'info, TickArrayState>,

    /// CHECK: Checked against the Raydium CLMM program id.
    #[account(address = raydium_clmm_cpi::id())]
    pub clmm_program: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub token_program_2022: Program<'info, Token2022>,
    pub memo_program: Program<'info, Memo>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CollectFees<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        mut,
        seeds = [b"garden", garden_state.harvest_mint.as_ref()],
        bump = garden_state.bump,
        constraint = garden_state.is_authorized_admin(admin.key()) @ CryptoGardenError::Unauthorized,
        constraint = garden_state.active_positions_count == 1 @ CryptoGardenError::PositionNotOpen,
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

    #[account(mut)]
    pub pool_state: AccountLoader<'info, PoolState>,

    #[account(address = garden_state.position_nft_mint)]
    pub position_nft_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(
        mut,
        associated_token::mint = position_nft_mint,
        associated_token::authority = garden_state,
        associated_token::token_program = token_program_2022,
        constraint = position_nft_account.amount == 1 @ CryptoGardenError::PositionNotOwned,
    )]
    pub position_nft_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = personal_position.pool_id == pool_state.key(),
        constraint = personal_position.nft_mint == position_nft_mint.key(),
    )]
    pub personal_position: Box<Account<'info, PersonalPositionState>>,

    /// CHECK: Validated against the position's pool and tick range below.
    #[account(mut)]
    pub protocol_position: UncheckedAccount<'info>,

    #[account(mut)]
    pub token_vault_0: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub token_vault_1: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(address = token_vault_0.mint)]
    pub vault_0_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(address = token_vault_1.mint)]
    pub vault_1_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut)]
    pub tick_array_lower: AccountLoader<'info, TickArrayState>,

    #[account(mut)]
    pub tick_array_upper: AccountLoader<'info, TickArrayState>,

    /// CHECK: Checked against the Raydium CLMM program id.
    #[account(address = raydium_clmm_cpi::id())]
    pub clmm_program: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub token_program_2022: Program<'info, Token2022>,
    pub memo_program: Program<'info, Memo>,
}

pub fn handle_collect_fees<'a, 'b, 'c: 'info, 'info>(
    ctx: Context<'a, 'b, 'c, 'info, CollectFees<'info>>,
) -> Result<()> {
    validate_protocol_position(
        ctx.accounts.protocol_position.key(),
        ctx.accounts.pool_state.key(),
        ctx.accounts.personal_position.tick_lower_index,
        ctx.accounts.personal_position.tick_upper_index,
    )?;
    validate_pool_mints(
        &ctx.accounts.pool_state,
        ctx.accounts.garden_state.harvest_mint,
        ctx.accounts.garden_state.second_mint,
    )?;

    let harvest_before = ctx.accounts.vault_harvest_account.amount;
    let second_before = ctx.accounts.vault_second_account.amount;
    let harvest_mint_key = ctx.accounts.garden_state.harvest_mint;
    let bump = [ctx.accounts.garden_state.bump];
    let signer_seeds: &[&[&[u8]]] = &[&[b"garden", harvest_mint_key.as_ref(), &bump]];
    invoke_decrease_liquidity(
        ctx.accounts.clmm_program.to_account_info(),
        ctx.accounts.garden_state.to_account_info(),
        ctx.accounts.position_nft_account.to_account_info(),
        ctx.accounts.personal_position.to_account_info(),
        ctx.accounts.protocol_position.to_account_info(),
        ctx.accounts.pool_state.to_account_info(),
        ctx.accounts.token_vault_0.to_account_info(),
        ctx.accounts.token_vault_1.to_account_info(),
        ctx.accounts.tick_array_lower.to_account_info(),
        ctx.accounts.tick_array_upper.to_account_info(),
        ctx.accounts.vault_0_mint.to_account_info(),
        ctx.accounts.vault_1_mint.to_account_info(),
        ctx.accounts.token_program.to_account_info(),
        ctx.accounts.token_program_2022.to_account_info(),
        ctx.accounts.memo_program.to_account_info(),
        ctx.accounts.vault_harvest_account.to_account_info(),
        ctx.accounts.vault_second_account.to_account_info(),
        ctx.accounts.garden_state.harvest_mint,
        ctx.remaining_accounts.to_vec(),
        signer_seeds,
        0,
        0,
        0,
    )?;

    ctx.accounts.vault_harvest_account.reload()?;
    ctx.accounts.vault_second_account.reload()?;
    let harvest_fees = ctx
        .accounts
        .vault_harvest_account
        .amount
        .checked_sub(harvest_before)
        .ok_or(CryptoGardenError::MathOverflow)?;
    let second_fees = ctx
        .accounts
        .vault_second_account
        .amount
        .checked_sub(second_before)
        .ok_or(CryptoGardenError::MathOverflow)?;

    let garden = &mut ctx.accounts.garden_state;
    garden.total_fees_harvested = garden
        .total_fees_harvested
        .checked_add(harvest_fees)
        .ok_or(CryptoGardenError::MathOverflow)?;
    garden.total_second_token_fees_harvested = garden
        .total_second_token_fees_harvested
        .checked_add(second_fees)
        .ok_or(CryptoGardenError::MathOverflow)?;
    garden.total_deposited = garden
        .total_deposited
        .checked_add(harvest_fees)
        .ok_or(CryptoGardenError::MathOverflow)?;

    msg!(
        "Collected Raydium fees: harvest={}, second={}",
        harvest_fees,
        second_fees
    );
    Ok(())
}

pub fn handle_close_position<'a, 'b, 'c: 'info, 'info>(
    ctx: Context<'a, 'b, 'c, 'info, CloseGardenPosition<'info>>,
    amount_0_min: u64,
    amount_1_min: u64,
) -> Result<()> {
    validate_protocol_position(
        ctx.accounts.protocol_position.key(),
        ctx.accounts.pool_state.key(),
        ctx.accounts.personal_position.tick_lower_index,
        ctx.accounts.personal_position.tick_upper_index,
    )?;
    validate_pool_mints(
        &ctx.accounts.pool_state,
        ctx.accounts.garden_state.harvest_mint,
        ctx.accounts.garden_state.second_mint,
    )?;

    let harvest_mint_key = ctx.accounts.garden_state.harvest_mint;
    let bump = [ctx.accounts.garden_state.bump];
    let signer_seeds: &[&[&[u8]]] = &[&[b"garden", harvest_mint_key.as_ref(), &bump]];
    let remaining = ctx.remaining_accounts.to_vec();
    let harvest_before_fees = ctx.accounts.vault_harvest_account.amount;
    let second_before_fees = ctx.accounts.vault_second_account.amount;

    // A zero-liquidity decrease settles accrued fees without removing principal.
    invoke_decrease_liquidity(
        ctx.accounts.clmm_program.to_account_info(),
        ctx.accounts.garden_state.to_account_info(),
        ctx.accounts.position_nft_account.to_account_info(),
        ctx.accounts.personal_position.to_account_info(),
        ctx.accounts.protocol_position.to_account_info(),
        ctx.accounts.pool_state.to_account_info(),
        ctx.accounts.token_vault_0.to_account_info(),
        ctx.accounts.token_vault_1.to_account_info(),
        ctx.accounts.tick_array_lower.to_account_info(),
        ctx.accounts.tick_array_upper.to_account_info(),
        ctx.accounts.vault_0_mint.to_account_info(),
        ctx.accounts.vault_1_mint.to_account_info(),
        ctx.accounts.token_program.to_account_info(),
        ctx.accounts.token_program_2022.to_account_info(),
        ctx.accounts.memo_program.to_account_info(),
        ctx.accounts.vault_harvest_account.to_account_info(),
        ctx.accounts.vault_second_account.to_account_info(),
        ctx.accounts.garden_state.harvest_mint,
        remaining.clone(),
        signer_seeds,
        0,
        0,
        0,
    )?;

    ctx.accounts.vault_harvest_account.reload()?;
    ctx.accounts.vault_second_account.reload()?;
    let harvest_fees = ctx
        .accounts
        .vault_harvest_account
        .amount
        .checked_sub(harvest_before_fees)
        .ok_or(CryptoGardenError::MathOverflow)?;
    let second_fees = ctx
        .accounts
        .vault_second_account
        .amount
        .checked_sub(second_before_fees)
        .ok_or(CryptoGardenError::MathOverflow)?;
    {
        let garden = &mut ctx.accounts.garden_state;
        garden.total_fees_harvested = garden
            .total_fees_harvested
            .checked_add(harvest_fees)
            .ok_or(CryptoGardenError::MathOverflow)?;
        garden.total_second_token_fees_harvested = garden
            .total_second_token_fees_harvested
            .checked_add(second_fees)
            .ok_or(CryptoGardenError::MathOverflow)?;
        garden.total_deposited = garden
            .total_deposited
            .checked_add(harvest_fees)
            .ok_or(CryptoGardenError::MathOverflow)?;
    }

    let liquidity = ctx.accounts.personal_position.liquidity;
    if liquidity > 0 {
        invoke_decrease_liquidity(
            ctx.accounts.clmm_program.to_account_info(),
            ctx.accounts.garden_state.to_account_info(),
            ctx.accounts.position_nft_account.to_account_info(),
            ctx.accounts.personal_position.to_account_info(),
            ctx.accounts.protocol_position.to_account_info(),
            ctx.accounts.pool_state.to_account_info(),
            ctx.accounts.token_vault_0.to_account_info(),
            ctx.accounts.token_vault_1.to_account_info(),
            ctx.accounts.tick_array_lower.to_account_info(),
            ctx.accounts.tick_array_upper.to_account_info(),
            ctx.accounts.vault_0_mint.to_account_info(),
            ctx.accounts.vault_1_mint.to_account_info(),
            ctx.accounts.token_program.to_account_info(),
            ctx.accounts.token_program_2022.to_account_info(),
            ctx.accounts.memo_program.to_account_info(),
            ctx.accounts.vault_harvest_account.to_account_info(),
            ctx.accounts.vault_second_account.to_account_info(),
            ctx.accounts.garden_state.harvest_mint,
            remaining,
            signer_seeds,
            liquidity,
            amount_0_min,
            amount_1_min,
        )?;
    }

    let close_accounts = cpi::accounts::ClosePosition {
        nft_owner: ctx.accounts.garden_state.to_account_info(),
        position_nft_mint: ctx.accounts.position_nft_mint.to_account_info(),
        position_nft_account: ctx.accounts.position_nft_account.to_account_info(),
        personal_position: ctx.accounts.personal_position.to_account_info(),
        system_program: ctx.accounts.system_program.to_account_info(),
        token_program: ctx.accounts.token_program_2022.to_account_info(),
    };
    cpi::close_position(CpiContext::new_with_signer(
        ctx.accounts.clmm_program.to_account_info(),
        close_accounts,
        signer_seeds,
    ))?;

    let garden = &mut ctx.accounts.garden_state;
    garden.active_positions_count = 0;
    garden.position_nft_mint = Pubkey::default();
    msg!("Garden position closed; liquidity returned={}", liquidity);
    Ok(())
}

fn invoke_decrease_liquidity<'info>(
    clmm_program: AccountInfo<'info>,
    garden_state: AccountInfo<'info>,
    position_nft_account: AccountInfo<'info>,
    personal_position: AccountInfo<'info>,
    protocol_position: AccountInfo<'info>,
    pool_state: AccountInfo<'info>,
    token_vault_0: AccountInfo<'info>,
    token_vault_1: AccountInfo<'info>,
    tick_array_lower: AccountInfo<'info>,
    tick_array_upper: AccountInfo<'info>,
    vault_0_mint: AccountInfo<'info>,
    vault_1_mint: AccountInfo<'info>,
    token_program: AccountInfo<'info>,
    token_program_2022: AccountInfo<'info>,
    memo_program: AccountInfo<'info>,
    vault_harvest_account: AccountInfo<'info>,
    vault_second_account: AccountInfo<'info>,
    harvest_mint: Pubkey,
    remaining_accounts: Vec<AccountInfo<'info>>,
    signer_seeds: &[&[&[u8]]],
    liquidity: u128,
    amount_0_min: u64,
    amount_1_min: u64,
) -> Result<()> {
    let (recipient_token_account_0, recipient_token_account_1) =
        if vault_0_mint.key() == harvest_mint {
            (vault_harvest_account, vault_second_account)
        } else {
            (vault_second_account, vault_harvest_account)
        };
    let accounts = cpi::accounts::DecreaseLiquidityV2 {
        nft_owner: garden_state,
        nft_account: position_nft_account,
        personal_position: personal_position.clone(),
        pool_state,
        protocol_position,
        token_vault_0,
        token_vault_1,
        tick_array_lower,
        tick_array_upper,
        recipient_token_account_0,
        recipient_token_account_1,
        token_program,
        token_program_2022,
        memo_program,
        vault_0_mint,
        vault_1_mint,
    };
    let cpi_ctx = CpiContext::new_with_signer(clmm_program, accounts, signer_seeds)
        .with_remaining_accounts(remaining_accounts);
    cpi::decrease_liquidity_v2(cpi_ctx, liquidity, amount_0_min, amount_1_min)
}

fn validate_protocol_position(
    protocol_position: Pubkey,
    pool: Pubkey,
    tick_lower_index: i32,
    tick_upper_index: i32,
) -> Result<()> {
    let lower_tick_bytes = tick_lower_index.to_le_bytes();
    let upper_tick_bytes = tick_upper_index.to_le_bytes();
    let (expected, _) = Pubkey::find_program_address(
        &[
            b"position",
            pool.as_ref(),
            &lower_tick_bytes,
            &upper_tick_bytes,
        ],
        &raydium_clmm_cpi::id(),
    );
    require_keys_eq!(
        protocol_position,
        expected,
        CryptoGardenError::InvalidPosition
    );
    Ok(())
}

fn validate_pool_mints(
    pool_state: &AccountLoader<'_, PoolState>,
    harvest_mint: Pubkey,
    second_mint: Pubkey,
) -> Result<()> {
    let pool = pool_state.load()?;
    require!(
        (pool.token_mint_0 == harvest_mint && pool.token_mint_1 == second_mint)
            || (pool.token_mint_1 == harvest_mint && pool.token_mint_0 == second_mint),
        CryptoGardenError::InvalidPoolMints
    );
    Ok(())
}
