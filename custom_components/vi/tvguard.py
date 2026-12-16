"""Zámek TV a časovač vypnutí (karta Média, 14. 12. 2026).

Nahrazuje vlastní automatizace: všechno běží v integraci, uloží se do .storage/vi.tvguard
a po restartu HA pokračuje.

- Zámek: zamčená TV se hned vypne. Hlídá se dvojím způsobem, protože samotná změna stavu
  u Android TV nestačila (po vynuceném vypnutí se stav neudržel a TV šla zase zapnout):
  1) hned při každé změně stavu přehrávače i ovladače (remote), i z unavailable / unknown,
  2) navíc kontrola každé 2 s, jen dokud je nějaká TV zamčená (čte stav v paměti HA,
     nevolá nic, dokud je TV vypnutá; žádná automatizace ani záznamy v historii).
- Časovač: po uplynutí TV vypne a (volba lock_after) zamkne. Spuštění časovače TV odemkne.
- Kdo smí měnit: správci a vybraní uživatelé (users); u chráněné TV to kontroluje integrace,
  ne jen karta. Nechráněný přehrávač (bez zámku a bez seznamu uživatelů) může časovačem
  vypnout kdokoli – dosavadní vi/sleep/* u reproduktorů.
"""

from __future__ import annotations

import logging
import re
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers.event import (
    async_track_point_in_utc_time,
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

DATA_TVGUARD = f"{DOMAIN}_tvguard"
PLAYER_RE = re.compile(r"^media_player\.[a-z0-9_]{1,100}$")
REMOTE_RE = re.compile(r"^remote\.[a-z0-9_]{1,100}$")
MAX_MINUTES = 12 * 60
POLL = timedelta(seconds=2)
# Mezi dvěma vynucenými vypnutími aspoň tolik sekund: příkaz vypnutí u Android TV je přepínač
# (POWER), druhý příkaz dřív, než se stav stihne změnit, by TV zase zapnul.
OFF_GAP = 4.0
ON_STATES = {"on", "playing", "paused", "buffering", "idle"}

Listener = Callable[[str], None]


def is_on(player: Any, remote: Any) -> bool:
    """TV je zapnutá: ovladač hlásí on, nebo přehrávač hraje / je zapnutý."""
    if remote is not None and getattr(remote, "state", None) == "on":
        return True
    return player is not None and getattr(player, "state", None) in ON_STATES


class TvGuard:
    """{přehrávač: {locked, remote, users, end, minutes, lock_after}}."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store = Store(hass, 1, f"{DOMAIN}.tvguard")
        self.items: dict[str, dict[str, Any]] = {}
        self._timers: dict[str, CALLBACK_TYPE] = {}
        self._watch: dict[str, CALLBACK_TYPE] = {}
        self._poll: CALLBACK_TYPE | None = None
        self._last_off: dict[str, float] = {}
        self._rev: dict[str, int] = {}
        self._listeners: list[Listener] = []
        self._started = False

    # ---------- načtení a uložení ----------

    async def async_load(self) -> None:
        data = await self.store.async_load() or {}
        for entity, item in (data.get("items") or {}).items():
            if PLAYER_RE.match(entity) and isinstance(item, dict):
                self.items[entity] = self._clean(item)

        # Hlídat až po startu HA: integrace TV musí být načtená (i pro časovač, který doběhl při vypnutém HA).
        async def _started(_hass: HomeAssistant) -> None:
            self._started = True
            for entity in list(self.items):
                self._arm(entity)

        async_at_started(self.hass, _started)

    @staticmethod
    def _clean(item: dict[str, Any]) -> dict[str, Any]:
        remote = item.get("remote")
        users = item.get("users")
        end = item.get("end")
        return {
            "locked": item.get("locked") is True,
            "remote": remote if isinstance(remote, str) and REMOTE_RE.match(remote) else None,
            "users": [u for u in users if isinstance(u, str)][:50] if isinstance(users, list) else [],
            "end": float(end) if isinstance(end, (int, float)) and end > 0 else 0.0,
            "minutes": int(item.get("minutes") or 0) if isinstance(item.get("minutes"), (int, float)) else 0,
            "lock_after": item.get("lock_after") is True,
            # Jednou zamčená TV zůstane chráněná (i odemčená časovačem): časovač pak mění jen ten, kdo smí.
            "guarded": item.get("guarded") is True or item.get("locked") is True,
        }

    async def _save(self) -> None:
        # Prázdné záznamy (nic nehlídá, nikdo nevybraný) se neukládají.
        self.items = {k: v for k, v in self.items.items() if v["guarded"] or v["users"] or v["end"]}
        await self.store.async_save({"items": self.items})

    def _item(self, entity: str) -> dict[str, Any]:
        return self.items.setdefault(entity, self._clean({}))

    # ---------- oprávnění a stav pro kartu ----------

    def protected(self, entity: str) -> bool:
        item = self.items.get(entity)
        return bool(item and (item["guarded"] or item["users"]))

    def can_edit(self, entity: str, user: Any) -> bool:
        """Správce vždy; jinak jen vybraní uživatelé. Nechráněný přehrávač: časovač smí každý (can_timer)."""
        if user is None:
            return False
        if getattr(user, "is_admin", False):
            return True
        return user.id in (self.items.get(entity) or {}).get("users", [])

    def can_timer(self, entity: str, user: Any) -> bool:
        return self.can_edit(entity, user) or not self.protected(entity)

    def snapshot(self, entity: str, user: Any) -> dict[str, Any]:
        item = self.items.get(entity) or self._clean({})
        return {
            "locked": item["locked"],
            "end": item["end"] * 1000 if item["end"] else 0,
            "minutes": item["minutes"],
            "lock_after": item["lock_after"],
            "protected": self.protected(entity),
            "can_edit": self.can_edit(entity, user),
            "can_timer": self.can_timer(entity, user),
            "now": time.time() * 1000,
        }

    def remote(self, entity: str) -> str | None:
        return (self.items.get(entity) or {}).get("remote")

    def users(self, entity: str) -> list[str]:
        return list((self.items.get(entity) or {}).get("users", []))

    @callback
    def async_listen(self, listener: Listener) -> CALLBACK_TYPE:
        self._listeners.append(listener)

        @callback
        def _remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return _remove

    def _notify(self, entity: str) -> None:
        for listener in list(self._listeners):
            try:
                listener(entity)
            except Exception as err:  # noqa: BLE001 – spadlé spojení nesmí shodit hlídání
                _LOGGER.debug("Vi TV: posluchač selhal: %s", err)

    # ---------- změny z karty ----------

    async def async_set(
        self,
        entity: str,
        *,
        locked: bool | None = None,
        minutes: int | None = None,
        lock_after: bool | None = None,
        remote: str | None = None,
    ) -> None:
        item = self._item(entity)
        # Doběh zneplatní jen nový či zrušený časovač a výslovné (od)zamčení; změna ovladače nebo lock_after ne.
        if minutes is not None or locked is not None:
            self._rev[entity] = self._rev.get(entity, 0) + 1
        if remote and REMOTE_RE.match(remote):
            item["remote"] = remote
        if lock_after is not None:
            item["lock_after"] = lock_after
        if minutes is not None:
            self._cancel_timer(entity)
            if minutes > 0:
                item["end"] = time.time() + min(minutes, MAX_MINUTES) * 60
                item["minutes"] = minutes
                # Spuštěný časovač TV odemkne (jako automatizace: zvolený čas = smí se dívat).
                if locked is None:
                    locked = False
            else:
                item["end"] = 0.0
                item["minutes"] = 0
        if locked is not None:
            item["locked"] = locked
            item["guarded"] = item["guarded"] or locked
        self._arm(entity)
        await self._save()
        self._notify(entity)
        if item["locked"]:
            self._enforce(entity, force=True)

    async def async_set_users(self, entity: str, users: list[str]) -> None:
        self._item(entity)["users"] = [u for u in users if isinstance(u, str)][:50]
        await self._save()
        self._notify(entity)

    # ---------- hlídání ----------

    def _arm(self, entity: str) -> None:
        """Podle záznamu zapne / vypne časovač a hlídání změn stavu."""
        if not self._started:
            return
        item = self.items.get(entity)
        if item and item["end"] and entity not in self._timers:
            self._schedule(entity)
        if item and item["locked"]:
            if entity not in self._watch:
                ids = [entity] + ([item["remote"]] if item["remote"] else [])

                @callback
                def _changed(_event: Event) -> None:
                    self._enforce(entity)

                self._watch[entity] = async_track_state_change_event(self.hass, ids, _changed)
        elif (unsub := self._watch.pop(entity, None)) is not None:
            unsub()
        locked_any = any(v["locked"] for v in self.items.values())
        if locked_any and self._poll is None:
            self._poll = async_track_time_interval(self.hass, self._poll_all, POLL)
        elif not locked_any and self._poll is not None:
            self._poll()
            self._poll = None

    @callback
    def _poll_all(self, _now: datetime) -> None:
        for entity, item in list(self.items.items()):
            if item["locked"]:
                self._enforce(entity)

    @callback
    def _enforce(self, entity: str, force: bool = False) -> None:
        """Zamčená a zapnutá TV → vypnout (nejvýš jednou za OFF_GAP s)."""
        item = self.items.get(entity)
        if not item or not item["locked"]:
            return
        player = self.hass.states.get(entity)
        remote = self.hass.states.get(item["remote"]) if item["remote"] else None
        if not is_on(player, remote):
            return
        now = time.monotonic()
        if not force and now - self._last_off.get(entity, -OFF_GAP) < OFF_GAP:
            return
        self._last_off[entity] = now
        self.hass.async_create_task(self._turn_off(entity, item["remote"], remote))

    async def _turn_off(self, entity: str, remote_id: str | None, remote: Any) -> None:
        # Jen jeden příkaz: ovladač, když hlásí zapnuto (Android TV Remote), jinak přehrávač.
        try:
            if remote_id and remote is not None and remote.state == "on":
                await self.hass.services.async_call("remote", "turn_off", {"entity_id": remote_id}, blocking=False)
            else:
                await self.hass.services.async_call("media_player", "turn_off", {"entity_id": entity}, blocking=False)
        except Exception as err:  # noqa: BLE001 – hlídání nesmí shodit integraci
            _LOGGER.warning("Vi TV: vypnutí %s se nepovedlo: %s", entity, err)

    def _schedule(self, entity: str) -> None:
        planned = self.items[entity]["end"]
        end = datetime.fromtimestamp(max(planned, time.time() + 1), tz=timezone.utc)

        @callback
        def _done(_now: datetime) -> None:
            self._timers.pop(entity, None)
            self.hass.async_create_task(self._expired(entity, planned))

        self._timers[entity] = async_track_point_in_utc_time(self.hass, _done, end)

    async def _expired(self, entity: str, planned: float | None = None) -> None:
        item = self.items.get(entity)
        # Mezitím se časovač spustil znovu nebo zrušil: tento doběh už neplatí.
        if not item or (planned is not None and item["end"] != planned):
            return
        item["end"] = 0.0
        item["minutes"] = 0
        if item["lock_after"]:
            item["locked"] = True
            # Bez toho by _save() záznam TV bez vybraných uživatelů zahodil a zámek by nedržel.
            item["guarded"] = True
        self._arm(entity)
        rev = self._rev.get(entity, 0)
        await self._save()
        self._notify(entity)
        # Během uložení přišla změna (nový časovač, odemčení): TV pak nevypínat. Záznam nechráněného
        # přehrávače _save() vyřadí z self.items, proto se nesrovnává jeho identita, ale číslo změny.
        if self._rev.get(entity, 0) != rev:
            return
        remote = self.hass.states.get(item["remote"]) if item["remote"] else None
        if is_on(self.hass.states.get(entity), remote):
            self._last_off[entity] = time.monotonic()
            await self._turn_off(entity, item["remote"], remote)

    def _cancel_timer(self, entity: str) -> None:
        if (unsub := self._timers.pop(entity, None)) is not None:
            unsub()

    def shutdown(self) -> None:
        for entity in list(self._timers):
            self._cancel_timer(entity)
        for unsub in self._watch.values():
            unsub()
        self._watch.clear()
        if self._poll is not None:
            self._poll()
            self._poll = None


async def async_setup(hass: HomeAssistant) -> None:
    """Načte uložené zámky a časovače (jen jednou za běh HA)."""
    if DATA_TVGUARD in hass.data:
        return
    guard = TvGuard(hass)
    hass.data[DATA_TVGUARD] = guard
    await guard.async_load()


def get(hass: HomeAssistant) -> TvGuard | None:
    return hass.data.get(DATA_TVGUARD)
