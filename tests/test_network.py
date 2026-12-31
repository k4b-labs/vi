"""Vlastní připojení k síti UniFi: co se pošle do prohlížeče, čtení na pozadí a práva."""

import asyncio
import importlib.util
import json
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock

from ha_stubs import ROOT, load

network, console, ws = load("network", "unifi_console", "websocket")
TEST = ROOT / "docs" / "panely" / "vi_test_network"
spec = importlib.util.spec_from_file_location("vi_test_raw", TEST / "raw.py")
raw = importlib.util.module_from_spec(spec)
spec.loader.exec_module(raw)
PAYLOAD = json.loads((TEST / "sit.json").read_text("utf-8"))["payload"]
RAW = raw.raw(PAYLOAD, lambda name, d: (len(name) * 1000 if d == "tx" else 500) if name != "Internet" else 2_000_000)
SHAPE = network.shape(*(RAW[k] for k in ("stat/device", "stat/sta", "rest/wlanconf", "rest/networkconf")))
FIXTURE = ROOT / "frontend" / "test" / "vi-network.json"


class Shape(unittest.TestCase):
    def test_same_as_frontend_fixture(self):
        """Stejná data čte test karty (frontend/test/network.test.ts). Po změně tvaru soubor smaž a spusť testy znovu."""
        if not FIXTURE.exists():
            FIXTURE.write_text(json.dumps(SHAPE, ensure_ascii=False) + "\n", "utf-8", newline="\n")
        self.assertEqual(json.loads(FIXTURE.read_text("utf-8")), json.loads(json.dumps(SHAPE)))

    def test_no_secrets(self):
        self.assertIn("TAJNE", json.dumps(RAW))
        self.assertNotIn("TAJNE", json.dumps(SHAPE))
        # Veřejná adresa routeru do prohlížeče nepatří.
        self.assertNotIn("203.0.113.7", json.dumps(SHAPE))

    def test_values(self):
        sw = next(d for d in SHAPE["devices"] if d["name"] == "Hlavní switch")
        self.assertEqual((sw["role"], sw["stp"], len(sw["ports"]), sw["port_in"]), ("switch", 4096, 52, 49))
        self.assertEqual(sw["ports"][12], {"port": 13, "name": "Port 13", "up": True, "speed": 1000, "poe_on": True, "poe": 6.5, "poe_cap": True, "stp": "forwarding", "vlan": 5, "down": 19 * 8000, "up_bits": 4000, "down_total": 13 * 3_400_000_000, "up_total": 13 * 210_000_000})
        self.assertEqual((sw["version"], sw["poe_max"], sw["ports"][45].get("disabled")), ("7.6.11", 195, True))
        ap = next(d for d in SHAPE["devices"] if d["name"] == "AP garáž")
        self.assertIn({"ssid": "Doma IoT", "band": "2.4", "channel": 11, "width": 20}, ap["wifis"])
        cam = next(c for c in SHAPE["clients"] if c["name"] == "Kamera vjezd Bullet")
        self.assertEqual((cam["port"], cam["down"], cam["up_bits"]), (13, 19 * 8000, 4000))
        self.assertEqual(SHAPE["wan"], {"latency": 9, "down": 16_000_000, "up_bits": 16_000_000})
        self.assertIn({"name": "Hosté", "on": False}, SHAPE["wlans"])
        self.assertNotIn("WAN", [v["name"] for v in SHAPE["vlans"]])

    def test_strange_answers(self):
        for x in (None, 5, "x", [None, {}, {"mac": 5}], {}):
            self.assertEqual(network.shape(x, x, x, x)["devices"], [])
        d = {"mac": "AA", "type": "uap", "uplink": None, "port_table": [{}, None, {"port_idx": "x"}], "vap_table": [{"essid": None}], "radio_table": "x", "state": None, "stp_priority": "nan"}
        self.assertEqual(network.shape([d], [{"mac": "BB", "vlan": "", "rx_bytes-r": "ne"}], None, None)["devices"], [{"mac": "aa", "role": "ap"}])


def hub(answers):
    """Čtení s připravenými odpověďmi podle konce adresy."""
    console.async_create_clientsession = lambda *_a, **_k: MagicMock()
    h = network.NetworkHub(MagicMock(data={}), "s1", {"host": "10.0.0.1", "port": 443, "username": "vi", "password": "tajne", "site": "default"})

    async def get(path, params=None):
        a = answers[path.split("/", 2)[2]]
        if isinstance(a, Exception):
            raise a
        return {"data": a}

    h.client._get = get
    return h


class Hub(unittest.TestCase):
    def test_reads_and_sends(self):
        h = hub(dict(RAW))
        got = []
        h.hass.data[network.DATA_WATCH] = {"s1": {got.append}}
        self.assertIsNone(h.message())
        asyncio.run(h.refresh())
        self.assertEqual(got, [{"payload": SHAPE}])

    def test_view_only_account(self):
        """Účet jen pro čtení nemusí vidět nastavení Wi-Fi a sítí."""
        no = console.ConsoleError("no_access")
        h = hub({**RAW, "rest/wlanconf": no, "rest/networkconf": no})
        asyncio.run(h.refresh())
        self.assertIsNone(h.error)
        self.assertEqual((len(h.payload["clients"]), h.payload["wlans"]), (28, []))

    def test_outage_and_back(self):
        answers = {**RAW, "stat/sta": console.ConsoleError("cannot_connect")}
        h = hub(answers)
        got = []
        h.hass.data[network.DATA_WATCH] = {"s1": {got.append}}
        asyncio.run(h.refresh())
        self.assertEqual(got, [{"error": "cannot_connect"}])
        answers["stat/sta"] = RAW["stat/sta"]
        asyncio.run(h.refresh())
        self.assertIn("payload", got[1])

    def test_changed_login(self):
        console.async_create_clientsession = lambda *_a, **_k: MagicMock()
        h = MagicMock(data={})
        h.async_create_background_task = lambda coro, _name: (coro.close(), MagicMock())[1]
        login = {"host": "10.0.0.1", "port": 443, "username": "vi", "password": "tajne"}
        self.assertTrue(network.async_setup(h, {"s1": login}))
        first = h.data[network.DATA_HUBS]["s1"]
        self.assertFalse(network.async_setup(h, {"s1": dict(login)}))
        self.assertTrue(network.async_setup(h, {"s1": {**login, "username": "jiny"}}))
        self.assertIsNot(h.data[network.DATA_HUBS]["s1"], first)
        self.assertTrue(network.async_setup(h, {}))
        self.assertEqual(h.data[network.DATA_HUBS], {})


class Websocket(unittest.TestCase):
    def ask(self, may=True, unique="vi_network_s1", platform="vi", message={"payload": 1}):
        # Náhrada registru je společná všem testům: po testu se vrací.
        self.addCleanup(setattr, network.er, "async_get", network.er.async_get)
        network.er.async_get = lambda _h: SimpleNamespace(async_get=lambda _i: SimpleNamespace(platform=platform, unique_id=unique))
        h = MagicMock(data={network.DATA_HUBS: {"s1": MagicMock(message=lambda: message)}})
        c = MagicMock(subscriptions={})
        c.user.is_admin = False
        c.user.permissions.check_entity = lambda e, p: may and p == "read"
        ws.ws_network_subscribe(h, c, {"id": 1, "entity": "sensor.sit"})
        return h, c

    def test_subscribe_and_leave(self):
        h, c = self.ask()
        c.send_result.assert_called_once()
        c.send_message.assert_called_once()
        self.assertEqual(len(h.data[network.DATA_WATCH]["s1"]), 1)
        c.subscriptions[1]()
        self.assertEqual(h.data[network.DATA_WATCH]["s1"], set())

    def test_rights(self):
        self.assertEqual(self.ask(may=False)[1].send_error.call_args[0][1], "unauthorized")
        self.assertEqual(self.ask(platform="demo")[1].send_error.call_args[0][1], "not_found")
        self.assertEqual(self.ask(unique="vi_kodi_x")[1].send_error.call_args[0][1], "not_found")



class ClientNames(unittest.TestCase):
    def test_order_and_encoded_names(self):
        name = network._client_name
        self.assertEqual(name({"name": "Moje", "hostname": "x"}), "Moje")
        self.assertEqual(name({"unifi_device_info_from_ucore": {"name": "Vrata"}, "hostname": "vrata"}), "Vrata")
        self.assertEqual(name({"hostname": "bouda".encode("idna").decode()}), "bouda")
        self.assertEqual(name({"hostname": "kůlna".encode("idna").decode()}), "Kůlna")
        self.assertEqual(name({"hostname": "xn--\u00e9"}), "Xn--\u00e9")
        self.assertIsNone(name({}))

if __name__ == "__main__":
    unittest.main()
