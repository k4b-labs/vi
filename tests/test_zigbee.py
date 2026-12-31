"""Topologie Zigbee: co se ze Zigbee2MQTT pošle kartě, načtení mapy a chyby."""

import asyncio
import importlib.util
import json
import unittest
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import MagicMock

from ha_stubs import ROOT, load

(zigbee,) = load("zigbee")
spec = importlib.util.spec_from_file_location("vi_test_zigbee_sit", ROOT / "docs" / "panely" / "vi_test_zigbee" / "sit.py")
sit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sit)
DEVICES = zigbee.shape_devices(sit.devices())
MAP = zigbee.shape_map(sit.networkmap()["data"]["value"])
FIXTURE = ROOT / "frontend" / "test" / "vi-zigbee.json"


class Shape(unittest.TestCase):
    def test_same_as_frontend_fixture(self):
        """Stejná data čtou testy karty a ukázka. Po změně tvaru soubor smaž a spusť testy znovu."""
        data = {"devices": DEVICES, "map": {**MAP, "time": 1767000000}, "state": "online", "scanning": None, "scan_error": None, "error": None, "auto": None}
        if not FIXTURE.exists():
            FIXTURE.write_text(json.dumps(data, ensure_ascii=False) + "\n", "utf-8", newline="\n")
        self.assertEqual(json.loads(FIXTURE.read_text("utf-8")), json.loads(json.dumps(data)))

    def test_devices(self):
        self.assertEqual(len(DEVICES), len(sit.NODES))
        lamp = next(d for d in DEVICES if d["name"] == "Garáž strop")
        self.assertEqual((lamp["type"], lamp["vendor"], lamp["code"], lamp.get("battery")), ("Router", "Philips", "915005997301", None))
        self.assertTrue(next(d for d in DEVICES if d["name"] == "Garáž dveře")["battery"])
        # Celé definice (exposes) do prohlížeče nepatří.
        self.assertNotIn("exposes", json.dumps(DEVICES))

    def test_map(self):
        ids = {n["name"]: n["id"] for n in MAP["nodes"]}
        self.assertEqual(MAP["failed"], [ids["Garáž strop"]])
        self.assertNotIn(sit.FRESH, ids)
        # Kdo se ptal, je první; koncové zařízení se samo neptá.
        ends = {n["id"] for n in MAP["nodes"] if n["type"] == "EndDevice"}
        self.assertFalse(any(link[0] in ends for link in MAP["links"]))
        self.assertTrue(any(link[1] in ends and link[3] == 1 for link in MAP["links"]))
        self.assertTrue(any(link[4] for link in MAP["links"]))

    def test_old_format(self):
        old = {"nodes": [{"ieeeAddr": "0xA", "type": "Coordinator"}, {"ieeeAddr": "0xB", "type": "Router", "failed": ["routing table"]}], "links": [{"sourceIeeeAddr": "0xB", "targetIeeeAddr": "0xA", "linkquality": 90, "relationship": 1}]}
        self.assertEqual(zigbee.shape_map(old), {"nodes": [{"id": "0xa", "type": "Coordinator"}, {"id": "0xb", "type": "Router"}], "links": [["0xa", "0xb", 90, 1, 0]], "failed": []})

    def test_strange(self):
        for x in (None, 5, "x", [], {}, {"nodes": "x"}):
            self.assertIsNone(zigbee.shape_map(x))
        self.assertEqual(zigbee.shape_devices([None, 5, {}, {"ieee_address": 3}, {"ieee_address": "0x1", "type": "GreenPower"}]), [])
        self.assertEqual(zigbee.shape_map({"nodes": [None, {}], "links": [None, {}, {"source": 1, "target": {"ieeeAddr": 5}}]}), {"nodes": [], "links": [], "failed": []})


class Hub(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.topics, self.sent, self.later, self.got = {}, [], [], []
        self.broken = False

        async def subscribe(_hass, topic, on_message):
            if self.broken:
                raise RuntimeError("mqtt")
            self.topics[topic] = on_message
            return lambda: self.topics.pop(topic, None)

        async def publish(_hass, topic, payload):
            self.sent.append((topic, json.loads(payload)))

        def call_later(_hass, delay, fn):
            item = (delay, fn)
            self.later.append(item)
            return lambda: self.later.remove(item) if item in self.later else None

        zigbee.mqtt_subscribe, zigbee.mqtt_publish, zigbee.async_call_later = subscribe, publish, call_later
        hass = MagicMock()
        hass.async_create_task = lambda coro, *_: asyncio.ensure_future(coro)
        self.manager = zigbee.ZigbeeManager(hass)
        self.hub = zigbee.ZigbeeHub(hass, self.manager, "0xb", "dum/zigbee")

    async def join(self):
        leave = self.hub.join(lambda m: self.got.append(m["payload"]))
        await asyncio.sleep(0.01)
        return leave

    def send(self, topic, payload):
        self.topics[f"dum/zigbee/bridge/{topic}"](f"dum/zigbee/bridge/{topic}", json.dumps(payload))

    def fire(self, delay):
        item = next(x for x in self.later if x[0] == delay)
        self.later.remove(item)
        item[1](None)

    async def test_never_scans_alone(self):
        await self.join()
        self.send("devices", sit.devices())
        self.send("state", {"state": "online"})
        self.assertEqual(self.sent, [])
        self.assertEqual((len(self.got[-1]["devices"]), self.got[-1]["map"]), (len(sit.NODES), None))

    async def test_scan(self):
        await self.join()
        self.assertIsNone(await self.hub.scan())
        self.assertIsNone(await self.hub.scan())
        self.assertEqual(self.sent, [("dum/zigbee/bridge/request/networkmap", {"type": "raw", "routes": True})])
        self.assertTrue(self.got[-1]["scanning"])
        # Cizí obrázková mapa čekání neukončí.
        self.send("response/networkmap", {"data": {"type": "graphviz", "value": "digraph"}, "status": "ok"})
        self.assertTrue(self.hub.scanning)
        self.send("response/networkmap", sit.networkmap())
        self.assertIsNone(self.got[-1]["scanning"])
        self.assertEqual(self.got[-1]["map"]["links"], MAP["links"])
        self.assertEqual(self.later, [])

    async def test_scan_fails(self):
        await self.join()
        self.manager.maps["0xb"] = {"nodes": [], "links": []}
        await self.hub.scan()
        self.send("response/networkmap", {"data": {}, "status": "error", "error": "x"})
        self.assertEqual((self.got[-1]["scan_error"], self.got[-1]["map"]), ("failed", {"nodes": [], "links": []}))
        await self.hub.scan()
        self.fire(zigbee.SCAN_MAX_S)
        self.assertEqual((self.got[-1]["scan_error"], self.hub.scanning), ("timeout", None))

    async def test_offline(self):
        await self.join()
        await self.hub.scan()
        self.send("state", {"state": "offline"})
        self.assertEqual((self.got[-1]["scan_error"], self.got[-1]["state"]), ("offline", "offline"))
        self.assertEqual(await self.hub.scan(), "offline")

    async def test_mqtt_missing_then_back(self):
        self.broken = True
        await self.join()
        self.assertEqual(self.got[-1]["error"], "mqtt")
        self.broken = False
        self.fire(zigbee.RETRY_S)
        await asyncio.sleep(0.01)
        self.assertEqual((self.got[-1]["error"], len(self.topics)), (None, 3))

    async def test_sleeps_without_cards(self):
        leave = await self.join()
        leave()
        self.assertEqual(len(self.topics), 3)
        self.fire(zigbee.IDLE_S)
        self.assertEqual(self.topics, {})

    async def test_auto(self):
        """Mapa se v nastavený den a čas načte sama, i když kartu nikdo nemá otevřenou."""
        now = datetime(2026, 12, 31, 12, 0)  # čtvrtek
        self.assertEqual(zigbee.next_run(now, -1, "03:00"), datetime(2027, 1, 1, 3, 0))
        self.assertEqual(zigbee.next_run(now, 3, "12:30"), datetime(2026, 12, 31, 12, 30))
        self.assertEqual(zigbee.next_run(now, 3, "12:00"), datetime(2027, 1, 7, 12, 0))
        plans = []

        def track(_hass, fn, **at):
            plans.append((fn, at))
            return lambda: plans.remove((fn, at))

        zigbee.async_track_time_change = track
        zigbee.dt_util.now = lambda: now
        zigbee.er.async_get = lambda _h: SimpleNamespace(async_get=lambda _i: SimpleNamespace(id="r1", entity_id="binary_sensor.most"))
        self.manager.hub = lambda _e: self.hub
        self.assertTrue(self.manager.set_auto("binary_sensor.most", 0, "03:00"))
        self.assertEqual(plans[0][1], {"hour": 3, "minute": 0, "second": 0})
        self.assertEqual(self.hub.message()["payload"]["auto"], {"day": 0, "time": "03:00", "next": datetime(2027, 1, 4, 3, 0).timestamp()})
        await plans[0][0](datetime(2026, 12, 31, 3, 0))
        self.assertEqual(self.sent, [])
        await plans[0][0](datetime(2027, 1, 4, 3, 0))
        self.assertEqual(len(self.sent), 1)
        # Změna starý plán zruší, vypnutí všechny.
        self.manager.set_auto("binary_sensor.most", -1, "04:15")
        self.assertEqual([p[1]["hour"] for p in plans], [4])
        self.manager.set_auto("binary_sensor.most", None, "03:00")
        self.assertEqual((plans, self.manager.auto_of("0xb")), ([], None))

    async def test_close(self):
        await self.join()
        await self.hub.scan()
        self.hub.close()
        self.assertEqual((self.topics, self.later), ({}, []))


if __name__ == "__main__":
    unittest.main()
