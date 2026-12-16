"""Boost na čas (návrh 46 bod 1, karta Rekuperace).

Karta spustí Boost a pošle sem, za kolik minut a jak vrátit předchozí stav. Časovač běží v HA
(i se zavřenou kartou), uloží se do .storage/vi.boost a po restartu HA pokračuje; po uplynutí
zavolá uloženou službu návratu. Povolené jsou jen služby ventilátoru a přepínače nad entitou
časovače, nic jiného se přes tento modul spustit nedá.
"""

from __future__ import annotations

import logging
import re
import time
from datetime import datetime, timezone
from typing import Any

from homeassistant.core import CALLBACK_TYPE, Context, HomeAssistant, callback
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.event import async_track_point_in_utc_time
from homeassistant.helpers.storage import Store

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

DATA_BOOST = f"{DOMAIN}_boost"
ENTITY_RE = re.compile(r"^(fan|switch|input_boolean)\.[a-z0-9_]{1,100}$")
MAX_MINUTES = 24 * 60
# Služby, které smí časovač zavolat, podle domény entity.
ALLOWED: dict[str, set[str]] = {
    "fan": {"set_preset_mode", "set_percentage", "turn_on", "turn_off"},
    "switch": {"turn_on", "turn_off"},
    "input_boolean": {"turn_on", "turn_off"},
}
DATA_KEYS = {"preset_mode": str, "percentage": (int, float)}


def clean_call(entity: str, call: Any) -> dict[str, Any] | None:
    """Služba nad entitou časovače: doména podle entity, jen povolené služby a pole."""
    if not isinstance(call, dict) or not ENTITY_RE.match(entity):
        return None
    domain = entity.split(".")[0]
    service = call.get("service")
    if service not in ALLOWED[domain]:
        return None
    raw = call.get("data") if isinstance(call.get("data"), dict) else {}
    data = {k: raw[k] for k, kind in DATA_KEYS.items() if isinstance(raw.get(k), kind) and not isinstance(raw.get(k), bool)}
    if service == "set_preset_mode" and not data.get("preset_mode"):
        return None
    if service == "set_percentage":
        if "percentage" not in data:
            return None
        data["percentage"] = max(0, min(100, int(data["percentage"])))
    data["entity_id"] = entity
    return {"domain": domain, "service": service, "data": data}


class BoostTimers:
    """Běžící časovače {entita: {end, minutes, restore}}."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store = Store(hass, 1, f"{DOMAIN}.boost")
        self.timers: dict[str, dict[str, Any]] = {}
        self._unsub: dict[str, CALLBACK_TYPE] = {}

    async def async_load(self) -> None:
        data = await self.store.async_load() or {}
        for entity, item in (data.get("timers") or {}).items():
            restore = clean_call(entity, item.get("restore")) if isinstance(item, dict) else None
            end = item.get("end") if isinstance(item, dict) else None
            if not restore or not isinstance(end, (int, float)):
                continue
            self.timers[entity] = {"end": end, "minutes": item.get("minutes"), "restore": restore, "boost": item.get("boost")}

        # Plánovat až po startu HA: integrace ventilátoru musí být načtená (i pro časovač, který doběhl, zatímco HA neběželo).
        async def _started(_hass: HomeAssistant) -> None:
            for entity in list(self.timers):
                self._schedule(entity)

        async_at_started(self.hass, _started)

    def snapshot(self) -> dict[str, dict[str, Any]]:
        return {k: {"end": v["end"], "minutes": v.get("minutes")} for k, v in self.timers.items()}

    async def async_start(self, entity: str, minutes: float, start: Any, restore: Any, context: Context | None = None) -> bool:
        s = clean_call(entity, start)
        r = clean_call(entity, restore)
        if not s or not r or not (0 < minutes <= MAX_MINUTES):
            return False
        # Běžící Boost na jinou délku: návrat zůstane původní (stav před prvním Boostem).
        old = self.timers.get(entity)
        self._cancel(entity)
        boost = s["data"].get("preset_mode") if s["service"] == "set_preset_mode" else "on"
        self.timers[entity] = {"end": time.time() + minutes * 60, "minutes": minutes, "restore": old["restore"] if old else r, "boost": boost}
        self._schedule(entity)
        await self._save()
        await self._call(s, context)
        return True

    def _still_boost(self, entity: str, item: dict[str, Any]) -> bool:
        """Jednotka je pořád v Boostu (nikdo ji mezitím nepřepnul ani nevypnul)."""
        st = self.hass.states.get(entity)
        boost = item.get("boost")
        if st is None or not boost:
            return st is not None
        if boost == "on":
            return st.state == "on"
        return st.state != "off" and st.attributes.get("preset_mode") == boost

    async def async_stop(self, entity: str, restore: bool, expired: bool = False, context: Context | None = None) -> None:
        item = self.timers.pop(entity, None)
        self._cancel(entity)
        await self._save()
        # Po uplynutí vrátit jen, když jednotka pořád jede Boost (jinak by ji třeba znovu zapnul).
        if item and restore and (not expired or self._still_boost(entity, item)):
            await self._call(item["restore"], context)

    def _schedule(self, entity: str) -> None:
        end = datetime.fromtimestamp(max(self.timers[entity]["end"], time.time() + 1), tz=timezone.utc)

        @callback
        def _done(_now: datetime) -> None:
            self._unsub.pop(entity, None)
            self.hass.async_create_task(self.async_stop(entity, True, expired=True))

        self._unsub[entity] = async_track_point_in_utc_time(self.hass, _done, end)

    def _cancel(self, entity: str) -> None:
        if unsub := self._unsub.pop(entity, None):
            unsub()

    def shutdown(self) -> None:
        for entity in list(self._unsub):
            self._cancel(entity)

    async def _save(self) -> None:
        await self.store.async_save({"timers": self.timers})

    async def _call(self, call: dict[str, Any], context: Context | None = None) -> None:
        """Služba jménem uživatele, který ji spustil (práva i záznam v historii); po uplynutí bez uživatele."""
        try:
            await self.hass.services.async_call(call["domain"], call["service"], call["data"], blocking=False, context=context)
        except Exception as err:  # noqa: BLE001 – časovač nesmí shodit integraci
            _LOGGER.warning("Vi Boost: návrat %s se nepovedl: %s", call, err)


async def async_setup(hass: HomeAssistant) -> None:
    """Načte uložené časovače (jen jednou za běh HA)."""
    if DATA_BOOST in hass.data:
        return
    timers = BoostTimers(hass)
    hass.data[DATA_BOOST] = timers
    await timers.async_load()


def get(hass: HomeAssistant) -> BoostTimers | None:
    return hass.data.get(DATA_BOOST)
