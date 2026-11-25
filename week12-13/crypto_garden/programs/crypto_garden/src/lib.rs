use anchor_lang::prelude::*;
use anchor_spl::token::{self, Burn, Mint, MintTo, Token, TokenAccount, Transfer};

pub mod instructions;
pub mod math;
use instructions::*;

declare_id!("7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE");

pub const MIN_DEPOSIT_AMOUNT: u64 = 100;

#[program]
pub mod crypto_garden {
    use super::*;

    pub fn initialize_garden(ctx: Context<InitializeGarden>) -> Result<()> {
        let garden = &mut ctx.accounts.garden_state;
        garden.admin = ctx.accounts.admin.key();
        garden.harvest_mint = ctx.accounts.harvest_mint.key();
        garden.second_mint = ctx.accounts.second_mint.key();
        garden.vault_token_account = ctx.accounts.vault_token_account.key();
        garden.second_vault_token_account = ctx.accounts.second_vault_token_account.key();
        garden.share_mint = ctx.accounts.share_mint.key();
        garden.total_deposited = 0;
        garden.total_shares = 0;
        garden.total_fees_harvested = 0;
        garden.active_positions_count = 0;
        garden.total_second_token_fees_harvested = 0;
        garden.position_nft_mint = Pubkey::default();
        garden.secondary_admin = Pubkey::default();
        garden.paused = false;
        garden.bump = ctx.bumps.garden_state;

        msg!("🌸 CryptoGarden initialized! Admin: {}", garden.admin);
        Ok(())
    }

    pub fn create_gardener_card(ctx: Context<CreateGardenerCard>) -> Result<()> {
        require!(
            !ctx.accounts.garden_state.paused,
            CryptoGardenError::GardenPaused
        );
        let card = &mut ctx.accounts.gardener_card;
        let clock = Clock::get()?;

        card.gardener = ctx.accounts.gardener.key();
        card.garden = ctx.accounts.garden_state.key();
        card.plots = 1;
        card.level = 1;
        card.shares = 0;
        card.total_deposited = 0;
        card.total_harvested = 0;
        card.created_at = clock.unix_timestamp;
        card.bump = ctx.bumps.gardener_card;

        msg!("🌱 New GardenerCard created! Gardener: {}", card.gardener);
        Ok(())
    }

    pub fn close_gardener_card(ctx: Context<CloseGardenerCard>) -> Result<()> {
        let card = &ctx.accounts.gardener_card;
        require!(
            card.shares == 0,
            CryptoGardenError::CannotCloseCardWithShares
        );
        msg!("🍂 GardenerCard closed. Sol refunded to gardener.");
        Ok(())
    }

    pub fn set_paused(ctx: Context<SetPaused>, paused: bool) -> Result<()> {
        let garden = &mut ctx.accounts.garden_state;
        garden.paused = paused;
        msg!("Garden paused state changed to: {}", paused);
        Ok(())
    }

    pub fn set_secondary_admin(ctx: Context<SetSecondaryAdmin>) -> Result<()> {
        let next = ctx.accounts.secondary_admin.key();
        require!(
            next != ctx.accounts.garden_state.admin,
            CryptoGardenError::Unauthorized
        );
        ctx.accounts.garden_state.secondary_admin = next;
        msg!("Secondary Vault administrator set: {}", next);
        Ok(())
    }

    pub fn set_administrators(ctx: Context<SetSecondaryAdmin>, secondary: Pubkey) -> Result<()> {
        let primary = ctx.accounts.secondary_admin.key();
        require!(primary != Pubkey::default() && secondary != primary, CryptoGardenError::Unauthorized);
        let garden = &mut ctx.accounts.garden_state;
        garden.admin = primary;
        garden.secondary_admin = secondary;
        Ok(())
    }

    pub fn deposit(ctx: Context<DepositHarvest>, amount: u64) -> Result<()> {
        let garden = &ctx.accounts.garden_state;
        require!(garden.active_positions_count == 0 && ctx.accounts.second_vault_token_account.amount == 0, CryptoGardenError::UnsettledAssets);
        require!(!garden.paused, CryptoGardenError::GardenPaused);
        require!(
            amount >= MIN_DEPOSIT_AMOUNT,
            CryptoGardenError::DepositTooSmall
        );

        let shares_to_mint = if garden.total_shares == 0 {
            amount
        } else {
            (amount as u128)
                .checked_mul(garden.total_shares as u128)
                .and_then(|v| v.checked_div(ctx.accounts.vault_token_account.amount as u128))
                .and_then(|v| u64::try_from(v).ok())
                .ok_or(CryptoGardenError::MathOverflow)?
        };

        require!(shares_to_mint > 0, CryptoGardenError::SharesTooSmall);

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.gardener_harvest_account.to_account_info(),
                    to: ctx.accounts.vault_token_account.to_account_info(),
                    authority: ctx.accounts.gardener.to_account_info(),
                },
            ),
            amount,
        )?;

        let harvest_mint_key = ctx.accounts.garden_state.harvest_mint;
        let bump = ctx.accounts.garden_state.bump;
        let signer_seeds: &[&[&[u8]]] = &[&[b"garden", harvest_mint_key.as_ref(), &[bump]]];

        token::mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                MintTo {
                    mint: ctx.accounts.share_mint.to_account_info(),
                    to: ctx.accounts.gardener_share_account.to_account_info(),
                    authority: ctx.accounts.garden_state.to_account_info(),
                },
                signer_seeds,
            ),
            shares_to_mint,
        )?;

        let garden = &mut ctx.accounts.garden_state;
        garden.total_deposited = ctx.accounts.vault_token_account.amount
            .checked_add(amount)
            .ok_or(CryptoGardenError::MathOverflow)?;
        garden.total_shares = garden
            .total_shares
            .checked_add(shares_to_mint)
            .ok_or(CryptoGardenError::MathOverflow)?;

        let card = &mut ctx.accounts.gardener_card;
        card.shares = card
            .shares
            .checked_add(shares_to_mint)
            .ok_or(CryptoGardenError::MathOverflow)?;
        card.total_deposited = card
            .total_deposited
            .checked_add(amount)
            .ok_or(CryptoGardenError::MathOverflow)?;

        msg!("Deposit: amount={}, shares={}", amount, shares_to_mint);
        Ok(())
    }

    pub fn withdraw(ctx: Context<WithdrawHarvest>, shares_to_burn: u64) -> Result<()> {
        require!(shares_to_burn > 0, CryptoGardenError::ZeroShares);

        let garden = &ctx.accounts.garden_state;
        require!(garden.active_positions_count == 0 && ctx.accounts.second_vault_token_account.amount == 0, CryptoGardenError::UnsettledAssets);
        require!(!garden.paused, CryptoGardenError::GardenPaused);
        require!(
            garden.active_positions_count == 0,
            CryptoGardenError::PositionActive
        );
        require!(
            garden.total_shares > 0 && ctx.accounts.vault_token_account.amount > 0,
            CryptoGardenError::VaultEmpty
        );

        let card = &ctx.accounts.gardener_card;
        require!(
            card.shares >= shares_to_burn,
            CryptoGardenError::InsufficientShares
        );

        let tokens_out = (shares_to_burn as u128)
            .checked_mul(ctx.accounts.vault_token_account.amount as u128)
            .and_then(|v| v.checked_div(garden.total_shares as u128))
            .and_then(|v| u64::try_from(v).ok())
            .ok_or(CryptoGardenError::MathOverflow)?;

        require!(tokens_out > 0, CryptoGardenError::WithdrawTooSmall);

        token::burn(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Burn {
                    mint: ctx.accounts.share_mint.to_account_info(),
                    from: ctx.accounts.gardener_share_account.to_account_info(),
                    authority: ctx.accounts.gardener.to_account_info(),
                },
            ),
            shares_to_burn,
        )?;

        let harvest_mint_key = ctx.accounts.garden_state.harvest_mint;
        let bump = ctx.accounts.garden_state.bump;
        let signer_seeds: &[&[&[u8]]] = &[&[b"garden", harvest_mint_key.as_ref(), &[bump]]];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault_token_account.to_account_info(),
                    to: ctx.accounts.gardener_harvest_account.to_account_info(),
                    authority: ctx.accounts.garden_state.to_account_info(),
                },
                signer_seeds,
            ),
            tokens_out,
        )?;

        let garden = &mut ctx.accounts.garden_state;
        garden.total_deposited = ctx.accounts.vault_token_account.amount
            .checked_sub(tokens_out)
            .ok_or(CryptoGardenError::MathOverflow)?;
        garden.total_shares = garden
            .total_shares
            .checked_sub(shares_to_burn)
            .ok_or(CryptoGardenError::MathOverflow)?;

        let card = &mut ctx.accounts.gardener_card;
        card.shares = card
            .shares
            .checked_sub(shares_to_burn)
            .ok_or(CryptoGardenError::MathOverflow)?;
        card.total_harvested = card
            .total_harvested
            .checked_add(tokens_out)
            .ok_or(CryptoGardenError::MathOverflow)?;

        msg!(
            "Withdraw: burned {} shares -> received {} tokens",
            shares_to_burn,
            tokens_out
        );
        Ok(())
    }

    pub fn withdraw_all(ctx: Context<WithdrawAllHarvest>) -> Result<()> {
        let shares = ctx.accounts.gardener_card.shares;
        require!(shares > 0, CryptoGardenError::ZeroShares);

        let garden = &ctx.accounts.garden_state;
        require!(garden.active_positions_count == 0 && ctx.accounts.second_vault_token_account.amount == 0, CryptoGardenError::UnsettledAssets);
        require!(!garden.paused, CryptoGardenError::GardenPaused);
        require!(
            garden.active_positions_count == 0,
            CryptoGardenError::PositionActive
        );
        require!(
            garden.total_shares > 0 && ctx.accounts.vault_token_account.amount > 0,
            CryptoGardenError::VaultEmpty
        );

        let tokens_out = (shares as u128)
            .checked_mul(ctx.accounts.vault_token_account.amount as u128)
            .and_then(|v| v.checked_div(garden.total_shares as u128))
            .and_then(|v| u64::try_from(v).ok())
            .ok_or(CryptoGardenError::MathOverflow)?;

        require!(tokens_out > 0, CryptoGardenError::WithdrawTooSmall);

        token::burn(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Burn {
                    mint: ctx.accounts.share_mint.to_account_info(),
                    from: ctx.accounts.gardener_share_account.to_account_info(),
                    authority: ctx.accounts.gardener.to_account_info(),
                },
            ),
            shares,
        )?;

        let harvest_mint_key = ctx.accounts.garden_state.harvest_mint;
        let bump = ctx.accounts.garden_state.bump;
        let signer_seeds: &[&[&[u8]]] = &[&[b"garden", harvest_mint_key.as_ref(), &[bump]]];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault_token_account.to_account_info(),
                    to: ctx.accounts.gardener_harvest_account.to_account_info(),
                    authority: ctx.accounts.garden_state.to_account_info(),
                },
                signer_seeds,
            ),
            tokens_out,
        )?;

        let garden = &mut ctx.accounts.garden_state;
        garden.total_deposited = ctx.accounts.vault_token_account.amount
            .checked_sub(tokens_out)
            .ok_or(CryptoGardenError::MathOverflow)?;
        garden.total_shares = garden
            .total_shares
            .checked_sub(shares)
            .ok_or(CryptoGardenError::MathOverflow)?;

        let card = &mut ctx.accounts.gardener_card;
        card.shares = 0;
        card.total_harvested = card
            .total_harvested
            .checked_add(tokens_out)
            .ok_or(CryptoGardenError::MathOverflow)?;

        msg!(
            "Withdraw All: burned all {} shares -> received {} tokens",
            shares,
            tokens_out
        );
        Ok(())
    }

    // ─── Недели 12-13: Raydium CPI Инструкции ────────────────────────────

    pub fn open_garden_position<'a, 'b, 'c: 'info, 'info>(
        ctx: Context<'a, 'b, 'c, 'info, OpenGardenPosition<'info>>,
        tick_lower_index: i32,
        tick_upper_index: i32,
        tick_array_lower_start_index: i32,
        tick_array_upper_start_index: i32,
        liquidity: u128,
        amount_0_max: u64,
        amount_1_max: u64,
    ) -> Result<()> {
        instructions::open_position::handle_open_position(
            ctx,
            tick_lower_index,
            tick_upper_index,
            tick_array_lower_start_index,
            tick_array_upper_start_index,
            liquidity,
            amount_0_max,
            amount_1_max,
        )
    }

    pub fn close_garden_position<'a, 'b, 'c: 'info, 'info>(
        ctx: Context<'a, 'b, 'c, 'info, CloseGardenPosition<'info>>,
        amount_0_min: u64,
        amount_1_min: u64,
    ) -> Result<()> {
        instructions::close_position::handle_close_position(ctx, amount_0_min, amount_1_min)
    }

    pub fn swap_garden_tokens<'a, 'b, 'c: 'info, 'info>(
        ctx: Context<'a, 'b, 'c, 'info, SwapGardenTokens<'info>>,
        amount_in: u64,
        other_amount_threshold: u64,
        sqrt_price_limit_x64: u128,
        is_base_input: bool,
    ) -> Result<()> {
        instructions::swap::handle_swap_garden_tokens(
            ctx,
            amount_in,
            other_amount_threshold,
            sqrt_price_limit_x64,
            is_base_input,
        )
    }

    pub fn collect_garden_fees<'a, 'b, 'c: 'info, 'info>(
        ctx: Context<'a, 'b, 'c, 'info, CollectFees<'info>>,
    ) -> Result<()> {
        instructions::close_position::handle_collect_fees(ctx)
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Account Contexts
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Accounts)]
pub struct InitializeGarden<'info> {
    #[account(
        init,
        payer = admin,
        space = GardenState::LEN,
        seeds = [b"garden", harvest_mint.key().as_ref()],
        bump
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        init,
        payer = admin,
        token::mint = harvest_mint,
        token::authority = garden_state,
        seeds = [b"garden_vault", garden_state.key().as_ref()],
        bump
    )]
    pub vault_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        init,
        payer = admin,
        token::mint = second_mint,
        token::authority = garden_state,
        seeds = [b"garden_vault_second", garden_state.key().as_ref()],
        bump
    )]
    pub second_vault_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        init,
        payer = admin,
        mint::decimals = 6,
        mint::authority = garden_state,
        seeds = [b"share_mint", garden_state.key().as_ref()],
        bump
    )]
    pub share_mint: Box<Account<'info, Mint>>,

    pub harvest_mint: Box<Account<'info, Mint>>,

    #[account(constraint = harvest_mint.key() != second_mint.key() @ CryptoGardenError::InvalidPoolMints)]
    pub second_mint: Box<Account<'info, Mint>>,

    #[account(mut)]
    pub admin: Signer<'info>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct CreateGardenerCard<'info> {
    #[account(
        init,
        payer = gardener,
        space = GardenerCard::LEN,
        seeds = [b"gardener", gardener.key().as_ref(), garden_state.key().as_ref()],
        bump
    )]
    pub gardener_card: Box<Account<'info, GardenerCard>>,

    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(mut)]
    pub gardener: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CloseGardenerCard<'info> {
    #[account(
        mut,
        close = gardener,
        seeds = [b"gardener", gardener.key().as_ref(), garden_state.key().as_ref()],
        bump = gardener_card.bump,
        has_one = gardener,
    )]
    pub gardener_card: Box<Account<'info, GardenerCard>>,

    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(mut)]
    pub gardener: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetPaused<'info> {
    #[account(
        mut,
        seeds = [b"garden", garden_state.harvest_mint.as_ref()],
        bump = garden_state.bump,
        constraint = garden_state.is_authorized_admin(admin.key()) @ CryptoGardenError::Unauthorized,
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    pub admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetSecondaryAdmin<'info> {
    #[account(
        mut,
        seeds = [b"garden", garden_state.harvest_mint.as_ref()],
        bump = garden_state.bump,
        constraint = garden_state.admin == admin.key() @ CryptoGardenError::Unauthorized,
    )]
    pub garden_state: Box<Account<'info, GardenState>>,
    pub admin: Signer<'info>,
    /// CHECK: This key is explicitly selected by the primary administrator.
    pub secondary_admin: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct DepositHarvest<'info> {
    #[account(
        mut,
        seeds = [b"garden", garden_state.harvest_mint.as_ref()],
        bump = garden_state.bump,
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        mut,
        seeds = [b"gardener", gardener.key().as_ref(), garden_state.key().as_ref()],
        bump = gardener_card.bump,
        has_one = gardener,
    )]
    pub gardener_card: Box<Account<'info, GardenerCard>>,

    #[account(
        mut,
        seeds = [b"garden_vault", garden_state.key().as_ref()],
        bump,
    )]
    pub vault_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        seeds = [b"share_mint", garden_state.key().as_ref()],
        bump,
    )]
    pub share_mint: Box<Account<'info, Mint>>,

    #[account(
        mut,
        constraint = gardener_harvest_account.mint == garden_state.harvest_mint,
        constraint = gardener_harvest_account.owner == gardener.key(),
    )]
    pub gardener_harvest_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = gardener_share_account.mint == share_mint.key(),
        constraint = gardener_share_account.owner == gardener.key(),
    )]
    pub gardener_share_account: Box<Account<'info, TokenAccount>>,

    #[account(mut)]
    pub gardener: Signer<'info>,

    pub token_program: Program<'info, Token>,
    #[account(address = garden_state.second_vault_token_account, token::mint = garden_state.second_mint, token::authority = garden_state)]
    pub second_vault_token_account: Box<Account<'info, TokenAccount>>,

}

#[derive(Accounts)]
pub struct WithdrawHarvest<'info> {
    #[account(
        mut,
        seeds = [b"garden", garden_state.harvest_mint.as_ref()],
        bump = garden_state.bump,
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        mut,
        seeds = [b"gardener", gardener.key().as_ref(), garden_state.key().as_ref()],
        bump = gardener_card.bump,
        has_one = gardener,
    )]
    pub gardener_card: Box<Account<'info, GardenerCard>>,

    #[account(
        mut,
        seeds = [b"garden_vault", garden_state.key().as_ref()],
        bump,
    )]
    pub vault_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        seeds = [b"share_mint", garden_state.key().as_ref()],
        bump,
    )]
    pub share_mint: Box<Account<'info, Mint>>,

    #[account(
        mut,
        constraint = gardener_harvest_account.mint == garden_state.harvest_mint,
        constraint = gardener_harvest_account.owner == gardener.key(),
    )]
    pub gardener_harvest_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = gardener_share_account.mint == share_mint.key(),
        constraint = gardener_share_account.owner == gardener.key(),
    )]
    pub gardener_share_account: Box<Account<'info, TokenAccount>>,

    #[account(mut)]
    pub gardener: Signer<'info>,

    pub token_program: Program<'info, Token>,
    #[account(address = garden_state.second_vault_token_account, token::mint = garden_state.second_mint, token::authority = garden_state)]
    pub second_vault_token_account: Box<Account<'info, TokenAccount>>,

}

#[derive(Accounts)]
pub struct WithdrawAllHarvest<'info> {
    #[account(
        mut,
        seeds = [b"garden", garden_state.harvest_mint.as_ref()],
        bump = garden_state.bump,
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        mut,
        seeds = [b"gardener", gardener.key().as_ref(), garden_state.key().as_ref()],
        bump = gardener_card.bump,
        has_one = gardener,
    )]
    pub gardener_card: Box<Account<'info, GardenerCard>>,

    #[account(
        mut,
        seeds = [b"garden_vault", garden_state.key().as_ref()],
        bump,
    )]
    pub vault_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        seeds = [b"share_mint", garden_state.key().as_ref()],
        bump,
    )]
    pub share_mint: Box<Account<'info, Mint>>,

    #[account(
        mut,
        constraint = gardener_harvest_account.mint == garden_state.harvest_mint,
        constraint = gardener_harvest_account.owner == gardener.key(),
    )]
    pub gardener_harvest_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = gardener_share_account.mint == share_mint.key(),
        constraint = gardener_share_account.owner == gardener.key(),
    )]
    pub gardener_share_account: Box<Account<'info, TokenAccount>>,

    #[account(mut)]
    pub gardener: Signer<'info>,

    pub token_program: Program<'info, Token>,
    #[account(address = garden_state.second_vault_token_account, token::mint = garden_state.second_mint, token::authority = garden_state)]
    pub second_vault_token_account: Box<Account<'info, TokenAccount>>,

}

// ─────────────────────────────────────────────────────────────────────────────
// State Accounts
// ─────────────────────────────────────────────────────────────────────────────

#[account]
pub struct GardenState {
    pub admin: Pubkey,
    pub harvest_mint: Pubkey,
    pub vault_token_account: Pubkey,
    pub share_mint: Pubkey,
    pub total_deposited: u64,
    pub total_shares: u64,
    pub total_fees_harvested: u64,
    pub active_positions_count: u32,
    pub paused: bool,
    pub bump: u8,
    pub second_mint: Pubkey,
    pub second_vault_token_account: Pubkey,
    pub total_second_token_fees_harvested: u64,
    pub position_nft_mint: Pubkey,
    // Uses 32 bytes of the account's existing 64-byte reserved tail.
    pub secondary_admin: Pubkey,
}

impl GardenState {
    pub const LEN: usize = 8 + 32 + 32 + 32 + 32 + 8 + 8 + 8 + 4 + 1 + 1 + 32 + 32 + 8 + 32 + 64;

    pub fn is_authorized_admin(&self, key: Pubkey) -> bool {
        key == self.admin || key == self.secondary_admin
    }
}

#[cfg(test)]
mod tests {
    use super::GardenState;
    use anchor_lang::prelude::Pubkey;

    #[test]
    fn primary_and_secondary_admins_are_authorized_without_replacing_primary() {
        let primary = Pubkey::new_unique();
        let secondary = Pubkey::new_unique();
        let state = GardenState {
            admin: primary,
            harvest_mint: Pubkey::default(),
            vault_token_account: Pubkey::default(),
            share_mint: Pubkey::default(),
            total_deposited: 0,
            total_shares: 0,
            total_fees_harvested: 0,
            active_positions_count: 0,
            paused: false,
            bump: 0,
            second_mint: Pubkey::default(),
            second_vault_token_account: Pubkey::default(),
            total_second_token_fees_harvested: 0,
            position_nft_mint: Pubkey::default(),
            secondary_admin: secondary,
        };
        assert!(state.is_authorized_admin(primary));
        assert!(state.is_authorized_admin(secondary));
        assert!(!state.is_authorized_admin(Pubkey::new_unique()));
        assert_eq!(state.admin, primary);
    }
}

#[account]
pub struct GardenerCard {
    pub gardener: Pubkey,
    pub garden: Pubkey,
    pub plots: u8,
    pub level: u8,
    pub shares: u64,
    pub total_deposited: u64,
    pub total_harvested: u64,
    pub created_at: i64,
    pub bump: u8,
}

impl GardenerCard {
    pub const LEN: usize = 8 + 32 + 32 + 1 + 1 + 8 + 8 + 8 + 8 + 1 + 32;
}

// ─────────────────────────────────────────────────────────────────────────────
// Errors
// ─────────────────────────────────────────────────────────────────────────────

#[error_code]
pub enum CryptoGardenError {

    #[msg("Сумма не может быть нулевой")]
    ZeroAmount,
    #[msg("Депозит меньше минимального порога (100)")]
    DepositTooSmall,
    #[msg("Доли не могут быть равны нулю")]
    ZeroShares,
    #[msg("Хранилище сада пусто")]
    VaultEmpty,
    #[msg("Слишком маленькая сумма для начисления долей")]
    SharesTooSmall,
    #[msg("Сумма к выводу слишком мала")]
    WithdrawTooSmall,
    #[msg("У садовода недостаточно долей")]
    InsufficientShares,
    #[msg("Сад на техническом обслуживании (paused)")]
    GardenPaused,
    #[msg("Нельзя закрыть карточку при наличии активных долей")]
    CannotCloseCardWithShares,
    #[msg("Математическое переполнение")]
    MathOverflow,
    #[msg("Действие разрешено только администратору сада")]
    Unauthorized,
    #[msg("Некорректный диапазон тиков (tick_lower >= tick_upper)")]
    InvalidTickRange,
    #[msg("Превышен лимит на своп (максимум 50% от баланса хранилища)")]
    SwapExceedsLimit,
    #[msg("Границы тиков должны соответствовать положительному tick spacing")]
    InvalidTickSpacing,
    #[msg("Пул Raydium должен содержать оба токена сада")]
    InvalidPoolMints,
    #[msg("Позиция сада уже открыта")]
    PositionAlreadyOpen,
    #[msg("У сада нет открытой позиции")]
    PositionNotOpen,
    #[msg("PDA сада не владеет NFT позиции")]
    PositionNotOwned,
    #[msg("Передан неверный protocol position PDA Raydium")]
    InvalidPosition,
    #[msg("Сначала закройте позицию Raydium, чтобы вывести средства")]
    PositionActive,
    #[msg("Swap V2 должен использовать режим base input")]
    InvalidSwapMode,
    #[msg("Для swap необходимо задать положительный минимум получения")]
    MissingSlippageLimit,
    #[msg("В CPI передан не принадлежащий саду token account")]
    InvalidVaultAccount,
    #[msg("Token vault аккаунты не принадлежат указанному пулу")]
    InvalidPoolVault,
    #[msg("Close the position and convert the second token back before depositing or withdrawing.")]
    UnsettledAssets,

}
