from decimal import Decimal

import pytest
from binance_client import FuturesTestnetClient, HttpClient, MarketClient
from binance_client.futures_testnet import TESTNET_URL

from tests.conftest import FakeResponse, FakeSession

ROW = [1700000000000, "100.0", "110.5", "95.25", "105.0", "12.5", 1700003599999, "1300", 42, "6", "600", "0"]


def market(*responses):
    session = FakeSession(*responses)
    return MarketClient(HttpClient("https://data.test", session=session)), session


def futures(*responses, keys=True):
    session = FakeSession(*responses)
    http = HttpClient(TESTNET_URL, api_key="k" if keys else None, api_secret="s" if keys else None, session=session)
    return FuturesTestnetClient(http=http), session


def test_klines_are_typed():
    client, session = market(FakeResponse(200, [ROW]))
    (k,) = client.klines("BTCUSDT", "1h", limit=1)
    assert k.high == Decimal("110.5") and k.trades == 42 and k.close_time == 1700003599999
    assert session.calls[0]["params"] == {"symbol": "BTCUSDT", "interval": "1h", "limit": 1}


def test_klines_limit_checked():
    client, _ = market()
    with pytest.raises(ValueError):
        client.klines("BTCUSDT", "1h", limit=1001)


def test_depth_and_price():
    client, _ = market(
        FakeResponse(200, {"lastUpdateId": 7, "bids": [["99.5", "2"]], "asks": [["100.5", "1"]]}),
        FakeResponse(200, {"symbol": "BTCUSDT", "price": "100.01"}),
    )
    book = client.depth("BTCUSDT", 5)
    assert book.bids[0].price == Decimal("99.5") and book.asks[0].qty == Decimal(1)
    assert client.price("BTCUSDT") == Decimal("100.01")


def test_depth_limit_checked():
    client, _ = market()
    with pytest.raises(ValueError):
        client.depth("BTCUSDT", 7)


def test_futures_refuses_other_hosts():
    with pytest.raises(ValueError, match="Testnet"):
        FuturesTestnetClient(http=HttpClient("https://fapi.binance.com"))


def test_limit_order_defaults_to_gtc_and_is_signed():
    client, session = futures(FakeResponse(200, {"orderId": 1}))
    client.new_order("BTCUSDT", "BUY", "LIMIT", quantity="0.002", price="40000")
    call = session.calls[0]
    assert call["method"] == "POST" and call["url"] == f"{TESTNET_URL}/fapi/v1/order"
    assert call["params"]["timeInForce"] == "GTC" and "signature" in call["params"]
    assert "stopPrice" not in call["params"]


@pytest.mark.parametrize(
    "kwargs",
    [
        {"order_type": "LIMIT", "quantity": "1"},
        {"order_type": "STOP_MARKET", "quantity": "1"},
    ],
)
def test_order_validation(kwargs):
    client, session = futures()
    with pytest.raises(ValueError):
        client.new_order("BTCUSDT", "BUY", **kwargs)
    assert session.calls == []


def test_cancel_needs_an_id():
    client, _ = futures()
    with pytest.raises(ValueError):
        client.cancel_order("BTCUSDT")


def test_leverage_range():
    client, _ = futures()
    with pytest.raises(ValueError):
        client.set_leverage("BTCUSDT", 0)


def test_mark_price_is_public():
    client, session = futures(FakeResponse(200, {"markPrice": "41000.5"}), keys=False)
    assert client.mark_price("BTCUSDT") == Decimal("41000.5")
    assert session.calls[0]["headers"] == {}
