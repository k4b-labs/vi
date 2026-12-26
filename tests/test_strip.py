"""LED pásek: barvy a délky segmentů WLED, výběr zařízení jen podle entity a práva uživatele."""

import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from ha_stubs import load

strip, ws = load("strip", "websocket")

REG = {
    "light.pasek": SimpleNamespace(platform="wled", unique_id="aabbcc_0", config_entry_id="e1"),
    "light.pasek_1": SimpleNamespace(platform="wled", unique_id="aabbcc_1", config_entry_id="e1"),
    "light.pasek_main": SimpleNamespace(platform="wled", unique_id="aabbcc", config_entry_id="e1"),
    "light.smazany": SimpleNamespace(platform="wled", unique_id="aabbcc_7", config_entry_id="e1"),
    "light.jiny_pasek": SimpleNamespace(platform="wled", unique_id="ddeeff_0", config_entry_id="e2"),
    "light.hue": SimpleNamespace(platform="hue", unique_id="x_0", config_entry_id="e3"),
}
# Vlastní náhrada registru jen pro tento modul (ha_stubs dává všem modulům tutéž).
strip.er = SimpleNamespace(async_get=lambda _h: SimpleNamespace(async_get=REG.get))


def color(*c):
    return SimpleNamespace(**dict(zip(("primary", "secondary", "tertiary"), (*c, None, None, None))))


def home():
    segs = {0: SimpleNamespace(start=0, stop=60, color=color((255, 0, 0), (0, 0, 255))), 1: SimpleNamespace(start=60, stop=90, color=color((1, 2, 3, 40), (4, 5, 6, 7)))}
    client = SimpleNamespace(segment=AsyncMock())
    entry = SimpleNamespace(entry_id="e1", runtime_data=SimpleNamespace(wled=client, data=SimpleNamespace(state=SimpleNamespace(segments=segs))))
    h = MagicMock()
    h.config_entries.async_loaded_entries = lambda d: [entry] if d == "wled" else []
    return h, client


class Info(unittest.TestCase):
    def test_segments_only(self):
        h, _ = home()
        r = strip.info(h, list(REG) + ["light.neni"])
        self.assertEqual(r["light.pasek"], {"start": 0, "stop": 60, "colors": [[255, 0, 0], [0, 0, 255]]})
        self.assertEqual(r["light.pasek_1"]["colors"], [[1, 2, 3], [4, 5, 6]])
        self.assertEqual(set(r), {"light.pasek", "light.pasek_1"})


class Colors(unittest.TestCase):
    def test_second_color_keeps_the_rest(self):
        h, client = home()
        self.assertEqual(asyncio.run(strip.set_colors(h, ["light.pasek"], [None, [9, 8, 7], None])), 1)
        client.segment.assert_awaited_once_with(segment_id=0, color_secondary=(9, 8, 7))

    def test_rgbw_keeps_white(self):
        h, client = home()
        asyncio.run(strip.set_colors(h, ["light.pasek_1"], [None, [9, 8, 7], [1, 1, 1]]))
        client.segment.assert_awaited_once_with(segment_id=1, color_secondary=(9, 8, 7, 7), color_tertiary=(1, 1, 1, 0))

    def test_foreign_light_is_ignored(self):
        h, client = home()
        self.assertEqual(asyncio.run(strip.set_colors(h, ["light.hue", "light.pasek_main", "light.jiny_pasek"], [[1, 1, 1]])), 0)
        client.segment.assert_not_awaited()


class Websocket(unittest.TestCase):
    def ask(self, entities, control=True, read=True, fail=None):
        h, client = home()
        client.segment.side_effect = fail
        c = MagicMock()
        c.user.permissions.check_entity = lambda e, p: (control if p == "control" else read) and e != "light.pasek_1"
        asyncio.run(ws.ws_strip_colors(h, c, {"id": 1, "entities": entities, "colors": [None, [1, 2, 3]]}))
        ws.ws_strip_get(h, c, {"id": 2, "entities": ["light.pasek", "light.pasek_1"]})
        return c, client

    def test_rights(self):
        c, client = self.ask(["light.pasek"], control=False)
        self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
        client.segment.assert_not_awaited()
        # Jedno světlo bez práva zastaví celý příkaz a jeho údaje se neukážou.
        c, client = self.ask(["light.pasek", "light.pasek_1"])
        self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
        self.assertEqual(set(c.send_result.call_args[0][1]["segments"]), {"light.pasek"})

    def test_result_and_errors(self):
        c, _ = self.ask(["light.pasek"])
        self.assertEqual(c.send_result.call_args_list[0][0], (1, {"done": 1}))
        self.assertEqual(self.ask(["light.hue"])[0].send_error.call_args[0][1], "not_found")
        self.assertEqual(self.ask(["light.pasek"], fail=OSError("mimo síť"))[0].send_error.call_args[0][1:], ("strip_failed", "mimo síť"))


if __name__ == "__main__":
    unittest.main()
