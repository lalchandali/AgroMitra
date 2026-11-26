"""Small, cached connector for the public DAM homepage price ticker."""

from datetime import datetime, timedelta
from html import unescape
from html.parser import HTMLParser
import re
from threading import Lock
from typing import Optional

import requests


DAM_TICKER_URL = "https://market.dam.gov.bd/?L=E"
REFRESH_SECONDS = 300
MAX_STALE_SECONDS = 24 * 60 * 60
REQUEST_TIMEOUT_SECONDS = 10

_NUMBER = r"(?P<{name}>\d[\d,]*(?:\.\d+)?)"
_TICKER_PATTERN = re.compile(
    rf"^(?P<commodity>.+?)\s*[:：]\s*{_NUMBER.format(name='low')}\s*[-–]\s*"
    rf"{_NUMBER.format(name='high')}(?:\s*[▲▼↑↓]?\s*"
    rf"(?P<change>-?\d+(?:\.\d+)?)\s*%)?\s*$"
)
_BENGALI_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")


class _AnchorTextParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.anchor_texts = []
        self._current_anchor: Optional[list[str]] = None

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a" and self._current_anchor is None:
            self._current_anchor = []

    def handle_data(self, data):
        if self._current_anchor is not None:
            self._current_anchor.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._current_anchor is not None:
            text = " ".join(self._current_anchor)
            self.anchor_texts.append(" ".join(text.split()))
            self._current_anchor = None


def parse_dam_ticker(html: str) -> list[dict]:
    """Extract commodity ranges from ticker links without inferring units."""
    parser = _AnchorTextParser()
    parser.feed(html)

    items = []
    seen = set()
    for text in parser.anchor_texts:
        normalized = unescape(text).translate(_BENGALI_DIGITS)
        normalized = " ".join(normalized.split())
        match = _TICKER_PATTERN.match(normalized)
        if not match:
            continue

        name = match.group("commodity").strip()
        if name.casefold() in seen:
            continue
        seen.add(name.casefold())
        change = match.group("change")
        items.append({
            "commodity": name,
            "min_price": float(match.group("low").replace(",", "")),
            "max_price": float(match.group("high").replace(",", "")),
            "change_pct": float(change) if change is not None else None,
        })
    return items


_cache_lock = Lock()
_cache: Optional[dict] = None


def get_live_dam_feed() -> dict:
    """Fetch the official ticker, refreshing at most once every five minutes."""
    global _cache
    now = datetime.now().astimezone()

    with _cache_lock:
        if _cache is not None:
            cached_at = datetime.fromisoformat(_cache["fetched_at"])
            age = (now - cached_at).total_seconds()
            if age < REFRESH_SECONDS:
                return {**_cache, "stale": False, "last_error": None}

        try:
            response = requests.get(
                DAM_TICKER_URL,
                headers={"User-Agent": "AgroMitra/1.0 (public market data display)"},
                timeout=REQUEST_TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            items = parse_dam_ticker(response.text)
            if not items:
                raise ValueError("DAM ticker response contained no recognized price ranges")

            _cache = {
                "source": "Bangladesh Department of Agricultural Marketing (DAM)",
                "source_url": DAM_TICKER_URL,
                "scope_note": (
                    "Official homepage ticker. DAM does not show the market, price type, "
                    "or unit in this ticker; values are display-only."
                ),
                "fetched_at": now.isoformat(),
                "refresh_interval_seconds": REFRESH_SECONDS,
                "items": items,
            }
            return {**_cache, "stale": False, "last_error": None}
        except (requests.RequestException, ValueError) as exc:
            if _cache is not None:
                cached_at = datetime.fromisoformat(_cache["fetched_at"])
                if (now - cached_at) <= timedelta(seconds=MAX_STALE_SECONDS):
                    return {**_cache, "stale": True, "last_error": str(exc)}
            raise
