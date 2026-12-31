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

    def test_direct_asks_kodi_that_ha_lost(self):
        # O381: HA se ke Kodi nepřipojilo a hlásí ho vypnuté, karta ví, že je na obrazovce.
        for state, wanted, asked in (("off", 1, True), ("unavailable", 1, True), ("off", 0, False), ("idle", 1, False)):
            p = player(state)
            p.direct_wanted = wanted
            p._call = answers()
            p._fetch = AsyncMock(return_value=(b"x", "image/png"))
            self.run_refresh(p)
            self.assertEqual((bool(p.info), kodi.message(p, None)["direct"]), (asked, asked), (state, wanted))

    def test_direct_error_clears(self):
        p = player("off")
        p.direct_wanted = 1
        p.info, p.image_key = {"title": "x"}, "k"
        p._call = AsyncMock(side_effect=_Err())
        self.run_refresh(p)
        self.assertEqual((p.info, p.image_key), ({}, None))

    def test_direct_only_while_card_open(self):
        hass = MagicMock()
        hass.async_create_task = lambda c: c.close()
        m = kodi.KodiManager(hass, {})
        stops = []
        keep, kodi.async_track_time_interval = kodi.async_track_time_interval, lambda _h, _f, every: lambda: stops.append(every)
        self.addCleanup(setattr, kodi, "async_track_time_interval", keep)
        p = m.players["media_player.kodi"] = player("off")
        sensor, card = m.listen(p, lambda: None), m.listen(p, lambda: 1, True)
        self.assertTrue(p.direct)
        card()
        card()
        self.assertEqual((p.direct_wanted, p.direct, stops), (0, False, [kodi.POLL_DIRECT]))
        sensor()
        self.assertEqual(stops, [kodi.POLL_DIRECT, kodi.POLL])

    def test_control(self):
        p = player("off")
        p.hass.async_create_task = lambda c: c.close()
        p._call = AsyncMock(side_effect=lambda m, params=None: [{"playerid": 1}] if m == "Player.GetActivePlayers" else "OK")
        self.assertTrue(asyncio.run(p.control("media_seek", 3725.6)))
        p._call.assert_awaited_with("Player.Seek", {"playerid": 1, "value": {"time": {"hours": 1, "minutes": 2, "seconds": 5, "milliseconds": 0}}})
        self.assertTrue(asyncio.run(p.control("media_pause")))
        p._call.assert_awaited_with("Player.PlayPause", {"playerid": 1, "play": False})
        p._call = AsyncMock(return_value=[])
        self.assertFalse(asyncio.run(p.control("media_stop")))
        p._call = AsyncMock(side_effect=_Err())
        self.assertFalse(asyncio.run(p.control("media_stop")))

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
        m.player = m.players.get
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


class Logins(unittest.TestCase):
    """Přihlášení ke Kodi jen z nastavení Vi, nikdy z integrace Kodi."""

    LOGIN = {"host": "10.0.0.5", "port": 8080, "username": "u", "password": "p"}

    def manager(self, logins):
        ents = {
            "media_player.tv": SimpleNamespace(platform="kodi", id="r1", entity_id="media_player.tv", domain="media_player", disabled_by=None),
            "media_player.loznice": SimpleNamespace(platform="kodi", id="r2", entity_id="media_player.loznice", domain="media_player", disabled_by=None),
            "media_player.jiny": SimpleNamespace(platform="cast", id="r3", entity_id="media_player.jiny", domain="media_player", disabled_by=None),
        }
        reg = SimpleNamespace(async_get=ents.get, entities=ents)
        keep, kodi.er = kodi.er, SimpleNamespace(async_get=lambda _h: reg)
        self.addCleanup(setattr, kodi, "er", keep)
        return kodi.KodiManager(MagicMock(), logins)

    def test_only_with_login(self):
        m = self.manager({"r1": self.LOGIN, "r3": self.LOGIN})
        self.assertEqual(m.player("media_player.tv").base, "http://10.0.0.5:8080")
        for other in ("media_player.loznice", "media_player.jiny", "media_player.neni"):
            self.assertIsNone(m.player(other))
        self.assertEqual([m.reachable(f"media_player.{i}") for i in ("tv", "loznice", "jiny")], [True, False, True])
        self.assertFalse(self.manager({}).reachable("media_player.jiny"))

    def test_change_keeps_open_cards(self):
        m = self.manager({"r1": self.LOGIN})
        p = m.player("media_player.tv")
        p.listeners.append(lambda: None)
        m.set_logins({"r1": {**self.LOGIN, "host": "10.0.0.6", "ssl": True}})
        self.assertIs(m.player("media_player.tv"), p)
        self.assertEqual(p.base, "https://10.0.0.6:8080")
        m.set_logins({})
        self.assertIsNone(m.player("media_player.tv"))
        self.assertIsNone(p.base)
        p.info = {"title": "x"}
        asyncio.run(p.refresh())
        self.assertEqual(p.info, {})



class EmptyDevices(unittest.TestCase):
    def test_only_devices_without_entities_go(self):
        removed = []
        old = kodi.dr, kodi.er
        kodi.dr = SimpleNamespace(async_get=lambda _h: SimpleNamespace(async_remove_device=removed.append), async_entries_for_config_entry=lambda _r, _e: [SimpleNamespace(id="a"), SimpleNamespace(id="b")])
        kodi.er = SimpleNamespace(async_get=lambda _h: None, async_entries_for_device=lambda _r, i, include_disabled_entities: ["x"] if i == "a" else [])
        try:
            kodi.remove_empty_devices(None, "e")
        finally:
            kodi.dr, kodi.er = old
        self.assertEqual(removed, ["b"])

if __name__ == "__main__":
    unittest.main()
