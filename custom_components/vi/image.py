"""Platforma image integrace Vi: obrázek toho, co hraje Kodi (kodi.py), jen se zapnutou volbou."""

from __future__ import annotations

from homeassistant.components.image import ImageEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from . import kodi
from .kodi_entity import KodiEntity


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    manager = kodi.get(hass)
    if manager is None or not manager.entities_on:
        return
    async_add_entities(KodiImage(hass, manager, p) for i in manager.all_ids() if (p := manager.player(i)))


class KodiImage(KodiEntity, ImageEntity):
    """Obrázek pořadu, filmu nebo logo kanálu."""

    def __init__(self, hass: HomeAssistant, manager: kodi.KodiManager, player: kodi.KodiPlayer) -> None:
        ImageEntity.__init__(self, hass)
        KodiEntity.__init__(self, hass, manager, player, "picture", "image")
        self._shown: str | None = None

    @callback
    def _refreshed(self) -> None:
        if self.player.image_key != self._shown:
            self._shown = self.player.image_key
            self._attr_image_last_updated = dt_util.utcnow() if self._shown else None
        super()._refreshed()

    async def async_image(self) -> bytes | None:
        got = self.player.image()
        if got is None:
            return None
        self._attr_content_type = got[1]
        return got[0]
