use anchor_lang::prelude::{require, Result};

use crate::CryptoGardenError;

pub fn validate_swap_limit(vault_balance: u64, amount_in: u64) -> Result<()> {
    require!(amount_in > 0, CryptoGardenError::ZeroAmount);
    require!(
        amount_in <= vault_balance / 2,
        CryptoGardenError::SwapExceedsLimit
    );
    Ok(())
}

pub fn validate_tick_range(lower: i32, upper: i32, tick_spacing: u16) -> Result<()> {
    require!(lower < upper, CryptoGardenError::InvalidTickRange);
    require!(tick_spacing > 0, CryptoGardenError::InvalidTickSpacing);

    let spacing = i32::from(tick_spacing);
    require!(
        lower % spacing == 0 && upper % spacing == 0,
        CryptoGardenError::InvalidTickSpacing
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{validate_swap_limit, validate_tick_range};

    #[test]
    fn swap_limit_accepts_half_balance_and_rejects_more() {
        assert!(validate_swap_limit(100_000, 50_000).is_ok());
        assert!(validate_swap_limit(100_000, 50_001).is_err());
    }

    #[test]
    fn swap_limit_rejects_zero_and_empty_vault() {
        assert!(validate_swap_limit(100_000, 0).is_err());
        assert!(validate_swap_limit(0, 1).is_err());
    }

    #[test]
    fn tick_range_requires_order_and_spacing_alignment() {
        assert!(validate_tick_range(-120, 120, 60).is_ok());
        assert!(validate_tick_range(120, -120, 60).is_err());
        assert!(validate_tick_range(-119, 120, 60).is_err());
        assert!(validate_tick_range(-120, 120, 0).is_err());
    }
}
