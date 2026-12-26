"""Konstanty integrace Vi."""

from typing import Final

DOMAIN: Final = "vi"
VERSION: Final = "1.4.0"

# Sestavený balíček JavaScriptu (vzniká v frontend/ příkazem npm run build).
FRONTEND_DIR: Final = "frontend"
FRONTEND_FILE: Final = "vi.js"
# Adresa, na které integrace balíček zpřístupní prohlížeči.
FRONTEND_URL_BASE: Final = "/vi_static"

# Panel Nastavení Vi: položka „Vi“ v postranním menu, adresa /vi.
PANEL_URL_PATH: Final = "vi"
PANEL_TITLE: Final = "Vi"
PANEL_ICON: Final = "mdi:palette-swatch-variant"
# Vlastní element panelu, definovaný v vi.js.
PANEL_ELEMENT: Final = "vi-panel"
