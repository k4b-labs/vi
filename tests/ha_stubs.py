"""Náhrada Home Assistantu pro testy integrace: spustí se bez instalace HA (jen Python)."""

import importlib
import sys
from pathlib import Path
from types import ModuleType
from unittest.mock import MagicMock

ROOT = Path(__file__).resolve().parent.parent


def _identity(x):
    return x


def load(*names: str) -> list[ModuleType]:
    """Načte moduly integrace Vi s náhradami modulů HA."""
    for name in (
        "voluptuous",
        "homeassistant",
        "homeassistant.auth",
        "homeassistant.auth.permissions",
        "aiohttp",
        "yarl",
        "homeassistant.components",
        "homeassistant.components.http",
        "homeassistant.components.http.auth",
        "homeassistant.helpers",
        "homeassistant.helpers.device_registry",
        "homeassistant.helpers.entity_registry",
        "homeassistant.helpers.event",
        "homeassistant.helpers.start",
        "homeassistant.helpers.storage",
        "homeassistant.helpers.http",
        "homeassistant.helpers.aiohttp_client",
        "homeassistant.config_entries",
        "homeassistant.util",
    ):
        sys.modules.setdefault(name, MagicMock())
    sys.modules["homeassistant.auth.permissions.const"] = MagicMock(POLICY_CONTROL="control", POLICY_READ="read")
    sys.modules["homeassistant.core"] = MagicMock(callback=_identity)
    ws = MagicMock(ERR_UNAUTHORIZED="unauthorized", require_admin=_identity, async_response=_identity)
    ws.websocket_command = lambda _schema: _identity
    sys.modules["homeassistant.components"].websocket_api = ws
    sys.modules["homeassistant.components.websocket_api"] = ws
    # Balíček bez spuštění __init__.py (ten potřebuje celé HA).
    pkg = ModuleType("vi")
    pkg.__path__ = [str(ROOT / "custom_components" / "vi")]
    sys.modules["vi"] = pkg
    return [importlib.import_module(f"vi.{n}") for n in names]
