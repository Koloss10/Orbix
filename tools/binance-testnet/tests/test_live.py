"""Live checks against Binance. Run with: pytest -m live"""

import os

import pytest
from binance_client import FuturesTestnetClient, MarketClient

pytestmark = pytest.mark.live


def test_market_data_live():
    client = MarketClient()
    assert client.ping()
    candles = client.klines("BTCUSDT", "1h", limit=3)
    assert len(candles) == 3 and candles[0].high >= candles[0].low
    assert client.price("BTCUSDT") > 0
    book = client.depth("BTCUSDT", 5)
    assert book.bids[0].price < book.asks[0].price


def test_futures_testnet_public_live():
    client = FuturesTestnetClient()
    assert client.ping()
    assert client.mark_price("BTCUSDT") > 0


@pytest.mark.skipif(not os.environ.get("BINANCE_TESTNET_API_SECRET"), reason="no testnet keys in the environment")
def test_futures_testnet_account_live():
    assert isinstance(FuturesTestnetClient().balances(), list)
