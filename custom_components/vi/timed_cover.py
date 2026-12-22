"""Poloha podle času (koment O86, 21. 12. 2026).

Roleta nebo lamely s „hloupým“ motorem (třeba Somfy RTS přes Overkiz) neřeknou, kde jsou.
Vi pro ně vytvoří vlastní entitu cover.vi_<název>, která ovládá původní roletu a polohu
počítá z doby chodu:

- doba úplného otevření a zavření (s) zadá uživatel v editoru karty Rolety,
- poloha se ukládá (RestoreEntity), takže přežije restart HA,
- úplné otevření / zavření polohu srovná (motor se na konci zastaví sám, Vi jen dopočítá),
- nastavená poloha = Vi pustí motor a ve správnou chvíli pošle stop,
- příkazy poslané odjinud přes HA (jiná karta, automatizace) Vi sleduje taky,
- ovládání mimo HA (dálkový ovladač, aplikace Tahoma) Vi nevidí: poloha sedí zase po
  úplném otevření, zavření nebo po Srovnat.

Stop se posílá jen během pohybu: u Somfy RTS je stop v klidu povel „My“ (oblíbená poloha).
"""

from __future__ import annotations

import logging
import re
import time
from datetime import timedelta
from typing import Any, Callable

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import CALLBACK_TYPE, Context, Event, HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

DATA_TIMED = f"{DOMAIN}_timed_cover"
COVER_RE = re.compile(r"^cover\.[a-z0-9_]{1,100}$")
TICK = timedelta(milliseconds=500)
MAX_S = 600.0
# Doby, se kterými editor polohu podle času zapne.
DEFAULT_S = 30.0
# Kontexty vlastních příkazů (ty se jako „příkaz odjinud“ nepočítají).
OWN_MAX = 50


def clean(item: dict[str, Any]) -> dict[str, Any] | None:
    """Ověřené nastavení jedné rolety, nebo None."""
    try:
        open_s = float(item.get("open_s") or 0)
        close_s = float(item.get("close_s") or open_s)
    except (TypeError, ValueError):
        return None
    if not 0.5 <= open_s <= MAX_S or not 0.5 <= close_s <= MAX_S:
        return None
    out: dict[str, Any] = {"open_s": round(open_s, 2), "close_s": round(close_s, 2)}
    try:
        tilt = float(item.get("tilt_deg")) if item.get("tilt_deg") not in (None, "") else None
    except (TypeError, ValueError):
        tilt = None
    if tilt is not None and 0 < tilt <= 360:
        out["tilt_deg"] = round(tilt, 1)
    name = item.get("name")
    if isinstance(name, str) and name.strip():
        out["name"] = name.strip()[:80]
    return out


def fold_nested(items: dict[str, dict[str, Any]], is_own: Callable[[str], bool]) -> tuple[dict[str, dict[str, Any]], list[str]]:
    """Zruší vnořené položky (koment O142): entita Vi omylem obalená další entitou Vi.

    Vrátí (položky bez vnořených, zdroje k odebrání). Má-li původní roleta jen výchozí doby a uživatel
    je zadal až u vnořené, převezmou se odtud (nejblíž původní roletě).
    """
    parent = {f"cover.vi_{s.split('.', 1)[1]}": s for s in items}
    nested = [s for s in items if s in parent and is_own(s)]
    out = {s: dict(i) for s, i in items.items() if s not in nested}
    default = {"open_s": DEFAULT_S, "close_s": DEFAULT_S}
    for source in sorted(nested, key=len):
        root = source
        while root in nested:
            root = parent[root]
        times = {k: v for k, v in items[source].items() if k != "name"}
        if {k: v for k, v in out[root].items() if k != "name"} == default and times != default:
            out[root].update(times)
    return out, nested


class Motion:
    """Výpočet polohy z doby chodu (bez HA, kvůli testům)."""

    def __init__(self, open_s: float, close_s: float, pos: float = 0.0) -> None:
        self.open_s = open_s
        self.close_s = close_s
        self.pos = pos
        self.dir = 0
        self.t0 = 0.0
        self.p0 = pos
        self.target: float | None = None

    def current(self, now: float) -> float:
        if not self.dir:
            return self.pos
        span = self.open_s if self.dir > 0 else self.close_s
        p = self.p0 + self.dir * (now - self.t0) / span * 100.0
        end = self.target if self.target is not None else (100.0 if self.dir > 0 else 0.0)
        return min(p, end) if self.dir > 0 else max(p, end)

    def start(self, direction: int, now: float, target: float | None = None) -> float:
        """Začne pohyb; vrátí, za kolik sekund dojede (k cíli nebo na konec)."""
        self.pos = self.current(now)
        self.dir = direction
        self.t0 = now
        self.p0 = self.pos
        self.target = target
        end = target if target is not None else (100.0 if direction > 0 else 0.0)
        span = self.open_s if direction > 0 else self.close_s
        return abs(end - self.pos) / 100.0 * span

    def halt(self, now: float) -> None:
        self.pos = self.current(now)
        self.dir = 0
        self.target = None

    def finish(self) -> None:
        """Dojeto: na cíl, nebo na konec."""
        if self.dir:
            self.pos = self.target if self.target is not None else (100.0 if self.dir > 0 else 0.0)
        self.dir = 0
        self.target = None


class TimedCovers:
    """{zdrojová roleta: nastavení}, entity a uložení do .storage/vi.timed_cover."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store = Store(hass, 1, f"{DOMAIN}.timed_cover")
        self.items: dict[str, dict[str, Any]] = {}
        self.entities: dict[str, Any] = {}
        self._add: Callable[[list[Any]], None] | None = None
        self.own: list[str] = []
        self._unsub: CALLBACK_TYPE | None = None

    async def async_load(self) -> None:
        data = await self.store.async_load() or {}
        for source, item in (data.get("items") or {}).items():
            if COVER_RE.match(source) and isinstance(item, dict) and (c := clean(item)):
                self.items[source] = c
        await self._drop_nested()
        self._unsub = self.hass.bus.async_listen("call_service", self._on_call)

    def is_own(self, entity_id: str) -> bool:
        """Je to roleta Vi? Podle registru, ne podle atributů: nedostupná entita je v HA nemá (koment O142)."""
        if any(e.entity_id == entity_id for e in self.entities.values()):
            return True
        from homeassistant.helpers import entity_registry as er

        entry = er.async_get(self.hass).async_get(entity_id)
        return entry is not None and entry.platform == DOMAIN

    async def _drop_nested(self) -> None:
        items, nested = fold_nested(self.items, self.is_own)
        if not nested:
            return
        from homeassistant.helpers import entity_registry as er

        reg = er.async_get(self.hass)
        for source in nested:
            if entity_id := reg.async_get_entity_id("cover", DOMAIN, f"vi_timed_{source}"):
                reg.async_remove(entity_id)
        self.items = items
        await self._save()
        _LOGGER.info("Odebrané vnořené rolety Vi: %s", ", ".join(nested))

    def unload(self) -> None:
        if self._unsub:
            self._unsub()
            self._unsub = None
        for ent in self.entities.values():
            ent.cancel()

    async def _save(self) -> None:
        await self.store.async_save({"items": self.items})

    @callback
    def attach(self, add_entities: Callable[[list[Any]], None]) -> None:
        """Platforma cover je připravená: založí entity uložených rolet."""
        self._add = add_entities
        for source in self.items:
            self._ensure(source)

    def _ensure(self, source: str) -> None:
        from .cover import TimedCover  # pozdě: cover.py potřebuje HA (testy ho nenačítají)

        if self._add is None:
            return
        if (ent := self.entities.get(source)) is not None:
            ent.configure(self.items[source])
            return
        ent = TimedCover(self, source, self.items[source])
        self.entities[source] = ent
        self._add([ent])

    async def async_set(self, source: str, item: dict[str, Any] | None) -> str | None:
        """Uloží nastavení (None = odebrat); vrátí entity_id entity Vi."""
        if item is None:
            self.items.pop(source, None)
            await self._save()
            if (ent := self.entities.pop(source, None)) is not None:
                ent.cancel()
                from homeassistant.helpers import entity_registry as er

                reg = er.async_get(self.hass)
                if ent.entity_id and reg.async_get(ent.entity_id):
                    reg.async_remove(ent.entity_id)
                else:
                    await ent.async_remove(force_remove=True)
            return None
        self.items[source] = item
        await self._save()
        self._ensure(source)
        ent = self.entities.get(source)
        return ent.entity_id if ent is not None else None

    def context(self) -> Context:
        ctx = Context()
        self.own.append(ctx.id)
        del self.own[:-OWN_MAX]
        return ctx

    @callback
    def _on_call(self, event: Event) -> None:
        """Příkaz pro zdrojovou roletu odjinud přes HA (jiná karta, automatizace)."""
        data = event.data or {}
        if data.get("domain") != "cover" or event.context.id in self.own:
            return
        sd = data.get("service_data") or {}
        ids = sd.get("entity_id") or (data.get("target") or {}).get("entity_id") or []
        if isinstance(ids, str):
            ids = [ids]
        for source in ids:
            if (ent := self.entities.get(source)) is not None:
                ent.external(str(data.get("service")), sd)


def entity_for(hass: HomeAssistant, entity_id: str) -> Any:
    mgr: TimedCovers | None = hass.data.get(DATA_TIMED)
    if mgr is None:
        return None
    return next((e for e in mgr.entities.values() if e.entity_id == entity_id), None)


# ---------- websocket ----------


@websocket_api.websocket_command({vol.Required("type"): "vi/timed_cover/list"})
@callback
def ws_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    mgr: TimedCovers | None = hass.data.get(DATA_TIMED)
    out: dict[str, Any] = {}
    if mgr is not None:
        for source, item in mgr.items.items():
            ent = mgr.entities.get(source)
            out[source] = {**item, "entity_id": ent.entity_id if ent is not None else None}
    connection.send_result(msg["id"], {"items": out})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/timed_cover/set",
        vol.Required("source"): str,
        vol.Optional("open_s"): vol.Coerce(float),
        vol.Optional("close_s"): vol.Coerce(float),
        vol.Optional("tilt_deg"): vol.Any(None, vol.Coerce(float)),
        vol.Optional("name"): vol.Any(None, str),
        vol.Optional("remove"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    mgr: TimedCovers | None = hass.data.get(DATA_TIMED)
    source = msg["source"]
    # Roleta Vi sama sebe neobaluje; odebrat jde vždy.
    if mgr is None or not COVER_RE.match(source) or (not msg.get("remove") and mgr.is_own(source)):
        connection.send_error(msg["id"], "invalid", "Neplatná roleta")
        return
    if msg.get("remove"):
        await mgr.async_set(source, None)
        connection.send_result(msg["id"], {"entity_id": None})
        return
    item = clean(msg)
    if item is None:
        connection.send_error(msg["id"], "invalid", "Doba otevření a zavření 0,5–600 s")
        return
    connection.send_result(msg["id"], {"entity_id": await mgr.async_set(source, item)})


@websocket_api.websocket_command(
    {vol.Required("type"): "vi/timed_cover/calibrate", vol.Required("entity_id"): str}
)
@websocket_api.async_response
async def ws_calibrate(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    ent = entity_for(hass, msg["entity_id"])
    if ent is None:
        connection.send_error(msg["id"], "not_found", "Neznámá roleta")
        return
    if not connection.user.permissions.check_entity(msg["entity_id"], "control"):
        connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "Bez oprávnění")
        return
    await ent.async_calibrate()
    connection.send_result(msg["id"], {})


async def async_setup(hass: HomeAssistant) -> TimedCovers:
    if (mgr := hass.data.get(DATA_TIMED)) is None:
        mgr = TimedCovers(hass)
        await mgr.async_load()
        hass.data[DATA_TIMED] = mgr
    if not hass.data.get(f"{DATA_TIMED}_ws"):
        websocket_api.async_register_command(hass, ws_list)
        websocket_api.async_register_command(hass, ws_set)
        websocket_api.async_register_command(hass, ws_calibrate)
        hass.data[f"{DATA_TIMED}_ws"] = True
    return mgr


def now() -> float:
    return time.monotonic()

