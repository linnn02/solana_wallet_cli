# Неделя 14: Веб-интерфейс CryptoGarden

На финальной 14-й неделе разработан интерактивный веб-интерфейс (DApp) для игры **CryptoGarden**, объединяющий механику сберегательного хранилища (Vault), генерацию доходности через Raydium CLMM и игровой процесс садоводства.

---

## 🎨 Возможности веб-интерфейса

1. **Подключение кошельков Solana (Phantom, Solflare)**:
   - Использование официальных пакетов `@solana/wallet-adapter-react` и `@solana/wallet-adapter-react-ui`.
   - Автоматическое определение сети Devnet.

2. **Интерактивный садовый участок (`GardenScene`)**:
   - Визуализация грядок садовода с растениями различных стадий роста.
   - Механики полива, ухода за почвой и сбора созревшего урожая токенов `$BLOOM`.

3. **Панель депозита и вывода (`VaultPanel`)**:
   - Внесение токенов в хранилище с расчетом share-токенов в реальном времени.
   - Расчёт долей пропорционально текущему TVL; комиссия за депозит не удерживается.
   - Вывод пропорциональной части средств или полный вывод (100% `withdraw_all`).

4. **Панель администратора (`AdminPanel`) — Практическое задание**:
   - Переключение режима технического обслуживания сада (`paused` / `active`).
   - Мониторинг собранных торговых комиссий из Raydium CLMM.
   - Сбор комиссий и триггер ребалансировки диапазона тиков.

5. **История транзакций на Solana (`TxHistory`) — Практическое задание**:
   - Запрос последних транзакций по адресу программы через `connection.getSignaturesForAddress`.
   - Прямые ссылки на Solana Explorer.

6. **WebSockets подписка (`useGardenWebSocket`) — Практическое задание**:
   - Слушатель изменений состояния аккаунта в реальном времени через `connection.onAccountChange`.

---

## 🚀 Запуск веб-приложения

### Подключение к Devnet

```bash
cd week14
npm install
npm run dev
```

Приложение откроется по адресу `http://localhost:5173`.

## Текущий статус

Интерфейс собирается и содержит реальные транзакции Devnet. В Devnet доступны адреса пула и токенов недели 11, а Vault уже инициализирован. Текущий локальный бинарник программы новее версии в Devnet, поэтому для проверки последних изменений нужно сначала обновить программу; локальная сборка сама по себе не подтверждает их выполнение в сети.

Администратор может вызвать обмен в обоих направлениях, открыть и закрыть позицию и собрать комиссии. Перед пользовательским выводом позицию нужно закрыть и обменять второй токен обратно в BLOOM. Подпись операции появляется после подтверждения кошельком и сетью.

## Devnet адреса и схема аккаунтов

- Программа: [7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE](https://explorer.solana.com/address/7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE?cluster=devnet)
- `GardenState` PDA: [632bzDnRtHEfU8eaeVQo9vp942eCr1K3TPTjTJ9dDy4E](https://explorer.solana.com/address/632bzDnRtHEfU8eaeVQo9vp942eCr1K3TPTjTJ9dDy4E?cluster=devnet), seed `["garden", BLOOM mint]`.
- BLOOM mint: [Hswh4HpViqRdRjQWBYgqG8x9TCNPyhhJxmyqENTqDk3s](https://explorer.solana.com/address/Hswh4HpViqRdRjQWBYgqG8x9TCNPyhhJxmyqENTqDk3s?cluster=devnet); SOLBERRY mint: [GxrHbPpz4S6nNXkfuM8DkZ24K28iJwRjtDoyoTXfvyRr](https://explorer.solana.com/address/GxrHbPpz4S6nNXkfuM8DkZ24K28iJwRjtDoyoTXfvyRr?cluster=devnet).
- Vault token accounts: BLOOM [G1NpTKoVqBCjxMC6s3jcnRMPFMkpfAu7pVsaoUS91Q1r](https://explorer.solana.com/address/G1NpTKoVqBCjxMC6s3jcnRMPFMkpfAu7pVsaoUS91Q1r?cluster=devnet), SOLBERRY [CnE7KZDK7pG5E6KwKn213uVZreLKmdt8JW6nJLRAHAWd](https://explorer.solana.com/address/CnE7KZDK7pG5E6KwKn213uVZreLKmdt8JW6nJLRAHAWd?cluster=devnet); both are controlled by the `GardenState` PDA.
- Share mint: [9r35Cn7eKGUY3KgYfJEakWx9EhtomhCh3bEff8FdTc7p](https://explorer.solana.com/address/9r35Cn7eKGUY3KgYfJEakWx9EhtomhCh3bEff8FdTc7p?cluster=devnet), with the PDA as mint authority. Each gardener has a separate `GardenerCard` PDA derived from wallet and `GardenState`.
- Raydium CLMM pool: [HFTHjhKLhgMK2Au8QM1DVyLGxMPbV1zsWH7FhFmtpReG](https://explorer.solana.com/address/HFTHjhKLhgMK2Au8QM1DVyLGxMPbV1zsWH7FhFmtpReG?cluster=devnet). The Vault position NFT is [5BT3s25kC3omhGLpt7rLEqtG1PPDSh5Q8mwEwqdAqcoM](https://explorer.solana.com/address/5BT3s25kC3omhGLpt7rLEqtG1PPDSh5Q8mwEwqdAqcoM?cluster=devnet); the separate Week 11 wallet-owned NFT is not the Vault position.
- Current Vault administrators: primary `4kaVhCsHRMhXcBpBG1hCkxjZ43SS5C2wqcT47iFhdMQq`, secondary `GKrPvGKS6H4CXxjD53VKmgfzkGE4sJxpvMrQ7z8cNv8m`. BLOOM mint authority was transferred to the primary wallet in [this Devnet transaction](https://explorer.solana.com/tx/YcNqaNyR41bAag2dRXRhLscgJVpaspmBtqGrPoYtUsCisBCCWZhp6ryCD582AumQkEznGaEsw4E8VHTiYFUtd6t?cluster=devnet).

## Вклад участников

- **just2alim** — подключение интерфейса к Devnet, операции Vault и интеграция Raydium.
- **tobijpeg** — запуск Phaser игры, browser polyfill и поддержка дополнительного администратора Vault.
