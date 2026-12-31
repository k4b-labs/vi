"""Události UniFi Protect pro časovou osu kamery (komenty O111–O113).

Média HA posílají události dne od nejstarší a jen do limitu, takže večer chybí. Vi se proto na konzoli přihlašuje samo,
účtem, který uživatel zadá v nastavení Vi (config_flow.py), a čte od nejnovější do minulosti, po stránkách, dokud nemá
celý den. Přihlášení integrace UniFi Protect se nepoužívá; bez vlastního přihlášení karta čte Média HA.
Zátěž: jeden dotaz za všechny kamery, výsledek je v paměti společný pro všechny karty a uživatele
a obnovuje se jen poslední hodina, nejvýš jednou za REFRESH sekund.
Heslo ani cookie nejdou do záznamů, stavů ani do prohlížeče.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Callable
from datetime import datetime, timezone
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

from .unifi_console import Console, ConsoleClient, ConsoleError, shared

PROTECT = "unifiprotect"
DATA_PROTECT = "vi_protect"
DATA_CLIENTS = "vi_protect_clients"
# ID konzole → name, host, port, verify_ssl, username, password
# Údaje o kamerách (odkdy je záznam, co umí rozpoznat) se mění zřídka.
BOOTSTRAP_S = 600
PAGE = 1000
MAX_PAGES = 10
REFRESH = 15
HOUR = 3_600_000
MAX_DAY = 26 * HOUR
KEEP_DAYS = 8
TYPES = ("ring", "motion", "smartDetectZone", "smartDetectLine", "smartAudioDetect")


def _dt(ms: int) -> datetime:
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc)


# Chyby přihlášení jsou společné pro celou konzoli (unifi_console.py).
ProtectError = ConsoleError


class ProtectClient(ConsoleClient):
    """Čtení událostí a seznamu kamer z aplikace UniFi Protect."""

    APP = "protect"

    def __init__(self, hass: HomeAssistant, config: dict[str, Any], console: Console | None = None) -> None:
        super().__init__(hass, config, console)
        self._boot_lock = asyncio.Lock()
        self._boot: tuple[float, dict[str, Any]] | None = None

    async def bootstrap(self) -> dict[str, Any]:
        """Konzole a její kamery tak, jak je vidí účet Vi."""
        async with self._boot_lock:
            if self._boot is None or time.monotonic() - self._boot[0] > BOOTSTRAP_S:
                data = await self._get("bootstrap")
                if not isinstance(data, dict) or not isinstance(data.get("nvr"), dict) or not data["nvr"].get("id"):
                    raise ProtectError("cannot_connect")
                # Drží se jen potřebné; zbytek (uživatelé, nastavení konzole) se zahodí.
                cameras = {c["id"]: c for c in data.get("cameras") or [] if isinstance(c, dict) and c.get("id")}
                self._boot = (time.monotonic(), {
                    "nvr": {"id": str(data["nvr"]["id"]), "name": str(data["nvr"].get("name") or "UniFi Protect")},
                    "cameras": {i: {"mac": str(c.get("mac") or ""), "first": _first(c), "can": _can(c)} for i, c in cameras.items()},
                })
            return self._boot[1]

    async def get_events_raw(self, *, start: datetime, end: datetime, limit: int) -> list[dict[str, Any]]:
        """Události všech kamer od nejnovější."""
        params = [("orderDirection", "DESC"), ("withoutDescriptions", "false"), ("limit", str(limit)),
                  ("start", str(int(start.timestamp() * 1000))), ("end", str(int(end.timestamp() * 1000))), *(("types", t) for t in TYPES)]
        data = await self._get("events", params)
        if not isinstance(data, list):
            raise ProtectError("cannot_connect")
        return [e for e in data if isinstance(e, dict)]


async def check(hass: HomeAssistant, config: dict[str, Any], console: Console | None = None) -> tuple[str | None, str, str]:
    """Zkouška přihlášení při ukládání: chyba (nebo None), ID a název konzole."""
    client = ProtectClient(hass, config, console)
    try:
        boot = await client.bootstrap()
        now = datetime.now(timezone.utc)
        await client.get_events_raw(start=datetime.fromtimestamp(now.timestamp() - 3600, tz=timezone.utc), end=now, limit=1)
    except ProtectError as err:
        return err.code, "", ""
    finally:
        client.close()
    if not boot["cameras"]:
        return "no_access", "", ""
    return None, boot["nvr"]["id"], boot["nvr"]["name"]


@callback
def async_setup(hass: HomeAssistant, logins: dict[str, dict[str, Any]] | None) -> None:
    """Spojení podle nastavení Vi; nezměněná zůstanou přihlášená."""
    clients: dict[str, ProtectClient] = hass.data.setdefault(DATA_CLIENTS, {})
    for nvr in [n for n, c in clients.items() if (logins or {}).get(n) != c.config]:
        clients.pop(nvr).close()
        # Jiný účet nemusí vidět totéž: paměť událostí se čte znovu.
        hass.data.pop(DATA_PROTECT, None)
    for nvr, config in (logins or {}).items():
        if nvr not in clients:
            clients[nvr] = ProtectClient(hass, config, shared(hass, config))


@callback
def async_unload(hass: HomeAssistant) -> None:
    for client in hass.data.pop(DATA_CLIENTS, {}).values():
        client.close()
    hass.data.pop(DATA_PROTECT, None)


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
    kind = str(raw.get("type"))
    if kind == "motion" and raw.get("smartDetectEvents"):
        return None
    return {
        "id": raw["id"],
        "camera": raw.get("camera"),
        "start": int(raw["start"]),
        "end": int(raw["end"]),
        "type": kind,
        "smart": [str(s) for s in raw.get("smartDetectTypes") or []],
        "who": _names(raw),
    }


async def fetch(api: Any, start: int, end: int) -> tuple[dict[str, dict[str, Any]], int | None]:
    """Události všech kamer v [start, end] od nejnovější. Druhá hodnota: před tímto časem chybí (None = vše)."""
    out: dict[str, dict[str, Any]] = {}
    seen: set[str] = set()
    cursor = end
    for _ in range(MAX_PAGES):
        # Posouvá se konec, ne offset: nová událost by offset posunula.
        page = await api.get_events_raw(start=_dt(start), end=_dt(cursor), limit=PAGE)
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
                events, cut = await fetch(api, since, min(now, end))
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


def _first(camera: dict[str, Any]) -> int | None:
    """Od kdy má kamera záznam (ms)."""
    stats = camera.get("stats")
    video = stats.get("video") if isinstance(stats, dict) else None
    at = [video[k] for k in ("recordingStart", "recordingStartLQ") if isinstance(video.get(k), int)] if isinstance(video, dict) else []
    return min(at, default=None)


def _can(camera: dict[str, Any]) -> list[str]:
    """Co kamera umí rozpoznat (tlačítka filtru)."""
    flags = camera.get("featureFlags")
    flags = flags if isinstance(flags, dict) else {}
    kinds = [str(s) for s in flags.get("smartDetectTypes") or []]
    if flags.get("smartDetectAudioTypes"):
        kinds.append("audio")
    # Starší Protect zvonek hlásí jen podle gongu.
    if flags.get("isDoorbell", flags.get("hasChime")) is True:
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
    """Události jedné kamery za den; None = konzole bez přihlášení ve Vi, neznámá kamera, nebo na ni není právo."""
    if not 0 < end - start <= MAX_DAY or (api := hass.data.get(DATA_CLIENTS, {}).get(nvr)) is None:
        return None
    camera = (await api.bootstrap())["cameras"].get(cam)
    if camera is None:
        return None
    if may_read is not None and not may_see(hass, camera["mac"], may_read):
        return None
    cache = hass.data.setdefault(DATA_PROTECT, ProtectEvents())
    d = await cache.day(api, nvr, start, end)
    events = sorted((e for e in d.events.values() if e["camera"] == cam), key=lambda e: e["start"])
    return {
        "events": [{k: e[k] for k in ("id", "start", "end", "type", "smart", "who")} for e in events],
        "cut": d.cut,
        "first": camera["first"],
        "can": camera["can"],
    }
