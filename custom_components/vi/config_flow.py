"""Přidání integrace Vi přes uživatelské rozhraní."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback

from .const import DOMAIN
from .kodi import CONF_KODI_ENTITIES
from .support import CONF_SUPPORT_REMINDER


class ViConfigFlow(ConfigFlow, domain=DOMAIN):
    """Jediný krok: potvrzení přidání. Vi smí být nainstalované jen jednou."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(title="Vi", data={})
        return self.async_show_form(step_id="user")

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return ViOptionsFlow()


class ViOptionsFlow(OptionsFlow):
    """Nastavit: entity Kodi (výchozí vypnuto), připomínka podpory projektu (výchozí zapnuto)."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(data=user_input)
        o = self.config_entry.options
        return self.async_show_form(step_id="init", data_schema=vol.Schema({
            vol.Optional(CONF_KODI_ENTITIES, default=o.get(CONF_KODI_ENTITIES, False)): bool,
            vol.Optional(CONF_SUPPORT_REMINDER, default=o.get(CONF_SUPPORT_REMINDER, True)): bool,
        }))
