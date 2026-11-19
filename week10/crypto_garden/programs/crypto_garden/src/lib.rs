use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount};

declare_id!("F2saSNCMgYccEJMTRGBiivAiaWDpLiBfRZZGKjVVFP3w");

#[program]
pub mod crypto_garden {
    use super::*;

    /// Инициализация хранилища сада (Garden Vault)
    pub fn initialize_garden(ctx: Context<InitializeGarden>) -> Result<()> {
        let garden = &mut ctx.accounts.garden_state;
        garden.admin = ctx.accounts.admin.key();
        garden.token_mint = ctx.accounts.token_mint.key();
        garden.vault_token_account = ctx.accounts.vault_token_account.key();
        garden.share_mint = ctx.accounts.share_mint.key();
        garden.total_deposited = 0;
        garden.total_shares = 0;
        garden.paused = false;
        garden.bump = ctx.bumps.garden_state;

        msg!("🌱 CryptoGarden initialized!");
        msg!("Admin: {}", garden.admin);
        msg!("Token Mint: {}", garden.token_mint);
        msg!("Share Mint: {}", garden.share_mint);
        Ok(())
    }

    /// Создание персональной карточки садовода (UserCard / GardenerCard PDA)
    pub fn create_gardener_card(ctx: Context<CreateGardenerCard>) -> Result<()> {
        let garden = &ctx.accounts.garden_state;
        require!(!garden.paused, GardenError::GardenPaused);

        let card = &mut ctx.accounts.gardener_card;
        card.garden = garden.key();
        card.owner = ctx.accounts.user.key();
        card.created_at = Clock::get()?.unix_timestamp;
        card.deposited = 0;
        card.shares = 0;
        card.plots_count = 3;
        card.level = 1;
        card.bump = ctx.bumps.gardener_card;

        msg!("👩‍🌾 GardenerCard created for: {}", card.owner);
        msg!("Created at: {}", card.created_at);
        Ok(())
    }

    /// Депозит токенов урожая в хранилище и чеканка share-токенов (Week 9)
    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        require!(!ctx.accounts.garden_state.paused, GardenError::GardenPaused);
        require!(amount > 0, GardenError::ZeroAmount);
        require!(amount >= 1_000, GardenError::DepositTooSmall);

        let garden_state = &ctx.accounts.garden_state;
        let vault_balance = ctx.accounts.vault_token_account.amount;
        let shares = calculate_shares(amount, garden_state.total_shares, vault_balance)?;

        require!(shares > 0, GardenError::SharesTooSmall);

        // 1. Перевод токенов в хранилище vault_token_account
        let cpi_transfer_accounts = token::Transfer {
            from: ctx.accounts.user_token_account.to_account_info(),
            to: ctx.accounts.vault_token_account.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };
        let cpi_transfer_ctx = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            cpi_transfer_accounts,
        );
        token::transfer(cpi_transfer_ctx, amount)?;

        // 2. Минт share-токенов пользователю от имени PDA garden_state
        let token_mint_key = ctx.accounts.token_mint.key();
        let seeds = &[
            b"garden",
            token_mint_key.as_ref(),
            &[ctx.accounts.garden_state.bump],
        ];
        let signer_seeds = &[&seeds[..]];

        let cpi_mint_accounts = token::MintTo {
            mint: ctx.accounts.share_mint.to_account_info(),
            to: ctx.accounts.user_share_account.to_account_info(),
            authority: ctx.accounts.garden_state.to_account_info(),
        };
        let cpi_mint_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            cpi_mint_accounts,
            signer_seeds,
        );
        token::mint_to(cpi_mint_ctx, shares)?;

        // 3. Обновление состояния
        let garden_mut = &mut ctx.accounts.garden_state;
        garden_mut.total_deposited = vault_balance
            .checked_add(amount)
            .ok_or(GardenError::MathOverflow)?;
        garden_mut.total_shares = garden_mut
            .total_shares
            .checked_add(shares)
            .ok_or(GardenError::MathOverflow)?;

        let card_mut = &mut ctx.accounts.gardener_card;
        card_mut.deposited = card_mut
            .deposited
            .checked_add(amount)
            .ok_or(GardenError::MathOverflow)?;
        card_mut.shares = card_mut
            .shares
            .checked_add(shares)
            .ok_or(GardenError::MathOverflow)?;

        msg!("🌾 Deposited {} tokens, minted {} shares!", amount, shares);
        Ok(())
    }

    /// Вывод средств из хранилища со сжиганием share-токенов (Week 10 CPI)
    pub fn withdraw(ctx: Context<Withdraw>, shares: u64) -> Result<()> {
        require!(!ctx.accounts.garden_state.paused, GardenError::GardenPaused);
        require!(shares > 0, GardenError::ZeroShares);
        let vault_balance = ctx.accounts.vault_token_account.amount;
        require!(
            ctx.accounts.garden_state.total_shares > 0 && vault_balance > 0,
            GardenError::VaultEmpty
        );
        require!(
            ctx.accounts.gardener_card.shares >= shares,
            GardenError::InsufficientShares
        );
        require!(
            shares <= ctx.accounts.garden_state.total_shares,
            GardenError::InsufficientShares
        );

        let garden_state = &ctx.accounts.garden_state;
        let tokens = calculate_withdrawal(shares, vault_balance, garden_state.total_shares)?;

        require!(tokens > 0, GardenError::ZeroAmount);

        // 1. Сжигание share-токенов пользователя
        let cpi_burn_accounts = token::Burn {
            mint: ctx.accounts.share_mint.to_account_info(),
            from: ctx.accounts.user_share_account.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };
        let cpi_burn_ctx = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            cpi_burn_accounts,
        );
        token::burn(cpi_burn_ctx, shares)?;

        // 2. Перевод токенов урожая из хранилища пользователю с PDA-подписью сада
        let token_mint_key = ctx.accounts.token_mint.key();
        let seeds = &[
            b"garden",
            token_mint_key.as_ref(),
            &[ctx.accounts.garden_state.bump],
        ];
        let signer_seeds = &[&seeds[..]];

        let cpi_transfer_accounts = token::Transfer {
            from: ctx.accounts.vault_token_account.to_account_info(),
            to: ctx.accounts.user_token_account.to_account_info(),
            authority: ctx.accounts.garden_state.to_account_info(),
        };
        let cpi_transfer_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            cpi_transfer_accounts,
            signer_seeds,
        );
        token::transfer(cpi_transfer_ctx, tokens)?;

        // 3. Обновление состояния
        let garden_mut = &mut ctx.accounts.garden_state;
        garden_mut.total_deposited = vault_balance
            .checked_sub(tokens)
            .ok_or(GardenError::MathOverflow)?;
        garden_mut.total_shares = garden_mut
            .total_shares
            .checked_sub(shares)
            .ok_or(GardenError::MathOverflow)?;

        let card_mut = &mut ctx.accounts.gardener_card;
        card_mut.shares = card_mut
            .shares
            .checked_sub(shares)
            .ok_or(GardenError::MathOverflow)?;
        card_mut.deposited = if card_mut.shares == 0 {
            0
        } else {
            calculate_withdrawal(
                card_mut.shares,
                garden_mut.total_deposited,
                garden_mut.total_shares,
            )?
        };

        msg!("🌾 Withdrawn {} tokens, burned {} shares!", tokens, shares);
        Ok(())
    }

    /// Вывод ВСЕХ средств пользователя (Задание практики недели 10: withdraw_all)
    pub fn withdraw_all(ctx: Context<Withdraw>) -> Result<()> {
        let all_shares = ctx.accounts.gardener_card.shares;
        require!(all_shares > 0, GardenError::ZeroShares);
        withdraw(ctx, all_shares)
    }

    /// Закрытие карточки садовода и возврат rent lamports владельцу
    pub fn close_gardener_card(ctx: Context<CloseGardenerCard>) -> Result<()> {
        let card = &ctx.accounts.gardener_card;
        require!(card.shares == 0, GardenError::HasActiveShares);
        require!(card.deposited == 0, GardenError::HasActiveDeposit);

        msg!(
            "🍂 GardenerCard closed. Rent lamports returned to {}",
            ctx.accounts.user.key()
        );
        Ok(())
    }

    /// Управление паузой хранилища (только администратор)
    pub fn set_paused(ctx: Context<SetPaused>, paused: bool) -> Result<()> {
        let garden = &mut ctx.accounts.garden_state;
        garden.paused = paused;

        msg!("⏸️ Garden pause state set to: {}", paused);
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// КОНТЕКСТЫ АККАУНТОВ (ACCOUNTS)
// ---------------------------------------------------------------------------

#[derive(Accounts)]
pub struct InitializeGarden<'info> {
    #[account(
        init,
        payer = admin,
        space = 8 + GardenState::LEN,
        seeds = [b"garden", token_mint.key().as_ref()],
        bump
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    pub token_mint: Box<Account<'info, Mint>>,

    #[account(
        init,
        payer = admin,
        seeds = [b"garden_tokens", token_mint.key().as_ref()],
        bump,
        token::mint = token_mint,
        token::authority = garden_state,
    )]
    pub vault_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        init,
        payer = admin,
        seeds = [b"share_mint", token_mint.key().as_ref()],
        bump,
        mint::decimals = 6,
        mint::authority = garden_state,
    )]
    pub share_mint: Box<Account<'info, Mint>>,

    #[account(mut)]
    pub admin: Signer<'info>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct CreateGardenerCard<'info> {
    #[account(
        seeds = [b"garden", garden_state.token_mint.as_ref()],
        bump = garden_state.bump
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        init,
        payer = user,
        space = 8 + GardenerCard::LEN,
        seeds = [b"gardener_card", garden_state.key().as_ref(), user.key().as_ref()],
        bump
    )]
    pub gardener_card: Account<'info, GardenerCard>,

    #[account(mut)]
    pub user: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(
        mut,
        seeds = [b"garden", garden_state.token_mint.as_ref()],
        bump = garden_state.bump
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        mut,
        seeds = [b"gardener_card", garden_state.key().as_ref(), user.key().as_ref()],
        bump = gardener_card.bump,
        has_one = owner @ GardenError::Unauthorized
    )]
    pub gardener_card: Account<'info, GardenerCard>,

    #[account(address = garden_state.token_mint)]
    pub token_mint: Box<Account<'info, Mint>>,

    #[account(
        mut,
        seeds = [b"garden_tokens", token_mint.key().as_ref()],
        bump,
        constraint = vault_token_account.key() == garden_state.vault_token_account,
        token::mint = token_mint,
        token::authority = garden_state,
    )]
    pub vault_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        seeds = [b"share_mint", token_mint.key().as_ref()],
        bump,
        constraint = share_mint.key() == garden_state.share_mint,
        mint::authority = garden_state,
    )]
    pub share_mint: Box<Account<'info, Mint>>,

    #[account(
        mut,
        constraint = user_token_account.mint == token_mint.key(),
        constraint = user_token_account.owner == user.key(),
    )]
    pub user_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = user_share_account.mint == share_mint.key(),
        constraint = user_share_account.owner == user.key(),
    )]
    pub user_share_account: Box<Account<'info, TokenAccount>>,

    #[account(mut)]
    pub user: Signer<'info>,

    pub owner: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(
        mut,
        seeds = [b"garden", garden_state.token_mint.as_ref()],
        bump = garden_state.bump
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        mut,
        seeds = [b"gardener_card", garden_state.key().as_ref(), user.key().as_ref()],
        bump = gardener_card.bump,
        has_one = owner @ GardenError::Unauthorized
    )]
    pub gardener_card: Account<'info, GardenerCard>,

    #[account(address = garden_state.token_mint)]
    pub token_mint: Box<Account<'info, Mint>>,

    #[account(
        mut,
        seeds = [b"garden_tokens", token_mint.key().as_ref()],
        bump,
        constraint = vault_token_account.key() == garden_state.vault_token_account,
        token::mint = token_mint,
        token::authority = garden_state,
    )]
    pub vault_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        seeds = [b"share_mint", token_mint.key().as_ref()],
        bump,
        constraint = share_mint.key() == garden_state.share_mint,
        mint::authority = garden_state,
    )]
    pub share_mint: Box<Account<'info, Mint>>,

    #[account(
        mut,
        constraint = user_token_account.mint == token_mint.key(),
        constraint = user_token_account.owner == user.key(),
    )]
    pub user_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = user_share_account.mint == share_mint.key(),
        constraint = user_share_account.owner == user.key(),
    )]
    pub user_share_account: Box<Account<'info, TokenAccount>>,

    #[account(mut)]
    pub user: Signer<'info>,

    pub owner: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct CloseGardenerCard<'info> {
    #[account(
        seeds = [b"garden", garden_state.token_mint.as_ref()],
        bump = garden_state.bump
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    #[account(
        mut,
        close = user,
        seeds = [b"gardener_card", garden_state.key().as_ref(), user.key().as_ref()],
        bump = gardener_card.bump,
        has_one = owner @ GardenError::Unauthorized
    )]
    pub gardener_card: Account<'info, GardenerCard>,

    #[account(mut)]
    pub user: Signer<'info>,

    pub owner: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetPaused<'info> {
    #[account(
        mut,
        seeds = [b"garden", garden_state.token_mint.as_ref()],
        bump = garden_state.bump,
        has_one = admin @ GardenError::Unauthorized
    )]
    pub garden_state: Box<Account<'info, GardenState>>,

    pub admin: Signer<'info>,
}

// ---------------------------------------------------------------------------
// СТРУКТУРЫ ДАННЫХ (STATE)
// ---------------------------------------------------------------------------

#[account]
pub struct GardenState {
    pub admin: Pubkey,               // 32
    pub token_mint: Pubkey,          // 32
    pub vault_token_account: Pubkey, // 32
    pub share_mint: Pubkey,          // 32
    pub total_deposited: u64,        // 8
    pub total_shares: u64,           // 8
    pub paused: bool,                // 1
    pub bump: u8,                    // 1
}

impl GardenState {
    pub const LEN: usize = 32 + 32 + 32 + 32 + 8 + 8 + 1 + 1; // 146 байт
}

#[account]
pub struct GardenerCard {
    pub garden: Pubkey,  // 32
    pub owner: Pubkey,   // 32
    pub created_at: i64, // 8
    pub deposited: u64,  // 8
    pub shares: u64,     // 8
    pub plots_count: u8, // 1
    pub level: u8,       // 1
    pub bump: u8,        // 1
}

impl GardenerCard {
    pub const LEN: usize = 32 + 32 + 8 + 8 + 8 + 1 + 1 + 1; // 91 байт
}

// ---------------------------------------------------------------------------
// ОШИБКИ (ERRORS)
// ---------------------------------------------------------------------------

#[error_code]
pub enum GardenError {
    #[msg("Garden operations are currently paused by administrator.")]
    GardenPaused,
    #[msg("Unauthorized: only the designated account can perform this action.")]
    Unauthorized,
    #[msg("Cannot close gardener card while holding active shares.")]
    HasActiveShares,
    #[msg("Cannot close gardener card while active deposit exists.")]
    HasActiveDeposit,
    #[msg("Deposit amount must be greater than zero.")]
    ZeroAmount,
    #[msg("Shares amount must be greater than zero.")]
    ZeroShares,
    #[msg("Deposit amount is below minimum required threshold.")]
    DepositTooSmall,
    #[msg("Calculated shares are too small for this deposit amount.")]
    SharesTooSmall,
    #[msg("Vault is currently empty (no active shares).")]
    VaultEmpty,
    #[msg("Insufficient shares balance in card.")]
    InsufficientShares,
    #[msg("Arithmetic overflow while calculating or updating vault balances.")]
    MathOverflow,
}

fn calculate_shares(amount: u64, total_shares: u64, vault_balance: u64) -> Result<u64> {
    if total_shares == 0 {
        return Ok(amount);
    }
    require!(vault_balance > 0, GardenError::VaultEmpty);

    let shares = (amount as u128)
        .checked_mul(total_shares as u128)
        .ok_or(GardenError::MathOverflow)?
        / vault_balance as u128;

    u64::try_from(shares).map_err(|_| error!(GardenError::MathOverflow))
}

fn calculate_withdrawal(shares: u64, vault_balance: u64, total_shares: u64) -> Result<u64> {
    require!(total_shares > 0, GardenError::VaultEmpty);

    let tokens = (shares as u128)
        .checked_mul(vault_balance as u128)
        .ok_or(GardenError::MathOverflow)?
        / total_shares as u128;

    u64::try_from(tokens).map_err(|_| error!(GardenError::MathOverflow))
}

#[cfg(test)]
mod tests {
    use super::{calculate_shares, calculate_withdrawal};

    #[test]
    fn partial_withdrawal_returns_proportional_vault_tokens() {
        assert_eq!(calculate_withdrawal(400, 1_000, 1_000).unwrap(), 400);
    }

    #[test]
    fn withdrawal_includes_vault_growth() {
        assert_eq!(calculate_withdrawal(1_000, 1_100, 1_000).unwrap(), 1_100);
    }

    #[test]
    fn rejects_new_deposits_if_shares_exist_but_vault_is_empty() {
        assert!(calculate_shares(1_000, 1_000, 0).is_err());
    }

    #[test]
    fn rejects_withdrawal_amount_outside_supported_integer_range() {
        assert!(calculate_withdrawal(u64::MAX, u64::MAX, 1).is_err());
    }
}
