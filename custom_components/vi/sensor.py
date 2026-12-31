"""Platforma sensor integrace Vi: co hraje Kodi (kodi.py), jen se zapnutou volbou, a síť UniFi (network.py), jen s přihlášením."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import kodi, network
from .kodi_entity import KodiEntity

ICONS = {
    "title": "mdi:movie-open-play",
    "channel": "mdi:television-classic",
    "source": "mdi:puzzle",
    "episode": "mdi:numeric",
    "plot": "mdi:text-long",
    "genre": "mdi:drama-masks",
    "year": "mdi:calendar",
    "start": "mdi:clock-start",
    "end": "mdi:clock-end",
    "next_title": "mdi:skip-next-circle-outline",
    "next_start": "mdi:clock-outline",
    "video": "mdi:video-high-definition",
    "audio": "mdi:surround-sound",
    "subtitle": "mdi:subtitles-outline",
}
TIMES = {"start", "end", "next_start"}


def value(key: str, info: dict[str, Any]) -> Any:
    """Hodnota senzoru z posledního stavu Kodi."""
    nxt = info.get("next") or {}
    if key == "episode":
        s, e = info.get("season"), info.get("episode")
        return f"S{s:02d}E{e:02d}" if s and e else f"E{e:02d}" if e else None
    raw = nxt.get(key[5:]) if key.startswith("next_") else info.get(key)
    if raw is None or raw == "":
        return None
    if key in TIMES:
        return datetime.fromisoformat(raw)
    # Stav entity smí mít nejvýše 255 znaků; celý popis je v atributu text.
    text = str(raw)
    return text if len(text) <= 255 else f"{text[:252]}…"


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    hubs = hass.data.get(network.DATA_HUBS, {})
    # Síť, ke které už Vi přihlášení nemá: její senzor by zůstal navždy nedostupný.
    registry = er.async_get(hass)
    for ent in er.async_entries_for_config_entry(registry, entry.entry_id):
        if str(ent.unique_id).startswith(network.UNIQUE) and str(ent.unique_id)[len(network.UNIQUE):] not in hubs:
            registry.async_remove(ent.entity_id)
    async_add_entities(NetworkSensor(hub) for hub in hubs.values())
    manager = kodi.get(hass)
    if manager is None or not manager.entities_on:
        return
    async_add_entities(KodiSensor(hass, manager, p, key) for i in manager.all_ids() if (p := manager.player(i)) for key in ICONS)


class KodiSensor(KodiEntity, SensorEntity):
    """Jeden údaj o tom, co Kodi hraje."""

    _unrecorded_attributes = frozenset({"text"})

    def __init__(self, hass: HomeAssistant, manager: kodi.KodiManager, player: kodi.KodiPlayer, key: str) -> None:
        super().__init__(hass, manager, player, key, "sensor")
        self._attr_icon = ICONS[key]
        if key in TIMES:
            self._attr_device_class = SensorDeviceClass.TIMESTAMP

    @property
    def native_value(self) -> Any:
        return value(self.key, self.player.info)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        return {"text": self.player.info.get("plot")} if self.key == "plot" and self.player.info.get("plot") else None


class NetworkSensor(SensorEntity):
    """Kolik zařízení je v síti; karta Mapa sítě podle něj pozná vlastní připojení Vi."""

    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_translation_key = "network_clients"
    _attr_icon = "mdi:lan"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _unrecorded_attributes = frozenset({"vi_network"})

    def __init__(self, hub: network.NetworkHub) -> None:
        self._hub = hub
        self._attr_unique_id = f"{network.UNIQUE}{hub.ident}"
        self._attr_translation_placeholders = {"name": str(hub.config.get("name") or "UniFi")}
        self._attr_extra_state_attributes = {"vi_network": hub.ident}

    async def async_added_to_hass(self) -> None:
        self._hub.update = self.async_write_ha_state

    async def async_will_remove_from_hass(self) -> None:
        self._hub.update = None

    @property
    def available(self) -> bool:
        return self._hub.error is None and self._hub.payload is not None

    @property
    def native_value(self) -> int | None:
        return None if self._hub.payload is None else len(self._hub.payload["clients"])
