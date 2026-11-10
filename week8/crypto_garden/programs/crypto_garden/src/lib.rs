use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

declare_id!("8ecZpK9UQoyX4QRDQoYkMc157hmTZ869xPnvoVDAN8jn");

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
        card.plots_count = 3; // Стартовые 3 грядки
        card.level = 1;
        card.bump = ctx.bumps.gardener_card;

        msg!("👩‍🌾 GardenerCard created for: {}", card.owner);
        msg!("Created at: {}", card.created_at);
        Ok(())
    }

    /// Закрытие карточки садовода и возврат rent lamports владельцу
    pub fn close_gardener_card(ctx: Context<CloseGardenerCard>) -> Result<()> {
        let card = &ctx.accounts.gardener_card;
        require!(card.shares == 0, GardenError::HasActiveShares);
        require!(card.deposited == 0, GardenError::HasActiveDeposit);

        msg!("🍂 GardenerCard closed. Rent lamports returned to {}", ctx.accounts.user.key());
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

    /// Принимаемый токен (семена/урожай)
    pub token_mint: Box<Account<'info, Mint>>,

    /// Хранилище токенов сада (владелец — PDA garden_state)
    #[account(
        init,
        payer = admin,
        seeds = [b"garden_tokens", token_mint.key().as_ref()],
        bump,
        token::mint = token_mint,
        token::authority = garden_state,
    )]
    pub vault_token_account: Box<Account<'info, TokenAccount>>,

    /// Mint share-токенов (квитанций долей сада, authority — PDA garden_state)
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

    /// Чек на совпадение владельца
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
    pub garden: Pubkey,     // 32 (ссылка на сад)
    pub owner: Pubkey,      // 32 (владелец карточки)
    pub created_at: i64,    // 8  (ончейн timestamp создания)
    pub deposited: u64,     // 8  (внесённые токены)
    pub shares: u64,        // 8  (полученные share-токены)
    pub plots_count: u8,    // 1  (доступные грядки)
    pub level: u8,          // 1  (уровень садовода)
    pub bump: u8,           // 1  (bump PDA)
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
}
