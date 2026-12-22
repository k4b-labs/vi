"""Události UniFi Protect pro časovou osu kamery (komenty O111–O113).

Média HA posílají události dne od nejstarší a jen do limitu, takže večer chybí. Vi čte přes přihlášení
integrace UniFi Protect sama: od nejnovější do minulosti, po stránkách, dokud nemá celý den.
Zátěž: jeden dotaz za všechny kamery, výsledek je v paměti společný pro všechny karty a uživatele
a obnovuje se jen poslední hodina, nejvýš jednou za REFRESH sekund.
Bez UniFi Protect nic nedělá; uiprotect se načítá až při dotazu.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Callable
from datetime import datetime, timezone
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

PROTECT = "unifiprotect"
DATA_PROTECT = "vi_protect"
PAGE = 1000
MAX_PAGES = 10
REFRESH = 15
HOUR = 3_600_000
MAX_DAY = 26 * HOUR
KEEP_DAYS = 8
TYPE_NAMES = ("RING", "MOTION", "SMART_DETECT", "SMART_DETECT_LINE", "SMART_AUDIO_DETECT")


def _dt(ms: int) -> datetime:
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc)


def _types() -> list[Any]:
    from uiprotect.data import EventType  # noqa: PLC0415 – jen když UniFi Protect opravdu běží

    return [getattr(EventType, n) for n in TYPE_NAMES if hasattr(EventType, n)]


def find_api(hass: HomeAssistant, nvr: str) -> Any | None:
    """Přihlášené spojení na konzoli `nvr` z integrace UniFi Protect."""
    for entry in hass.config_entries.async_loaded_entries(PROTECT):
        api = getattr(getattr(entry, "runtime_data", None), "api", None)
        if api is None or getattr(api, "is_public_only", False):
            continue
        if api.bootstrap.nvr.id == nvr:
            return api
    return None


def _names(raw: dict[str, Any]) -> list[str]:
    """Jména osob, které UniFi Protect poznal podle obličeje (koment O129); neznámé vynechá."""
    out: list[str] = []
    meta = raw.get("metadata")
    for t in (meta.get("detectedThumbnails") if isinstance(meta, dict) else None) or []:
        if not isinstance(t, dict) or t.get("type") not in ("face", "person"):
            continue
        group = t.get("group")
        name = (group.get("matchedName") if isinstance(group, dict) else None) or t.get("name")
        if isinstance(name, str) and (name := name.strip()) and name not in out:
            out.append(name)
    return out


def _slim(raw: dict[str, Any]) -> dict[str, Any] | None:
    """Jen to, co osa potřebuje. Probíhající událost a pohyb spárovaný s detekcí vynechá (jako HA)."""
    if not raw.get("id") or raw.get("start") is None or raw.get("end") is None:
        return None
    kind = str(getattr(raw.get("type"), "value", raw.get("type")))
    if kind == "motion" and raw.get("smartDetectEvents"):
        return None
    return {
        "id": raw["id"],
        "camera": raw.get("camera"),
        "start": int(raw["start"]),
        "end": int(raw["end"]),
        "type": kind,
        "smart": [str(getattr(s, "value", s)) for s in raw.get("smartDetectTypes") or []],
        "who": _names(raw),
    }


async def fetch(api: Any, start: int, end: int, types: list[Any]) -> tuple[dict[str, dict[str, Any]], int | None]:
    """Události všech kamer v [start, end] od nejnovější. Druhá hodnota: před tímto časem chybí (None = vše)."""
    out: dict[str, dict[str, Any]] = {}
    seen: set[str] = set()
    cursor = end
    for _ in range(MAX_PAGES):
        # Posouvá se konec, ne offset: nová událost by offset posunula.
        page = await api.get_events_raw(start=_dt(start), end=_dt(cursor), types=types, limit=PAGE, sorting="desc")
        fresh = [r for r in page if r.get("id") and r["id"] not in seen]
        for raw in fresh:
            seen.add(raw["id"])
            if (e := _slim(raw)) is not None:
                out[e["id"]] = e
        if len(page) < PAGE:
            return out, None
        starts = [int(r["start"]) for r in page if r.get("start") is not None]
        oldest = min(starts, default=cursor)
        if oldest <= start:
            return out, None
        if not fresh or oldest >= cursor:
            return out, cursor
        cursor = oldest
    return out, cursor


class _Day:
    def __init__(self) -> None:
        self.lock = asyncio.Lock()
        self.events: dict[str, dict[str, Any]] = {}
        self.cut: int | None = None
        self.until = 0


class ProtectEvents:
    """Paměť událostí po dnech, společná pro všechny kamery a uživatele."""

    def __init__(self) -> None:
        self.days: dict[tuple[str, int, int], _Day] = {}

    async def day(self, api: Any, nvr: str, start: int, end: int, now: int | None = None) -> _Day:
        now = int(time.time() * 1000) if now is None else now
        key = (nvr, start, end)
        d = self.days.pop(key, None) or _Day()
        self.days[key] = d
        while len(self.days) > KEEP_DAYS:
            self.days.pop(next(iter(self.days)))
        async with d.lock:
            # Den je hotový, když se četl aspoň hodinu po jeho konci (doběhly i dlouhé události).
            if d.until and (d.until >= end + HOUR or now - d.until < REFRESH * 1000):
                return d
            try:
                since = max(start, d.until - HOUR) if d.until else start
                events, cut = await fetch(api, since, min(now, end), _types())
            except Exception:
                if d.until:
                    return d  # Výpadek konzole: osa si nechá, co už má.
                self.days.pop(key, None)
                raise
            if not d.until or (cut is not None and cut > since):
                d.cut = cut
            d.events.update(events)
            d.until = now
        return d


def _first(camera: Any) -> int | None:
    """Od kdy má kamera záznam (ms)."""
    video = getattr(getattr(camera, "stats", None), "video", None)
    at = getattr(video, "earliest_recording_start", None) or getattr(video, "recording_start", None)
    return int(at.timestamp() * 1000) if isinstance(at, datetime) else None


def _can(camera: Any) -> list[str]:
    """Co kamera umí rozpoznat (tlačítka filtru)."""
    flags = getattr(camera, "feature_flags", None)
    kinds = [str(getattr(s, "value", s)) for s in getattr(flags, "smart_detect_types", None) or []]
    if getattr(flags, "smart_detect_audio_types", None):
        kinds.append("audio")
    if getattr(flags, "is_doorbell", False) is True:
        kinds.append("ring")
    return kinds


def may_see(hass: HomeAssistant, mac: str, may_read: Callable[[str], bool]) -> bool:
    """Smí uživatel číst aspoň jednu entitu této kamery? Entita z karty sama nestačí: může patřit jiné kameře."""
    want = mac.replace(":", "").lower()
    return bool(want) and any(
        e.platform == PROTECT
        and e.entity_id.startswith("camera.")
        and str(e.unique_id).replace(":", "").lower().split("_", 1)[0] == want
        and may_read(e.entity_id)
        for e in er.async_get(hass).entities.values()
    )


async def camera_day(
    hass: HomeAssistant, nvr: str, cam: str, start: int, end: int, may_read: Callable[[str], bool] | None = None
) -> dict[str, Any] | None:
    """Události jedné kamery za den; None = konzole nebo kamera není, nebo na záznamy není právo."""
    if not 0 < end - start <= MAX_DAY or (api := find_api(hass, nvr)) is None:
        return None
    camera = api.bootstrap.cameras.get(cam)
    if camera is None or not camera.can_read_media(api.bootstrap.auth_user):
        return None
    if may_read is not None and not may_see(hass, str(getattr(camera, "mac", "") or ""), may_read):
        return None
    cache = hass.data.setdefault(DATA_PROTECT, ProtectEvents())
    d = await cache.day(api, nvr, start, end)
    events = sorted((e for e in d.events.values() if e["camera"] == cam), key=lambda e: e["start"])
    return {
        "events": [{k: e[k] for k in ("id", "start", "end", "type", "smart", "who")} for e in events],
        "cut": d.cut,
        "first": _first(camera),
        "can": _can(camera),
    }
