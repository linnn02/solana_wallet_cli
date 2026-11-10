# Week 9: CryptoGarden — Депозит урожая и share-токены

Второй этап развития DeFi-хранилища сада: реализация механики внесения урожая в общее хранилище (**Granary Vault**) с расчётом долей и выпуском share-токенов (`BLOOM-SHARE`).

---

## Что добавлено на Неделе 9

### Инструкция `deposit(amount)`
Позволяет садоводу внести токены семян/урожая в общее хранилище сада и получить взамен пропорциональную долю share-токенов:

1. **Проверки безопасности:**
   - Сад не должен находиться на паузе (`!garden.paused`).
   - Сумма депозита должна быть больше нуля (`amount > 0`).
   - Соблюдается минимальный лимит депозита (`amount >= 1_000`).
   - Требуется наличие инициализированной карточки садовода (`GardenerCard`).

2. **Математика расчёта долей (Shares Formula):**
   ```
   Первый депозит:       shares = amount          (1:1)
   Последующие депозиты: shares = amount × total_shares / total_deposited
   ```
   Если вычисленное количество shares равно 0 (слишком малый депозит относительно пула), транзакция отклоняется с ошибкой `SharesTooSmall`.

3. **Межпрограммные вызовы (CPI):**
   - Перевод токенов с аккаунта пользователя `user_token_account` в `vault_token_account` через `spl_token::transfer`.
   - Минт вычисленного количества share-токенов на `user_share_account` через `spl_token::mint_to` с подписью PDA `GardenState` (`signer_seeds = [b"garden", token_mint, bump]`).

4. **Обновление состояния:**
   - В `GardenState`: увеличиваются `total_deposited` и `total_shares`.
   - В `GardenerCard`: увеличиваются `deposited` и `shares` конкретного игрока.

---

## Схема движения токенов при депозите

```mermaid
sequenceDiagram
    autonumber
    actor User as Садовод (User)
    participant Program as CryptoGarden Program
    participant Vault as Vault Token Account (PDA)
    participant Mint as Share Mint (PDA)
    participant Card as GardenerCard (PDA)

    User->>Program: deposit(amount)
    Program->>Program: Проверка (paused, min_amount)
    Program->>Program: Расчёт shares по формуле долей
    Program->>Vault: CPI token::transfer(amount)
    Program->>Mint: CPI token::mint_to(shares) с PDA seeds
    Program->>Card: Обновление (deposited += amount, shares += shares)
    Program-->>User: Депозит успешен ✅
```

---

## Реализованные задания для практики

1. ✅ **Минимальный депозит:** введена константа минимального порога (`amount >= 1_000`) для защиты пула от атак округления (inflation/rounding attacks).
2. ✅ **Интеграция с паузой:** депозит автоматически блокируется, если администратор установил `paused = true`.
3. ✅ **Защита от нулевых долей:** проверка `shares > 0`, предотвращающая бесплатное поглощение токенов пулом.

---

## Сборка модуля

```bash
cd week9/crypto_garden/programs/crypto_garden
cargo build-sbf
```


## Интеграционная проверка в localnet

Из каталога `crypto_garden` выполните `anchor test`. Команда собирает программу, запускает локальный валидатор и проверяет реальные инструкции Anchor и CPI Token Program; она не отправляет транзакции в Devnet.
