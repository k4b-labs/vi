"""Vi – skleněný designový systém pro Home Assistant.

Po přidání integrace:
- zpřístupní sestavený balíček vi.js prohlížeči,
- načte ho na každé stránce HA (karty jdou přidat bez ručního přidávání zdroje),
- zaregistruje panel Nastavení Vi (položka „Vi“ v menu, adresa /vi).
- načte Nastavení Vi z .storage a zpřístupní je přes websocket (store.py, websocket.py).
"""

from __future__ import annotations

import logging
from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.panel_custom import async_register_panel
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from . import boost, charge, kodi, logins, network, protect, support, timed_cover, tvguard, websocket, zigbee
from .store import ViSettings
from .websocket import DATA_SETTINGS
from .const import (
    DOMAIN,
    FRONTEND_DIR,
    FRONTEND_FILE,
    FRONTEND_URL_BASE,
    PANEL_ELEMENT,
    PANEL_ICON,
    PANEL_TITLE,
    PANEL_URL_PATH,
    VERSION,
)

_LOGGER = logging.getLogger(__name__)

PLATFORMS = ["cover", "image", "sensor"]

DATA_STATIC = f"{DOMAIN}_static_registered"
DATA_JS_URL = f"{DOMAIN}_js_url"


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Spustí integraci po přidání v Nastavení → Zařízení a služby."""
    settings = ViSettings(hass)
    await settings.async_load()
    hass.data[DATA_SETTINGS] = settings
    websocket.async_register(hass)
    await boost.async_setup(hass)
    await charge.async_setup(hass)
    await tvguard.async_setup(hass)
    # Rolety s polohou podle času (koment O86): entity platformy cover.
    await timed_cover.async_setup(hass)
    await zigbee.async_setup(hass)
    # Co hraje Kodi (O315, O325): pro karty vždy, entity jen se zapnutou volbou.
    kodi.async_setup(hass, entry.options.get(kodi.CONF_KODI_ENTITIES, False) is True, logins.logins(entry, logins.KODI_LOGIN))
    protect.async_setup(hass, logins.protect_logins(entry))
    network.async_setup(hass, logins.network_logins(entry))
    entry.async_on_unload(entry.add_update_listener(_options_changed))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    kodi.remove_empty_devices(hass, entry.entry_id)
    logins.async_complete(hass, entry)
    await support.async_setup_support(hass, DOMAIN, "Vi")

    js_file = Path(__file__).parent / FRONTEND_DIR / FRONTEND_FILE

    def _mtime() -> int | None:
        if not js_file.is_file():
            return None
        mtime = int(js_file.stat().st_mtime)
        # Verze pro zavaděč (vi-loader.js): nový vi.js se načte i bez restartu HA.
        (js_file.parent / "version.txt").write_text(f"{VERSION}-{mtime}", encoding="utf-8")
        return mtime

    mtime = await hass.async_add_executor_job(_mtime)
    if mtime is None:
        _LOGGER.error(
            "Vi: chybí sestavený soubor %s. Karty a panel Vi nebudou dostupné.", js_file
        )
        return True

    # Statickou cestu nejde odregistrovat, proto jen jednou za běh HA.
    if not hass.data.get(DATA_STATIC):
        await hass.http.async_register_static_paths(
            [StaticPathConfig(FRONTEND_URL_BASE, str(js_file.parent), cache_headers=False)]
        )
        hass.data[DATA_STATIC] = True

    # Načítá se zavaděč; ten si podle version.txt vezme aktuální vi.js (i po nasazení bez restartu).
    js_url = f"{FRONTEND_URL_BASE}/vi-loader.js?v={VERSION}-{mtime}"
    hass.data[DATA_JS_URL] = js_url
    frontend.add_extra_js_url(hass, js_url)

    await async_register_panel(
        hass,
        frontend_url_path=PANEL_URL_PATH,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        module_url=js_url,
        require_admin=False,
    )
    _LOGGER.info("Vi %s: balíček načten (%s), panel /%s zaregistrován", VERSION, js_url, PANEL_URL_PATH)
    return True


async def _options_changed(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Nová přihlášení platí hned; entity Kodi a sítě načtou jen dotčené platformy, zbytek Vi běží dál."""
    protect.async_setup(hass, logins.protect_logins(entry))
    net = network.async_setup(hass, logins.network_logins(entry))
    manager = kodi.get(hass)
    on = entry.options.get(kodi.CONF_KODI_ENTITIES, False) is True
    if manager is None:
        return
    kodis = logins.logins(entry, logins.KODI_LOGIN)
    same = set(kodis) == set(manager.logins)
    manager.set_logins(kodis)
    if manager.entities_on == on and (same or not on) and not net:
        return
    platforms = ["image", "sensor"]
    await hass.config_entries.async_unload_platforms(entry, platforms)
    manager.entities_on = on
    if not on:
        registry = er.async_get(hass)
        for ent in er.async_entries_for_config_entry(registry, entry.entry_id):
            if str(ent.unique_id).startswith("vi_kodi_"):
                registry.async_remove(ent.entity_id)
    await hass.config_entries.async_forward_entry_setups(entry, platforms)
    kodi.remove_empty_devices(hass, entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Uvolní integraci při odebrání nebo znovunačtení."""
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    if (mgr := hass.data.pop(timed_cover.DATA_TIMED, None)) is not None:
        mgr.unload()
    if (watch := hass.data.pop(kodi.DATA_KODI, None)) is not None:
        watch.unload()
    protect.async_unload(hass)
    network.async_unload(hass)
    zigbee.async_unload(hass)
    if js_url := hass.data.pop(DATA_JS_URL, None):
        frontend.remove_extra_js_url(hass, js_url)
    frontend.async_remove_panel(hass, PANEL_URL_PATH, warn_if_unknown=False)
    hass.data.pop(DATA_SETTINGS, None)
    return True
