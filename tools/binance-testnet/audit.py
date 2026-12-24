#!/usr/bin/env python3
"""Перевірка рахунку Binance Futures Testnet так, як його бачить Okavo (лише читання).

Показує позиції й відкриті ордери, групує ордери за ботами (ідентифікатор
ox<12 hex id бота>-<t36>-<вид>), знаходить «сирітські» ордери й позиції.
Нічого не змінює на біржі: жодного створення чи скасування ордерів.

Використання:
  BINANCE_TESTNET_API_KEY=... BINANCE_TESTNET_API_SECRET=... python3 audit.py [--bots id1,id2] [--json]

--bots — id ботів Okavo, що мають працювати на цьому рахунку (повні UUID або 12 hex).
Без --bots ордери ботів лише групуються, сирітськими вважаються позиції без ордерів Okavo.
Код виходу: 0 — усе гаразд, 1 — знайдено сиріт, 2 — помилка запиту чи немає ключів.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections.abc import Iterable
from dataclasses import asdict, dataclass, field
from decimal import Decimal
from typing import Any

from binance_client import BinanceAPIError, FuturesTestnetClient

BOT_LINK = re.compile(r"^ox([0-9a-f]{12})-")
STOP_PREFIX = "oxsl"  # SC_PREFIX у _shared/exchanges.ts
MANUAL_PREFIX = "okmn"  # MN_PREFIX: ручні лімітки зі стакану


def bot_hex(bot_id: str) -> str:
    """Те саме, що botPrefix у _shared/exchanges.ts, без «ox»."""
    return bot_id.replace("-", "").lower()[:12]


def kind_of(link: str) -> tuple[str, str | None]:
    """Вид ордера за clientOrderId: ('bot', hex) | ('stop', None) | ('manual', None) | ('foreign', None)."""
    if link.startswith(STOP_PREFIX):
        return "stop", None
    if link.startswith(MANUAL_PREFIX):
        return "manual", None
    m = BOT_LINK.match(link)
    if m:
        return "bot", m.group(1)
    return "foreign", None


@dataclass(frozen=True)
class Report:
    positions: list[dict[str, Any]]
    by_bot: dict[str, list[dict[str, Any]]]
    stops: list[dict[str, Any]]
    manual: list[dict[str, Any]]
    foreign: list[dict[str, Any]]
    unknown_bot_orders: list[dict[str, Any]] = field(default_factory=list)
    bare_positions: list[str] = field(default_factory=list)

    @property
    def problems(self) -> bool:
        return bool(self.unknown_bot_orders or self.bare_positions)


def _order_row(o: dict[str, Any]) -> dict[str, Any]:
    return {
        "symbol": o["symbol"],
        "side": o["side"],
        "type": o["type"],
        "price": o.get("price"),
        "stopPrice": o.get("stopPrice"),
        "qty": o.get("origQty"),
        "reduceOnly": o.get("reduceOnly"),
        "link": o.get("clientOrderId", ""),
    }


def build_report(positions: Iterable[dict], orders: Iterable[dict], known: set[str] | None = None) -> Report:
    """Чиста функція: розкладає сирі відповіді positionRisk і openOrders."""
    open_pos = [
        {"symbol": p["symbol"], "amt": p["positionAmt"], "entry": p["entryPrice"], "mark": p.get("markPrice"), "pnl": p.get("unRealizedProfit")}
        for p in positions
        if Decimal(p["positionAmt"]) != 0
    ]
    by_bot: dict[str, list[dict]] = {}
    stops, manual, foreign, unknown = [], [], [], []
    for o in orders:
        row = _order_row(o)
        kind, hx = kind_of(row["link"])
        if kind == "bot":
            by_bot.setdefault(hx, []).append(row)
            if known is not None and hx not in known:
                unknown.append(row)
        else:
            {"stop": stops, "manual": manual, "foreign": foreign}[kind].append(row)
    okavo_symbols = {r["symbol"] for rows in by_bot.values() for r in rows} | {r["symbol"] for r in stops}
    bare = sorted(p["symbol"] for p in open_pos if p["symbol"] not in okavo_symbols)
    return Report(open_pos, by_bot, stops, manual, foreign, unknown, bare)


def render(r: Report) -> str:
    out = [f"Позиції: {len(r.positions)}"]
    out += [f"  {p['symbol']}: {p['amt']} за {p['entry']}, PnL {p['pnl']}" for p in r.positions]
    out.append(f"Ордери ботів Okavo: {sum(len(v) for v in r.by_bot.values())} у {len(r.by_bot)} ботів")
    for hx, rows in sorted(r.by_bot.items()):
        syms = ", ".join(sorted({x['symbol'] for x in rows}))
        out.append(f"  бот {hx}: {len(rows)} ({syms})")
    out.append(f"Стопи guard (oxsl): {len(r.stops)}; ручні лімітки (okmn): {len(r.manual)}; не з Okavo: {len(r.foreign)}")
    if r.unknown_bot_orders:
        out.append(f"! Ордери ботів, яких немає в --bots: {len(r.unknown_bot_orders)}")
        out += [f"  {x['symbol']} {x['side']} {x['type']} {x['link']}" for x in r.unknown_bot_orders]
    if r.bare_positions:
        out.append("! Позиції без жодного ордера Okavo: " + ", ".join(r.bare_positions))
    if not r.problems:
        out.append("Сиріт не знайдено.")
    return "\n".join(out)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--bots", help="id ботів через кому")
    ap.add_argument("--json", action="store_true", help="вивести звіт як JSON")
    a = ap.parse_args(argv)
    known = {bot_hex(b) for b in a.bots.split(",") if b.strip()} if a.bots else None
    client = FuturesTestnetClient()
    try:
        report = build_report(client.positions(), client.open_orders(), known)
    except BinanceAPIError as e:
        print(f"Помилка запиту до тестнету: {e}", file=sys.stderr)
        return 2
    print(json.dumps(asdict(report) | {"problems": report.problems}, ensure_ascii=False, indent=2) if a.json else render(report))
    return 1 if report.problems else 0


if __name__ == "__main__":
    sys.exit(main())
