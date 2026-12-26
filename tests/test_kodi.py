"""Kodi: převod odpovědí, obrázky, adresy s údaji nikdy ven, chyby neshodí poslední stav."""

import asyncio
import json
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from ha_stubs import load

(kodi,) = load("kodi")


class _Err(Exception):
    pass


kodi.ClientError = _Err

SECRET = "https://user:heslo@tv.example/obr.jpg"
ITEM = {
    "type": "channel", "id": 193, "label": "Vánoční kino", "title": "[COLOR red]Mrazík[/COLOR]", "channel": "Vánoční kino",
    "genre": ["Pohádka"], "year": 1964, "season": -1, "episode": -1, "thumbnail": SECRET,
    "art": {"icon": "image://pvrchannel_tv@logo/", "thumb": "image://pvrchannel_tv@logo/"}, "plot": "Popis[CR]pořadu",
}
PROPS = {
    "canseek": True, "live": True, "speed": 1, "time": {"hours": 0, "minutes": 10, "seconds": 5},
    "totaltime": {"hours": 1, "minutes": 30, "seconds": 0}, "currentvideostream": {"codec": "h264", "width": 1920, "height": 1080},
    "currentaudiostream": {"codec": "aac", "language": "cze", "channels": 2}, "subtitleenabled": False, "currentsubtitle": {"language": "cze"},
}
CHANNEL = {
    "label": "Vánoční kino", "clientid": 7, "icon": "image://logo/",
    "broadcastnow": {"title": "Mrazík", "starttime": "2026-12-25 18:00:00", "endtime": "2026-12-25 19:30:00"},
    "broadcastnext": {"title": "Zprávy", "starttime": "2026-12-25 19:30:00", "endtime": "2026-12-25 20:00:00"},
}


def player(state="playing"):
    hass = MagicMock()
    hass.states.get.return_value = SimpleNamespace(state=state)
    return kodi.KodiPlayer(hass, "media_player.kodi", {"host": "10.0.0.5", "port": 8080, "username": "u", "password": "tajne"})


def answers(extra=None):
    data = {
        "Player.GetActivePlayers": [{"playerid": 1, "type": "video"}],
        "Player.GetItem": {"item": ITEM},
        "Player.GetProperties": PROPS,
        "PVR.GetChannelDetails": {"channeldetails": CHANNEL},
        "PVR.GetClients": {"clients": [{"clientid": 7, "label": "IPTV Simple Client"}]},
        **(extra or {}),
    }

    async def call(method, params=None):
        got = data.get(method)
        if got is None:
            raise ValueError(method)
        return got

    return call


class Parse(unittest.TestCase):
    def test_live(self):
        r = kodi.parse(ITEM, PROPS, CHANNEL, "IPTV Simple Client")
        self.assertEqual((r["title"], r["plot"], r["channel"], r["source"]), ("Mrazík", "Popis pořadu", "Vánoční kino", "IPTV Simple Client"))
        self.assertEqual((r["position"], r["duration"], r["can_seek"], r["live"]), (605, 5400, True, True))
        self.assertEqual(r["start"], "2026-12-25T18:00:00+00:00")
        self.assertEqual(r["next"]["title"], "Zprávy")
        self.assertEqual((r["video"], r["audio"], r["subtitle"]), ("1920×1080", "cze · aac · 2.0", None))
        self.assertIsNone(r["season"])

    def test_station_logo(self):
        icon = "image://tajna-adresa/logo.png"
        r = kodi.parse(ITEM, PROPS, {**CHANNEL, "icon": icon})
        self.assertEqual(r["logo"], kodi.art_key(icon))
        self.assertNotIn("tajna", json.dumps(r))
        self.assertIsNone(kodi.parse({}, {})["logo"])

    def test_no_secret_address(self):
        self.assertNotIn("heslo", json.dumps(kodi.parse(ITEM, PROPS, CHANNEL, "x")))

    def test_empty(self):
        r = kodi.parse({}, {})
        self.assertEqual((r["title"], r["duration"], r["next"], r["can_seek"]), ("", None, None, False))

    def test_images(self):
        self.assertEqual(kodi.images(ITEM, CHANNEL)[0], SECRET)
        movie = {"type": "movie", "thumbnail": "image://nahled/", "art": {"poster": "image://plakat/"}}
        self.assertEqual(kodi.images(movie, None), ["image://plakat/", "image://nahled/"])
        self.assertEqual(kodi.images({"thumbnail": "image://DefaultVideo.png/"}, None), [])
        self.assertEqual(kodi.images({}, None), [])

    def test_plugin(self):
        self.assertEqual(kodi.plugin_of("plugin://plugin.video.stream-cinema/play?token=x"), "plugin.video.stream-cinema")
        self.assertIsNone(kodi.plugin_of("/storage/film.mkv", None))

    def test_bad_time(self):
        for bad in (None, "", "1970-01-01 00:00:00", "nesmysl"):
            self.assertIsNone(kodi.utc(bad))


class Refresh(unittest.TestCase):
    def run_refresh(self, p):
        asyncio.run(p.refresh())

    def test_image_only_when_loaded(self):
        p = player()
        p._call = answers()
        p._fetch = AsyncMock(return_value=(b"x", "image/png"))
        seen = []
        p.listeners.append(lambda: seen.append(p.image_key))
        self.run_refresh(p)
        self.assertIsNone(seen[0])
        self.assertTrue(seen[1])
        self.assertEqual(p.image(), (b"x", "image/png"))
        self.run_refresh(p)
        self.assertEqual(p._fetch.await_count, 1)

    def test_failed_image_falls_to_logo_then_retries(self):
        p = player()
        p._call = answers()
        p._fetch = AsyncMock(return_value=None)
        self.run_refresh(p)
        self.assertIsNone(p.image_key)
        self.assertIsNone(p.image())
        self.assertGreater(p._fetch.await_count, 1)
        p._fetch = AsyncMock(return_value=(b"y", "image/jpeg"))
        self.run_refresh(p)
        self.assertEqual(p.image(), (b"y", "image/jpeg"))

    def test_error_keeps_last(self):
        p = player()
        p._call = answers()
        p._fetch = AsyncMock(return_value=(b"x", "image/png"))
        self.run_refresh(p)
        p._call = AsyncMock(side_effect=_Err())
        self.run_refresh(p)
        self.assertEqual(p.info["title"], "Mrazík")

    def test_idle_clears(self):
        p = player("idle")
        p.info, p.image_key = {"title": "x"}, "k"
        p._call = AsyncMock()
        self.run_refresh(p)
        self.assertEqual((p.info, p.image_key), ({}, None))
        p._call.assert_not_awaited()

    def test_old_kodi_without_epg(self):
        p = player()
        p._call = answers({"PVR.GetChannelDetails": None, "PVR.GetClients": None})
        p._fetch = AsyncMock(return_value=None)
        self.run_refresh(p)
        self.assertEqual(p.info["title"], "Mrazík")


class Guide(unittest.TestCase):
    RAW = [
        {"channelid": 50, "channelnumber": 3, "label": "ČT1 HD", "icon": SECRET, "hidden": False, "lastplayed": "2026-12-23", "broadcastnow": {**CHANNEL["broadcastnow"], "thumbnail": "https://u:heslo@x/p.jpg"}, "broadcastnext": CHANNEL["broadcastnext"]},
        {"channelid": 51, "channelnumber": 4, "label": "Skrytý", "hidden": True},
        {"channelid": 52, "channelnumber": 5, "label": "Bez programu", "hidden": False},
    ]

    def ready(self):
        p = player()
        calls = []

        async def call(method, params=None):
            calls.append((method, params))
            if method == "PVR.GetChannelGroups":
                return {"channelgroups": [{"channelgroupid": 1, "label": "Vše"}, {"channelgroupid": 2, "label": "Filmy"}]}
            if method == "PVR.GetChannels" and params["channelgroupid"] == "alltv":
                return {"channels": self.RAW}
            if method == "PVR.GetChannels":
                return {"channels": [{"channelid": i} for i in ((50, 51, 52) if params["channelgroupid"] == 1 else (50,))]}
            return "OK"

        p._call = call
        return p, calls

    def test_same_channel(self):
        self.assertEqual(kodi.same_channel("ČT1 HD"), kodi.same_channel("CT 1"))
        self.assertNotEqual(kodi.same_channel("FILM+ HD"), kodi.same_channel("Film"))
        self.assertNotEqual(kodi.same_channel("Nova"), kodi.same_channel("Nova Action HD"))

    def test_guide(self):
        p, calls = self.ready()
        g = asyncio.run(p.guide())
        self.assertEqual([c["name"] for c in g["channels"]], ["ČT1 HD", "Bez programu"])
        self.assertEqual(g["groups"], [{"id": 2, "name": "Filmy"}])
        self.assertEqual(g["channels"][0]["now"]["end"] - g["channels"][0]["now"]["start"], 5400000)
        self.assertIsNone(g["channels"][1]["now"])
        self.assertNotIn("heslo", json.dumps(g))
        n = len(calls)
        asyncio.run(p.guide())
        self.assertEqual(len(calls), n)

    def test_incomplete_groups_not_cached(self):
        p, _ = self.ready()
        good = p._call

        async def call(method, params=None):
            if method == "PVR.GetChannelGroups":
                raise ValueError("chyba")
            return await good(method, params)

        p._call = call
        self.assertEqual(asyncio.run(p.guide())["groups"], [])
        p._call, p._guide_until = good, 0.0
        self.assertEqual(len(asyncio.run(p.guide())["groups"]), 1)

    def test_play_brings_kodi_to_front(self):
        p, _ = self.ready()
        start = AsyncMock()
        self.assertTrue(asyncio.run(p.play("ČT1", start, start_first=True)))
        self.assertEqual(start.await_count, 1)

    def test_last_channels_when_all_off(self):
        p, _ = self.ready()
        asyncio.run(p.guide())
        m = kodi.KodiManager.__new__(kodi.KodiManager)
        m.players = {p.entity_id: p}
        m.all_ids = lambda: [p.entity_id]
        m.hass = MagicMock()
        m.hass.states.get.return_value = MagicMock(state="off")
        found = asyncio.run(m.guide("media_player.jine", lambda i: True))
        self.assertIs(found[0], p)
        self.assertEqual(len(found[1]["channels"]), 2)
        self.assertIsNone(asyncio.run(m.guide("media_player.jine", lambda i: False)))

    def test_art_only_known(self):
        p, _ = self.ready()
        p._fetch = AsyncMock(return_value=(b"x", "image/png"))
        g = asyncio.run(p.guide())
        self.assertIsNone(asyncio.run(p.art("nezname")))
        for _i in range(2):
            self.assertEqual(asyncio.run(p.art(g["channels"][0]["logo"])), (b"x", "image/png"))
        self.assertEqual(p._fetch.await_count, 1)

    def test_play(self):
        p, calls = self.ready()
        self.assertTrue(asyncio.run(p.play("ČT1")))
        self.assertEqual(calls[-1], ("Player.Open", {"item": {"channelid": 50}}))
        self.assertFalse(asyncio.run(p.play("Neznámý")))

    def test_play_starts_kodi_once(self):
        p, calls = self.ready()
        good, tries = p._call, []

        async def call(method, params=None):
            tries.append(method)
            if len(tries) < 3:
                raise _Err()
            return await good(method, params)

        p._call = call
        start = AsyncMock()
        kodi.asyncio.sleep, keep = AsyncMock(), kodi.asyncio.sleep
        try:
            self.assertTrue(asyncio.run(p.play("ČT1 HD", start)))
        finally:
            kodi.asyncio.sleep = keep
        self.assertEqual(start.await_count, 1)

    def test_play_without_remote_fails(self):
        p, _ = self.ready()
        p._call = AsyncMock(side_effect=_Err())
        self.assertFalse(asyncio.run(p.play("ČT1")))


if __name__ == "__main__":
    unittest.main()
