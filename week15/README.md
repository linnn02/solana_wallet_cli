# Week 15: Demo Day · РК2

Методичка требует публичную презентацию продукта на 5–7 минут с живой демонстрацией и вопросами жюри. Этот файл — чек-лист подготовки; отмечайте пункты только после фактического выполнения.

## Сценарий выступления

| Время | Блок | Что показать или объяснить |
|---|---|---|
| ≈1 мин | Проблема | Для кого продукт и какую задачу он решает. |
| ≈1 мин | Решение | Как работает продукт в двух-трёх предложениях и почему здесь нужен блокчейн. |
| 3 мин | Live demo | Vault: подключить кошелёк → внести → обмен → открыть позицию → собрать комиссии → закрыть → вывести. Для собственного MVP показать главный сценарий от начала до конца. |
| ≈1 мин | Как устроено | Схема аккаунтов и транзакция в Solana Explorer. |
| ≈30 сек | Что дальше | Что команда добавила бы, будь у неё ещё месяц. |

## Подготовка

- [ ] Полностью прогнать демо не менее двух раз накануне защиты.
- [ ] Заранее пополнить демо-кошелёк тестовыми SOL и токенами.
- [ ] Записать видео демо как запасной вариант на случай проблем с сетью.
- [ ] Распределить роли: кто рассказывает, кто показывает.
- [ ] Проверить, что Devnet-адреса и ссылки Explorer в README открываются.
- [ ] Проверить, что демонстрация использует реальные подтверждённые транзакции, а не локальные заглушки.

## Уже подтверждено в Devnet

На 28 ноября 2026 года проверены создание токенов, Raydium CLMM-пула и NFT-позиции недели 11. Это ещё не подтверждает полный сценарий vault из демо.

- Пул: [HFTHjhKLhgMK2Au8QM1DVyLGxMPbV1zsWH7FhFmtpReG](https://explorer.solana.com/address/HFTHjhKLhgMK2Au8QM1DVyLGxMPbV1zsWH7FhFmtpReG?cluster=devnet).
- Создание пула: [транзакция в Explorer](https://explorer.solana.com/tx/3M8zv7YrRESv7cRPUxaazYa4QkNNy8dNeGeRTqTfYZecqHePrAE3wTS5kG2FVZ8Mrvg41wYeVH9ogtxJyebtvupM?cluster=devnet).
- NFT позиции: [CgYNfyNQS4ppMnAF1TYErUWFdvSLr6ok44AaGsDKoKUW](https://explorer.solana.com/address/CgYNfyNQS4ppMnAF1TYErUWFdvSLr6ok44AaGsDKoKUW?cluster=devnet); [транзакция открытия](https://explorer.solana.com/tx/3R1mfbZ8zBphhJFw5FZ2GxmrgFzvFW6GsXBTEnZcb6hHgwG35DJLr5NwEr5rn4h9s5nTWUtbvcZaPud6jFBQWbt2?cluster=devnet).
- Адреса и подписи: [week11/deployments/devnet.json](../week11/deployments/devnet.json).

Перед защитой отдельно разверните программу vault и проверьте весь пользовательский сценарий. Не отмечайте пункты выше выполненными до фактической репетиции.

## Возможные вопросы жюри

## Текущая проверка Liquidity Vault в Devnet

- Программа: [7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE](https://explorer.solana.com/address/7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE?cluster=devnet).
- GardenState PDA: [632bzDnRtHEfU8eaeVQo9vp942eCr1K3TPTjTJ9dDy4E](https://explorer.solana.com/address/632bzDnRtHEfU8eaeVQo9vp942eCr1K3TPTjTJ9dDy4E?cluster=devnet).
- Подтверждены: [деплой](https://explorer.solana.com/tx/5tW7bUYn3ShV5cHRnRW93UauqQsnBKDtFkLh5QCo7vropgtciZtrjV1XxN5rort94hWtJJV9Bh5nZYKduhnRfu1j?cluster=devnet), [инициализация Vault](https://explorer.solana.com/tx/5Zs9mKNDtrpx4KUBQxcbEYhX6CcotsLUZiqDkfd4FisS64bBhoxrsTHStc16ZKqWi3Py3BJtpe47Ne7JAtCoiwJv?cluster=devnet), [депозит 100 BLOOM](https://explorer.solana.com/tx/3vda548N7zBoiDS5EU9ivpxaSKKbsn5nZ4KZ44wpFgbbKvbsAcYcJE8DWAjfcA1375MbmFemt68d3zEjTkHA8fQH?cluster=devnet), [обмен 10 BLOOM](https://explorer.solana.com/tx/9FeS9NziD5m5VLMHpkV6UbgBXvbXC5fTJHXYUd4wtoxSC2UbFPYsXNhmhk9ypeaqLaSdXGroFiHAcwUWSRjXASC?cluster=devnet), [открытие позиции Vault](https://explorer.solana.com/tx/4DqqaM6k6ZfRapqca1M2utrNj22E8tVieYfJvUQXLzFoeUGRyiJSBJaRCTBGWEaMYAje2Fnsf5uhtxdDGEH9xcUj?cluster=devnet), [сбор комиссий](https://explorer.solana.com/tx/4ehcedBTmHTmGRQ95tMd5PtPweRtuGUvaeMLp8pYtHR3GyAUK31eePAabKAmZbizWLoUM5jxXkSQwg2LgKoBZctn?cluster=devnet), [закрытие позиции](https://explorer.solana.com/tx/39YGaHHdybbs7f8LD3m18QBnL9s8X4WWVPEBvysVVhzwSYn5zbfLCmff8Do3pSn8tCanHqb1xwAksRAsocMZp2L2?cluster=devnet), [обратный обмен SOLBERRY](https://explorer.solana.com/tx/2G4eLkgvonnHcK7LBfTrcGmMNrpRjvDhRDN89FyQFDh4K7LVNpr9JkwNzbNXhfENbvTodJ2jQoL2YXY8C24dsFnn?cluster=devnet).
- Обмены и позиция выполнены через программу Vault; диапазон позиции: тики −540…540. Текущий сценарий ещё не полный: вывод долей не подтверждён, отказ транзакции из-за slippage не записан, swap для генерации комиссий с другого кошелька не проводился.
- Депозит выдал 99 SHARES из 100 BLOOM. Вывод требует сначала вернуть SOLBERRY в BLOOM; лимит swap — не более половины доступного баланса за одну операцию.

- Почему share-токенов выдаётся меньше, чем внесено токенов?
- Кто может распоряжаться средствами в vault?
- Зачем при обмене задаётся минимум?
- На чём vault зарабатывает?

## После РК2

На неделе 16 каждый участник отдельно объясняет свою часть работы и отвечает на вопросы. Оцениваются работа продукта, понимание студентом сделанного и личный вклад.
# Week 15: Demo Day · РК2

Методичка требует публичную презентацию продукта на 5–7 минут с живой демонстрацией и вопросами жюри. Этот файл — чек-лист подготовки; отмечайте пункты только после фактического выполнения.

## Сценарий выступления

| Время | Блок | Что показать или объяснить |
|---|---|---|
| ≈1 мин | Проблема | Для кого продукт и какую задачу он решает. |
| ≈1 мин | Решение | Как работает продукт в двух-трёх предложениях и почему здесь нужен блокчейн. |
| 3 мин | Live demo | Vault: подключить кошелёк → внести → обмен → открыть позицию → собрать комиссии → закрыть → вывести. Для собственного MVP показать главный сценарий от начала до конца. |
| ≈1 мин | Как устроено | Схема аккаунтов и транзакция в Solana Explorer. |
| ≈30 сек | Что дальше | Что команда добавила бы, будь у неё ещё месяц. |

## Подготовка

- [ ] Полностью прогнать демо не менее двух раз накануне защиты.
- [ ] Заранее пополнить демо-кошелёк тестовыми SOL и токенами.
- [ ] Записать видео демо как запасной вариант на случай проблем с сетью.
- [ ] Распределить роли: кто рассказывает, кто показывает.
- [ ] Проверить, что Devnet-адреса и ссылки Explorer в README открываются.
- [ ] Проверить, что демонстрация использует реальные подтверждённые транзакции, а не локальные заглушки.

## Возможные вопросы жюри

- Почему share-токенов выдаётся меньше, чем внесено токенов?
- Кто может распоряжаться средствами в vault?
- Зачем при обмене задаётся минимум?
- На чём vault зарабатывает?

## После РК2

На неделе 16 каждый участник отдельно объясняет свою часть работы и отвечает на вопросы. Оцениваются работа продукта, понимание студентом сделанного и личный вклад.
