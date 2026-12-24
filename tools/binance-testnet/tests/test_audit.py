import json
import pathlib

import audit
import pytest
from binance_client.http import sign

FIXTURE = pathlib.Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "binance-sign.json"
BOT = "0123456789ab-cdef-0123-4567-89abcdef0123"
HX = "0123456789ab"


def order(symbol, link, side="BUY", type_="LIMIT"):
    return {"symbol": symbol, "side": side, "type": type_, "price": "1", "origQty": "1", "clientOrderId": link}


def pos(symbol, amt):
    return {"symbol": symbol, "positionAmt": amt, "entryPrice": "100", "markPrice": "101", "unRealizedProfit": "1"}


@pytest.mark.parametrize("vector", json.loads(FIXTURE.read_text())["vectors"])
def test_signature_matches_okavo_sign_js_vectors(vector):
    assert sign(vector["query"], vector["secret"]) == vector["signature"]


def test_bot_hex_matches_bot_prefix():
    assert audit.bot_hex(BOT) == HX
    assert audit.bot_hex(BOT.upper()) == HX


@pytest.mark.parametrize(
    "link, expected",
    [
        (f"ox{HX}-lz3k1a-dca2", ("bot", HX)),
        ("oxsl-btc-1", ("stop", None)),
        ("okmn-1", ("manual", None)),
        ("web_abc", ("foreign", None)),
        ("ox12-short", ("foreign", None)),
    ],
)
def test_kind_of(link, expected):
    assert audit.kind_of(link) == expected


def test_groups_orders_and_finds_orphans():
    other = "fedcba987654"
    r = audit.build_report(
        [pos("BTCUSDT", "0.002"), pos("ETHUSDT", "-0.1"), pos("SOLUSDT", "0")],
        [order("BTCUSDT", f"ox{HX}-a-1"), order("BTCUSDT", f"ox{other}-a-1"), order("XRPUSDT", "okmn-1")],
        known={HX},
    )
    assert set(r.by_bot) == {HX, other}
    assert [o["link"] for o in r.unknown_bot_orders] == [f"ox{other}-a-1"]
    assert r.bare_positions == ["ETHUSDT"]  # SOLUSDT has zero amount
    assert len(r.manual) == 1 and r.problems


def test_stop_order_covers_position_and_no_known_list_means_no_unknown():
    r = audit.build_report([pos("BTCUSDT", "0.002")], [order("BTCUSDT", "oxsl-1", side="SELL", type_="STOP_MARKET")])
    assert not r.problems and len(r.stops) == 1
    assert "Сиріт не знайдено" in audit.render(r)


class FakeClient:
    def __init__(self, positions=None, orders=None, error=None):
        self._p, self._o, self._e = positions or [], orders or [], error

    def positions(self):
        if self._e:
            raise self._e
        return self._p

    def open_orders(self):
        return self._o


def test_main_exit_codes(monkeypatch, capsys):
    monkeypatch.setattr(audit, "FuturesTestnetClient", lambda: FakeClient([pos("ETHUSDT", "1")]))
    assert audit.main([]) == 1
    assert "ETHUSDT" in capsys.readouterr().out

    monkeypatch.setattr(audit, "FuturesTestnetClient", lambda: FakeClient())
    assert audit.main(["--json", "--bots", BOT]) == 0
    assert json.loads(capsys.readouterr().out)["problems"] is False

    monkeypatch.setattr(audit, "FuturesTestnetClient", lambda: FakeClient(error=audit.BinanceAPIError(401, -2015, "bad key")))
    assert audit.main([]) == 2
