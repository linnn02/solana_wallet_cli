# Недели 12-13: Интеграция Raydium CPI, Swap и Управление позициями CLMM

На 12-й и 13-й неделях смарт-контракт сада CryptoGarden расширен полномасштабной CPI-интеграцией с протоколом Raydium Concentrated Liquidity (CLMM) на Solana Devnet.

---

## 📌 Архитектура взаимодействия с Raydium через CPI

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Администратор Сада
    participant Garden as Смарт-контракт Сада (CryptoGarden)
    participant Raydium as Raydium CLMM (Devnet)
    participant Vaults as Vault Хранилища (BLOOM + WSOL)

    Note over Admin,Garden: 1. Открытие позиции ликвидности
    Admin->>Garden: open_garden_position(tick_lower, tick_upper, liquidity)
    Garden->>Garden: Delegated Approve токенов сада
    Garden->>Raydium: CPI: open_position_with_token22_nft()
    Raydium-->>Garden: Минтит Position NFT на имя GardenState PDA
    Garden->>Garden: Revoke делегирования

    Note over Admin,Garden: 2. Своп части урожая с лимитом 50%
    Admin->>Garden: swap_garden_tokens(amount_in)
    Garden->>Garden: Проверка: amount_in <= vault_balance / 2
    Garden->>Raydium: CPI: swap_v2() через SwapRouterBaseIn
    Raydium-->>Vaults: Начисляет WSOL в обмен на BLOOM

    Note over Admin,Garden: 3. Сбор комиссий и закрытие позиции
    Admin->>Garden: close_garden_position()
    Garden->>Raydium: CPI: decrease_liquidity_v2()
    Raydium-->>Vaults: Возврат токенов + заработанных торговых комиссий
    Garden->>Raydium: CPI: close_position() (сжигание NFT)
    Garden->>Garden: Увеличение total_fees_harvested
```

---

## 🛠 Выполненные требования и практические задания (Practice Tasks)

1. **Инструкция `open_garden_position`**:
   - Открытие концентрированной позиции с Token2022 NFT.
   - PDA `GardenState` выступает единоличным владельцем позиции.
   - Делегирование токенов администратору на время CPI и обязательный `revoke` после завершения транзакции.

2. **Инструкция `swap_garden_tokens`**:
   - Обмен токенов сада через `SwapRouterBaseIn`.
   - **Практическое требование**: Лимит на своп не более 50% от текущих свободных средств хранилища (`SwapExceedsLimit`).

3. **Инструкция `collect_garden_fees`**:
   - Отслеживание и капитализация накопленных торговых комиссий в `total_fees_harvested` внутри `GardenState`.

4. **Инструкция `close_garden_position`**:
   - Извлечение 100% ликвидности обратно в хранилища сада и сжигание Token2022 NFT позиции.

5. **Оптимизация памяти (Stack Frame Management)**:
   - Все тяжелые аккаунты упакованы в `Box<...>`, что предотвращает переполнение стека BPF (максимум 4096 байт).

---

## 🚀 Сборка и тестирование

```bash
cd week12-13/crypto_garden/programs/crypto_garden
cargo build-sbf

cd ../..
npm run test
```
