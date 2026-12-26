"""Společný základ entit Kodi (sensor.py, image.py); vznikají jen se zapnutou volbou v nastavení integrace Vi."""

from __future__ import annotations

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity import Entity

from .const import DOMAIN
from .kodi import KodiManager, KodiPlayer


class KodiEntity(Entity):
    """Entita jednoho Kodi, mění se s každou odpovědí."""

    _attr_should_poll = False
    _attr_has_entity_name = True

    def __init__(self, hass: HomeAssistant, manager: KodiManager, player: KodiPlayer, key: str, domain: str) -> None:
        self.manager = manager
        self.player = player
        self.key = key
        self._attr_translation_key = f"kodi_{key}"
        ent = er.async_get(hass).async_get(player.entity_id)
        self._attr_unique_id = f"vi_kodi_{ent.id if ent else player.entity_id}_{key}"
        self.entity_id = f"{domain}.{player.entity_id.split('.', 1)[1]}_{key}"
        # Vlastní zařízení se jménem Kodi: novější HA cizí zařízení nesdílí a všechna Kodi by se jmenovala „Vi“.
        device = dr.async_get(hass).async_get(ent.device_id) if ent and ent.device_id else None
        entry = hass.config_entries.async_get_entry(ent.config_entry_id) if ent and ent.config_entry_id else None
        name = (ent and ent.name) or (device and (device.name_by_user or device.name)) or (entry and entry.title) or "Kodi"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, f"kodi_{ent.id if ent else player.entity_id}")}, name=name, manufacturer="Kodi", model="Vi")

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(self.manager.listen(self.player, self._refreshed))

    @callback
    def _refreshed(self) -> None:
        self.async_write_ha_state()
