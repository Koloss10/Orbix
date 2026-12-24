# Перевірка рахунку Binance Futures Testnet

Python-клієнт Binance (`binance_client/`, перенесено з Koloss10 `tools/binance-client`)
і команда `audit.py`: показує позиції й відкриті ордери тестнет-рахунку, групує ордери за
ботами Okavo (`ox<12 hex>-…`), стопи guard (`oxsl`), ручні лімітки (`okmn`) і знаходить
сиріт — ордери ботів, яких немає в списку, та позиції без жодного ордера Okavo.

Лише читання: команда не створює і не скасовує ордерів. Адреса — тільки
`testnet.binancefuture.com` (зашита в `FuturesTestnetClient`).

```sh
export BINANCE_TESTNET_API_KEY=...  BINANCE_TESTNET_API_SECRET=...   # ключ тестнету, не в коді й не в чаті
python3 audit.py --bots <id бота>,<id бота>
python3 audit.py --json
```

Тести (CI запускає їх разом із `npm test`):

```sh
python3 -m pytest tools/binance-testnet        # офлайн
python3 -m pytest tools/binance-testnet -m live  # справжній тестнет і data-api.binance.vision
```

Підпис запитів перевіряється тими самими векторами, що й `sign.js` сервера
(`tests/fixtures/binance-sign.json`), тож Python-клієнт і адаптер Okavo підписують однаково.
