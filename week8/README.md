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

| Аккаунт | Seeds в действующей Devnet-программе | Что хранит |
|---|---|---|
| `GardenState` | `["garden", harvest_mint]` | admin, mint-ы, адреса хранилищ и share mint, общий депозит и доли, пауза, позиция |
| `vault_token_account` | `["garden_vault", garden_state]` | BLOOM хранилище; владелец токенов — PDA `GardenState` |
| `second_vault_token_account` | `["garden_vault_second", garden_state]` | Хранилище второго токена пула; владелец — PDA `GardenState` |
| `share_mint` | `["share_mint", garden_state]` | Mint долевых токенов; authority — PDA `GardenState` |
| `GardenerCard` | `["gardener", gardener, garden_state]` | адрес садовода, сад, доли и учёт пользователя |

Таблица описывает развёрнутую программу недель 8–13. Исходный каркас в `week8/crypto_garden` сохранён как учебный этап; его старый `declare_id` и seeds относятся к отдельной ранней версии и не являются адресами текущих Devnet-аккаунтов.

## Фактические аккаунты и подтверждение в Devnet

- Program: [7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE](https://explorer.solana.com/address/7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE?cluster=devnet).
- `GardenState` PDA: [632bzDnRtHEfU8eaeVQo9vp942eCr1K3TPTjTJ9dDy4E](https://explorer.solana.com/address/632bzDnRtHEfU8eaeVQo9vp942eCr1K3TPTjTJ9dDy4E?cluster=devnet).
- BLOOM vault token account: [G1NpTKoVqBCjxMC6s3jcnRMPFMkpfAu7pVsaoUS91Q1r](https://explorer.solana.com/address/G1NpTKoVqBCjxMC6s3jcnRMPFMkpfAu7pVsaoUS91Q1r?cluster=devnet).
- Share mint: [9r35Cn7eKGUY3KgYfJEakWx9EhtomhCh3bEff8FdTc7p](https://explorer.solana.com/address/9r35Cn7eKGUY3KgYfJEakWx9EhtomhCh3bEff8FdTc7p?cluster=devnet).
- Карточка администратора-садовода: [F9vV7Q3s2SjuTa97k3BkB7hg8c9amyDgVjYwHWPExU88](https://explorer.solana.com/address/F9vV7Q3s2SjuTa97k3BkB7hg8c9amyDgVjYwHWPExU88?cluster=devnet).
- Деплой программы: [транзакция](https://explorer.solana.com/tx/5tW7bUYn3ShV5cHRnRW93UauqQsnBKDtFkLh5QCo7vropgtciZtrjV1XxN5rort94hWtJJV9Bh5nZYKduhnRfu1j?cluster=devnet).
- Инициализация `GardenState` и связанных PDA: [транзакция](https://explorer.solana.com/tx/5Zs9mKNDtrpx4KUBQxcbEYhX6CcotsLUZiqDkfd4FisS64bBhoxrsTHStc16ZKqWi3Py3BJtpe47Ne7JAtCoiwJv?cluster=devnet).
- Создание карточки пользователя подтверждено в транзакции первого депозита: [транзакция](https://explorer.solana.com/tx/3vda548N7zBoiDS5EU9ivpxaSKKbsn5nZ4KZ44wpFgbbKvbsAcYcJE8DWAjfcA1375MbmFemt68d3zEjTkHA8fQH?cluster=devnet).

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

`programs/crypto_garden/Cargo.lock` фиксирует `proc-macro2 1.0.106`, необходимый для корректной генерации IDL с PDA seeds на текущем Rust. Не удаляйте lock-файл.
