# Solana Wallet CLI & Learning Modules (Weeks 3–14)

Учебный и практический репозиторий по курсу разработки на Solana: от базового CLI-кошелька на Rust и Anchor-программ до полноценного Web3 DApp с интеграцией пула ликвидности Raydium CLMM и игры CryptoGarden.

---

## 📚 Навигация по модулям курса

| Модуль | Тема | Описание |
| :--- | :--- | :--- |
| **[Week 3: Rust для Solana](./)** | Solana Wallet CLI | Базовая интерактивная CLI-программа кошелька на чистом Rust (`src/main.rs`). |
| **[Week 4: Первая Solana Program](./week4/)** | Native Solana Program | Разработка и деплой программы на `solana-program` в Devnet, TypeScript-клиент. |
| **[Week 5: Anchor Framework](./week5/)** | Anchor Counter Program | Counter Program на фреймворке Anchor, тесты, деплой в Devnet и клиент взаимодействия. |
| **[Week 6: Accounts & PDAs](./week6/)** | Архитектура PDAs | Децентрализованный on-chain профиль с использованием Program Derived Addresses (PDA). |
| **[Week 7: SPL Tokens](./week7/)** | Token-2022 & Extensions | Собственный токен экосистемы, расширение Metadata Pointer, выпуск (mint) и трансфер. |
| **[Week 8: BUILD SPRINT](./week8/)** | Каркас Liquidity Vault | PDA настроек, управляемые программой хранилища, share mint и карточка садовода; Devnet-адреса и Explorer-ссылки — в README недели 8. |
| **[Week 9: CryptoGarden Vault](./week9/)** | Депозит и share-токены | Депозит урожая в общее хранилище (Granary Vault), математика долей и выпуск `BLOOM-SHARE`. |
| **[Week 10: Withdraw & CPI](./week10/)** | Сжигание долей и вывод | Вывод средств из хранилища, CPI-сжигание токенов (`burn`) и закрытие карточки садовода. |
| **[Week 11: Raydium CLMM Pool](./week11/)** | DeFi & Ликвидность | Создание токена `$BLOOM`, математика концентрированной ликвидности (CLMM) и пул Raydium. |
| **[Weeks 12-13: Raydium CPI](./week12-13/)** | Swap & Позиции CLMM | Полноценная CPI-интеграция со смарт-контрактом Raydium: открытие позиций, NFT и своп. |
| **[Week 14: CryptoGarden DApp](./week14/)** | Web3 Игра & Веб-интерфейс | Интерактивная игра-садоводство на Phaser + React, интеграция кошельков, Vault и Raydium. |

---

## 🛠 Технологический стек

- **Языки и рантаймы:** Rust 1.80+ (Solana toolchain), TypeScript, Node.js 18+
- **Solana экосистема:** Solana CLI, Anchor Framework, `@solana/web3.js`, `@solana/spl-token`
- **DeFi инфраструктура:** Raydium SDK / Raydium CLMM CPI
- **Фронтенд и геймдев:** React 18, Vite, TailwindCSS, Phaser 3, `@solana/wallet-adapter-react`

---

## 🚀 Быстрый старт и запуск модулей

### Week 3: Solana Wallet CLI
Интерактивный консольный кошелек на чистом Rust.
```bash
# Сборка и запуск CLI
cargo run

# Проверка и форматирование кода
cargo check
cargo fmt
```

### Week 4–6: Solana Native & Anchor Programs
```bash
# Неделя 4: Сборка native программы
cd week4
cargo build-sbf

# Неделя 5: Anchor Counter
cd ../week5
anchor build
anchor test

# Неделя 6: PDA профили
cd ../week6
anchor test
```

### Week 7–8: SPL Токены и Web3 Дашборд
```bash
# Неделя 7: Скрипты создания и трансфера токенов
cd week7/scripts
npm install
npm run mint

# Неделя 8: Запуск Web3 дашборда
cd ../../week8/dashboard
npm install
npm run dev
```

### Week 9–10: DeFi Хранилище (CryptoGarden Vault)
Смарт-контракты депозита, вывода урожая, расчета долей пула и CPI взаимодействия с токенами:
```bash
cd week9
anchor test

cd ../week10
anchor test
```

### Week 11–13: Raydium CLMM & CPI Интеграция
```bash
# Неделя 11: Инициализация токенов и пула ликвидности в Devnet
cd week11/scripts
npm install
npx ts-node create-tokens.ts
npx ts-node create-clmm-pool.ts

# Недели 12-13: Тестирование CPI взаимодействия с Raydium (позиции, свопы)
cd ../../week12-13
anchor test
```

### Week 14: CryptoGarden Web3 DApp
Полнофункциональная Web3 игра на базе Phaser 3 и React, синхронизированная с смарт-контрактами сада и кошельками Solana.
```bash
cd week14
npm install
npm run dev
```
Приложение будет доступно по адресу: `http://localhost:5173`

---

## 📜 Лицензия
Учебный проект разработан в рамках образовательного трека по блокчейн-разработке на платформе Solana.
