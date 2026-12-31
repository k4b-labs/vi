"""Druhá a třetí barva segmentu WLED a délky segmentů pro kartu LED pásek.

Světla integrace WLED umí jen první barvu. Vi se proto ptá pásku samo, přes jeho veřejné rozhraní /json/state (WLED nemá
heslo). Karta posílá jen entitu světla segmentu; adresu pásku si Vi najde v registru zařízení (odkaz „Navštívit“) a číslo
segmentu v registru entit, takže se nedá ovládat nic jiného. Bez světel WLED nic nedělá.
"""

from __future__ import annotations

import asyncio
import time
from typing import Any

from aiohttp import ClientError, ClientTimeout
from yarl import URL

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession

WLED = "wled"
TIMEOUT = ClientTimeout(total=5)
# Víc karet se po změně světla ptá najednou; pásku stačí jeden dotaz po každé změně.
KEEP_S = 5.0
DATA_STRIP = "vi_strip"


class StripError(Exception):
    """Pásek neodpověděl."""


class _Device:
    def __init__(self) -> None:
        self.lock = asyncio.Lock()
        self.asked = 0.0
        self.segments: dict[int, dict[str, Any]] = {}


def find_segment(hass: HomeAssistant, entity_id: str) -> tuple[str, int] | None:
    """Adresa pásku a číslo segmentu pro světlo segmentu; None = není to segment WLED."""
    ent = er.async_get(hass).async_get(entity_id)
    if ent is None or ent.platform != WLED or not entity_id.startswith("light."):
        return None
    # Světlo segmentu má unique_id „<mac>_<číslo>“, hlavní světlo jen „<mac>“.
    number = str(ent.unique_id).rpartition("_")[2] if "_" in str(ent.unique_id) else ""
    device = dr.async_get(hass).async_get(ent.device_id) if ent.device_id else None
    url = str(getattr(device, "configuration_url", None) or "")
    if not number.isdigit() or not url.startswith(("http://", "https://")):
        return None
    return str(URL(url).with_path("/json/state").with_query(None)), int(number)


async def _ask(hass: HomeAssistant, url: str, body: dict[str, Any] | None = None) -> Any:
    session = async_get_clientsession(hass)
    try:
        async with session.request("POST" if body else "GET", url, json=body, timeout=TIMEOUT, allow_redirects=False) as res:
            if res.status != 200:
                raise StripError
            return await res.json(content_type=None)
    except (ClientError, TimeoutError, ValueError) as err:
        raise StripError from err


async def _segments(hass: HomeAssistant, url: str, changed: float | None = None) -> dict[int, dict[str, Any]]:
    """Segmenty pásku podle čísla; `changed` = kdy se naposledy změnilo jeho světlo (None = vždy číst znovu)."""
    device = hass.data.setdefault(DATA_STRIP, {}).setdefault(url, _Device())
    async with device.lock:
        now = time.time()
        if changed is None or changed >= device.asked or now - device.asked > KEEP_S:
            state = await _ask(hass, url)
            found = state.get("seg") if isinstance(state, dict) else None
            device.segments = {s["id"]: s for s in found or [] if isinstance(s, dict) and isinstance(s.get("id"), int)}
            device.asked = now
        return device.segments


def _raw_colors(segment: dict[str, Any]) -> list[list[int]]:
    """Barvy segmentu, jak je pásek posílá (RGB, nebo RGBW)."""
    return [[int(x) for x in c] for c in segment.get("col") or [] if isinstance(c, list) and len(c) >= 3][:3]


async def info(hass: HomeAssistant, entity_ids: list[str]) -> dict[str, dict[str, Any]]:
    """Začátek, konec a barvy segmentů; světla, která nejsou segment WLED, a pásky mimo síť vynechá."""
    wanted = {e: found for e in entity_ids if (found := find_segment(hass, e)) is not None}
    changed: dict[str, float] = {}
    for entity_id, (url, _) in wanted.items():
        state = hass.states.get(entity_id)
        changed[url] = max(changed.get(url, 0.0), state.last_updated.timestamp() if state is not None else 0.0)
    got = await asyncio.gather(*(_segments(hass, u, at) for u, at in changed.items()), return_exceptions=True)
    known = {u: s for u, s in zip(changed, got, strict=True) if isinstance(s, dict)}
    out: dict[str, dict[str, Any]] = {}
    for entity_id, (url, number) in wanted.items():
        if (segment := known.get(url, {}).get(number)) is None:
            continue
        start, stop = int(segment.get("start") or 0), int(segment.get("stop") or 0)
        out[entity_id] = {"start": start, "stop": max(stop, start + 1), "colors": [c[:3] for c in _raw_colors(segment)]}
    return out


def merged(old: list[list[int]], colors: list[list[int] | None]) -> list[list[int]]:
    """Všechny tři barvy pro pásek: zadané nové (None = beze změny). Bílá složka pásku RGBW zůstane, jaká byla."""
    size = 4 if old and len(old[0]) > 3 else 3
    out = []
    for i in range(3):
        was = [*(old[i] if i < len(old) else []), 0, 0, 0, 0][:size]
        new = colors[i] if i < len(colors) else None
        out.append(was if new is None else [*new, *was[3:]])
    return out


async def set_colors(hass: HomeAssistant, entity_ids: list[str], colors: list[list[int] | None]) -> int:
    """Nastaví zadané barvy (None = beze změny) všem segmentům; vrací počet změněných segmentů."""
    if not any(c is not None for c in colors):
        return 0
    strips: dict[str, set[int]] = {}
    for entity_id in entity_ids:
        if (found := find_segment(hass, entity_id)) is not None:
            strips.setdefault(found[0], set()).add(found[1])
    done = 0
    for url, numbers in strips.items():
        segments = await _segments(hass, url)
        change = [{"id": n, "col": merged(_raw_colors(segments[n]), colors)} for n in sorted(numbers) if n in segments]
        if change:
            await _ask(hass, url, {"seg": change})
            hass.data[DATA_STRIP][url].asked = 0.0
            done += len(change)
    return done
