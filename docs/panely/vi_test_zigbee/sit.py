"""Vymyšlená síť Zigbee (73 zařízení) ve tvaru zpráv Zigbee2MQTT 2.x: bridge/devices a bridge/response/networkmap.

Zařízení stojí na půdorysu domu a síla spojů vychází ze vzdálenosti, výsledek je pokaždé stejný.
Bez Home Assistantu: stejná data používá i tests/test_zigbee.py, ukázka a testy karty.
"""

import math
import random

COORD = "0xfeed000000000000"
MODELS = {
    "e27": ("LED2201G8", "TRADFRI bulb E27, white spectrum, globe, opal, 1055 lm", "IKEA", "light"),
    "gu10": ("9290019533", "Hue white ambiance GU10", "Philips", "light"),
    "strop": ("915005997301", "Hue White Ambiance Enrave M ceiling light", "Philips", "light"),
    "zaves": ("4090531P7", "Hue white and color ambiance Ensis", "Philips", "light"),
    "zed": ("1743230P7", "Hue Appear wall light", "Philips", "light"),
    "pasek": ("GL-C-008P", "Zigbee LED Controller RGB+CCT (pro)", "Gledopto", "light"),
    "zasuvka": ("E2204", "TRETAKT smart plug", "IKEA", "switch"),
    "rele": ("ZBMINIR2", "Zigbee smart switch", "SONOFF", "switch"),
    "pohyb": ("9290012607", "Hue motion sensor", "Philips", "motion"),
    "venku": ("9290030674", "Hue motion outdoor sensor", "Philips", "motion"),
    "teplo": ("WSDCGQ11LM", "Temperature and humidity sensor", "Aqara", "temp"),
    "dvere": ("MCCGQ11LM", "Door and window sensor", "Aqara", "door"),
    "voda": ("SJCGQ11LM", "Water leak sensor", "Aqara", "leak"),
    "dimmer": ("929002398602", "Hue dimmer switch", "Philips", "event"),
    "hlavice": ("TRVZB", "Zigbee thermostatic radiator valve", "SONOFF", "climate"),
}
ENDS = {"pohyb", "venku", "teplo", "dvere", "voda", "dimmer", "hlavice"}
# Místnost: poloha na půdorysu (metry, patro) a co v ní je.
ROOMS = [
    ("Obývák", (4, 3, 0), ["gu10"] * 8 + ["pasek", "zasuvka", "e27", "dimmer", "teplo", "dvere", "hlavice"]),
    ("Kuchyně", (9, 3, 0), ["gu10"] * 6 + ["zaves", "pasek", "zasuvka", "voda"]),
    ("Chodba", (6, 7, 0), ["strop", "strop", "pohyb"]),
    ("Koupelna", (10, 8, 0), ["gu10"] * 4 + ["voda"]),
    ("Pracovna", (2, 8, 0), ["strop", "e27", "zasuvka", "teplo"]),
    ("Ložnice", (3, 3, 1), ["zaves", "e27", "e27", "dimmer", "hlavice"]),
    ("Dětský pokoj", (9, 3, 1), ["strop", "pasek", "e27", "zasuvka", "dimmer"]),
    ("Pokoj pro hosty", (9, 8, 1), ["strop", "e27", "teplo"]),
    ("Schodiště", (6, 6, 1), ["gu10"] * 5 + ["pohyb"]),
    ("Koupelna nahoře", (3, 8, 1), ["gu10"] * 4),
    ("Terasa", (4, -4, 0), ["zed", "zed", "zed", "e27", "venku"]),
    ("Zahrada", (4, -15, 0), ["zed", "e27", "zasuvka"]),
    ("Garáž", (17, 5, 0), ["strop", "rele", "dvere"]),
    ("Dílna", (26, 6, 0), ["e27", "zasuvka"]),
]
LABEL = {"e27": "lampa", "gu10": "bodovka", "strop": "strop", "zaves": "lustr", "zed": "nástěnné", "pasek": "LED pásek", "zasuvka": "zásuvka", "rele": "vrata", "pohyb": "pohyb", "venku": "pohyb venku", "teplo": "teploměr", "dvere": "dveře", "voda": "voda", "dimmer": "ovladač", "hlavice": "hlavice"}
# Baterie v procentech, ostatní 60–100.
BATTERY = {"Kuchyně voda": 8, "Garáž dveře": 14}
# Neodpověděl na dotaz na sousedy.
SILENT = "Garáž strop"
# Spárované až po sběru mapy.
FRESH = "Pokoj pro hosty teploměr"


def build():
    rnd = random.Random(7)
    out = [{"id": COORD, "name": "Coordinator", "type": "Coordinator", "at": (6, 5, 0), "nwk": 0}]
    for room, (x, y, floor), kinds in ROOMS:
        for i, kind in enumerate(kinds):
            n = sum(1 for k in kinds[: i + 1] if k == kind)
            name = f"{room} {LABEL[kind]}" + (f" {n}" if kinds.count(kind) > 1 else "")
            at = (x + rnd.uniform(-1.8, 1.8), y + rnd.uniform(-1.8, 1.8), floor)
            k = len(out)
            out.append({"id": f"0xfeed{k:012x}", "name": name, "type": "EndDevice" if kind in ENDS else "Router", "at": at, "nwk": 1000 + k * 37, "kind": kind, "battery": BATTERY.get(name, 60 + k * 7 % 41) if kind in ENDS else None})
    return out


NODES = build()
BY_NAME = {n["name"]: n for n in NODES}


def lqi(a, b):
    """Slábne se vzdáleností a stropem; obě strany měří trochu jinak."""
    d = math.dist(a["at"][:2], b["at"][:2]) + 5 * abs(a["at"][2] - b["at"][2])
    noise = random.Random(a["nwk"] * 65537 + b["nwk"]).uniform(-22, 22)
    return max(0, min(255, round(245 - 17 * d + noise)))


def devices():
    out = []
    for n in NODES:
        d = {"disabled": False, "ieee_address": n["id"], "friendly_name": n["name"], "type": n["type"], "network_address": n["nwk"], "interviewing": False, "interview_completed": True, "supported": True, "endpoints": {}}
        if n["type"] != "Coordinator":
            model, desc, vendor, _ = MODELS[n["kind"]]
            d |= {"manufacturer": vendor, "model_id": model, "power_source": "Battery" if n["battery"] is not None else "Mains (single phase)", "definition": {"model": model, "vendor": vendor, "description": desc, "exposes": [{"type": "numeric", "name": "linkquality"}], "options": []}}
        out.append(d)
    return out


def parents():
    """Cesta každého routeru ke koordinátoru: přímo, když je blízko, jinak přes nejsilnějšího bližšího souseda."""
    root = NODES[0]
    routers = [n for n in NODES if n["type"] == "Router"]
    up = {}
    done = [root]
    for n in sorted(routers, key=lambda n: -lqi(n, root)):
        up[n["id"]] = root if lqi(n, root) > 150 else max(done, key=lambda m: min(lqi(n, m), lqi(m, n)) + (15 if m is root else 0))
        done.append(n)
    for n in NODES:
        if n["type"] == "EndDevice" and n["name"] != FRESH:
            up[n["id"]] = max((m for m in done if m["name"] != SILENT), key=lambda m: lqi(m, n))
    return up


def networkmap():
    up = parents()
    nodes, links = [], []
    for n in NODES:
        if n["name"] == FRESH:
            continue
        node = {"ieeeAddr": n["id"], "friendlyName": n["name"], "type": n["type"], "networkAddress": n["nwk"], "failed": ["lqi", "routing table"] if n["name"] == SILENT else [], "lastSeen": 1767000000000}
        if n["type"] != "Coordinator":
            model, desc, vendor, _ = MODELS[n["kind"]]
            node |= {"manufacturerName": vendor, "modelID": model, "definition": {"model": model, "vendor": vendor, "supports": "linkquality", "description": desc}}
        nodes.append(node)
    for asked in NODES:
        if asked["type"] == "EndDevice" or asked["name"] == SILENT:
            continue
        mates = sorted((m for m in NODES if m is not asked and m["type"] != "EndDevice" and lqi(asked, m) > 25), key=lambda m: -lqi(asked, m))[:16]
        mine = up.get(asked["id"])
        if mine is not None and mine not in mates:
            mates.append(mine)
        for m in mates + [n for n in NODES if n["type"] == "EndDevice" and up.get(n["id"]) is asked]:
            end = m["type"] == "EndDevice"
            links.append({
                "source": {"ieeeAddr": m["id"], "networkAddress": m["nwk"]},
                "target": {"ieeeAddr": asked["id"], "networkAddress": asked["nwk"]},
                "deviceType": 2 if end else 1 if m["nwk"] else 0,
                "relationship": 1 if end else 2,
                "depth": 15, "lqi": lqi(asked, m), "linkquality": lqi(asked, m),
                "routes": [{"destinationAddress": 0, "status": "ACTIVE", "nextHop": m["nwk"]}] if mine is m else [],
                "sourceIeeeAddr": m["id"], "targetIeeeAddr": asked["id"], "sourceNwkAddr": m["nwk"],
            })
    return {"data": {"routes": True, "type": "raw", "value": {"nodes": nodes, "links": links}}, "status": "ok"}
