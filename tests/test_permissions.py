"""Vi volá služby za uživatele, proto musí sama ověřit jeho práva k entitě."""

import asyncio
import unittest
from unittest.mock import AsyncMock, MagicMock

from ha_stubs import load

boost, tvguard, ws = load("boost", "tvguard", "websocket")

FAN, FAN2, TV, REMOTE = "fan.a", "fan.b", "media_player.tv", "remote.tv"
START = {"service": "turn_on"}
STOP = {"service": "turn_off"}


def conn(control=(), read=(), admin=False):
    c = MagicMock()
    c.user.id = "u1"
    c.user.is_admin = admin
    c.user.permissions.check_entity = lambda e, p: admin or e in control or (p == "read" and e in read)
    c.context = lambda msg: f"ctx{msg['id']}"
    return c


class Boost(unittest.TestCase):
    def setUp(self):
        self.hass = MagicMock()
        self.hass.services.async_call = AsyncMock()
        self.timers = boost.BoostTimers(self.hass)
        self.timers.store.async_save = AsyncMock()
        self.timers._schedule = MagicMock()
        self.hass.data = {boost.DATA_BOOST: self.timers}

    def start(self, c, entity=FAN):
        asyncio.run(ws.ws_boost_start(self.hass, c, {"id": 1, "entity": entity, "minutes": 5, "start": START, "restore": STOP}))

    def test_start_needs_control(self):
        c = conn(read=[FAN])
        self.start(c)
        self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
        self.hass.services.async_call.assert_not_called()
        self.assertEqual(self.timers.timers, {})

    def test_start_runs_as_user(self):
        c = conn(control=[FAN])
        self.start(c)
        self.assertEqual(self.hass.services.async_call.call_args.kwargs["context"], "ctx1")
        self.assertIn(FAN, c.send_result.call_args[0][1]["timers"])

    def test_stop_needs_control(self):
        self.start(conn(admin=True))
        self.hass.services.async_call.reset_mock()
        c = conn(read=[FAN])
        asyncio.run(ws.ws_boost_stop(self.hass, c, {"id": 2, "entity": FAN, "restore": True}))
        self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
        self.assertIn(FAN, self.timers.timers)
        c = conn(control=[FAN])
        asyncio.run(ws.ws_boost_stop(self.hass, c, {"id": 3, "entity": FAN, "restore": True}))
        self.assertEqual(self.hass.services.async_call.call_args.kwargs["context"], "ctx3")
        self.assertEqual(self.timers.timers, {})

    def test_list_only_readable(self):
        self.start(conn(admin=True))
        self.start(conn(admin=True), FAN2)
        c = conn(read=[FAN2])
        ws.ws_boost_get(self.hass, c, {"id": 4})
        self.assertEqual(list(c.send_result.call_args[0][1]["timers"]), [FAN2])


class Tv(unittest.TestCase):
    def setUp(self):
        self.hass = MagicMock()
        self.guard = tvguard.TvGuard(self.hass)
        self.guard.store.async_save = AsyncMock()
        self.guard._arm = MagicMock()
        self.guard._enforce = MagicMock()
        ws.vi_tvguard.get = lambda _h: self.guard

    def set(self, c, **kw):
        asyncio.run(ws.ws_tv_set(self.hass, c, {"id": 1, "entity_id": TV, **kw}))

    def test_timer_keeps_working_without_lock_rights(self):
        c = conn(control=[TV, REMOTE])
        self.set(c, minutes=30, lock_after=True, remote=REMOTE)
        c.send_error.assert_not_called()
        item = self.guard.items[TV]
        self.assertEqual(item["minutes"], 30)
        self.assertFalse(item["lock_after"])
        self.assertEqual(item["remote"], REMOTE)

    def test_user_cannot_change_lock_after_or_remote(self):
        self.set(conn(admin=True), minutes=30, lock_after=True, remote=REMOTE)
        self.set(conn(control=[TV, "remote.other"]), minutes=60, lock_after=False, remote="remote.other")
        item = self.guard.items[TV]
        self.assertTrue(item["lock_after"])
        self.assertEqual(item["remote"], REMOTE)
        asyncio.run(ws.ws_sleep_set(self.hass, conn(control=[TV]), {"id": 2, "entity_id": TV, "minutes": 10}))
        self.assertTrue(self.guard.items[TV]["lock_after"])

    def test_remote_needs_control(self):
        self.set(conn(control=[TV]), minutes=30, remote=REMOTE)
        self.assertIsNone(self.guard.items[TV]["remote"])

    def test_player_needs_control(self):
        c = conn(read=[TV])
        self.set(c, minutes=30)
        self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
        c = conn(read=[TV])
        asyncio.run(ws.ws_sleep_set(self.hass, c, {"id": 2, "entity_id": TV, "minutes": 10}))
        self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
        self.assertEqual(self.guard.items, {})

    def test_state_needs_read(self):
        for cmd in (ws.ws_sleep_get, ws.ws_tv_subscribe):
            c = conn()
            cmd(self.hass, c, {"id": 3, "entity_id": TV})
            self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
            c.send_message.assert_not_called()

    def test_admin_changes_everything(self):
        self.set(conn(admin=True), locked=True, lock_after=True, remote=REMOTE)
        item = self.guard.items[TV]
        self.assertTrue(item["locked"] and item["lock_after"] and item["guarded"])


if __name__ == "__main__":
    unittest.main()
