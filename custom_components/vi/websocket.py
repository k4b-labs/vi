"""Websocket příkazy Vi.

- vi/settings/get        výchozí vzhled + můj vzhled (jen vlastní, nikdy cizí)
- vi/settings/subscribe  totéž hned a pak při každé změně, která se uživatele týká
- vi/settings/set        scope "user": můj vzhled (každý uživatel, jen sám sobě)
                           scope "defaults": výchozí vzhled (jen správce)
- vi/presets/get         vlastní předvolby karet pod klíčem (např. ekvalizér přehrávače)
- vi/presets/set         uloží je (každý přihlášený uživatel; společné pro všechny)
- vi/names/get           vlastní názvy zařízení na Mapě sítě
- vi/names/set           přejmenuje jedno zařízení, prázdný název vrátí původní (jen správce)
- vi/sleep/set           časovač vypnutí přehrávače (minutes 0 = zrušit); vrací konec v ms
- vi/sleep/get           kdy se přehrávač vypne (0 = žádný časovač)
- vi/tv/subscribe        zámek a časovač TV (hned a při každé změně; tvguard.py)
- vi/tv/set              zamknout / odemknout, časovač, po doběhnutí zamknout (správce a vybraní)
- vi/tv/users/get|set    kdo smí zámek a časovač měnit (jen správce)
- vi/notes/get           připomínky z testovacího HA (enabled = false v ostrém HA)
- vi/notes/set           uloží připomínky (jen testovací HA, viz notes.py)
- vi/navrhy/get          stav všech návrhů (zaškrtnutí, komentáře, odpovědi; jen testovací HA)
- vi/navrhy/set          uloží stav jednoho návrhu a vrátí, co je na disku (navrhy.py)
- vi/www/list            obrázky ve složce config/www pro výběr v editoru (jen správce, www.py)
- vi/media/mkdir         nová složka v Médiích, např. pro fotky rámečku (jen správce, media.py)
- vi/protect/day         události kamery UniFi Protect za den pro časovou osu (protect.py)
- vi/network/subscribe   živá síť UniFi z vlastního přihlášení Vi pro kartu Mapa sítě (network.py)
- vi/zigbee/subscribe    síť Zigbee ze Zigbee2MQTT pro kartu Topologie Zigbee (zigbee.py)
- vi/zigbee/scan         načíst novou mapu sítě Zigbee, jen správce
- vi/zigbee/auto         kdy se má mapa Zigbee načítat sama (bez day = vypnout), jen správce
- vi/kodi/subscribe      co hraje Kodi: pořad, časy, obrázek (kodi.py)
- vi/kodi/channels       kanály televize v Kodi a co na nich běží (kodi.py)
- vi/kodi/control        přehrávání v Kodi, ke kterému se HA nepřipojilo (kodi.py)
- vi/kodi/play           přepne Kodi na kanál, případně ho nejdřív spustí ovladačem TV (kodi.py)
- vi/strip/get           délky a barvy segmentů WLED pro kartu LED pásek (strip.py)
- vi/strip/colors        nastaví segmentům WLED až tři barvy (strip.py)
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import voluptuous as vol

import time

from homeassistant.auth.permissions.const import POLICY_CONTROL, POLICY_READ
from homeassistant.components import websocket_api
from homeassistant.components.http.auth import async_sign_path
from homeassistant.core import HomeAssistant, callback

from . import boost as vi_boost
from . import charge as vi_charge
from . import tvguard as vi_tvguard
from . import log as vi_log
from . import media as vi_media
from . import network as vi_network
from . import protect as vi_protect
from . import kodi as vi_kodi
from . import strip as vi_strip
from . import www as vi_www
from . import zigbee as vi_zigbee
from .const import DOMAIN

# Vývojové nástroje (Připomínky, Návrhy) jen ve vývojové verzi; vydání tyto soubory neobsahuje.
try:
    from . import navrhy as vi_navrhy
    from . import notes as vi_notes
except ImportError:  # pragma: no cover - vydání bez vývojových nástrojů
    vi_navrhy = vi_notes = None
from .store import SCOPE_DEFAULTS, SCOPE_USER

DATA_SETTINGS = f"{DOMAIN}_settings"


@callback
def async_register(hass: HomeAssistant) -> None:
    """Zaregistruje příkazy (jen jednou za běh HA)."""
    if hass.data.get(f"{DOMAIN}_ws_registered"):
        return
    websocket_api.async_register_command(hass, ws_get)
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_set)
    websocket_api.async_register_command(hass, ws_presets_get)
    websocket_api.async_register_command(hass, ws_presets_set)
    websocket_api.async_register_command(hass, ws_names_get)
    websocket_api.async_register_command(hass, ws_names_set)
    websocket_api.async_register_command(hass, ws_sleep_set)
    websocket_api.async_register_command(hass, ws_sleep_get)
    websocket_api.async_register_command(hass, ws_tv_subscribe)
    websocket_api.async_register_command(hass, ws_tv_set)
    websocket_api.async_register_command(hass, ws_tv_users_get)
    websocket_api.async_register_command(hass, ws_tv_users_set)
    if vi_notes is not None and vi_navrhy is not None:
        websocket_api.async_register_command(hass, ws_notes_get)
        websocket_api.async_register_command(hass, ws_notes_set)
        websocket_api.async_register_command(hass, ws_navrhy_get)
        websocket_api.async_register_command(hass, ws_navrhy_set)
    websocket_api.async_register_command(hass, ws_www_list)
    websocket_api.async_register_command(hass, ws_media_mkdir)
    websocket_api.async_register_command(hass, ws_protect_day)
    websocket_api.async_register_command(hass, ws_network_subscribe)
    websocket_api.async_register_command(hass, ws_zigbee_subscribe)
    websocket_api.async_register_command(hass, ws_zigbee_scan)
    websocket_api.async_register_command(hass, ws_zigbee_auto)
    websocket_api.async_register_command(hass, ws_kodi_subscribe)
    websocket_api.async_register_command(hass, ws_kodi_channels)
    websocket_api.async_register_command(hass, ws_kodi_play)
    websocket_api.async_register_command(hass, ws_kodi_control)
    websocket_api.async_register_command(hass, ws_strip_get)
    websocket_api.async_register_command(hass, ws_strip_colors)
    websocket_api.async_register_command(hass, ws_log_get)
    websocket_api.async_register_command(hass, ws_log_set)
    websocket_api.async_register_command(hass, ws_boost_get)
    websocket_api.async_register_command(hass, ws_boost_start)
    websocket_api.async_register_command(hass, ws_boost_stop)
    websocket_api.async_register_command(hass, ws_charge_subscribe)
    websocket_api.async_register_command(hass, ws_charge_start)
    websocket_api.async_register_command(hass, ws_charge_target)
    websocket_api.async_register_command(hass, ws_charge_stop)
    hass.data[f"{DOMAIN}_ws_registered"] = True


def _settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg_id: int):
    settings = hass.data.get(DATA_SETTINGS)
    if settings is None:
        connection.send_error(msg_id, "not_loaded", "Vi is not loaded")
    return settings


@websocket_api.websocket_command({vol.Required("type"): "vi/settings/get"})
@callback
def ws_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (settings := _settings(hass, connection, msg["id"])) is not None:
        connection.send_result(msg["id"], settings.snapshot_for(connection.user.id))


@websocket_api.websocket_command({vol.Required("type"): "vi/settings/subscribe"})
@callback
def ws_subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    if (settings := _settings(hass, connection, msg["id"])) is None:
        return
    user_id = connection.user.id

    @callback
    def _forward(scope: str, changed_user: str | None) -> None:
        # Změna vzhledu jiného uživatele se tohoto spojení netýká.
        if scope == SCOPE_USER and changed_user != user_id:
            return
        connection.send_message(
            websocket_api.event_message(msg["id"], settings.snapshot_for(user_id))
        )

    connection.subscriptions[msg["id"]] = settings.async_listen(_forward)
    connection.send_result(msg["id"])
    _forward(SCOPE_DEFAULTS, None)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/settings/set",
        vol.Required("scope"): vol.In([SCOPE_USER, SCOPE_DEFAULTS]),
        vol.Required("tokens"): dict,
    }
)
@websocket_api.async_response
async def ws_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    if (settings := _settings(hass, connection, msg["id"])) is None:
        return
    if msg["scope"] == SCOPE_DEFAULTS and not connection.user.is_admin:
        connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "Admin only")
        return
    try:
        if msg["scope"] == SCOPE_DEFAULTS:
            await settings.async_set_default_tokens(msg["tokens"])
        else:
            await settings.async_set_user_tokens(connection.user.id, msg["tokens"])
    except ValueError as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    connection.send_result(msg["id"], settings.snapshot_for(connection.user.id))


@websocket_api.websocket_command({vol.Required("type"): "vi/presets/get", vol.Required("key"): str})
@callback
def ws_presets_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (settings := _settings(hass, connection, msg["id"])) is not None:
        connection.send_result(msg["id"], settings.presets_for(msg["key"]))


@websocket_api.websocket_command(
    {vol.Required("type"): "vi/presets/set", vol.Required("key"): str, vol.Required("presets"): list}
)
@websocket_api.async_response
async def ws_presets_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    if (settings := _settings(hass, connection, msg["id"])) is None:
        return
    try:
        await settings.async_set_presets(msg["key"], msg["presets"])
    except ValueError as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    connection.send_result(msg["id"], settings.presets_for(msg["key"]))


@websocket_api.websocket_command({vol.Required("type"): "vi/names/get"})
@callback
def ws_names_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (settings := _settings(hass, connection, msg["id"])) is not None:
        connection.send_result(msg["id"], settings.names())


@websocket_api.websocket_command(
    {vol.Required("type"): "vi/names/set", vol.Required("device"): str, vol.Required("name"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_names_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    if (settings := _settings(hass, connection, msg["id"])) is None:
        return
    try:
        await settings.async_set_name(msg["device"], msg["name"])
    except ValueError as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    connection.send_result(msg["id"], settings.names())


def _may(connection: websocket_api.ActiveConnection, entity: str, policy: str) -> bool:
    """Má přihlášený uživatel k entitě právo (číst / ovládat)? Vi volá služby za něj, proto se ptá předem."""
    return connection.user.permissions.check_entity(entity, policy)


def _denied(connection: websocket_api.ActiveConnection, msg_id: int) -> None:
    connection.send_error(msg_id, websocket_api.ERR_UNAUTHORIZED, "Not allowed")


# Časovač vypnutí a zámek TV: jeden díl (tvguard.py), uložený na disk, po restartu HA pokračuje.
def _guard(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg_id: int):
    guard = vi_tvguard.get(hass)
    if guard is None:
        connection.send_error(msg_id, "not_loaded", "Vi is not loaded")
    return guard


PLAYER = vol.Match(vi_tvguard.PLAYER_RE.pattern)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/sleep/set",
        vol.Required("entity_id"): PLAYER,
        vol.Required("minutes"): vol.All(int, vol.Range(min=0, max=vi_tvguard.MAX_MINUTES)),
    }
)
@websocket_api.async_response
async def ws_sleep_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (guard := _guard(hass, connection, msg["id"])) is None:
        return
    entity = msg["entity_id"]
    if not _may(connection, entity, POLICY_CONTROL) or not guard.can_timer(entity, connection.user):
        _denied(connection, msg["id"])
        return
    # Zamknutí po doběhnutí smí měnit jen ten, kdo smí měnit zámek.
    await guard.async_set(entity, minutes=msg["minutes"], lock_after=False if guard.can_edit(entity, connection.user) else None)
    connection.send_result(msg["id"], {"end": guard.snapshot(msg["entity_id"], connection.user)["end"]})


@websocket_api.websocket_command({vol.Required("type"): "vi/sleep/get", vol.Required("entity_id"): str})
@callback
def ws_sleep_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not _may(connection, msg["entity_id"], POLICY_READ):
        _denied(connection, msg["id"])
        return
    if (guard := _guard(hass, connection, msg["id"])) is not None:
        connection.send_result(msg["id"], {"end": guard.snapshot(msg["entity_id"], connection.user)["end"]})


@websocket_api.websocket_command({vol.Required("type"): "vi/tv/subscribe", vol.Required("entity_id"): PLAYER})
@callback
def ws_tv_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Zámek a časovač TV hned a pak při každé změně (i z jiného zařízení nebo po doběhnutí)."""
    if (guard := _guard(hass, connection, msg["id"])) is None:
        return
    entity = msg["entity_id"]
    if not _may(connection, entity, POLICY_READ):
        _denied(connection, msg["id"])
        return

    @callback
    def _forward(changed: str) -> None:
        if changed == entity:
            connection.send_message(websocket_api.event_message(msg["id"], guard.snapshot(entity, connection.user)))

    connection.subscriptions[msg["id"]] = guard.async_listen(_forward)
    connection.send_result(msg["id"])
    _forward(entity)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/tv/set",
        vol.Required("entity_id"): PLAYER,
        vol.Optional("locked"): bool,
        vol.Optional("minutes"): vol.All(int, vol.Range(min=0, max=vi_tvguard.MAX_MINUTES)),
        vol.Optional("lock_after"): bool,
        vol.Optional("remote"): vol.Match(vi_tvguard.REMOTE_RE.pattern),
    }
)
@websocket_api.async_response
async def ws_tv_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (guard := _guard(hass, connection, msg["id"])) is None:
        return
    entity = msg["entity_id"]
    # Zámek jen správce a vybraní uživatelé; časovač u nechráněného přehrávače kdokoli.
    can_edit = guard.can_edit(entity, connection.user)
    allowed = can_edit if "locked" in msg else guard.can_timer(entity, connection.user)
    if not allowed or not _may(connection, entity, POLICY_CONTROL):
        _denied(connection, msg["id"])
        return
    lock_after, remote = msg.get("lock_after"), msg.get("remote")
    # Ovladač se později vypíná za uživatele, proto k němu musí mít právo.
    if remote and not _may(connection, remote, POLICY_CONTROL):
        remote = None
    if not can_edit:
        # Karta posílá lock_after a remote s každým časovačem: odmítnutí by rozbilo i dovolený časovač,
        # proto se jen vynechají. Ovladač se doplní, jen když ještě žádný není (jinak by TV nešla vypnout).
        lock_after = None
        if guard.remote(entity):
            remote = None
    await guard.async_set(entity, locked=msg.get("locked"), minutes=msg.get("minutes"), lock_after=lock_after, remote=remote)
    connection.send_result(msg["id"], guard.snapshot(entity, connection.user))


@websocket_api.websocket_command({vol.Required("type"): "vi/tv/users/get", vol.Required("entity_id"): PLAYER})
@websocket_api.require_admin
@callback
def ws_tv_users_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (guard := _guard(hass, connection, msg["id"])) is not None:
        connection.send_result(msg["id"], {"users": guard.users(msg["entity_id"])})


@websocket_api.websocket_command(
    {vol.Required("type"): "vi/tv/users/set", vol.Required("entity_id"): PLAYER, vol.Required("users"): [str]}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_tv_users_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (guard := _guard(hass, connection, msg["id"])) is None:
        return
    await guard.async_set_users(msg["entity_id"], msg["users"])
    connection.send_result(msg["id"], {"users": guard.users(msg["entity_id"])})


@websocket_api.websocket_command({vol.Required("type"): "vi/notes/get"})
@websocket_api.async_response
async def ws_notes_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    def _read() -> dict[str, Any]:
        if not vi_notes.enabled(hass, connection.user):
            return {"enabled": False, "notes": []}
        return {"enabled": True, "everyone": vi_notes.for_everyone(hass), "notes": vi_notes.load(hass)}

    connection.send_result(msg["id"], await hass.async_add_executor_job(_read))


@websocket_api.websocket_command({vol.Required("type"): "vi/notes/set", vol.Required("notes"): [dict]})
@websocket_api.async_response
async def ws_notes_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not await hass.async_add_executor_job(vi_notes.enabled, hass, connection.user):
        connection.send_error(msg["id"], "not_enabled", "Vi notes are only available in the test HA")
        return
    await hass.async_add_executor_job(vi_notes.save, hass, msg["notes"])
    connection.send_result(msg["id"], {"count": len(msg["notes"])})


@websocket_api.websocket_command({vol.Required("type"): "vi/navrhy/get"})
@websocket_api.async_response
async def ws_navrhy_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    def _read() -> dict[str, Any]:
        if not vi_navrhy.enabled(hass, connection.user):
            return {"enabled": False, "docs": {}}
        return {"enabled": True, "everyone": vi_notes.for_everyone(hass), "docs": vi_navrhy.load(hass)}

    connection.send_result(msg["id"], await hass.async_add_executor_job(_read))


@websocket_api.websocket_command(
    {vol.Required("type"): "vi/navrhy/set", vol.Required("name"): vol.Match(r"^[a-z0-9\-]{1,80}$"), vol.Required("doc"): dict}
)
@websocket_api.async_response
async def ws_navrhy_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not await hass.async_add_executor_job(vi_navrhy.enabled, hass, connection.user):
        connection.send_error(msg["id"], "not_enabled", "Vi proposals are only available in the test HA")
        return
    saved = await hass.async_add_executor_job(vi_navrhy.save_one, hass, msg["name"], msg["doc"])
    connection.send_result(msg["id"], {"doc": saved})


@websocket_api.websocket_command({vol.Required("type"): "vi/www/list", vol.Optional("path", default=""): str})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_www_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await hass.async_add_executor_job(vi_www.listing, hass, msg["path"]))


@websocket_api.websocket_command({vol.Required("type"): "vi/media/mkdir", vol.Required("parent"): str, vol.Required("name"): str})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_media_mkdir(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        folder = await hass.async_add_executor_job(vi_media.make_folder, hass, msg["parent"], msg["name"])
    except ValueError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], {"media_content_id": folder})


@websocket_api.websocket_command({vol.Required("type"): "vi/log/get", vol.Required("key"): vol.Match(vi_log.KEY_RE.pattern)})
@websocket_api.async_response
async def ws_log_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"entries": await vi_log.load(hass, msg["key"])})


@websocket_api.websocket_command(
    {vol.Required("type"): "vi/log/set", vol.Required("key"): vol.Match(vi_log.KEY_RE.pattern), vol.Required("entries"): [dict]}
)
@websocket_api.async_response
async def ws_log_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    await vi_log.save(hass, msg["key"], msg["entries"])
    connection.send_result(msg["id"], {"entries": await vi_log.load(hass, msg["key"])})


# Boost na čas (návrh 46 bod 1): časovač v HA, karta jen spustí a ukazuje odpočet.
def _boost(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg_id: int):
    timers = vi_boost.get(hass)
    if timers is None:
        connection.send_error(msg_id, "not_loaded", "Vi is not loaded")
    return timers


def _timers(timers: vi_boost.BoostTimers, connection: websocket_api.ActiveConnection) -> dict[str, Any]:
    """Časovače jen u entit, které uživatel smí vidět."""
    return {k: v for k, v in timers.snapshot().items() if _may(connection, k, POLICY_READ)}


@websocket_api.websocket_command({vol.Required("type"): "vi/boost/get"})
@callback
def ws_boost_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (timers := _boost(hass, connection, msg["id"])) is not None:
        connection.send_result(msg["id"], {"timers": _timers(timers, connection), "now": time.time()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/boost/start",
        vol.Required("entity"): vol.Match(vi_boost.ENTITY_RE.pattern),
        vol.Required("minutes"): vol.All(vol.Coerce(float), vol.Range(min=1, max=vi_boost.MAX_MINUTES)),
        vol.Required("start"): dict,
        vol.Required("restore"): dict,
    }
)
@websocket_api.async_response
async def ws_boost_start(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (timers := _boost(hass, connection, msg["id"])) is None:
        return
    if not _may(connection, msg["entity"], POLICY_CONTROL):
        _denied(connection, msg["id"])
        return
    if not await timers.async_start(msg["entity"], msg["minutes"], msg["start"], msg["restore"], connection.context(msg)):
        connection.send_error(msg["id"], "invalid", "Boost call not allowed")
        return
    connection.send_result(msg["id"], {"timers": _timers(timers, connection), "now": time.time()})


@websocket_api.websocket_command(
    {vol.Required("type"): "vi/boost/stop", vol.Required("entity"): vol.Match(vi_boost.ENTITY_RE.pattern), vol.Optional("restore", default=True): bool}
)
@websocket_api.async_response
async def ws_boost_stop(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (timers := _boost(hass, connection, msg["id"])) is None:
        return
    if not _may(connection, msg["entity"], POLICY_CONTROL):
        _denied(connection, msg["id"])
        return
    await timers.async_stop(msg["entity"], msg["restore"], context=connection.context(msg))
    connection.send_result(msg["id"], {"timers": _timers(timers, connection), "now": time.time()})


def _charge(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg_id: int):
    manager = vi_charge.get(hass)
    if manager is None:
        connection.send_error(msg_id, "not_loaded", "Vi is not loaded")
    return manager


SOC = vol.Match(vi_charge.SOC_RE.pattern)
TARGET = vol.All(vol.Coerce(float), vol.Range(min=1, max=100))


@websocket_api.websocket_command({vol.Required("type"): "vi/charge/subscribe", vol.Required("entity"): SOC})
@callback
def ws_charge_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Ruční nabíjení baterie hned a pak při každé změně."""
    if (manager := _charge(hass, connection, msg["id"])) is None:
        return
    entity = msg["entity"]
    if not _may(connection, entity, POLICY_READ):
        _denied(connection, msg["id"])
        return

    @callback
    def _forward(changed: str) -> None:
        if changed == entity:
            connection.send_message(websocket_api.event_message(msg["id"], manager.snapshot(entity)))

    connection.subscriptions[msg["id"]] = manager.async_listen(_forward)
    connection.send_result(msg["id"])
    _forward(entity)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/charge/start",
        vol.Required("entity"): SOC,
        vol.Required("target"): TARGET,
        vol.Required("start"): list,
        vol.Required("stop"): list,
        vol.Optional("delay", default=5): vol.All(vol.Coerce(float), vol.Range(min=0, max=vi_charge.MAX_DELAY)),
        vol.Optional("hold", default=vi_charge.HOLD_MIN): vol.All(vol.Coerce(float), vol.Range(min=0, max=vi_charge.MAX_HOLD)),
    }
)
@websocket_api.async_response
async def ws_charge_start(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (manager := _charge(hass, connection, msg["id"])) is None:
        return
    start, stop = vi_charge.clean_steps(msg["start"]), vi_charge.clean_steps(msg["stop"])
    if not start or not stop:
        connection.send_error(msg["id"], "invalid", "Steps not allowed")
        return
    # Vypnutí proběhne později bez uživatele, proto musí mít právo ke všem krokům hned.
    if not _may(connection, msg["entity"], POLICY_READ) or not all(_may(connection, s["entity"], POLICY_CONTROL) for s in [*start, *stop]):
        _denied(connection, msg["id"])
        return
    if err := await manager.async_start(msg["entity"], msg["target"], start, stop, msg["delay"], connection.context(msg), msg["hold"]):
        connection.send_error(msg["id"], err, (manager.error.pop(msg["entity"], "") if err == "failed" else "") or f"Manual charge: {err}")
        return
    connection.send_result(msg["id"], manager.snapshot(msg["entity"]))


def _may_charge(manager: vi_charge.ManualCharge, connection: websocket_api.ActiveConnection, entity: str) -> bool:
    return _may(connection, entity, POLICY_READ) and all(_may(connection, e, POLICY_CONTROL) for e in manager.entities(entity))


@websocket_api.websocket_command({vol.Required("type"): "vi/charge/target", vol.Required("entity"): SOC, vol.Required("target"): TARGET})
@websocket_api.async_response
async def ws_charge_target(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (manager := _charge(hass, connection, msg["id"])) is None:
        return
    if not _may_charge(manager, connection, msg["entity"]):
        _denied(connection, msg["id"])
        return
    if not await manager.async_target(msg["entity"], msg["target"]):
        connection.send_error(msg["id"], "not_running", "Manual charge is not running")
        return
    connection.send_result(msg["id"], manager.snapshot(msg["entity"]))


@websocket_api.websocket_command({vol.Required("type"): "vi/charge/stop", vol.Required("entity"): SOC})
@websocket_api.async_response
async def ws_charge_stop(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (manager := _charge(hass, connection, msg["id"])) is None:
        return
    if not _may_charge(manager, connection, msg["entity"]):
        _denied(connection, msg["id"])
        return
    await manager.async_stop(msg["entity"], connection.context(msg))
    connection.send_result(msg["id"], manager.snapshot(msg["entity"]))


@websocket_api.websocket_command(
    {vol.Required("type"): "vi/network/subscribe", vol.Required("entity"): vol.Match(r"^sensor\.[a-z0-9_]+$")}
)
@callback
def ws_network_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Mapu vidí jen ten, kdo smí číst senzor sítě."""
    if not _may(connection, msg["entity"], POLICY_READ):
        _denied(connection, msg["id"])
        return
    early: list[dict[str, Any]] = []
    ready = False

    @callback
    def send(event: dict[str, Any]) -> None:
        if ready:
            connection.send_message(websocket_api.event_message(msg["id"], event))
        else:
            early.append(event)

    stop = vi_network.subscribe(hass, msg["entity"], send)
    if stop is None:
        connection.send_error(msg["id"], "not_found", "UniFi network not found")
        return
    connection.subscriptions[msg["id"]] = stop
    connection.send_result(msg["id"])
    ready = True
    for event in early:
        send(event)


BRIDGE_ENTITY = vol.Match(r"^[a-z_]+\.[a-z0-9_]+$")


@websocket_api.websocket_command({vol.Required("type"): "vi/zigbee/subscribe", vol.Required("entity"): BRIDGE_ENTITY})
@callback
def ws_zigbee_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Mapu vidí jen ten, kdo smí číst entitu mostu Zigbee2MQTT."""
    if not _may(connection, msg["entity"], POLICY_READ):
        _denied(connection, msg["id"])
        return
    manager = vi_zigbee.get(hass)
    hub = manager.hub(msg["entity"]) if manager else None
    if hub is None:
        connection.send_error(msg["id"], "not_found", "Zigbee2MQTT bridge not found")
        return
    connection.send_result(msg["id"])
    connection.subscriptions[msg["id"]] = hub.join(lambda event: connection.send_message(websocket_api.event_message(msg["id"], event)))


@websocket_api.websocket_command({vol.Required("type"): "vi/zigbee/scan", vol.Required("entity"): BRIDGE_ENTITY})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_zigbee_scan(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Sběr mapy síť na několik minut zatíží, proto jen správce."""
    manager = vi_zigbee.get(hass)
    hub = manager.hub(msg["entity"]) if manager else None
    if hub is None:
        connection.send_error(msg["id"], "not_found", "Zigbee2MQTT bridge not found")
        return
    if (error := await hub.scan()) is not None:
        connection.send_error(msg["id"], error, "Zigbee2MQTT is not available")
        return
    connection.send_result(msg["id"])


@websocket_api.websocket_command({
    vol.Required("type"): "vi/zigbee/auto",
    vol.Required("entity"): BRIDGE_ENTITY,
    vol.Optional("day"): vol.All(int, vol.Range(min=-1, max=6)),
    vol.Optional("time", default="03:00"): vol.Match(r"^([01]\d|2[0-3]):[0-5]\d$"),
})
@websocket_api.require_admin
@callback
def ws_zigbee_auto(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Automatické načítání mapy: -1 = každý den, 0–6 = pondělí až neděle, bez day vypnuto."""
    manager = vi_zigbee.get(hass)
    if manager is None or not manager.set_auto(msg["entity"], msg.get("day"), msg["time"]):
        connection.send_error(msg["id"], "not_found", "Zigbee2MQTT bridge not found")
        return
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/protect/day",
        vol.Required("entity"): vol.Match(r"^camera\.[a-z0-9_]+$"),
        vol.Required("nvr"): str,
        vol.Required("camera"): str,
        vol.Required("start"): vol.All(vol.Coerce(int), vol.Range(min=0)),
        vol.Required("end"): vol.All(vol.Coerce(int), vol.Range(min=0)),
    }
)
@websocket_api.async_response
async def ws_protect_day(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not _may(connection, msg["entity"], POLICY_READ):
        _denied(connection, msg["id"])
        return
    # Správce smí vše; ostatním musí patřit právo k entitě právě této kamery.
    may_read = None if connection.user.is_admin else lambda entity: _may(connection, entity, POLICY_READ)
    try:
        day = await vi_protect.camera_day(hass, msg["nvr"], msg["camera"], msg["start"], msg["end"], may_read)
    except Exception as err:  # noqa: BLE001 – konzole neodpověděla; karta použije Média HA
        connection.send_error(msg["id"], "protect_failed", type(err).__name__)
        return
    if day is None:
        connection.send_error(msg["id"], "not_found", "UniFi Protect camera not found")
        return
    connection.send_result(msg["id"], day)


LIGHTS = vol.All([vol.Match(r"^light\.[a-z0-9_]+$")], vol.Length(min=1, max=64))
RGB = vol.All([vol.All(vol.Coerce(int), vol.Range(min=0, max=255))], vol.Length(min=3, max=3))


@websocket_api.websocket_command({vol.Required("type"): "vi/kodi/subscribe", vol.Required("entity_id"): PLAYER, vol.Optional("direct", default=False): bool})
@callback
def ws_kodi_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Co hraje Kodi, hned a při každé změně; přehrávač jiné integrace dostane prázdnou odpověď a nic se neděje."""
    entity = msg["entity_id"]
    if not _may(connection, entity, POLICY_READ):
        _denied(connection, msg["id"])
        return
    manager = vi_kodi.get(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "Vi is not loaded")
        return
    player = manager.player(entity)
    if player is None:
        connection.subscriptions[msg["id"]] = lambda: None
        connection.send_result(msg["id"])
        return
    # Podpis se mění jen s obrázkem, jinak by ho prohlížeč načítal při každé zprávě znovu.
    signed: dict[str, str | None] = {"key": None, "path": None}

    @callback
    def _forward() -> None:
        if player.image_key != signed["key"]:
            signed["key"] = player.image_key
            path = f"{vi_kodi.IMAGE_URL.format(entity_id=entity)}?v={player.image_key}"
            signed["path"] = async_sign_path(hass, path, timedelta(days=1), refresh_token_id=connection.refresh_token_id) if player.image_key else None
        connection.send_message(websocket_api.event_message(msg["id"], {**vi_kodi.message(player, signed["path"]), "logo": _signed_art(hass, connection, entity, player.info.get("logo"))}))

    connection.subscriptions[msg["id"]] = manager.listen(player, _forward, msg["direct"])
    connection.send_result(msg["id"])
    if player.info:
        _forward()


# Podepsané adresy obrázků ze seznamu: stejný obrázek má pro stejné přihlášení půl dne stejnou adresu, ať ho prohlížeč nestahuje znovu.
DATA_KODI_SIGNED = f"{DOMAIN}_kodi_signed"


def _signed_art(hass: HomeAssistant, connection: websocket_api.ActiveConnection, entity: str, key: str | None) -> str | None:
    if key is None:
        return None
    cache = hass.data.setdefault(DATA_KODI_SIGNED, {})
    slot = (connection.refresh_token_id, entity, key)
    known = cache.get(slot)
    if known is None or known[0] < time.time():
        if len(cache) > 5000:
            cache.clear()
        path = f"{vi_kodi.IMAGE_URL.format(entity_id=entity)}?k={key}"
        known = cache[slot] = (time.time() + 43200, async_sign_path(hass, path, timedelta(days=1), refresh_token_id=connection.refresh_token_id))
    return known[1]


@websocket_api.websocket_command({vol.Required("type"): "vi/kodi/channels", vol.Required("entity_id"): PLAYER})
@websocket_api.async_response
async def ws_kodi_channels(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Kanály a co na nich běží. Kodi, které neběží, dostane program z jiného Kodi (from)."""
    entity = msg["entity_id"]
    if not _may(connection, entity, POLICY_READ):
        _denied(connection, msg["id"])
        return
    manager = vi_kodi.get(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "Vi is not loaded")
        return
    got = await manager.guide(entity, lambda i: _may(connection, i, POLICY_READ))
    if got is None:
        connection.send_result(msg["id"], {"from": None, "groups": [], "channels": [], "login": manager.reachable(entity), "now": time.time() * 1000})
        return
    player, guide = got

    def _show(p: dict[str, Any] | None) -> dict[str, Any] | None:
        return p and {**p, "pic": _signed_art(hass, connection, player.entity_id, p["pic"])}

    channels = [
        {**c, "logo": _signed_art(hass, connection, player.entity_id, c["logo"]), "now": _show(c["now"])} for c in guide["channels"]
    ]
    connection.send_result(msg["id"], {"from": player.entity_id, "groups": guide["groups"], "channels": channels, "now": time.time() * 1000})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/kodi/play",
        vol.Required("entity_id"): PLAYER,
        vol.Required("channel"): vol.All(str, vol.Length(min=1, max=200)),
        vol.Optional("remote"): vol.Match(vi_tvguard.REMOTE_RE.pattern),
    }
)
@websocket_api.async_response
async def ws_kodi_play(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    entity, remote = msg["entity_id"], msg.get("remote")
    if not _may(connection, entity, POLICY_CONTROL) or (remote and not _may(connection, remote, POLICY_CONTROL)):
        _denied(connection, msg["id"])
        return
    manager = vi_kodi.get(hass)
    player = manager.player(entity) if manager is not None else None
    if player is None:
        connection.send_error(msg["id"], "not_found", "Not a Kodi player")
        return

    # Zamčená TV se nesmí spustit ani výběrem kanálu.
    guard = vi_tvguard.get(hass)
    if guard is not None and any(i["locked"] and (k == entity or (remote and i["remote"] == remote)) for k, i in guard.items.items()):
        connection.send_error(msg["id"], "locked", "TV is locked")
        return

    async def _start() -> None:
        tv = vi_kodi.launcher_of(hass, remote)
        if tv is not None and _may(connection, tv, POLICY_CONTROL):
            try:
                await hass.services.async_call("media_player", "play_media", {"entity_id": tv, "media_content_type": "app", "media_content_id": vi_kodi.PHILIPS_KODI}, blocking=True, context=connection.context(msg))
                return
            except Exception:  # noqa: BLE001 – televize neodpověděla nebo Kodi nezná: zkusí to ovladač
                pass
        await hass.services.async_call("remote", "turn_on", {"entity_id": remote, "activity": vi_kodi.KODI_APP}, blocking=False, context=connection.context(msg))

    st = hass.states.get(remote) if remote else None
    shown = st.attributes.get("current_activity") if st is not None and st.state == "on" else None
    connection.send_result(msg["id"], {"ok": await player.play(msg["channel"], _start if remote else None, start_first=shown != vi_kodi.KODI_APP)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/kodi/control",
        vol.Required("entity_id"): PLAYER,
        vol.Required("action"): vol.In(vi_kodi.CONTROLS),
        vol.Optional("position"): vol.All(vol.Coerce(float), vol.Range(min=0, max=604800)),
    }
)
@websocket_api.async_response
async def ws_kodi_control(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Přehrávání v přímém režimu; se spojením HA jdou povely jeho akcemi media_player."""
    entity = msg["entity_id"]
    if not _may(connection, entity, POLICY_CONTROL):
        _denied(connection, msg["id"])
        return
    manager = vi_kodi.get(hass)
    player = manager.player(entity) if manager is not None else None
    if player is None:
        connection.send_error(msg["id"], "not_found", "Not a Kodi player")
        return
    connection.send_result(msg["id"], {"ok": await player.control(msg["action"], msg.get("position"))})


@websocket_api.websocket_command({vol.Required("type"): "vi/strip/get", vol.Required("entities"): LIGHTS})
@websocket_api.async_response
async def ws_strip_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Délky a barvy segmentů WLED; jen světla, která uživatel smí číst."""
    may = [e for e in msg["entities"] if _may(connection, e, POLICY_READ)]
    connection.send_result(msg["id"], {"segments": await vi_strip.info(hass, may)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "vi/strip/colors",
        vol.Required("entities"): LIGHTS,
        vol.Required("colors"): vol.All([vol.Any(None, RGB)], vol.Length(min=1, max=3)),
    }
)
@websocket_api.async_response
async def ws_strip_colors(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Druhá a třetí barva WLED: uživatel musí smět ovládat každé ze světel."""
    if not all(_may(connection, e, POLICY_CONTROL) for e in msg["entities"]):
        _denied(connection, msg["id"])
        return
    try:
        done = await vi_strip.set_colors(hass, msg["entities"], msg["colors"])
    except Exception as err:  # noqa: BLE001 – pásek neodpověděl; chybu ukáže karta
        connection.send_error(msg["id"], "strip_failed", f"WLED: {type(err).__name__}")
        return
    if not done:
        connection.send_error(msg["id"], "not_found", "WLED segment not found")
        return
    connection.send_result(msg["id"], {"done": done})
