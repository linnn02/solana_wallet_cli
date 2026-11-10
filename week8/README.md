# Week 8: CryptoGarden — Каркас хранилища и карточка садовода (РК1)

Финальный модуль Рубежного контроля 1 (РК1): реализация ончейн-каркаса игры **CryptoGarden** на фреймворке Anchor (Solana).

## Что делает контракт

1. **Инициализация сада (`initialize_garden`)**:
   Администратор разворачивает хранилище для токена семян/урожая (`token_mint`). Создаются аккаунты:
   - `GardenState` PDA: хранит настройки сада, адрес администратора, балансы, статус паузы.
   - `vault_token_account` PDA: хранилище токенов сада, где владельцем является PDA `GardenState`.
   - `share_mint` PDA: токен долей (share token, 6 decimals), право выпуска у PDA `GardenState`.

2. **Персональная карточка садовода (`create_gardener_card`)**:
   Каждый игрок создаёт свою уникальную ончейн-карточку (`GardenerCard` PDA). У одного игрока может быть только одна карточка на один сад.
   - Фиксируется время регистрации через ончейн-часы `Clock::get()?.unix_timestamp` (`created_at`).
   - Инициализируются стартовые 3 грядки (`plots_count = 3`) и 1 уровень (`level = 1`).
   - Проверяется флаг `paused`: если сад на паузе, создание карточек заблокировано.

3. **Закрытие карточки (`close_gardener_card`)**:
   Игрок может в любой момент закрыть свою карточку, если у него нет активных долей в хранилище. Аккаунт удаляется, а все заблокированные rent lamports возвращаются на кошелёк владельца.

4. **Управление паузой (`set_paused`)**:
   Администратор может ставить сад на паузу и снимать с паузы.

---

## Архитектура аккаунтов

```mermaid
flowchart TD
    Admin["Администратор"] -->|initialize_garden| GS["GardenState (PDA)"]
    GS -->|принимаемый токен| TM["token_mint (Семена/Урожай)"]
    GS -->|управление хранилищем| VTA["vault_token_account (PDA)"]
    GS -->|право чеканки долей| SM["share_mint (PDA)"]
    
    User["Игрок / Садовод"] -->|create_gardener_card| GC["GardenerCard (PDA)"]
    GC -->|привязана к| GS
    GC -->|владелец| User
```

### Спецификация аккаунтов

| Аккаунт | Seeds | Что хранит |
|---|---|---|
| `GardenState` | `["garden", token_mint]` | admin, token_mint, vault_token_account, share_mint, total_deposited, total_shares, paused, bump |
| `vault_token_account` | `["garden_tokens", token_mint]` | Хранилище токенов сада (владелец: PDA `GardenState`) |
| `share_mint` | `["share_mint", token_mint]` | Mint долевых токенов (authority: PDA `GardenState`) |
| `GardenerCard` | `["gardener_card", garden_state, user]` | garden, owner, created_at, deposited, shares, plots_count, level, bump |

---

## Реализованные задания для практики (РК1)

1. ✅ **Поле `created_at` в карточке садовода:** значение получается напрямую из системного сисвара `Clock::get()?.unix_timestamp` в момент создания карточки.
2. ✅ **Инструкция `close_gardener_card`:** закрывает PDA-аккаунт через constraint `close = user`, освобождая место в блокчейне и возвращая lamports ренты пользователю.
3. ✅ **Флаг `paused` в `GardenState`:** блокирует создание новых карточек (`require!(!garden.paused, GardenError::GardenPaused)`), управляемый только администратором.

---

## Структура модуля

```
week8/
├── crypto_garden/
│   ├── programs/
│   │   └── crypto_garden/
│   │       ├── Cargo.toml
│   │       └── src/
│   │           └── lib.rs       ← смарт-контракт на Anchor
│   ├── tests/
│   │   └── crypto_garden.ts     ← тесты
│   ├── Anchor.toml
│   ├── package.json
│   └── tsconfig.json
└── README.md
```

---

## Сборка и деплой

```bash
cd week8/crypto_garden/programs/crypto_garden
cargo build-sbf
```

Деплой в Solana Devnet:
```bash
solana program deploy target/deploy/crypto_garden.so --program-id target/deploy/crypto_garden-keypair.json
```


## Интеграционная проверка в localnet

Из каталога `crypto_garden` выполните `anchor test`. Команда собирает программу, запускает локальный валидатор и проверяет реальные инструкции Anchor и CPI Token Program; она не отправляет транзакции в Devnet.
