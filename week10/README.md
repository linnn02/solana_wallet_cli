# Неделя 10: Вывод урожая (Withdraw) и CPI сжигание токенов

В рамках десятой недели реализован механизм вывода средств из хранилища (Garden Vault), сжигание долевых токенов (Garden Share Tokens) через CPI к SPL Token Program и закрытие карточки садовода при полном выводе.

---

## 📌 Архитектура вывода (Withdraw Flow)

```mermaid
sequenceDiagram
    autonumber
    actor Gardener as Садовод (User)
    participant Program as CryptoGarden Program
    participant TokenProgram as SPL Token Program
    participant VaultAccount as Хранилище (Vault PDA)
    participant ShareMint as Garden Share Mint

    Gardener->>Program: withdraw(shares) / withdraw_all()
    Program->>Program: Проверка: garden не paused
    Program->>Program: Расчет токенов: shares * баланс_vault / total_shares
    Program->>TokenProgram: CPI: burn(shares) от пользователя
    TokenProgram-->>Program: Подтверждено сжигание
    Program->>TokenProgram: CPI: transfer(tokens) с PDA хранилища садоводу
    TokenProgram-->>Program: Токены переведены
    Program->>Program: Обновление GardenState & GardenerCard
    opt Если shares пользователя == 0
        Program->>Program: Возможность закрытия карточки садовода
    end
    Program-->>Gardener: Успешный вывод урожая
```

---

## 🧮 Формула расчета вывода

Количество возвращаемых токенов рассчитывается пропорционально текущей доле в саду. Программа использует фактический баланс SPL-токен-счёта Vault:

$$\text{token\_amount} = \frac{\text{shares\_to\_burn} \times \text{vault\_token\_account.amount}}{\text{total\_shares}}$$

- Учитывается возможное накопление наград/комиссий в пуле (`total_deposited` может превышать первоначальные депозиты).
- Защита от деления на 0 (`total_shares > 0`).
- Защита от попытки сжечь 0 долей (`ZeroShares`).

---

## 🛠 Выполненные практические задания (Practice Tasks)

1. **Инструкция `withdraw(shares)`**:
   - Безопасный расчет возвращаемых токенов.
   - CPI вызов `token::burn` с аккаунта пользователя.
   - CPI вызов `token::transfer` с использованием PDA signer seeds сада `[b"garden", token_mint, bump]`.
   - Обновление состояния `GardenState` (`total_deposited`, `total_shares`) и `GardenerCard` (`deposited`, `shares`).

2. **Инструкция `withdraw_all()`**:
   - Удобная обертка для вывода 100% оставшихся у садовода долей без необходимости вручную указывать точный баланс.

3. **Обработка краевых случаев**:
   - `CryptoGardenError::ZeroShares` — ошибка при передаче 0 долей.
   - `CryptoGardenError::VaultEmpty` — ошибка при пустом пуле.
   - `CryptoGardenError::InsufficientShares` — недостаточно долей у садовода.


## Inner instructions в Explorer

У успешного `withdraw` в Explorer нужно открыть инструкции транзакции и найти вложенные вызовы Token Program:

1. `Burn` — сжигает share-токены из пользовательского токен-счёта; authority подписывает пользователь.
2. `Transfer` — переводит урожай из Vault в пользовательский токен-счёт; authority — PDA `GardenState`, подпись формируется программой через signer seeds.

Администратор не может заменить пользователя в выводе: программа проверяет владельца карточки и владельцев/mint пользовательских токен-счётов.

**Devnet-подтверждение пока отсутствует.** Program ID недели 10 `F2saSNCMgYccEJMTRGBiivAiaWDpLiBfRZZGKjVVFP3w` не развёрнут в Devnet, поэтому здесь нет ссылки на реальную транзакцию вывода. Localnet-тесты не выдаются за Devnet-доказательство.

## Сборка и интеграционная проверка в localnet

На этой машине выполните из каталога `crypto_garden`:

```bash
cd programs/crypto_garden
cargo +solana-1.43 build --locked --release --target sbf-solana-solana
mkdir -p ../../target/deploy
cp target/sbf-solana-solana/release/crypto_garden.so ../../target/deploy/crypto_garden.so
cd ../..
NO_DNA=1 anchor idl build -o target/idl/crypto_garden.json
NO_DNA=1 anchor test --skip-build
```

Локальная проверка прошла: Rust unit-тесты 5/5, TypeScript typecheck и Anchor localnet-тесты 3/3. Эти команды не отправляют транзакции в Devnet.
