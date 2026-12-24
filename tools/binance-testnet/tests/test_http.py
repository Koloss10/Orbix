import pytest
import requests
from binance_client.http import BinanceAPIError, HttpClient, sign

from tests.conftest import FakeResponse, FakeSession


def test_sign_matches_binance_docs_example():
    # Example from Binance's API docs (SIGNED endpoint security)
    secret = "NhqPtmdSJYdKjVHjA7PZj4Mge3R5YNiP1e3UZjInClVN65XAbvqqM6A7H5fATj0j"
    query = "symbol=LTCBTC&side=BUY&type=LIMIT&timeInForce=GTC&quantity=1&price=0.1&recvWindow=5000&timestamp=1499827319559"
    assert sign(query, secret) == "c8db56825ae71d6d79447849e617115f4a920fa2acdcab2b053c4b2838bd6b71"


def test_signed_adds_key_header_timestamp_and_signature():
    session = FakeSession(FakeResponse(200, {"ok": True}))
    http = HttpClient("https://x.test", api_key="k", api_secret="s", session=session)
    http.signed("GET", "/p", {"symbol": "BTCUSDT", "skip": None})
    call = session.calls[0]
    assert call["headers"] == {"X-MBX-APIKEY": "k"}
    assert "skip" not in call["params"]
    assert {"timestamp", "recvWindow", "signature"} <= call["params"].keys()


def test_signed_without_keys_raises_before_sending():
    session = FakeSession()
    with pytest.raises(BinanceAPIError, match="api_key"):
        HttpClient("https://x.test", session=session).signed("GET", "/p")
    assert session.calls == []


def test_error_body_is_decoded():
    session = FakeSession(FakeResponse(400, {"code": -1121, "msg": "Invalid symbol."}))
    with pytest.raises(BinanceAPIError) as err:
        HttpClient("https://x.test", session=session).public("GET", "/p")
    assert (err.value.status, err.value.code, err.value.message) == (400, -1121, "Invalid symbol.")


def test_non_json_error_keeps_text():
    session = FakeSession(FakeResponse(451, ValueError("no json")))
    with pytest.raises(BinanceAPIError) as err:
        HttpClient("https://x.test", session=session).public("GET", "/p")
    assert err.value.status == 451 and err.value.code is None


def test_transport_error_is_wrapped():
    class Broken:
        def request(self, *a, **k):
            raise requests.ConnectionError("down")

    with pytest.raises(BinanceAPIError, match="transport"):
        HttpClient("https://x.test", session=Broken()).public("GET", "/p")


def test_booleans_are_lowercase():
    session = FakeSession(FakeResponse(200, {}))
    HttpClient("https://x.test", session=session).public("GET", "/p", {"reduceOnly": True})
    assert session.calls[0]["params"]["reduceOnly"] == "true"
