"""Mapa sítě Zigbee pro kartu Topologie Zigbee: čte Zigbee2MQTT přes MQTT integraci Home Assistantu.

Používá jen veřejné funkce HA pro ostatní integrace (mqtt.async_subscribe, mqtt.async_publish), žádné cizí spojení.
Seznam zařízení a stav posílá Zigbee2MQTT samo. Mapu (kdo koho slyší) sestaví jen na požádání a síť přitom několik minut
zatěžuje: spouští ji proto jen správce tlačítkem, nebo HA v čase, který správce nastaví v editoru karty. Poslední mapa se ukládá do .storage/vi.zigbee; převezme se
i mapa, kterou si někdo načte přímo v Zigbee2MQTT nebo automatizací.
Kartě zdroj ukazuje entita mostu Zigbee2MQTT v HA: kdo ji smí číst, smí vidět i mapu.
"""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.event import async_call_later, async_track_time_change
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

DATA_ZIGBEE = f"{DOMAIN}_zigbee"
BRIDGE = "zigbee2mqtt_bridge_"
# Velká síť: u každého routeru sekunda pauzy, dvě čtení a při chybě pět sekund a nový pokus.
SCAN_MAX_S = 20 * 60
# Po odhlášení poslední karty odběr ještě chvíli počká (přepnutí záložky, obnovení stránky).
IDLE_S = 60
# MQTT nejede (třeba hned po startu HA): otevřené kartě se to zkouší znovu.
RETRY_S = 30
MAX_LINKS = 20_000


def _dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _dicts(value: Any) -> list[dict[str, Any]]:
    return [x for x in value if isinstance(x, dict)] if isinstance(value, list) else []


def _text(value: Any) -> str | None:
    return value.strip()[:200] or None if isinstance(value, str) else None


def _int(value: Any) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def _clean(item: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in item.items() if v is not None}


def _json(raw: Any) -> Any:
    try:
        return json.loads(raw)
    except (TypeError, ValueError):
        return None


def shape_devices(raw: Any) -> list[dict[str, Any]]:
    """bridge/devices → jen to, co karta kreslí (nikdy celé definice)."""
    out = []
    for d in _dicts(raw):
        ident = _text(d.get("ieee_address"))
        if not ident or d.get("type") == "GreenPower" or d.get("disabled") is True:
            continue
        own = _dict(d.get("definition"))
        out.append(_clean({
            "id": ident.lower(),
            "name": _text(d.get("friendly_name")),
            "type": _text(d.get("type")),
            "model": _text(own.get("description")) or _text(d.get("model_id")),
            "code": _text(own.get("model")) or _text(d.get("model_id")),
            "vendor": _text(own.get("vendor")) or _text(d.get("manufacturer")),
            "battery": True if "battery" in str(d.get("power_source") or "").lower() else None,
        }))
    return out


def _addr(link: dict[str, Any], side: str) -> str | None:
    """Novější Zigbee2MQTT má source.ieeeAddr, starší sourceIeeeAddr."""
    value = _text(_dict(link.get(side)).get("ieeeAddr")) or _text(link.get(f"{side}IeeeAddr"))
    return value.lower() if value else None


def shape_map(value: Any) -> dict[str, Any] | None:
    """Odpověď networkmap (raw) → uzly a spoje [kdo se ptal, soused, LQI, vztah, cesta ke koordinátoru].

    Vztah podle Zigbee: 0 = soused je rodič, 1 = potomek, 2 = sourozenec, 3 = nic z toho.
    Cesta: směrovací tabulka říká, že zprávy pro koordinátor (adresa 0) jdou právě přes tohoto souseda.
    """
    if not isinstance(value, dict) or not isinstance(value.get("nodes"), list):
        return None
    nodes, failed = [], []
    for n in _dicts(value["nodes"]):
        ident = _text(n.get("ieeeAddr"))
        if not ident or n.get("type") == "GreenPower":
            continue
        ident = ident.lower()
        own = _dict(n.get("definition"))
        nodes.append(_clean({
            "id": ident,
            "name": _text(n.get("friendlyName")),
            "type": _text(n.get("type")),
            "model": _text(own.get("description")) or _text(n.get("modelID")),
            "code": _text(own.get("model")) or _text(n.get("modelID")),
            "vendor": _text(own.get("vendor")) or _text(n.get("manufacturerName")),
        }))
        # Bez směrovací tabulky mapa funguje dál, bez tabulky sousedů o zařízení nic nevíme.
        if isinstance(n.get("failed"), list) and "lqi" in n["failed"]:
            failed.append(ident)
    links = []
    for x in _dicts(value.get("links"))[:MAX_LINKS]:
        near, asked = _addr(x, "source"), _addr(x, "target")
        if not near or not asked or near == asked:
            continue
        lqi = _int(x.get("lqi"))
        lqi = _int(x.get("linkquality")) if lqi is None else lqi
        rel = _int(x.get("relationship"))
        up = any(r.get("destinationAddress") == 0 and r.get("status") in ("ACTIVE", 0, None) for r in _dicts(x.get("routes")))
        links.append([asked, near, lqi, rel, 1 if up else 0])
    return {"nodes": nodes, "links": links, "failed": failed}


# MQTT na jednom místě: zkušební HA ho nahradí napodobeninou (docs/panely/vi_test_zigbee).
async def mqtt_subscribe(hass: HomeAssistant, topic: str, on_message: Callable[[str, Any], None]) -> Callable[[], None]:
    from homeassistant.components import mqtt  # noqa: PLC0415 – Vi musí naběhnout i bez MQTT

    @callback
    def received(msg: Any) -> None:
        on_message(msg.topic, msg.payload)

    return await mqtt.async_subscribe(hass, topic, received)


async def mqtt_publish(hass: HomeAssistant, topic: str, payload: str) -> None:
    from homeassistant.components import mqtt  # noqa: PLC0415

    await mqtt.async_publish(hass, topic, payload)


def next_run(now: datetime, day: int, clock: str) -> datetime:
    """Nejbližší automatické načtení. day: -1 = každý den, 0–6 = pondělí až neděle."""
    hour, minute = (int(x) for x in clock.split(":"))
    at = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    while at <= now or day not in (-1, at.weekday()):
        at += timedelta(days=1)
    return at


def bridge_of(hass: HomeAssistant, entity_id: str) -> tuple[str, str] | None:
    """Entita mostu Zigbee2MQTT → (ID mostu, základ témat MQTT); jiná entita None."""
    ent = er.async_get(hass).async_get(entity_id)
    if ent is None or ent.platform != "mqtt" or not ent.device_id:
        return None
    dev = dr.async_get(hass).async_get(ent.device_id)
    ident = next((str(i[1]) for i in (dev.identifiers if dev else ()) if len(i) == 2 and i[0] == "mqtt" and str(i[1]).startswith(BRIDGE)), None)
    if ident is None:
        return None
    # Zigbee2MQTT dává základ témat na konec unikátního ID: bridge_0x…_connection_state_zigbee2mqtt.
    key = "_connection_state_"
    ids = [str(e.unique_id) for e in er.async_entries_for_device(er.async_get(hass), ent.device_id, include_disabled_entities=True)]
    base = next((u.split(key, 1)[1] for u in ids if key in u), None)
    return ident[len(BRIDGE):], base or "zigbee2mqtt"


class ZigbeeHub:
    """Jedna síť Zigbee2MQTT; odběr MQTT běží, jen když se někdo dívá nebo se mapa načítá."""

    def __init__(self, hass: HomeAssistant, manager: ZigbeeManager, ident: str, base: str) -> None:
        self.hass = hass
        self.manager = manager
        self.ident = ident
        self.base = base
        self.watch: set[Callable[[dict[str, Any]], None]] = set()
        self.devices: list[dict[str, Any]] | None = None
        self.state: str | None = None
        self.error: str | None = None
        self.scan_error: str | None = None
        self.scanning: float | None = None
        self._stops: list[Callable[[], None]] = []
        self._starting = False
        self._closed = False
        self._idle: Callable[[], None] | None = None
        self._timeout: Callable[[], None] | None = None
        self._retry: Callable[[], None] | None = None

    def message(self) -> dict[str, Any]:
        return {"payload": {
            "devices": self.devices,
            "map": self.manager.maps.get(self.ident),
            "state": self.state,
            "scanning": self.scanning,
            "scan_error": self.scan_error,
            "error": self.error,
            "auto": self.manager.auto_of(self.ident),
        }}

    @callback
    def push(self) -> None:
        msg = self.message()
        for send in list(self.watch):
            send(msg)

    async def start(self) -> None:
        """Přihlásí se k tématům; bez MQTT to zkouší znovu, dokud se někdo dívá."""
        if self._stops or self._starting:
            return
        self._starting = True
        try:
            for topic in ("devices", "state", "response/networkmap"):
                stop = await mqtt_subscribe(self.hass, f"{self.base}/bridge/{topic}", self.received)
                if self._closed:
                    stop()
                    return
                self._stops.append(stop)
            self.error = None
        except Exception as err:  # noqa: BLE001 – MQTT není nastavené nebo zrovna neběží
            _LOGGER.debug("Zigbee2MQTT topics not available: %s", type(err).__name__)
            self.error = "mqtt"
            self._drop()
            self._again()
        finally:
            self._starting = False
        self.push()

    @callback
    def _again(self) -> None:
        if self._retry or self._closed:
            return

        @callback
        def retry(_now: Any) -> None:
            self._retry = None
            if self.watch and not self._closed:
                self.hass.async_create_task(self.start(), "vi zigbee start")

        self._retry = async_call_later(self.hass, RETRY_S, retry)

    @callback
    def received(self, topic: str, raw: Any) -> None:
        data = _json(raw)
        if topic.endswith("/bridge/devices"):
            self.devices = shape_devices(data)
        elif topic.endswith("/bridge/state"):
            # Starší verze posílá jen text.
            state = _dict(data).get("state") or raw
            self.state = state if state in ("online", "offline") else None
            if self.state == "offline" and self.scanning:
                self._scan_end("offline")
        elif not self._map(_dict(data)):
            return
        self.push()

    def _map(self, answer: dict[str, Any]) -> bool:
        body = _dict(answer.get("data"))
        if answer.get("status") == "error":
            if not self.scanning:
                return False
            self._scan_end("failed")
            return True
        # Obrázková mapa (graphviz) z rozhraní Zigbee2MQTT kartě nepomůže, na svou dál čeká.
        if body.get("type") != "raw" or (found := shape_map(body.get("value"))) is None:
            return False
        self.manager.save(self.ident, {**found, "time": time.time()})
        self._scan_end(None)
        return True

    @callback
    def _scan_end(self, error: str | None) -> None:
        self.scanning = None
        self.scan_error = error
        if self._timeout:
            self._timeout()
            self._timeout = None
        self.rest()

    async def scan(self) -> str | None:
        """Požádá o novou mapu. Vrací chybu, nebo None."""
        if self.scanning:
            return None
        await self.start()
        if self.error:
            return "mqtt"
        if self.state == "offline":
            return "offline"
        self.scanning = time.time()
        self.scan_error = None

        @callback
        def late(_now: Any) -> None:
            self._timeout = None
            self._scan_end("timeout")
            self.push()

        self._timeout = async_call_later(self.hass, SCAN_MAX_S, late)
        try:
            await mqtt_publish(self.hass, f"{self.base}/bridge/request/networkmap", json.dumps({"type": "raw", "routes": True}))
        except Exception as err:  # noqa: BLE001 – spojení s MQTT mezitím spadlo
            _LOGGER.debug("Zigbee2MQTT map could not be requested: %s", type(err).__name__)
            self._scan_end("mqtt")
            self.push()
            return "mqtt"
        self.push()
        return None

    @callback
    def join(self, send: Callable[[dict[str, Any]], None]) -> Callable[[], None]:
        self.watch.add(send)
        if self._idle:
            self._idle()
            self._idle = None
        if not self._stops:
            self.hass.async_create_task(self.start(), "vi zigbee start")
        # Dokud nepřišel seznam zařízení ani uložená mapa, není co ukázat.
        if self.devices is not None or self.ident in self.manager.maps or self.error:
            send(self.message())

        @callback
        def leave() -> None:
            self.watch.discard(send)
            self.rest()

        return leave

    @callback
    def rest(self) -> None:
        if self.watch or self.scanning or self._idle or self._closed:
            return

        @callback
        def sleep(_now: Any) -> None:
            self._idle = None
            if not self.watch and not self.scanning:
                self._drop()

        self._idle = async_call_later(self.hass, IDLE_S, sleep)

    @callback
    def _drop(self) -> None:
        for stop in self._stops:
            stop()
        self._stops = []

    @callback
    def close(self) -> None:
        self._closed = True
        for stop in (self._idle, self._timeout, self._retry):
            if stop:
                stop()
        self._idle = self._timeout = self._retry = None
        self._drop()


class ZigbeeManager:
    """Sítě Zigbee2MQTT a jejich uložené mapy."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store = Store(hass, 1, f"{DOMAIN}.zigbee")
        self.maps: dict[str, dict[str, Any]] = {}
        self.hubs: dict[str, ZigbeeHub] = {}
        # Automatické načítání: ID mostu → {entity (ID v registru), day, time}.
        self.auto: dict[str, dict[str, Any]] = {}
        self._plans: dict[str, Callable[[], None]] = {}

    async def async_load(self) -> None:
        data = _dict(await self.store.async_load())
        self.maps = {str(k): v for k, v in _dict(data.get("maps")).items() if isinstance(v, dict) and isinstance(v.get("links"), list) and isinstance(v.get("nodes"), list)}
        self.auto = {str(k): v for k, v in _dict(data.get("auto")).items() if isinstance(v, dict) and {"entity", "day", "time"} <= v.keys()}
        for ident in self.auto:
            self._plan(ident)

    def _store(self) -> None:
        self.store.async_delay_save(lambda: {"maps": self.maps, "auto": self.auto}, 1)

    def auto_of(self, ident: str) -> dict[str, Any] | None:
        if (a := self.auto.get(ident)) is None:
            return None
        return {"day": a["day"], "time": a["time"], "next": next_run(dt_util.now(), a["day"], a["time"]).timestamp()}

    @callback
    def set_auto(self, entity_id: str, day: int | None, clock: str) -> bool:
        """Nastaví automatické načítání sítě; day None ho vypne."""
        ent = er.async_get(self.hass).async_get(entity_id)
        if ent is None or (hub := self.hub(entity_id)) is None:
            return False
        if day is None:
            self.auto.pop(hub.ident, None)
        else:
            self.auto[hub.ident] = {"entity": ent.id, "day": day, "time": clock}
        self._plan(hub.ident)
        self._store()
        hub.push()
        return True

    @callback
    def _plan(self, ident: str) -> None:
        if stop := self._plans.pop(ident, None):
            stop()
        if (a := self.auto.get(ident)) is None:
            return
        hour, minute = (int(x) for x in a["time"].split(":"))

        async def run(now: datetime) -> None:
            if a["day"] not in (-1, now.weekday()):
                return
            ent = er.async_get(self.hass).async_get(a["entity"])
            hub = self.hub(ent.entity_id) if ent else None
            if hub is not None and (error := await hub.scan()) is not None:
                _LOGGER.debug("Scheduled Zigbee map skipped: %s", error)
                hub.rest()

        self._plans[ident] = async_track_time_change(self.hass, run, hour=hour, minute=minute, second=0)

    @callback
    def close(self) -> None:
        for stop in self._plans.values():
            stop()
        self._plans = {}
        for hub in self.hubs.values():
            hub.close()

    @callback
    def save(self, ident: str, found: dict[str, Any]) -> None:
        self.maps[ident] = found
        self._store()

    @callback
    def hub(self, entity_id: str) -> ZigbeeHub | None:
        found = bridge_of(self.hass, entity_id)
        if found is None:
            return None
        ident, base = found
        old = self.hubs.get(ident)
        if old is not None and old.base == base:
            return old
        new = self.hubs[ident] = ZigbeeHub(self.hass, self, ident, base)
        if old is not None:
            # Změněný základ témat: otevřené karty přejdou na nový odběr.
            new.watch = old.watch
            old.close()
        return new


async def async_setup(hass: HomeAssistant) -> None:
    if DATA_ZIGBEE in hass.data:
        return
    manager = ZigbeeManager(hass)
    await manager.async_load()
    hass.data[DATA_ZIGBEE] = manager


@callback
def async_unload(hass: HomeAssistant) -> None:
    if (manager := hass.data.pop(DATA_ZIGBEE, None)) is not None:
        manager.close()


@callback
def get(hass: HomeAssistant) -> ZigbeeManager | None:
    return hass.data.get(DATA_ZIGBEE)
