"""Události UniFi Protect pro časovou osu: od nejnovějších, po stránkách, s pamětí a právy."""

import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock

from ha_stubs import load

protect, console, ws = load("protect", "unifi_console", "websocket")


class _Err(Exception):
    pass


console.ClientError = _Err

DAY = 1_790_000_000_000
END = DAY + 24 * protect.HOUR


def ev(i, start, camera="c1", **kw):
    return {"id": f"e{i}", "camera": camera, "start": start, "end": start + 5000, "type": "smartDetectZone", "smartDetectTypes": ["person"], **kw}


class Api:
    """Konzole: vrací nejvýš `limit` událostí v okně, seřazené podle žádosti."""

    def __init__(self, events):
        self.events = events
        self.calls = []

    async def bootstrap(self):
        cam = lambda mac="AABBCCDDEEFF": {"mac": mac, "first": 1_796_083_200_000, "can": ["person", "vehicle", "audio"]}  # noqa: E731
        return {"nvr": {"id": "n1", "name": "Dům"}, "cameras": {"c1": cam(), "c2": cam("112233445566")}}

    async def get_events_raw(self, *, start, end, limit):
        self.calls.append((int(start.timestamp() * 1000), int(end.timestamp() * 1000)))
        a, b = self.calls[-1]
        return sorted((e for e in self.events if a <= e["start"] <= b), key=lambda e: -e["start"])[:limit]


ENTITIES = [
    SimpleNamespace(platform="unifiprotect", entity_id="camera.a", unique_id="AABBCCDDEEFF_0"),
    SimpleNamespace(platform="unifiprotect", entity_id="camera.b", unique_id="112233445566_0"),
    SimpleNamespace(platform="generic", entity_id="camera.a2", unique_id="112233445566_0"),
]
protect.er.async_get = lambda _h: SimpleNamespace(entities={e.entity_id: e for e in ENTITIES})


def hass_with(api):
    return MagicMock(data={protect.DATA_CLIENTS: {"n1": api}})


class Fetch(unittest.TestCase):
    def test_over_limit_is_complete(self):
        api = Api([ev(i, DAY + i * 10_000) for i in range(2500)])
        events, cut = asyncio.run(protect.fetch(api, DAY, END))
        self.assertEqual((len(events), cut, len(api.calls)), (2500, None, 3))

    def test_page_cap_keeps_newest(self):
        old, protect.MAX_PAGES = protect.MAX_PAGES, 1
        try:
            events, cut = asyncio.run(protect.fetch(Api([ev(i, DAY + i * 10_000) for i in range(2500)]), DAY, END))
        finally:
            protect.MAX_PAGES = old
        self.assertIn("e2499", events)
        self.assertNotIn("e0", events)
        self.assertEqual(cut, DAY + 1500 * 10_000)

    def test_same_time_does_not_loop(self):
        api = Api([ev(i, DAY + 5000) for i in range(1500)])
        asyncio.run(protect.fetch(api, DAY, END))
        self.assertLessEqual(len(api.calls), 3)

    def test_skips_ongoing_and_paired_motion(self):
        api = Api([ev(1, DAY, end=None), ev(2, DAY, type="motion", smartDetectEvents=["x"]), ev(3, DAY, type="motion", smartDetectTypes=[])])
        self.assertEqual(list(asyncio.run(protect.fetch(api, DAY, END))[0]), ["e3"])


class Names(unittest.TestCase):
    def test_known_faces_only(self):
        face = lambda group, **kw: {"type": "face", "group": group, **kw}  # noqa: E731
        thumbs = [face({"matchedName": "Jana"}), face({"matchedName": None}), face(None, name="Petr"), face({"matchedName": "Jana"}), {"type": "vehicle", "group": {"matchedName": "1AB2345"}}, "x"]
        self.assertEqual(protect._names({"metadata": {"detectedThumbnails": thumbs}}), ["Jana", "Petr"])
        for meta in (None, {}, {"detectedThumbnails": None}, "x"):
            self.assertEqual(protect._names({"metadata": meta}), [])


class Cache(unittest.TestCase):
    def test_refresh_reads_last_hour_and_catches_finished(self):
        async def run():
            now = DAY + 10 * protect.HOUR
            api = Api([ev(1, DAY), ev(2, now - 60_000, end=None)])
            c = protect.ProtectEvents()
            d = await c.day(api, "n1", DAY, END, now)
            self.assertEqual(set(d.events), {"e1"})
            await c.day(api, "n1", DAY, END, now + 5_000)
            self.assertEqual(len(api.calls), 1)
            api.events[1]["end"] = now + 10_000
            d = await c.day(api, "n1", DAY, END, now + 30_000)
            self.assertEqual(set(d.events), {"e1", "e2"})
            self.assertEqual(api.calls[-1][0], now - protect.HOUR)

        asyncio.run(run())

    def test_finished_day_is_read_once(self):
        async def run():
            api = Api([ev(1, DAY)])
            c = protect.ProtectEvents()
            await c.day(api, "n1", DAY, END, END + 2 * protect.HOUR)
            await c.day(api, "n1", DAY, END, END + 9 * protect.HOUR)
            self.assertEqual(len(api.calls), 1)

        asyncio.run(run())

    def test_failed_refresh_keeps_events(self):
        async def run():
            api = Api([ev(1, DAY)])
            c = protect.ProtectEvents()
            await c.day(api, "n1", DAY, END, DAY + protect.HOUR)
            api.get_events_raw = MagicMock(side_effect=OSError)
            d = await c.day(api, "n1", DAY, END, DAY + 2 * protect.HOUR)
            self.assertEqual(set(d.events), {"e1"})

        asyncio.run(run())


class Websocket(unittest.TestCase):
    def ask(self, api, camera="c1", may=True, hass=None, admin=False, only=None):
        c = MagicMock()
        c.user.is_admin = admin
        c.user.permissions.check_entity = lambda e, p: may and p == "read" and (only is None or e in only)
        asyncio.run(ws.ws_protect_day(hass or hass_with(api), c, {"id": 1, "entity": "camera.a", "nvr": "n1", "camera": camera, "start": DAY, "end": END}))
        return c

    def test_only_own_camera(self):
        r = self.ask(Api([ev(1, DAY), ev(2, DAY + 1, camera="c2")])).send_result.call_args[0][1]
        self.assertEqual([e["id"] for e in r["events"]], ["e1"])
        self.assertEqual(r["can"], ["person", "vehicle", "audio"])
        self.assertEqual(r["first"], 1_796_083_200_000)

    def test_rights(self):
        api = Api([ev(1, DAY)])
        self.assertEqual(self.ask(api, may=False).send_error.call_args[0][1], "unauthorized")
        self.assertEqual(self.ask(api, camera="neznama").send_error.call_args[0][1], "not_found")
        self.assertEqual(api.calls, [])

    def test_entity_must_belong_to_camera(self):
        """Právo k jedné kameře nesmí otevřít události jiné (dotaz posílá entitu i kameru zvlášť)."""
        api = Api([ev(2, DAY + 1, camera="c2")])
        self.assertEqual(self.ask(api, camera="c2", only={"camera.a", "camera.a2"}).send_error.call_args[0][1], "not_found")
        self.assertEqual(api.calls, [])
        self.assertEqual(len(self.ask(api, camera="c2", only={"camera.a", "camera.b"}).send_result.call_args[0][1]["events"]), 1)
        self.assertEqual(len(self.ask(api, camera="c2", admin=True).send_result.call_args[0][1]["events"]), 1)

    def test_without_login(self):
        """Bez přihlášení ve Vi karta dostane not_found a čte Média HA."""
        self.assertEqual(self.ask(None, hass=MagicMock(data={})).send_error.call_args[0][1], "not_found")

    def test_error_without_details(self):
        api = Api([])
        api.bootstrap = MagicMock(side_effect=RuntimeError("https://10.0.0.1 heslo"))
        self.assertEqual(self.ask(api).send_error.call_args[0][1:], ("protect_failed", "RuntimeError"))


class Response:
    def __init__(self, status, data=None):
        self.status, self.data = status, data

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return False

    async def json(self, content_type=None):
        return self.data


BOOT = {
    "nvr": {"id": "n1", "name": "Dům"},
    "users": ["tajne"],
    "cameras": [
        {"id": "c1", "mac": "AA", "stats": {"video": {"recordingStart": 9000, "recordingStartLQ": 7000}}, "featureFlags": {"smartDetectTypes": ["person"], "smartDetectAudioTypes": ["alrmBark"], "hasChime": True}},
        {"id": "c2", "stats": None, "featureFlags": {"isDoorbell": False, "hasChime": True}},
    ],
}
LOGIN = {"host": "10.0.0.1", "port": 443, "username": "vi", "password": "tajne"}


class Client(unittest.TestCase):
    """Vlastní přihlášení ke konzoli."""

    def client(self, get, post=lambda: Response(200)):
        session = MagicMock()
        session.get = MagicMock(side_effect=lambda *_a, **_k: get())
        session.post = MagicMock(side_effect=lambda *_a, **_k: post())
        console.async_create_clientsession = lambda *_a, **_k: session
        return protect.ProtectClient(MagicMock(), LOGIN), session

    def test_bootstrap_keeps_only_cameras(self):
        c, session = self.client(lambda: Response(200, BOOT))

        async def run():
            await asyncio.gather(c.bootstrap(), c.bootstrap())
            return await c.bootstrap()

        self.assertEqual(asyncio.run(run()), {"nvr": {"id": "n1", "name": "Dům"}, "cameras": {"c1": {"mac": "AA", "first": 7000, "can": ["person", "audio", "ring"]}, "c2": {"mac": "", "first": None, "can": []}}})
        self.assertEqual((session.post.call_count, session.get.call_count), (1, 1))

    def test_expired_login_once_more(self):
        answers = [Response(401), Response(200, [])]
        c, session = self.client(lambda: answers.pop(0))
        asyncio.run(c._get("events"))
        self.assertEqual(session.post.call_count, 2)
        c, session = self.client(lambda: Response(401))
        with self.assertRaises(protect.ProtectError) as e:
            asyncio.run(c._get("events"))
        self.assertEqual((e.exception.code, session.post.call_count), ("no_access", 2))

    def test_refused_login_waits(self):
        """Špatné heslo: otevřené karty nesmějí konzoli zahltit pokusy a účet zamknout."""
        c, session = self.client(lambda: Response(200, []), lambda: Response(401))
        with self.assertLogs(console._LOGGER, "WARNING") as log:
            for _ in range(4):
                with self.assertRaises(protect.ProtectError) as e:
                    asyncio.run(c._get("events"))
                self.assertEqual(e.exception.code, "invalid_auth")
        self.assertEqual(session.post.call_count, 1)
        self.assertNotIn("tajne", str(log.output))

    def test_offline(self):
        def fail():
            raise _Err("https://10.0.0.1")

        c, _ = self.client(fail)
        with self.assertRaises(protect.ProtectError) as e:
            asyncio.run(c._get("events"))
        self.assertEqual(str(e.exception), "cannot_connect")

    def test_changed_login_replaces_client(self):
        self.client(lambda: Response(200))
        h = MagicMock(data={})
        protect.async_setup(h, {"n1": LOGIN})
        first = h.data[protect.DATA_CLIENTS]["n1"]
        protect.async_setup(h, {"n1": dict(LOGIN)})
        self.assertIs(h.data[protect.DATA_CLIENTS]["n1"], first)
        h.data[protect.DATA_PROTECT] = "pamět"
        protect.async_setup(h, {"n1": {**LOGIN, "username": "jiny"}})
        self.assertIsNot(h.data[protect.DATA_CLIENTS]["n1"], first)
        self.assertNotIn(protect.DATA_PROTECT, h.data)
        protect.async_setup(h, None)
        self.assertEqual(h.data[protect.DATA_CLIENTS], {})

    def test_one_console_login_for_both(self):
        """Kamery a síť se přihlásí jednou; spojení zavře až poslední."""
        _, session = self.client(lambda: Response(200, []))
        h = MagicMock(data={})
        a, b = (protect.ProtectClient(h, LOGIN, console.shared(h, LOGIN)) for _ in range(2))

        async def run():
            await asyncio.gather(a._get("x"), b._get("y"))

        asyncio.run(run())
        self.assertEqual(session.post.call_count, 1)
        a.close()
        session.detach.assert_not_called()
        b.close()
        session.detach.assert_called_once()
        self.assertEqual(h.data[console.DATA_CONSOLES], {})


if __name__ == "__main__":
    unittest.main()
