"""Úložiště Nastavení Vi v .storage/vi.settings.

Schéma (verze 1.4):
{
  "defaults": {"tokens": {...}},                 # výchozí vzhled (mění jen správce)
  "users": {"<user_id>": {"tokens": {...}}},     # můj vzhled: osobní úpravy každého uživatele
  "presets": {"<klíč>": [{"name": "...", "values": {"<entity_id>": 3}}]}
                                                 # vlastní předvolby karet (ekvalizér…), společné
  "names": {"<MAC>": "Televize"}                 # názvy zařízení na Mapě sítě (mění jen správce)
}
Profily zařízení přibudou v další verzi schématu s migrací.
"""

from __future__ import annotations

import copy
import logging
import re
from collections.abc import Callable
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

STORAGE_KEY = f"{DOMAIN}.settings"
STORAGE_VERSION = 1
STORAGE_MINOR_VERSION = 4

TOKEN_NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
TOKEN_VALUE_FORBIDDEN_RE = re.compile(r"[;{}<>\\]")
MAX_TOKENS = 500
MAX_VALUE_LENGTH = 1000  # přechody pozadí bývají dlouhé (komentář 190)
PRESET_KEY_RE = re.compile(r"^[a-z0-9_]+:[a-z0-9_.]+$")
MAX_PRESET_KEYS = 200
MAX_PRESETS = 30
MAX_PRESET_VALUES = 32
NAME_ID_RE = re.compile(r"^[a-z0-9:_.\-]{1,64}$")
MAX_NAMES = 1000
MAX_NAME_LENGTH = 60
ENTITY_ID_RE = re.compile(r"^[a-z0-9_]+\.[a-z0-9_]+$")

# Co se změnilo: výchozí vzhled (týká se všech), nebo vzhled jednoho uživatele.
SCOPE_DEFAULTS = "defaults"
SCOPE_USER = "user"

Listener = Callable[[str, str | None], None]


def empty_settings() -> dict[str, Any]:
    return {"defaults": {"tokens": {}}, "users": {}, "presets": {}, "names": {}}


def validate_presets(presets: Any) -> list[dict[str, Any]]:
    """Ověří seznam vlastních předvoleb: název a hodnoty entit (čísla). Vyhodí ValueError."""
    if not isinstance(presets, list) or len(presets) > MAX_PRESETS:
        raise ValueError("presets must be a list (max 30)")
    clean: list[dict[str, Any]] = []
    for item in presets:
        if not isinstance(item, dict):
            raise ValueError("preset must be an object")
        name = item.get("name")
        values = item.get("values")
        if not isinstance(name, str) or not 0 < len(name.strip()) <= 40 or TOKEN_VALUE_FORBIDDEN_RE.search(name):
            raise ValueError("invalid preset name")
        if not isinstance(values, dict) or len(values) > MAX_PRESET_VALUES:
            raise ValueError("invalid preset values")
        vals: dict[str, float] = {}
        for entity_id, value in values.items():
            if not isinstance(entity_id, str) or not ENTITY_ID_RE.match(entity_id):
                raise ValueError(f"invalid entity: {entity_id!r}")
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                raise ValueError(f"invalid value for {entity_id}")
            vals[entity_id] = float(value)
        clean.append({"name": name.strip(), "values": vals})
    return clean


def validate_name(device: Any, name: Any) -> str:
    """Ověří název zařízení na Mapě sítě (prázdný = původní). Vyhodí ValueError."""
    if not isinstance(device, str) or not NAME_ID_RE.match(device):
        raise ValueError("invalid device")
    if not isinstance(name, str) or len(name.strip()) > MAX_NAME_LENGTH or not name.isprintable():
        raise ValueError("invalid name")
    return name.strip()


def validate_tokens(tokens: Any) -> dict[str, str]:
    """Ověří tokeny ze vstupu. Vyhodí ValueError s popisem chyby."""
    if not isinstance(tokens, dict):
        raise ValueError("tokens must be an object")
    if len(tokens) > MAX_TOKENS:
        raise ValueError("too many tokens")
    clean: dict[str, str] = {}
    for name, value in tokens.items():
        if not isinstance(name, str) or not TOKEN_NAME_RE.match(name):
            raise ValueError(f"invalid token name: {name!r}")
        if not isinstance(value, str) or len(value) > MAX_VALUE_LENGTH:
            raise ValueError(f"invalid value for {name}")
        if TOKEN_VALUE_FORBIDDEN_RE.search(value):
            raise ValueError(f"forbidden characters in {name}")
        clean[name] = value.strip()
    return clean


class _ViStore(Store[dict[str, Any]]):
    """Store s migrací mezi verzemi schématu."""

    async def _async_migrate_func(
        self, old_major_version: int, old_minor_version: int, old_data: dict[str, Any]
    ) -> dict[str, Any]:
        _LOGGER.info(
            "Vi: migrace nastavení z verze %s.%s na %s.%s",
            old_major_version,
            old_minor_version,
            STORAGE_VERSION,
            STORAGE_MINOR_VERSION,
        )
        data = dict(old_data)
        if old_major_version == 1 and old_minor_version < 2:
            # 1.1 → 1.2: přibyly osobní profily uživatelů.
            data.setdefault("users", {})
        if old_major_version == 1 and old_minor_version < 3:
            # 1.2 → 1.3: přibyly vlastní předvolby karet.
            data.setdefault("presets", {})
        if old_major_version == 1 and old_minor_version < 4:
            # 1.3 → 1.4: přibyly názvy zařízení na Mapě sítě.
            data.setdefault("names", {})
        return data


class ViSettings:
    """Drží nastavení v paměti, ukládá je a oznamuje změny odběratelům."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store = _ViStore(
            hass, STORAGE_VERSION, STORAGE_KEY, minor_version=STORAGE_MINOR_VERSION
        )
        self._data: dict[str, Any] = empty_settings()
        self._listeners: list[Listener] = []

    async def async_load(self) -> None:
        stored = await self._store.async_load()
        if stored is None:
            return
        try:
            defaults = validate_tokens(stored.get("defaults", {}).get("tokens", {}))
        except (ValueError, AttributeError) as err:
            _LOGGER.error("Vi: výchozí vzhled je poškozený (%s), použije se vestavěný", err)
            defaults = {}
        users: dict[str, Any] = {}
        raw_users = stored.get("users", {})
        if isinstance(raw_users, dict):
            for user_id, profile in raw_users.items():
                try:
                    users[str(user_id)] = {"tokens": validate_tokens(profile.get("tokens", {}))}
                except (ValueError, AttributeError) as err:
                    _LOGGER.error("Vi: vzhled uživatele %s je poškozený (%s), vynechán", user_id, err)
        presets: dict[str, Any] = {}
        raw_presets = stored.get("presets", {})
        if isinstance(raw_presets, dict):
            for key, items in raw_presets.items():
                try:
                    if PRESET_KEY_RE.match(str(key)):
                        presets[str(key)] = validate_presets(items)
                except ValueError as err:
                    _LOGGER.error("Vi: předvolby %s jsou poškozené (%s), vynechány", key, err)
        names: dict[str, str] = {}
        raw_names = stored.get("names", {})
        if isinstance(raw_names, dict):
            for device, name in raw_names.items():
                try:
                    if clean := validate_name(device, name):
                        names[device] = clean
                except ValueError as err:
                    _LOGGER.error("Vi: název zařízení %s je poškozený (%s), vynechán", device, err)
        self._data = {"defaults": {"tokens": defaults}, "users": users, "presets": presets, "names": names}

    def snapshot_for(self, user_id: str | None) -> dict[str, Any]:
        """Nastavení pro jednoho uživatele: výchozí vzhled a jen jeho vlastní vzhled."""
        user = self._data["users"].get(user_id or "", {"tokens": {}})
        return {
            "defaults": copy.deepcopy(self._data["defaults"]),
            "user": copy.deepcopy(user),
        }

    async def async_set_default_tokens(self, tokens: Any) -> None:
        """Nahradí tokeny výchozího vzhledu (oprávnění kontroluje volající)."""
        self._data["defaults"]["tokens"] = validate_tokens(tokens)
        await self._save_and_notify(SCOPE_DEFAULTS, None)

    async def async_set_user_tokens(self, user_id: str, tokens: Any) -> None:
        """Nahradí tokeny vlastního vzhledu uživatele. Prázdné tokeny profil smažou."""
        clean = validate_tokens(tokens)
        if clean:
            self._data["users"][user_id] = {"tokens": clean}
        else:
            self._data["users"].pop(user_id, None)
        await self._save_and_notify(SCOPE_USER, user_id)

    def names(self) -> dict[str, str]:
        """Vlastní názvy zařízení na Mapě sítě."""
        return dict(self._data.get("names", {}))

    async def async_set_name(self, device: str, name: Any) -> None:
        """Přejmenuje zařízení na Mapě sítě; prázdný název vrátí původní (oprávnění kontroluje volající)."""
        clean = validate_name(device, name)
        store = self._data.setdefault("names", {})
        if clean:
            if device not in store and len(store) >= MAX_NAMES:
                raise ValueError("too many names")
            store[device] = clean
        else:
            store.pop(device, None)
        await self._store.async_save(self._data)

    def presets_for(self, key: str) -> list[dict[str, Any]]:
        """Vlastní předvolby pod klíčem (např. „eq:media_player.receiver“)."""
        return copy.deepcopy(self._data.get("presets", {}).get(key, []))

    async def async_set_presets(self, key: str, presets: Any) -> None:
        """Nahradí vlastní předvolby pod klíčem; prázdný seznam klíč smaže."""
        if not PRESET_KEY_RE.match(key):
            raise ValueError("invalid key")
        clean = validate_presets(presets)
        store = self._data.setdefault("presets", {})
        if clean:
            if key not in store and len(store) >= MAX_PRESET_KEYS:
                raise ValueError("too many preset groups")
            store[key] = clean
        else:
            store.pop(key, None)
        await self._store.async_save(self._data)

    async def _save_and_notify(self, scope: str, user_id: str | None) -> None:
        await self._store.async_save(self._data)
        for listener in list(self._listeners):
            listener(scope, user_id)

    @callback
    def async_listen(self, listener: Listener) -> Callable[[], None]:
        self._listeners.append(listener)

        @callback
        def _remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return _remove
