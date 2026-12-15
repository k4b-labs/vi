"""Zápisníky karet Vi (kniha tankování karty Auto, servisní kniha Bazénu a Topení) v .storage/vi.logs: {klíč: [záznamy]}."""

from __future__ import annotations

import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import DOMAIN

KEY_RE = re.compile(r"^[a-z0-9_.]{1,120}$")
MAX_ENTRIES = 1000
FIELDS = {"id": str, "date": str, "litres": (int, float), "price": (int, float), "odometer": (int, float), "task": str, "note": str, "cost": (int, float)}
DATA_LOG = f"{DOMAIN}_logs"


def _store(hass: HomeAssistant) -> Store:
    if DATA_LOG not in hass.data:
        hass.data[DATA_LOG] = Store(hass, 1, f"{DOMAIN}.logs")
    return hass.data[DATA_LOG]


def clean(entries: list[Any]) -> list[dict[str, Any]]:
    """Jen známá pole správného typu; texty zkrácené."""
    out = []
    for item in entries[:MAX_ENTRIES]:
        if not isinstance(item, dict):
            continue
        row = {k: item[k] for k, kind in FIELDS.items() if isinstance(item.get(k), kind) and not isinstance(item.get(k), bool)}
        if "id" in row and "date" in row and ("litres" in row or "task" in row):
            row["id"] = row["id"][:40]
            row["date"] = row["date"][:10]
            for text in ("task", "note"):
                if text in row:
                    row[text] = row[text][:200]
            out.append(row)
    return out


async def load(hass: HomeAssistant, key: str) -> list[dict[str, Any]]:
    data = await _store(hass).async_load() or {}
    return data.get(key, [])


async def save(hass: HomeAssistant, key: str, entries: list[Any]) -> None:
    store = _store(hass)
    data = await store.async_load() or {}
    data[key] = clean(entries)
    await store.async_save(data)
