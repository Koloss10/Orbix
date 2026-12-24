"""Spot market data from Binance's public data host (no keys, read only)."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from .http import HttpClient
from .models import Kline, OrderBook

MARKET_DATA_URL = "https://data-api.binance.vision"
KLINE_LIMIT_MAX = 1000
DEPTH_LIMITS = (5, 10, 20, 50, 100, 500, 1000, 5000)


class MarketClient:
    """Spot prices, candles, order book and trades. The data host serves public endpoints only."""

    def __init__(self, http: HttpClient | None = None) -> None:
        self._http = http or HttpClient(MARKET_DATA_URL)

    def ping(self) -> bool:
        return self._http.public("GET", "/api/v3/ping") == {}

    def server_time(self) -> int:
        return int(self._http.public("GET", "/api/v3/time")["serverTime"])

    def exchange_info(self, symbol: str | None = None) -> dict[str, Any]:
        return self._http.public("GET", "/api/v3/exchangeInfo", {"symbol": symbol})

    def price(self, symbol: str) -> Decimal:
        return Decimal(self._http.public("GET", "/api/v3/ticker/price", {"symbol": symbol})["price"])

    def ticker_24h(self, symbol: str) -> dict[str, Any]:
        return self._http.public("GET", "/api/v3/ticker/24hr", {"symbol": symbol})

    def klines(
        self,
        symbol: str,
        interval: str,
        limit: int = 500,
        start_time: int | None = None,
        end_time: int | None = None,
    ) -> list[Kline]:
        if not 1 <= limit <= KLINE_LIMIT_MAX:
            raise ValueError(f"limit must be 1..{KLINE_LIMIT_MAX}")
        rows = self._http.public(
            "GET",
            "/api/v3/klines",
            {"symbol": symbol, "interval": interval, "limit": limit, "startTime": start_time, "endTime": end_time},
        )
        return [Kline.from_row(r) for r in rows]

    def depth(self, symbol: str, limit: int = 100) -> OrderBook:
        if limit not in DEPTH_LIMITS:
            raise ValueError(f"limit must be one of {DEPTH_LIMITS}")
        return OrderBook.from_json(self._http.public("GET", "/api/v3/depth", {"symbol": symbol, "limit": limit}))

    def recent_trades(self, symbol: str, limit: int = 500) -> list[dict[str, Any]]:
        return self._http.public("GET", "/api/v3/trades", {"symbol": symbol, "limit": limit})
