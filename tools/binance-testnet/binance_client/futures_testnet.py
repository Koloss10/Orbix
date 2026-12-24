"""USDⓈ-M futures on Binance Futures Testnet only. The base URL is fixed: this client never reaches a real account."""

from __future__ import annotations

import os
from decimal import Decimal
from typing import Any, Literal

from .http import HttpClient
from .models import Kline, OrderBook

TESTNET_URL = "https://testnet.binancefuture.com"
KEY_ENV = "BINANCE_TESTNET_API_KEY"
SECRET_ENV = "BINANCE_TESTNET_API_SECRET"

Side = Literal["BUY", "SELL"]
OrderType = Literal["LIMIT", "MARKET", "STOP", "STOP_MARKET", "TAKE_PROFIT", "TAKE_PROFIT_MARKET"]


class FuturesTestnetClient:
    """Market data, account and orders on the futures testnet."""

    def __init__(self, api_key: str | None = None, api_secret: str | None = None, http: HttpClient | None = None) -> None:
        if http is not None and http.base_url != TESTNET_URL:
            raise ValueError("FuturesTestnetClient only talks to Binance Futures Testnet")
        self._http = http or HttpClient(
            TESTNET_URL,
            api_key=api_key or os.environ.get(KEY_ENV),
            api_secret=api_secret or os.environ.get(SECRET_ENV),
        )

    # public
    def ping(self) -> bool:
        return self._http.public("GET", "/fapi/v1/ping") == {}

    def mark_price(self, symbol: str) -> Decimal:
        return Decimal(self._http.public("GET", "/fapi/v1/premiumIndex", {"symbol": symbol})["markPrice"])

    def klines(self, symbol: str, interval: str, limit: int = 500) -> list[Kline]:
        rows = self._http.public("GET", "/fapi/v1/klines", {"symbol": symbol, "interval": interval, "limit": limit})
        return [Kline.from_row(r) for r in rows]

    def depth(self, symbol: str, limit: int = 100) -> OrderBook:
        return OrderBook.from_json(self._http.public("GET", "/fapi/v1/depth", {"symbol": symbol, "limit": limit}))

    # signed
    def balances(self) -> list[dict[str, Any]]:
        return self._http.signed("GET", "/fapi/v2/balance")

    def positions(self, symbol: str | None = None) -> list[dict[str, Any]]:
        return self._http.signed("GET", "/fapi/v2/positionRisk", {"symbol": symbol})

    def set_leverage(self, symbol: str, leverage: int) -> dict[str, Any]:
        if not 1 <= leverage <= 125:
            raise ValueError("leverage must be 1..125")
        return self._http.signed("POST", "/fapi/v1/leverage", {"symbol": symbol, "leverage": leverage})

    def new_order(
        self,
        symbol: str,
        side: Side,
        order_type: OrderType,
        quantity: Decimal | str,
        price: Decimal | str | None = None,
        stop_price: Decimal | str | None = None,
        time_in_force: str | None = None,
        reduce_only: bool | None = None,
        client_order_id: str | None = None,
    ) -> dict[str, Any]:
        if order_type == "LIMIT" and price is None:
            raise ValueError("a LIMIT order needs a price")
        if order_type in ("STOP", "STOP_MARKET", "TAKE_PROFIT", "TAKE_PROFIT_MARKET") and stop_price is None:
            raise ValueError(f"a {order_type} order needs a stop_price")
        if order_type == "LIMIT" and time_in_force is None:
            time_in_force = "GTC"
        return self._http.signed(
            "POST",
            "/fapi/v1/order",
            {
                "symbol": symbol,
                "side": side,
                "type": order_type,
                "quantity": quantity,
                "price": price,
                "stopPrice": stop_price,
                "timeInForce": time_in_force,
                "reduceOnly": reduce_only,
                "newClientOrderId": client_order_id,
            },
        )

    def cancel_order(self, symbol: str, order_id: int | None = None, client_order_id: str | None = None) -> dict[str, Any]:
        if order_id is None and client_order_id is None:
            raise ValueError("give order_id or client_order_id")
        return self._http.signed(
            "DELETE", "/fapi/v1/order", {"symbol": symbol, "orderId": order_id, "origClientOrderId": client_order_id}
        )

    def open_orders(self, symbol: str | None = None) -> list[dict[str, Any]]:
        return self._http.signed("GET", "/fapi/v1/openOrders", {"symbol": symbol})
