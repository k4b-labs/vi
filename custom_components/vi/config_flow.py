"""Přidání integrace Vi, její nastavení a přihlášení (Nastavení → Zařízení a služby → Vi).

Přihlášení ke Kodi a k UniFi (jedno pro kamery i síť) zadává uživatel přímo pro Vi; z integrací těchto zařízení se nic nepřebírá.
Každé je podpoložkou integrace: je vidět na její stránce, jde tam upravit i odebrat.
Uložené heslo se do formuláře nikdy nevrací.
"""

from __future__ import annotations

from typing import Any
from urllib.parse import urlsplit

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentryFlow,
    OptionsFlow,
    SubentryFlowResult,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.selector import (
    EntitySelector,
    EntitySelectorConfig,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

from . import kodi
from .const import DOMAIN
from .kodi import CONF_KODI_ENTITIES
from .logins import (
    KEY,
    KODI_LOGIN,
    UNIFI_LOGIN,
    UNIFI_PARTS,
    kodi_title,
    logins,
    unifi_check,
    unifi_free,
    unifi_title,
    unifi_unique_id,
)
from .support import CONF_SUPPORT_REMINDER

PORT = vol.All(vol.Coerce(int), vol.Range(min=1, max=65535))
PASSWORD = TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD, autocomplete="new-password"))


def login_from(user_input: dict[str, Any], old: dict[str, Any], flags: tuple[str, ...]) -> dict[str, Any]:
    """Přihlášení z formuláře. Prázdné heslo = beze změny, ale jen pro stejnou adresu a jméno: jinam se staré heslo nepošle."""
    out = {
        "host": str(user_input["host"]).strip().strip("[]"),
        "port": user_input["port"],
        "username": str(user_input.get("username") or "").strip(),
        "password": user_input.get("password") or "",
        **{f: user_input.get(f) is True for f in flags},
    }
    if not out["password"] and all(out[k] == old.get(k) for k in ("host", "port", "username")):
        out["password"] = old.get("password") or ""
    return out


def valid_host(host: str) -> bool:
    """Jen název nebo IP adresa, bez http:// a cesty."""
    return bool(host) and not any(c in host for c in "/?#@ \\")


def console_host(hass: HomeAssistant, platform: str = "unifiprotect") -> str:
    """Adresa konzole UniFi ze stránky jejího zařízení v HA, jen jako návrh do formuláře."""
    registry = dr.async_get(hass)
    for entry in hass.config_entries.async_entries(platform):
        for device in dr.async_entries_for_config_entry(registry, entry.entry_id):
            # Integrace UniFi má adresu konzole u routeru; u klientů žádná není.
            try:
                if host := urlsplit(str(device.configuration_url or "")).hostname:
                    return host
            except ValueError:
                continue
    return ""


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

    @classmethod
    @callback
    def async_get_supported_subentry_types(cls, config_entry: ConfigEntry) -> dict[str, type[ConfigSubentryFlow]]:
        return {KODI_LOGIN: KodiLoginFlow, UNIFI_LOGIN: UnifiLoginFlow}


class ViOptionsFlow(OptionsFlow):
    """Nastavit: obecné volby."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        o = self.config_entry.options
        if user_input is not None:
            return self.async_create_entry(data={**o, **user_input})
        return self.async_show_form(step_id="init", data_schema=vol.Schema({
            vol.Optional(CONF_KODI_ENTITIES, default=o.get(CONF_KODI_ENTITIES, False)): bool,
            vol.Optional(CONF_SUPPORT_REMINDER, default=o.get(CONF_SUPPORT_REMINDER, True)): bool,
        }))


class LoginFlow(ConfigSubentryFlow):
    """Společné pro všechna přihlášení: nové, nebo úprava uloženého."""

    kind = ""

    def _old(self) -> dict[str, Any]:
        """Uložené přihlášení, které se upravuje; u nového prázdné."""
        return dict(self._get_reconfigure_subentry().data) if self.source == "reconfigure" else {}

    def _store(self, ident: str, title: str, login: dict[str, Any]) -> SubentryFlowResult:
        data = {**login, KEY[self.kind]: ident}
        unique_id = f"{self.kind}_{ident}"
        if self.source == "reconfigure":
            sub = self._get_reconfigure_subentry()
            if ident != sub.data[KEY[self.kind]] and ident in logins(self._get_entry(), self.kind):
                return self.async_abort(reason="already_configured")
            return self.async_update_and_abort(self._get_entry(), sub, title=title, data=data, unique_id=unique_id)
        if ident in logins(self._get_entry(), self.kind):
            return self.async_abort(reason="already_configured")
        return self.async_create_entry(title=title, data=data, unique_id=unique_id)


class KodiLoginFlow(LoginFlow):
    """Přihlášení k jednomu Kodi."""

    kind = KODI_LOGIN
    _ident = ""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Které Kodi."""
        errors: dict[str, str] = {}
        if user_input is not None:
            ent = er.async_get(self.hass).async_get(user_input["entity"])
            if ent is None or ent.platform != kodi.KODI:
                errors["entity"] = "not_kodi"
            elif ent.id in logins(self._get_entry(), self.kind):
                errors["entity"] = "already_configured"
            else:
                # Podle ID v registru: přejmenování entity přihlášení nezruší.
                self._ident = ent.id
                return await self.async_step_login()
        return self.async_show_form(step_id="user", errors=errors, data_schema=vol.Schema({
            vol.Required("entity"): EntitySelector(EntitySelectorConfig(integration=kodi.KODI, domain="media_player")),
        }))

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        self._ident = self._old()[KEY[self.kind]]
        return await self.async_step_login()

    async def async_step_login(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        old = self._old()
        errors: dict[str, str] = {}
        if user_input is not None:
            login = login_from(user_input, old, ("ssl",))
            if not valid_host(login["host"]):
                errors["host"] = "invalid_host"
            elif (problem := await kodi.check(self.hass, login)) and not (problem == "cannot_connect" and user_input.get("save_anyway")):
                errors["base"] = problem
            else:
                return self._store(self._ident, kodi_title(self.hass, self._ident, login["host"]), login)
        shown = user_input or old
        return self.async_show_form(step_id="login", errors=errors, data_schema=vol.Schema({
            vol.Required("host", default=shown.get("host", vol.UNDEFINED)): str,
            vol.Required("port", default=shown.get("port", 8080)): PORT,
            vol.Optional("ssl", default=shown.get("ssl", False)): bool,
            vol.Optional("username", description={"suggested_value": shown.get("username", "")}): str,
            vol.Optional("password"): PASSWORD,
            # Kodi v televizi bývá vypnuté; přihlášení jde uložit i tak.
            vol.Optional("save_anyway", default=False): bool,
        }))


class UnifiLoginFlow(LoginFlow):
    """Jedno přihlášení ke konzoli UniFi: kamery (Protect) i síť (Network)."""

    kind = UNIFI_LOGIN
    _found: dict[str, Any] = {}

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return await self.async_step_login()

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return await self.async_step_login()

    def _save(self) -> SubentryFlowResult:
        login = self._found
        title, unique_id = unifi_title(login), unifi_unique_id(login)
        if self.source == "reconfigure":
            return self.async_update_and_abort(self._get_entry(), self._get_reconfigure_subentry(), title=title, data=login, unique_id=unique_id)
        return self.async_create_entry(title=title, data=login, unique_id=unique_id)

    async def async_step_login(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        old = self._old()
        errors: dict[str, str] = {}
        if user_input is not None:
            login = login_from(user_input, old, ("verify_ssl",))
            if not valid_host(login["host"]):
                errors["host"] = "invalid_host"
            elif not login["username"] or not login["password"]:
                errors["base"] = "invalid_auth"
            else:
                problem, seen = await unifi_check(self.hass, login, old)
                if problem:
                    errors["base"] = problem
                else:
                    skip = self._get_reconfigure_subentry() if self.source == "reconfigure" else None
                    self._found = {**login, **unifi_free(self._get_entry(), seen, skip)}
                    if not any(k in self._found for k in UNIFI_PARTS):
                        return self.async_abort(reason="already_configured")
                    # Účet vidí jen část: říct to hned, ne až na prázdné kartě.
                    if "network" not in seen:
                        return await self.async_step_only_cameras()
                    if "console" not in seen:
                        return await self.async_step_only_network()
                    return self._save()
        shown = user_input or old
        return self.async_show_form(step_id="login", errors=errors, data_schema=vol.Schema({
            vol.Required("host", default=shown.get("host") or console_host(self.hass) or console_host(self.hass, "unifi") or vol.UNDEFINED): str,
            vol.Required("port", default=shown.get("port", 443)): PORT,
            vol.Required("username", default=shown.get("username", vol.UNDEFINED)): str,
            vol.Optional("password"): PASSWORD,
            vol.Optional("verify_ssl", default=shown.get("verify_ssl", False)): bool,
        }))

    async def async_step_only_cameras(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return self._save() if user_input is not None else self.async_show_form(step_id="only_cameras", data_schema=vol.Schema({}))

    async def async_step_only_network(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return self._save() if user_input is not None else self.async_show_form(step_id="only_network", data_schema=vol.Schema({}))
