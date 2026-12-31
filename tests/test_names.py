"""Názvy zařízení na Mapě sítě: ukládá je Vi u sebe, mění jen správce."""

import asyncio
import unittest
from unittest.mock import AsyncMock, MagicMock

from ha_stubs import load

store, ws = load("store", "websocket")
# Úložiště HA je v testech náhrada, ukládání se jen počítá.
store._ViStore = MagicMock()
MAC = "02:00:00:00:00:01"


class Names(unittest.TestCase):
    def setUp(self):
        self.settings = store.ViSettings(MagicMock())
        self.settings._store = MagicMock(async_save=AsyncMock())

    def set(self, device, name):
        asyncio.run(self.settings.async_set_name(device, name))

    def test_set_and_clear(self):
        self.set(MAC, "  Televize  ")
        self.assertEqual(self.settings.names(), {MAC: "Televize"})
        self.set(MAC, "")
        self.assertEqual(self.settings.names(), {})

    def test_rejects_nonsense(self):
        for device, name in (("", "x"), ("a b", "x"), (MAC, "x" * 61), (MAC, "a\nb"), (MAC, None), (None, "x")):
            with self.assertRaises(ValueError):
                self.set(device, name)
        self.settings._store.async_save.assert_not_called()

    def test_survives_restart_and_bad_data(self):
        self.settings._store.async_load = AsyncMock(return_value={"names": {MAC: "TV", "bad id": "x", "a": 5}})
        asyncio.run(self.settings.async_load())
        self.assertEqual(self.settings.names(), {MAC: "TV"})

    def test_websocket(self):
        hass, conn = MagicMock(), MagicMock()
        hass.data = {ws.DATA_SETTINGS: self.settings}
        asyncio.run(ws.ws_names_set(hass, conn, {"id": 7, "device": MAC, "name": "TV"}))
        conn.send_result.assert_called_with(7, {MAC: "TV"})
        asyncio.run(ws.ws_names_set(hass, conn, {"id": 8, "device": "a b", "name": "TV"}))
        self.assertEqual(conn.send_error.call_args[0][0], 8)


if __name__ == "__main__":
    unittest.main()
