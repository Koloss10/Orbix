"""Typed records for the responses the clients return."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import Decimal


@dataclass(frozen=True)
class Kline:
    open_time: int
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: Decimal
    close_time: int
    trades: int

    @classmethod
    def from_row(cls, row: Sequence) -> Kline:
        return cls(
            open_time=int(row[0]),
            open=Decimal(row[1]),
            high=Decimal(row[2]),
            low=Decimal(row[3]),
            close=Decimal(row[4]),
            volume=Decimal(row[5]),
            close_time=int(row[6]),
            trades=int(row[8]),
        )


@dataclass(frozen=True)
class BookLevel:
    price: Decimal
    qty: Decimal


@dataclass(frozen=True)
class OrderBook:
    last_update_id: int
    bids: tuple[BookLevel, ...]
    asks: tuple[BookLevel, ...]

    @classmethod
    def from_json(cls, body: dict) -> OrderBook:
        def levels(rows: list) -> tuple[BookLevel, ...]:
            return tuple(BookLevel(Decimal(p), Decimal(q)) for p, q in rows)

        return cls(int(body["lastUpdateId"]), levels(body["bids"]), levels(body["asks"]))
