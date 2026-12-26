"""Druhá a třetí barva segmentu WLED a délky segmentů pro kartu LED pásek.

Světla integrace WLED umí jen první barvu. Knihovna, kterou integrace používá, umí všechny tři, proto Vi pošle
změnu přes její už přihlášené spojení. Karta posílá jen entitu světla segmentu; zařízení a číslo segmentu si Vi
najde v registru, takže se nedá ovládat nic jiného. Bez integrace WLED nic nedělá.
"""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

WLED = "wled"


def find_segment(hass: HomeAssistant, entity_id: str) -> tuple[Any, int, Any] | None:
    """Koordinátor WLED, číslo segmentu a jeho stav pro světlo segmentu; None = není to segment WLED."""
    ent = er.async_get(hass).async_get(entity_id)
    if ent is None or ent.platform != WLED or not entity_id.startswith("light."):
        return None
    # Světlo segmentu má unique_id „<mac>_<číslo>“, hlavní světlo jen „<mac>“.
    number = str(ent.unique_id).rpartition("_")[2] if "_" in str(ent.unique_id) else ""
    if not number.isdigit():
        return None
    for entry in hass.config_entries.async_loaded_entries(WLED):
        if entry.entry_id != ent.config_entry_id:
            continue
        coordinator = getattr(entry, "runtime_data", None)
        segments = getattr(getattr(getattr(coordinator, "data", None), "state", None), "segments", None)
        segment = segments.get(int(number)) if isinstance(segments, dict) else None
        if segment is not None:
            return coordinator, int(number), segment
    return None


def _colors(segment: Any) -> list[list[int]]:
    """Barvy segmentu jako RGB, bez bílého kanálu."""
    color = getattr(segment, "color", None)
    out = []
    for name in ("primary", "secondary", "tertiary"):
        value = getattr(color, name, None)
        if value is None:
            break
        out.append([int(x) for x in value[:3]])
    return out


def info(hass: HomeAssistant, entity_ids: list[str]) -> dict[str, dict[str, Any]]:
    """Začátek, konec a barvy segmentů; světla, která nejsou segment WLED, vynechá."""
    out: dict[str, dict[str, Any]] = {}
    for entity_id in entity_ids:
        if (found := find_segment(hass, entity_id)) is None:
            continue
        segment = found[2]
        start = int(getattr(segment, "start", 0) or 0)
        stop = int(getattr(segment, "stop", 0) or 0)
        out[entity_id] = {"start": start, "stop": max(stop, start + 1), "colors": _colors(segment)}
    return out


def _with_white(rgb: list[int], color: Any, name: str) -> tuple[int, ...]:
    """Pásek RGBW má u barvy čtvrtou složku; zůstane, jaká byla (nová barva ji má nulovou)."""
    if len(getattr(color, "primary", None) or ()) < 4:
        return tuple(rgb)
    old = getattr(color, name, None) or ()
    return (*rgb, int(old[3]) if len(old) > 3 else 0)


async def set_colors(hass: HomeAssistant, entity_ids: list[str], colors: list[list[int] | None]) -> int:
    """Nastaví zadané barvy (None = beze změny) všem segmentům; vrací počet změněných segmentů."""
    done = 0
    for entity_id in entity_ids:
        if (found := find_segment(hass, entity_id)) is None:
            continue
        coordinator, number, segment = found
        old = getattr(segment, "color", None)
        change = {
            f"color_{name}": _with_white(rgb, old, name)
            for name, rgb in zip(("primary", "secondary", "tertiary"), colors, strict=False)
            if rgb is not None
        }
        if change:
            await coordinator.wled.segment(segment_id=number, **change)
            done += 1
    return done
