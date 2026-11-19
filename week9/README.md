# Week 9: CryptoGarden — Депозит урожая и share-токены

Второй этап развития DeFi-хранилища сада: реализация механики внесения урожая в общее хранилище (**Granary Vault**) с расчётом долей и выпуском share-токенов (`BLOOM-SHARE`).

---

## Что добавлено на Неделе 9

### Инструкция `deposit(amount)`
Позволяет садоводу внести токены семян/урожая в общее хранилище сада и получить взамен пропорциональную долю share-токенов:

1. **Проверки безопасности:**
   - Сад не должен находиться на паузе (`!garden.paused`).
   - Сумма депозита должна быть больше нуля (`amount > 0`).
   - Соблюдается минимальный лимит депозита. В активной программе недель 8–13 он равен 100 минимальным единицам токена; исходная версия Week 9 в этой папке использует 1 000.
   - Требуется наличие инициализированной карточки садовода (`GardenerCard`).

2. **Математика расчёта долей (Shares Formula):**
   ```
   Первый депозит:       shares = amount          (1:1)
   Последующие депозиты: shares = amount × total_shares / баланс_vault_до_депозита
   ```
   Для расчёта берётся фактический баланс токен-счёта Vault. Так доход от работы пула повышает стоимость существующих долей и не достаётся новым вкладчикам бесплатно.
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
4. **Защита аккаунтов:** программа проверяет mint и владельца пользовательских токен-счётов, а также mint и authority Vault/share mint.
5. **Расчёт после дохода:** интеграционный тест моделирует рост Vault с 10 000 до 11 000 токенов; следующий вклад 1 100 должен выдать 1 000 shares.

## Проверка Devnet и соответствие методичке

Методичка требует, чтобы первый вкладчик получил столько же share-токенов, сколько внёс, а следующие получали долю пропорционально состоянию Vault. В предыдущей версии активной программы взималась комиссия 1%; транзакция депозита 100 BLOOM выдала 99 SHARES: [транзакция](https://explorer.solana.com/tx/3vda548N7zBoiDS5EU9ivpxaSKKbsn5nZ4KZ44wpFgbbKvbsAcYcJE8DWAjfcA1375MbmFemt68i). Это не соответствует требованию первого депозита.

В коде программы недели 9 расчёт использует фактический баланс токен-счёта Vault; комиссия не удерживается. Обновлённый код и новые тесты ещё не опубликованы в Devnet. Неделя 9 считается завершённой после обновления активной программы и подтверждённых Devnet-транзакций для 1:1 первого депозита и пропорционального следующего вклада. Ссылка выше показывает старую транзакцию и служит только примером ошибки, а не сдаваемым подтверждением.

Проверено локально: Rust unit-тесты 4/4, TypeScript typecheck и Anchor localnet-тесты 2/2 прошли. На этой машине SBF собирается через установленный Rust toolchain `solana-1.43`; после сборки Anchor-тесты запускаются с `--skip-build`.

---

## Сборка модуля

```bash
cd week9/crypto_garden/programs/crypto_garden
cargo +solana-1.43 build --locked --release --target sbf-solana-solana
mkdir -p ../../target/deploy
cp target/sbf-solana-solana/release/crypto_garden.so ../../target/deploy/crypto_garden.so
cd ../..
NO_DNA=1 anchor idl build -o target/idl/crypto_garden.json
NO_DNA=1 anchor test --skip-build
```

`anchor test --skip-build` запускает локальный валидатор и проверяет инструкции Anchor и CPI Token Program; он не отправляет транзакции в Devnet. Сборку SBF и IDL выполняйте предварительными командами из примера.
