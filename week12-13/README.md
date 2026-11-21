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
   - Обмен токенов сада через Raydium CLMM `SwapV2` (`SwapSingleV2`).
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
cd week12-13/crypto_garden
cargo +solana-1.43 build --locked --release --target sbf-solana-solana
NO_DNA=1 anchor idl build -o target/idl/crypto_garden.json
NO_DNA=1 anchor test --skip-build
```

## Проверенные операции Devnet

Исторические подписи ниже подтверждены через Devnet RPC: у каждой `err: null`. Они показывают, что загруженная в Devnet версия Vault выполняла CPI Raydium. Это не подтверждает, что текущий локальный бинарник уже развернут: размер текущей сборки — 880072 байта, а on-chain ProgramData пока содержит 874016 байт.

- Успешный swap `10 BLOOM`: [9FeS9NziD5m5VLMHpkV6UbgBXvbXC5fTJHXYUd4wtoxSC2UbFPYsXNhmhk9ypeaqLaSdXGroFiHAcwUWSRjXASC](https://explorer.solana.com/tx/9FeS9NziD5m5VLMHpkV6UbgBXvbXC5fTJHXYUd4wtoxSC2UbFPYsXNhmhk9ypeaqLaSdXGroFiHAcwUWSRjXASC?cluster=devnet). Транзакция содержит `SwapGardenTokens` и CPI `SwapV2`.
- Открытие позиции в диапазоне `-540…540`: [4DqqaM6k6ZfRapqca1M2utrNj22E8tVieYfJvUQXLzFoeUGRyiJSBJaRCTBGWEaMYAje2Fnsf5uhtxdDGEH9xcUj](https://explorer.solana.com/tx/4DqqaM6k6ZfRapqca1M2utrNj22E8tVieYfJvUQXLzFoeUGRyiJSBJaRCTBGWEaMYAje2Fnsf5uhtxdDGEH9xcUj?cluster=devnet).
- Сбор комиссий: [4ehcedBTmHTmGRQ95tMd5PtPweRtuGUvaeMLp8pYtHR3GyAUK31eePAabKAmZbizWLoUM5jxXkSQwg2LgKoBZctn](https://explorer.solana.com/tx/4ehcedBTmHTmGRQ95tMd5PtPweRtuGUvaeMLp8pYtHR3GyAUK31eePAabKAmZbizWLoUM5jxXkSQwg2LgKoBZctn?cluster=devnet). Фактически собрано `0 BLOOM` и `0 SOLBERRY`: после открытия позиции внешний swap для генерации комиссий не проводился.
- Закрытие позиции: [39YGaHHdybbs7f8LD3m18QBnL9s8X4WWVPEBvysVVhzwSYn5zbfLCmff8Do3pSn8tCanHqb1xwAksRAsocMZp2L2](https://explorer.solana.com/tx/39YGaHHdybbs7f8LD3m18QBnL9s8X4WWVPEBvysVVhzwSYn5zbfLCmff8Do3pSn8tCanHqb1xwAksRAsocMZp2L2?cluster=devnet). По разнице token balances Vault вернулось `9.875973 SOLBERRY` и `9.895695 BLOOM`.
- Обратный swap `4.987366 SOLBERRY`: [2G4eLkgvonnHcK7LBfTrcGmMNrpRjvDhRDN89FyQFDh4K7LVNpr9JkwNzbNXhfENbvTodJ2jQoL2YXY8C24dsFnn](https://explorer.solana.com/tx/2G4eLkgvonnHcK7LBfTrcGmMNrpRjvDhRDN89FyQFDh4K7LVNpr9JkwNzbNXhfENbvTodJ2jQoL2YXY8C24dsFnn?cluster=devnet).

## Что ещё требуется для полной сдачи недель 12–13

- Нет подтверждённой Devnet-транзакции, отклонённой из-за slippage.
- Нет нескольких обменов другого кошелька во время открытой позиции; поэтому комиссии по проверенной позиции равны нулю.
- Нет подтверждённого сценария ребалансировки после выхода цены из диапазона.
- Нужно обновить Devnet программу до текущей сборки и повторить успешные сценарии на ней. Для обновления не хватает SOL на rent нового буфера программы.
