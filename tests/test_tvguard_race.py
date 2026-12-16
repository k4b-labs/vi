"""Doběh starého časovače TV nesmí zasáhnout nový časovač."""

import asyncio
import time
import unittest
from unittest.mock import AsyncMock, MagicMock

from ha_stubs import load

(mod,) = load("tvguard")
E = "media_player.tv"


def make(end):
    g = mod.TvGuard(MagicMock())
    g.items[E] = {"locked": False, "remote": None, "users": [], "end": end, "minutes": 5, "lock_after": True, "guarded": False}
    g._save = AsyncMock()
    g._notify = MagicMock()
    g._arm = MagicMock()
    g._turn_off = AsyncMock()
    g.hass.states.get = lambda _e: MagicMock(state="on")
    return g


async def main():
    old = time.time() - 1
    g = make(old + 600)  # časovač byl mezitím spuštěn znovu
    await g._expired(E, old)
    assert g.items[E]["end"] == old + 600 and not g.items[E]["locked"], "starý doběh zrušil nový časovač"
    g._turn_off.assert_not_called()
    g = make(old)  # platný doběh, ale během uložení přišel nový časovač
    async def save():
        g.items[E]["end"] = time.time() + 600
        g._rev[E] = g._rev.get(E, 0) + 1
    g._save = save
    await g._expired(E, old)
    g._turn_off.assert_not_called()
    g = make(old)  # platný doběh vypne a zamkne
    await g._expired(E, old)
    assert g.items[E]["locked"] and g.items[E]["guarded"]
    g._turn_off.assert_called_once()
    # Nechráněný přehrávač (bez uživatelů, bez zamykání): _save() záznam vyřadí, TV se přesto vypne.
    g = make(old)
    g.items[E]["lock_after"] = False
    async def save_drop():
        g.items.pop(E, None)
    g._save = save_drop
    await g._expired(E, old)
    g._turn_off.assert_called_once()
    # Odemčení během ukládání vypnutí zruší.
    g = make(old)
    async def save_unlock():
        g.items[E]["locked"] = False
        g.items[E]["lock_after"] = False
        g._rev[E] = g._rev.get(E, 0) + 1
    g._save = save_unlock
    await g._expired(E, old)
    g._turn_off.assert_not_called()
    # Změna jen ovladače během ukládání vypnutí nezruší.
    g = make(old)
    g.items[E]["lock_after"] = False
    async def save_remote():
        g._save = AsyncMock()
        await mod.TvGuard.async_set(g, E, remote="remote.tv")
    g._save = save_remote
    g._arm = MagicMock()
    g._enforce = MagicMock()
    await g._expired(E, old)
    g._turn_off.assert_called_once()
    # Chování přes plánovač (platí pro starou i novou verzi): starý časovač doběhne po startu nového.
    g = make(time.time() + 600)
    cbs, tasks = [], []
    mod.async_track_point_in_utc_time = lambda _h, cb, _t: cbs.append(cb) or (lambda: None)
    g.hass.async_create_task = lambda c: tasks.append(c)
    g._schedule(E)  # první časovač
    g.items[E]["end"] = time.time() + 900  # uživatel spustil nový časovač
    cbs[0](None)  # starý časovač doběhne
    for t in tasks:
        await t
    assert g.items[E]["end"] > time.time() + 800 and not g.items[E]["locked"], "starý časovač přerušil nový"
    g._turn_off.assert_not_called()


class Race(unittest.TestCase):
    def test_race(self):
        asyncio.run(main())


if __name__ == "__main__":
    unittest.main()
