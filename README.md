# Solana Wallet CLI & Learning Modules (Weeks 3‑8)

**Сейчас** — актуальная ветка учебного репозитория по разработке на Solana. Здесь собраны все модули, выполненные в рамках курса, а также полная инструкция по их запуску.

## 📚 Оглавление
- [Навигация по модулям курса](#навигaция-по-модулям-курса)
- [Требования к окружению](#требования-к-окружению)
- [Как собрать и запустить каждый модуль](#как-собрать-и-запустить-каждый-модуль)
- [Дополнительные ресурсы](#дополнительные-ресурсы)

## Навигация по модулям курса

| Неделя | Тема | Путь |
|--------|------|------|
| **Week 3** | Rust для Solana‑разработчика (CLI‑кошелёк) | `./` |
| **Week 4** | Первая Solana Program | `./week4/` |
| **Week 5** | Anchor Framework (Counter) | `./week5/` |
| **Week 6** | Accounts, PDAs и архитектура программ | `./week6/` |
| **Week 7** | SPL Tokens и Token Extensions | `./week7/` |
| **Week 8** | BUILD SPRINT (Web3 MVP) | `./week8/` |

---

## Требования к окружению
- **Rust** ≥ 1.80 (тестировано на `rustc 1.98.1` / `cargo 1.98.1`).
- **Solana CLI** (для деплоя программ в Devnet).
- **Node.js** ≥ 18 (нужен для TypeScript‑клиентов в Week 4‑8).
- **Anchor** ≥ 0.30 (для Week 5).

> Если Rust ещё не установлен, воспользуйтесь <https://rustup.rs>.

## Как собрать и запустить каждый модуль

### Week 3 – Solana Wallet CLI (Rust)
```bash
cd ./
cargo run          # собрать и запустить интерактивный CLI
cargo check        # быстрый линт без сборки
cargo fmt          # авто‑форматирование кода
```

### Week 4 – Первая Solana Program
```bash
cd ./week4/
cargo build‑bpf    # собрать программу в BPF‑формате
solana program deploy target/deploy/your_program.so --url https://api.devnet.solana.com
# После деплоя используйте TypeScript‑клиент в `client/`
cd client && npm install && npm run start
```

### Week 5 – Anchor Counter
```bash
cd ./week5/
anchor build        # собрать и протестировать программу
anchor deploy       # деплой в Devnet (использует `Anchor.toml`)
cd app && npm install && npm start
```

### Week 6 – Accounts & PDAs
```bash
cd ./week6/
cargo build-bpf
solana program deploy target/deploy/pda_program.so
# Запуск примеров клиентского кода
cd client && cargo run
```

### Week 7 – SPL Tokens & Token‑2022
```bash
cd ./week7/
# Сборка и деплой токен‑программы
cargo build-bpf
solana program deploy target/deploy/token_program.so
# Mint и transfer через TypeScript‑скрипты
cd scripts && npm install && npm run mint && npm run transfer
```

### Week 8 – BUILD SPRINT (Web3 MVP)
```bash
cd ./week8/
# Установить зависимости фронтенда
cd dashboard && npm ci && npm run dev
# Дашборд доступен по http://localhost:3000
```

## Дополнительные ресурсы
- Официальная документация Solana: <https://docs.solana.com>
- Руководство по Anchor: <https://book.anchor-lang.com>
- Rust‑стиль код‑ревью: <https://rust-lang.github.io/rustfmt/>
- Лучшие практики CI/CD для Solana‑проектов (GitHub Actions).

---

*Если у вас возникли вопросы, открывайте Issues в этом репозитории или пишите в соответствующий канал Discord сообщества Solana.*
