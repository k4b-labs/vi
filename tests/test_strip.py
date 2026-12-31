"""LED pásek: barvy a délky segmentů WLED, výběr zařízení jen podle entity a práva uživatele."""

import asyncio
import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

from ha_stubs import load

strip, ws = load("strip", "websocket")

REG = {
    "light.pasek": SimpleNamespace(platform="wled", unique_id="aabbcc_0", device_id="d1"),
    "light.pasek_1": SimpleNamespace(platform="wled", unique_id="aabbcc_1", device_id="d1"),
    "light.pasek_main": SimpleNamespace(platform="wled", unique_id="aabbcc", device_id="d1"),
    "light.smazany": SimpleNamespace(platform="wled", unique_id="aabbcc_7", device_id="d1"),
    "light.jiny_pasek": SimpleNamespace(platform="wled", unique_id="ddeeff_0", device_id="d2"),
    "light.hue": SimpleNamespace(platform="hue", unique_id="x_0", device_id="d3"),
}
# Vlastní náhrada registru jen pro tento modul (ha_stubs dává všem modulům tutéž).
strip.er = SimpleNamespace(async_get=lambda _h: SimpleNamespace(async_get=REG.get))


strip.dr = SimpleNamespace(async_get=lambda _h: SimpleNamespace(async_get={"d1": SimpleNamespace(configuration_url="http://10.0.0.9"), "d2": SimpleNamespace(configuration_url=None), "d3": None}.get))
strip.URL = lambda u: SimpleNamespace(with_path=lambda p: SimpleNamespace(with_query=lambda _q: u + p))


class _Err(Exception):
    pass


strip.ClientError = _Err
STATE = {"on": True, "seg": [{"id": 0, "start": 0, "stop": 60, "col": [[255, 0, 0], [0, 0, 255]]}, {"id": 1, "start": 60, "stop": 90, "col": [[1, 2, 3, 40], [4, 5, 6, 7], [0, 0, 0, 0]]}]}


class Response:
    def __init__(self, data):
        self.status, self.data = 200, data

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return False

    async def json(self, content_type=None):
        return self.data


def home(fail=None):
    """Pásek: vrací stav a pamatuje si, co dostal."""
    sent = []

    def request(method, url, json=None, **_):
        if fail:
            raise fail
        sent.append((method, url, json))
        return Response(STATE if method == "GET" else {"success": True})

    h = MagicMock(data={})
    h.states.get.return_value = SimpleNamespace(last_updated=datetime(2026, 1, 1, tzinfo=timezone.utc))
    strip.async_get_clientsession = lambda _h: SimpleNamespace(request=request)
    return h, sent


def posts(sent):
    return [json for method, _, json in sent if method == "POST"]


class Info(unittest.TestCase):
    def test_segments_only(self):
        h, sent = home()
        r = asyncio.run(strip.info(h, list(REG) + ["light.neni"]))
        self.assertEqual(r["light.pasek"], {"start": 0, "stop": 60, "colors": [[255, 0, 0], [0, 0, 255]]})
        self.assertEqual(r["light.pasek_1"]["colors"], [[1, 2, 3], [4, 5, 6], [0, 0, 0]])
        self.assertEqual(set(r), {"light.pasek", "light.pasek_1"})
        self.assertEqual(sent, [("GET", "http://10.0.0.9/json/state", None)])

    def test_asks_again_only_after_change(self):
        h, sent = home()

        async def run():
            await asyncio.gather(*(strip.info(h, ["light.pasek"]) for _ in range(5)))
            self.assertEqual(len(sent), 1)
            h.states.get.return_value = SimpleNamespace(last_updated=datetime.now(timezone.utc) + timedelta(seconds=1))
            await strip.info(h, ["light.pasek"])
            self.assertEqual(len(sent), 2)

        asyncio.run(run())

    def test_offline_strip_is_left_out(self):
        h, _ = home(_Err())
        self.assertEqual(asyncio.run(strip.info(h, ["light.pasek"])), {})


class Colors(unittest.TestCase):
    def test_second_color_keeps_the_rest(self):
        h, sent = home()
        self.assertEqual(asyncio.run(strip.set_colors(h, ["light.pasek"], [None, [9, 8, 7], None])), 1)
        self.assertEqual(posts(sent), [{"seg": [{"id": 0, "col": [[255, 0, 0], [9, 8, 7], [0, 0, 0]]}]}])

    def test_rgbw_keeps_white(self):
        h, sent = home()
        asyncio.run(strip.set_colors(h, ["light.pasek_1"], [None, [9, 8, 7], [1, 1, 1]]))
        self.assertEqual(posts(sent), [{"seg": [{"id": 1, "col": [[1, 2, 3, 40], [9, 8, 7, 7], [1, 1, 1, 0]]}]}])

    def test_foreign_light_is_ignored(self):
        h, sent = home()
        self.assertEqual(asyncio.run(strip.set_colors(h, ["light.hue", "light.pasek_main", "light.jiny_pasek", "light.smazany"], [[1, 1, 1]])), 0)
        self.assertEqual(posts(sent), [])


class Websocket(unittest.TestCase):
    def ask(self, entities, control=True, read=True, fail=None):
        h, sent = home(fail)
        c = MagicMock()
        c.user.permissions.check_entity = lambda e, p: (control if p == "control" else read) and e != "light.pasek_1"
        asyncio.run(ws.ws_strip_colors(h, c, {"id": 1, "entities": entities, "colors": [None, [1, 2, 3]]}))
        asyncio.run(ws.ws_strip_get(h, c, {"id": 2, "entities": ["light.pasek", "light.pasek_1"]}))
        return c, sent

    def test_rights(self):
        c, sent = self.ask(["light.pasek"], control=False)
        self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
        self.assertEqual(posts(sent), [])
        # Jedno světlo bez práva zastaví celý příkaz a jeho údaje se neukážou.
        c, sent = self.ask(["light.pasek", "light.pasek_1"])
        self.assertEqual(c.send_error.call_args[0][1], "unauthorized")
        self.assertEqual(set(c.send_result.call_args[0][1]["segments"]), {"light.pasek"})

    def test_result_and_errors(self):
        c, _ = self.ask(["light.pasek"])
        self.assertEqual(c.send_result.call_args_list[0][0], (1, {"done": 1}))
        self.assertEqual(self.ask(["light.hue"])[0].send_error.call_args[0][1], "not_found")
        self.assertEqual(self.ask(["light.pasek"], fail=_Err("http://10.0.0.9"))[0].send_error.call_args[0][1:], ("strip_failed", "WLED: StripError"))


if __name__ == "__main__":
    unittest.main()
