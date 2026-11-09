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
