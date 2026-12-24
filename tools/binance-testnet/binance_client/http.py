"""Shared HTTP layer: one session, timeouts, Binance error decoding, HMAC signing."""

from __future__ import annotations

import hashlib
import hmac
import logging
import time
from collections.abc import Mapping
from typing import Any
from urllib.parse import urlencode

import requests

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_S = 10.0
DEFAULT_RECV_WINDOW_MS = 5000


class BinanceAPIError(Exception):
    """A request Binance answered with an error, or a transport failure."""

    def __init__(self, status: int | None, code: int | None, message: str) -> None:
        super().__init__(f"Binance error (HTTP {status}, code {code}): {message}")
        self.status = status
        self.code = code
        self.message = message


def sign(query: str, secret: str) -> str:
    """HMAC-SHA256 of the query string, hex encoded, as Binance's signed endpoints expect."""
    return hmac.new(secret.encode(), query.encode(), hashlib.sha256).hexdigest()


def _clean(params: Mapping[str, Any] | None) -> dict[str, Any]:
    """Drop unset values and render booleans the way Binance reads them."""
    out: dict[str, Any] = {}
    for key, value in (params or {}).items():
        if value is None:
            continue
        out[key] = str(value).lower() if isinstance(value, bool) else value
    return out


class HttpClient:
    """Sends public and signed requests to one Binance base URL."""

    def __init__(
        self,
        base_url: str,
        api_key: str | None = None,
        api_secret: str | None = None,
        session: requests.Session | None = None,
        timeout: float = DEFAULT_TIMEOUT_S,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self._api_key = api_key
        self._api_secret = api_secret
        self._session = session or requests.Session()
        self._timeout = timeout

    def public(self, method: str, path: str, params: Mapping[str, Any] | None = None) -> Any:
        return self._send(method, path, _clean(params), headers={})

    def signed(self, method: str, path: str, params: Mapping[str, Any] | None = None) -> Any:
        if not self._api_key or not self._api_secret:
            raise BinanceAPIError(None, None, "signed endpoint needs api_key and api_secret")
        query = _clean(params)
        query.setdefault("recvWindow", DEFAULT_RECV_WINDOW_MS)
        query["timestamp"] = int(time.time() * 1000)
        encoded = urlencode(query)
        query["signature"] = sign(encoded, self._api_secret)
        return self._send(method, path, query, headers={"X-MBX-APIKEY": self._api_key})

    def _send(self, method: str, path: str, params: dict[str, Any], headers: dict[str, str]) -> Any:
        url = f"{self.base_url}{path}"
        try:
            # Binance accepts the parameters in the query string for every method.
            response = self._session.request(method, url, params=params, headers=headers, timeout=self._timeout)
        except requests.RequestException as exc:
            logger.error("Request to %s %s failed: %s", method, path, exc)
            raise BinanceAPIError(None, None, f"transport error: {exc}") from exc
        if response.status_code >= 400:
            code, message = None, response.text[:300]
            try:
                body = response.json()
                code, message = body.get("code"), body.get("msg", message)
            except ValueError:
                pass
            logger.error("Binance %s %s -> HTTP %s code %s", method, path, response.status_code, code)
            raise BinanceAPIError(response.status_code, code, message)
        return response.json()
