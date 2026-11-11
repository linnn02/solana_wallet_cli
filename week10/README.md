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
    Program->>Program: Расчет токенов: (shares * total_deposited) / total_shares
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

Количество возвращаемых токенов рассчитывается пропорционально текущей доле в саду:

$$\text{token\_amount} = \frac{\text{shares\_to\_burn} \times \text{total\_deposited}}{\text{total\_shares}}$$

- Учитывается возможное накопление наград/комиссий в пуле (`total_deposited` может превышать первоначальные депозиты).
- Защита от деления на 0 (`total_shares > 0`).
- Защита от попытки сжечь 0 долей (`ZeroShares`).

---

## 🛠 Выполненные практические задания (Practice Tasks)

1. **Инструкция `withdraw(shares)`**:
   - Безопасный расчет возвращаемых токенов.
   - CPI вызов `token::burn` с аккаунта пользователя.
   - CPI вызов `token::transfer` с использованием PDA signer seeds сада `[b"garden_vault", garden.key().as_ref(), &[bump]]`.
   - Обновление состояния `GardenState` (`total_deposited`, `total_shares`) и `GardenerCard` (`shares`, `total_harvested`).

2. **Инструкция `withdraw_all()`**:
   - Удобная обертка для вывода 100% оставшихся у садовода долей без необходимости вручную указывать точный баланс.

3. **Обработка краевых случаев**:
   - `CryptoGardenError::ZeroShares` — ошибка при передаче 0 долей.
   - `CryptoGardenError::VaultEmpty` — ошибка при пустом пуле.
   - `CryptoGardenError::InsufficientShares` — недостаточно долей у садовода.


## Интеграционная проверка в localnet

Из каталога `crypto_garden` выполните `anchor test`. Команда собирает программу, запускает локальный валидатор и проверяет реальные инструкции Anchor и CPI Token Program; она не отправляет транзакции в Devnet.
