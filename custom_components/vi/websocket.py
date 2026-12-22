"""Websocket příkazy Vi.

- vi/settings/get        výchozí vzhled + můj vzhled (jen vlastní, nikdy cizí)
- vi/settings/subscribe  totéž hned a pak při každé změně, která se uživatele týká
- vi/settings/set        scope "user": můj vzhled (každý uživatel, jen sám sobě)
                           scope "defaults": výchozí vzhled (jen správce)
- vi/presets/get         vlastní předvolby karet pod klíčem (např. ekvalizér přehrávače)
- vi/presets/set         uloží je (každý přihlášený uživatel; společné pro všechny)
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
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

import time

from homeassistant.auth.permissions.const import POLICY_CONTROL, POLICY_READ
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from . import boost as vi_boost
from . import tvguard as vi_tvguard
from . import log as vi_log
from . import media as vi_media
from . import protect as vi_protect
from . import www as vi_www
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
    websocket_api.async_register_command(hass, ws_log_get)
    websocket_api.async_register_command(hass, ws_log_set)
    websocket_api.async_register_command(hass, ws_boost_get)
    websocket_api.async_register_command(hass, ws_boost_start)
    websocket_api.async_register_command(hass, ws_boost_stop)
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
        connection.send_error(msg["id"], "protect_failed", str(err) or type(err).__name__)
        return
    if day is None:
        connection.send_error(msg["id"], "not_found", "UniFi Protect camera not found")
        return
    connection.send_result(msg["id"], day)
