use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::Token;
use anchor_spl::token_2022::Token2022;
use anchor_spl::token_interface::{self, Approve, Mint, Revoke, TokenAccount};
use raydium_clmm_cpi::{cpi, states::PoolState};

use crate::{math::validate_tick_range, CryptoGardenError, GardenState};

#[derive(Accounts)]
pub struct OpenGardenPosition<'info> {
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

    // ─── Raydium CLMM Accounts ───────────────────────────────────────────
    #[account(mut)]
    pub pool_state: AccountLoader<'info, PoolState>,

    #[account(mut)]
    pub position_nft_mint: Signer<'info>,

    /// CHECK: Created by Raydium CPI
    #[account(mut)]
    pub position_nft_account: UncheckedAccount<'info>,

    /// CHECK: Created and validated by Raydium
    #[account(mut)]
    pub personal_position: UncheckedAccount<'info>,

    /// CHECK: Protocol position PDA is derived from the pool and tick range.
    #[account(mut)]
    pub protocol_position: UncheckedAccount<'info>,

    /// CHECK: Validated by Raydium
    #[account(mut)]
    pub tick_array_lower: UncheckedAccount<'info>,

    /// CHECK: Validated by Raydium
    #[account(mut)]
    pub tick_array_upper: UncheckedAccount<'info>,

    #[account(mut)]
    pub token_vault_0: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(mut)]
    pub token_vault_1: Box<InterfaceAccount<'info, TokenAccount>>,

    pub vault_0_mint: Box<InterfaceAccount<'info, Mint>>,
    pub vault_1_mint: Box<InterfaceAccount<'info, Mint>>,

    /// CHECK: Checked via raydium_clmm_cpi::id()
    #[account(address = raydium_clmm_cpi::id())]
    pub clmm_program: UncheckedAccount<'info>,

    pub rent: Sysvar<'info, Rent>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub token_program_2022: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

pub fn handle_open_position<'a, 'b, 'c: 'info, 'info>(
    ctx: Context<'a, 'b, 'c, 'info, OpenGardenPosition<'info>>,
    tick_lower_index: i32,
    tick_upper_index: i32,
    tick_array_lower_start_index: i32,
    tick_array_upper_start_index: i32,
    liquidity: u128,
    amount_0_max: u64,
    amount_1_max: u64,
) -> Result<()> {
    require!(
        ctx.accounts.garden_state.active_positions_count == 0,
        CryptoGardenError::PositionAlreadyOpen
    );
    require!(
        ctx.accounts.garden_state.position_nft_mint == Pubkey::default(),
        CryptoGardenError::PositionAlreadyOpen
    );
    require!(liquidity > 0, CryptoGardenError::ZeroAmount);
    let lower_tick_bytes = tick_lower_index.to_le_bytes();
    let upper_tick_bytes = tick_upper_index.to_le_bytes();
    let (expected_protocol_position, _) = Pubkey::find_program_address(
        &[
            b"position",
            ctx.accounts.pool_state.key().as_ref(),
            &lower_tick_bytes,
            &upper_tick_bytes,
        ],
        &raydium_clmm_cpi::id(),
    );
    require_keys_eq!(
        ctx.accounts.protocol_position.key(),
        expected_protocol_position,
        CryptoGardenError::InvalidPosition
    );

    let pool = ctx.accounts.pool_state.load()?;
    require!(
        (pool.token_mint_0 == ctx.accounts.garden_state.harvest_mint
            && pool.token_mint_1 == ctx.accounts.garden_state.second_mint)
            || (pool.token_mint_1 == ctx.accounts.garden_state.harvest_mint
                && pool.token_mint_0 == ctx.accounts.garden_state.second_mint),
        CryptoGardenError::InvalidPoolMints
    );
    validate_tick_range(tick_lower_index, tick_upper_index, pool.tick_spacing)?;
    drop(pool);

    let harvest_mint_key = ctx.accounts.garden_state.harvest_mint;
    let bump = ctx.accounts.garden_state.bump;
    let garden_seeds: &[&[&[u8]]] = &[&[b"garden", harvest_mint_key.as_ref(), &[bump]]];

    let pool_mint_0 = ctx.accounts.vault_0_mint.key();
    let (token_account_0, token_account_1) = if pool_mint_0 == harvest_mint_key {
        (
            ctx.accounts.vault_harvest_account.to_account_info(),
            ctx.accounts.vault_second_account.to_account_info(),
        )
    } else {
        (
            ctx.accounts.vault_second_account.to_account_info(),
            ctx.accounts.vault_harvest_account.to_account_info(),
        )
    };

    let (harvest_max, wsol_max) = if pool_mint_0 == harvest_mint_key {
        (amount_0_max, amount_1_max)
    } else {
        (amount_1_max, amount_0_max)
    };

    token_interface::approve(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Approve {
                to: ctx.accounts.vault_harvest_account.to_account_info(),
                delegate: ctx.accounts.admin.to_account_info(),
                authority: ctx.accounts.garden_state.to_account_info(),
            },
            garden_seeds,
        ),
        harvest_max,
    )?;

    token_interface::approve(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Approve {
                to: ctx.accounts.vault_second_account.to_account_info(),
                delegate: ctx.accounts.admin.to_account_info(),
                authority: ctx.accounts.garden_state.to_account_info(),
            },
            garden_seeds,
        ),
        wsol_max,
    )?;

    let remaining = ctx.remaining_accounts.to_vec();

    let cpi_accounts = cpi::accounts::OpenPositionWithToken22Nft {
        payer: ctx.accounts.admin.to_account_info(),
        position_nft_owner: ctx.accounts.garden_state.to_account_info(),
        position_nft_mint: ctx.accounts.position_nft_mint.to_account_info(),
        position_nft_account: ctx.accounts.position_nft_account.to_account_info(),
        pool_state: ctx.accounts.pool_state.to_account_info(),
        protocol_position: ctx.accounts.protocol_position.to_account_info(),
        tick_array_lower: ctx.accounts.tick_array_lower.to_account_info(),
        tick_array_upper: ctx.accounts.tick_array_upper.to_account_info(),
        personal_position: ctx.accounts.personal_position.to_account_info(),
        token_account_0,
        token_account_1,
        token_vault_0: ctx.accounts.token_vault_0.to_account_info(),
        token_vault_1: ctx.accounts.token_vault_1.to_account_info(),
        rent: ctx.accounts.rent.to_account_info(),
        system_program: ctx.accounts.system_program.to_account_info(),
        token_program: ctx.accounts.token_program.to_account_info(),
        associated_token_program: ctx.accounts.associated_token_program.to_account_info(),
        token_program_2022: ctx.accounts.token_program_2022.to_account_info(),
        vault_0_mint: ctx.accounts.vault_0_mint.to_account_info(),
        vault_1_mint: ctx.accounts.vault_1_mint.to_account_info(),
    };

    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.clmm_program.to_account_info(),
        cpi_accounts,
        garden_seeds,
    )
    .with_remaining_accounts(remaining);

    cpi::open_position_with_token22_nft(
        cpi_ctx,
        tick_lower_index,
        tick_upper_index,
        tick_array_lower_start_index,
        tick_array_upper_start_index,
        liquidity,
        amount_0_max,
        amount_1_max,
        true,
        Some(false),
    )?;

    token_interface::revoke(CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        Revoke {
            source: ctx.accounts.vault_harvest_account.to_account_info(),
            authority: ctx.accounts.garden_state.to_account_info(),
        },
        garden_seeds,
    ))?;

    token_interface::revoke(CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        Revoke {
            source: ctx.accounts.vault_second_account.to_account_info(),
            authority: ctx.accounts.garden_state.to_account_info(),
        },
        garden_seeds,
    ))?;

    let garden = &mut ctx.accounts.garden_state;
    garden.active_positions_count = garden.active_positions_count.saturating_add(1);
    garden.position_nft_mint = ctx.accounts.position_nft_mint.key();

    msg!(
        "Garden position opened: tick_lower={}, tick_upper={}, liquidity={}",
        tick_lower_index,
        tick_upper_index,
        liquidity
    );
    Ok(())
}
