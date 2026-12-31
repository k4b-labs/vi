"""Uložená přihlášení Vi: podpoložky integrace, vidět a upravit je jde na její stránce v HA."""

from __future__ import annotations

import asyncio
from collections.abc import Mapping
from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er

from . import network, protect
from .unifi_console import Console, shared

KODI_LOGIN = "kodi_login"
UNIFI_LOGIN = "unifi_login"
# Kde je v podpoložce ID, ke kterému přihlášení patří: entita Kodi v registru.
KEY = {KODI_LOGIN: "entity"}
# Co účet na konzoli UniFi vidí: ID konzole (kamery v Protect) a ID sítě (Network). Aspoň jedno je vždy.
UNIFI_PARTS = ("console", "network")
ACCOUNT = ("host", "port", "username", "password", "verify_ssl")
# Když konzole po startu HA neodpovídá, zkusí se to znovu (s).
RETRY = (0, 120, 600, 1800)


def logins(entry: ConfigEntry, kind: str) -> dict[str, dict[str, Any]]:
    """Přihlášení jednoho druhu podle ID, ke kterému patří."""
    key = KEY[kind]
    return {s.data[key]: {k: v for k, v in s.data.items() if k != key} for s in entry.subentries.values() if s.subentry_type == kind}


def kodi_title(hass: HomeAssistant, reg_id: str, host: str) -> str:
    """Název v seznamu; hned po startu HA entita ještě nemá stav, proto i z registru."""
    ent = er.async_get(hass).async_get(reg_id)
    if ent is None:
        return f"Kodi ({host})"
    state = hass.states.get(ent.entity_id)
    device = dr.async_get(hass).async_get(ent.device_id) if ent.device_id else None
    name = ent.name or (state.name if state else None) or (device and (device.name_by_user or device.name)) or ent.original_name or ent.entity_id
    return f"{name} ({host})"


def _unifi(entry: ConfigEntry) -> list[ConfigSubentry]:
    return [s for s in entry.subentries.values() if s.subentry_type == UNIFI_LOGIN]


def protect_logins(entry: ConfigEntry) -> dict[str, dict[str, Any]]:
    """Přihlášení pro kamery podle ID konzole."""
    return {s.data["console"]: {k: s.data.get(k) for k in ACCOUNT} for s in _unifi(entry) if s.data.get("console")}


def network_logins(entry: ConfigEntry) -> dict[str, dict[str, Any]]:
    """Přihlášení pro síť podle ID sítě."""
    return {
        s.data["network"]: {**{k: s.data.get(k) for k in ACCOUNT}, "name": s.data.get("site_name"), "site": s.data.get("site")}
        for s in _unifi(entry) if s.data.get("network")
    }


def unifi_title(login: Mapping[str, Any]) -> str:
    return f"{login.get('name') or login.get('site_name') or 'UniFi'} ({login['host']})"


def unifi_unique_id(login: Mapping[str, Any]) -> str:
    """`_c_` = účet vidí kamery; podle toho editor karet pozná, že přihlášení pro kamery nechybí."""
    return f"{UNIFI_LOGIN}_c_{login['console']}" if login.get("console") else f"{UNIFI_LOGIN}_n_{login['network']}"


async def unifi_check(hass: HomeAssistant, login: dict[str, Any], old: Mapping[str, Any] | None = None) -> tuple[str | None, dict[str, Any]]:
    """Zkouška přihlášení: chyba (nebo None) a co účet vidí. Stačí kamery, nebo síť."""
    console = Console(hass, login)
    console.users += 1
    try:
        cameras, nvr, name = await protect.check(hass, login, console)
        if cameras == "invalid_auth":
            return cameras, {}
        net, ident, site_name, site = await network.check(hass, login, console)
        if net == "invalid_auth":
            return net, {}
    finally:
        console.close()
    seen: dict[str, Any] = {}
    if not cameras:
        seen |= {"console": nvr, "name": name}
    if not net:
        seen |= {"network": ident, "site": site, "site_name": site_name}
    if not seen:
        return "no_access" if "no_access" in (cameras, net) else "cannot_connect", {}
    # Aplikace, která teď jen neodpovídá, se u stejné konzole neztratí.
    if old and old.get("host") == login["host"]:
        for problem, keys in ((cameras, ("console", "name")), (net, ("network", "site", "site_name"))):
            if problem == "cannot_connect" and old.get(keys[0]):
                seen |= {k: old[k] for k in keys if k in old}
    return None, seen


def unifi_free(entry: ConfigEntry, seen: dict[str, Any], skip: ConfigSubentry | None = None) -> dict[str, Any]:
    """Bez kamer nebo sítě, které už má jiné uložené přihlášení."""
    out = dict(seen)
    for sub in _unifi(entry):
        if skip is not None and sub.subentry_id == skip.subentry_id:
            continue
        for part in UNIFI_PARTS:
            if out.get(part) and out[part] == sub.data.get(part):
                out.pop(part)
    return out


@callback
def _update(hass: HomeAssistant, entry: ConfigEntry, sub: ConfigSubentry, data: dict[str, Any]) -> None:
    hass.config_entries.async_update_subentry(entry, sub, data=data, title=unifi_title(data), unique_id=unifi_unique_id(data))


@callback
def async_complete(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Přihlášení, které zná jen kamery nebo jen síť, si po startu HA zjistí i druhou část (třeba převedené z dřívější podoby)."""
    for sub in _unifi(entry):
        if not all(sub.data.get(p) for p in UNIFI_PARTS):
            entry.async_create_background_task(hass, _complete(hass, entry, sub.subentry_id), f"vi unifi login {sub.subentry_id}")


async def _complete(hass: HomeAssistant, entry: ConfigEntry, sub_id: str) -> None:
    for wait in RETRY:
        await asyncio.sleep(wait)
        if (sub := entry.subentries.get(sub_id)) is None or all(sub.data.get(p) for p in UNIFI_PARTS):
            return
        login = {k: sub.data.get(k) for k in ACCOUNT}
        console = shared(hass, login)
        if sub.data.get("console"):
            problem, ident, name, site = await network.check(hass, login, console)
            seen = {"network": ident, "site_name": name, "site": site}
        else:
            problem, ident, name = await protect.check(hass, login, console)
            seen = {"console": ident, "name": name}
        if problem == "cannot_connect":
            continue
        # Mezitím mohl uživatel přihlášení upravit nebo odebrat.
        if problem or (now := entry.subentries.get(sub_id)) is None or now.data != sub.data:
            return
        if any(p in (free := unifi_free(entry, seen, now)) for p in UNIFI_PARTS):
            _update(hass, entry, now, {**now.data, **free})
        return
