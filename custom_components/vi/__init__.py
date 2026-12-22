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

from . import boost, support, timed_cover, tvguard, websocket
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

PLATFORMS = ["cover"]

DATA_STATIC = f"{DOMAIN}_static_registered"
DATA_JS_URL = f"{DOMAIN}_js_url"


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Spustí integraci po přidání v Nastavení → Zařízení a služby."""
    settings = ViSettings(hass)
    await settings.async_load()
    hass.data[DATA_SETTINGS] = settings
    websocket.async_register(hass)
    await boost.async_setup(hass)
    await tvguard.async_setup(hass)
    # Rolety s polohou podle času (koment O86): entity platformy cover.
    await timed_cover.async_setup(hass)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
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


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Uvolní integraci při odebrání nebo znovunačtení."""
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    if (mgr := hass.data.pop(timed_cover.DATA_TIMED, None)) is not None:
        mgr.unload()
    if js_url := hass.data.pop(DATA_JS_URL, None):
        frontend.remove_extra_js_url(hass, js_url)
    frontend.async_remove_panel(hass, PANEL_URL_PATH, warn_if_unknown=False)
    hass.data.pop(DATA_SETTINGS, None)
    return True
