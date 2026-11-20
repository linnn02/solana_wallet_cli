# Неделя 11: SPL-токены и пул Raydium CLMM

Практика недели создает два тестовых SPL-токена на Solana Devnet, пул Raydium CLMM с начальной ценой и первую позицию ликвидности. Адреса и подтвержденные подписи записываются в `deployments/devnet.json`. Файл содержит только публичные данные; ключ кошелька не копируется в проект.

## Требования

- Node.js 20 или новее и npm.
- Кошелек Solana с SOL в Devnet. По умолчанию используется `~/.config/solana/id.json`.
- Достаточно Devnet SOL для rent и комиссий создания двух mint-аккаунтов, пула и позиции. Получить тестовые SOL можно через Devnet faucet.

Можно выбрать другой файл ключа и RPC:

```bash
export SOLANA_KEYPAIR_PATH="$HOME/.config/solana/id.json"
# Необязательно: RPC с Devnet URL
export SOLANA_RPC_URL="https://api.devnet.solana.com"
```

Не добавляйте файл ключа, `.env` с секретами или seed phrase в git. Скрипты не сохраняют секретный ключ.

## Установка и проверка математики тиков

```bash
npm ci
npm run typecheck
npm test
```

## Создание Devnet объектов

Каждая команда без `--execute` только показывает план транзакции. Флаг `--execute` включает симуляцию, отправку и подтверждение транзакции. Перед отправкой проверяйте адрес кошелька, баланс и параметры.

```bash
npm run create-tokens
npm run create-tokens -- --execute

npm run create-pool
npm run create-pool -- --execute

npm run create-position
npm run create-position -- --execute

npm run check-pool
```

Порядок важен: сначала создаются `$BLOOM` и `$SOLBERRY` (по 1 000 000 токенов, 6 decimals), затем пул с начальной ценой 1 токен B на 1 токен A, затем позиция в диапазоне около ±5% от текущей цены. Выбирается Devnet CLMM config с tick spacing 60, если он доступен; иначе используется первый config, полученный из Devnet API. Тики и граничные цены рассчитываются по decimals обоих mint и spacing выбранного пула.

После каждой успешной стадии скрипт атомарно обновляет `deployments/devnet.json`. Создание можно продолжить после частично успешного запуска `create-tokens`; этапы пула и позиции защищены от случайного повторного создания по уже записанным метаданным. `check-pool` читает Devnet RPC и проверяет владельца пула, а при наличии позиции — владельцев и состояние NFT и personal position.

Подписи транзакций и ссылки Solana Explorer записываются или выводятся после подтверждения. До выполнения команд с `--execute` реальные mint, pool, NFT и подписи отсутствуют: preview не создает адреса и не сообщает об успешном развертывании.

## Проверенные адреса Devnet

Пул и позиция проверены скриптом `npm run check-pool` через Devnet RPC на слоте `527263949`.

Начальная цена была задана как `1 BLOOM за 1 SOLBERRY`; при проверке текущая цена составляла `1.000026637 BLOOM за SOLBERRY`. Диапазон позиции — тики `-540…540`, то есть примерно `0.947435…1.055482 BLOOM за SOLBERRY` при spacing `60`. Диапазон примерно на 5% вокруг начальной цены оставляет запас для небольших движений Devnet цены, а округление границ согласовано с шагом тиков CLMM.

- `$SOLBERRY` mint: [GxrHbPpz4S6nNXkfuM8DkZ24K28iJwRjtDoyoTXfvyRr](https://explorer.solana.com/address/GxrHbPpz4S6nNXkfuM8DkZ24K28iJwRjtDoyoTXfvyRr?cluster=devnet)
- `$BLOOM` mint: [Hswh4HpViqRdRjQWBYgqG8x9TCNPyhhJxmyqENTqDk3s](https://explorer.solana.com/address/Hswh4HpViqRdRjQWBYgqG8x9TCNPyhhJxmyqENTqDk3s?cluster=devnet)
- Raydium CLMM pool: [HFTHjhKLhgMK2Au8QM1DVyLGxMPbV1zsWH7FhFmtpReG](https://explorer.solana.com/address/HFTHjhKLhgMK2Au8QM1DVyLGxMPbV1zsWH7FhFmtpReG?cluster=devnet)
- Position NFT: [CgYNfyNQS4ppMnAF1TYErUWFdvSLr6ok44AaGsDKoKUW](https://explorer.solana.com/address/CgYNfyNQS4ppMnAF1TYErUWFdvSLr6ok44AaGsDKoKUW?cluster=devnet)
- Pool creation: [3M8zv7YrRESv7cRPUxaazYa4QkNNy8dNeGeRTqTfYZecqHePrAE3wTS5kG2FVZ8Mrvg41wYeVH9ogtxJyebtvupM](https://explorer.solana.com/tx/3M8zv7YrRESv7cRPUxaazYa4QkNNy8dNeGeRTqTfYZecqHePrAE3wTS5kG2FVZ8Mrvg41wYeVH9ogtxJyebtvupM?cluster=devnet)
- Position opening: [3R1mfbZ8zBphhJFw5FZ2GxmrgFzvFW6GsXBTEnZcb6hHgwG35DJLr5NwEr5rn4h9s5nTWUtbvcZaPud6jFBQWbt2](https://explorer.solana.com/tx/3R1mfbZ8zBphhJFw5FZ2GxmrgFzvFW6GsXBTEnZcb6hHgwG35DJLr5NwEr5rn4h9s5nTWUtbvcZaPud6jFBQWbt2?cluster=devnet)
