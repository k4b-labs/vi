"""Vymyšlená síť ve tvaru odpovědí konzole UniFi (stat/device, stat/sta, rest/wlanconf, rest/networkconf).

Jen pro testovací HA a testy (tests/test_network.py): z dat sit.json složí to, co by poslala konzole.
Navíc jsou tu věci, které Vi nesmí poslat do prohlížeče (hesla Wi-Fi, klíče konzole).
"""

import re

RADIO = {6: "ng", 11: "ng", 37: "6e", 100: "na"}


def raw(payload, rate=lambda _name, _dir: 0):
    names, types = payload["node_names"], payload["node_types"]
    # Některé spoje mají strany schválně prohozené: blíž k routeru je vždy ta s nižší vahou.
    weight = lambda mac: ["gateway", "switch", "ap"].index(types[mac]) if types[mac] in ("gateway", "switch", "ap") else 3  # noqa: E731
    links = {}
    for e in payload["edges"]:
        if weight(e["left"]) > weight(e["right"]):
            e = {**e, "left": e["right"], "right": e["left"], "label": " <-> ".join(reversed(e.get("label", "").split(" <-> ")))}
        links[e["right"]] = e
    # Popis spoje občas nese jen port na straně switche.
    port = lambda e, side: int([*re.findall(r"Port (\d+)", e["label"]), 1][side])  # noqa: E731
    ports = {p["port"]: p for l in payload["device_ports"].values() for p in l}
    client_at = {port(e, 0): mac for mac, e in links.items() if not e["wireless"] and types[mac] not in ("gateway", "switch", "ap")}
    devices, clients = [], []
    for mac, kind in types.items():
        name, e = names[mac], links.get(mac)
        down = payload["node_status"][mac]["state"] == "offline"
        if kind in ("gateway", "switch", "ap"):
            d = {
                "mac": mac, "name": name, "adopted": True, "state": 0 if down else 1, "type": {"gateway": "udm", "switch": "usw", "ap": "uap"}[kind],
                "model": payload["device_details"][mac]["model_name"], "ip": payload["device_ips"][mac], "x_authkey": "TAJNE", "x_ssh_hostkey": "TAJNE",
            }
            if kind == "gateway":
                d |= {
                    "stp_priority": "32768", "ip": "203.0.113.7",
                    "uplink": {"type": "wire", "rx_bytes-r": rate("Internet", "rx"), "tx_bytes-r": rate("Internet", "tx"), "latency": 9},
                    "port_table": [{"port_idx": i, "name": f"Port {i}", "up": i in (9, 11), "speed": 2500 if i == 9 else 10000 if i == 11 else 0, "media": "SFP+" if i > 9 else "GE", **({"is_uplink": True, "network_name": "wan"} if i == 9 else {})} for i in range(1, 12)],
                }
            else:
                d["uplink"] = {"type": "wire", "uplink_mac": e["left"], "uplink_remote_port": port(e, 0), "port_idx": port(e, 1), "speed": e["speed"]}
            if kind == "switch":
                d |= {"stp_priority": "4096", "version": "7.6.11", "total_max_power": 195}
                d["port_table"] = []
                for i in range(1, 53):
                    p, c = ports.get(i), client_at.get(i)
                    w = p and p.get("poe_power")
                    d["port_table"].append({
                        "port_idx": i, "name": f"Port {i}" if i < 49 else f"SFP+ {i - 48}", "up": bool(p) or i == port(links[mac], 1), "speed": p["speed"] if p else 10000 if i == 49 else 0,
                        "media": "GE" if i < 49 else "SFP+", "port_poe": i < 49, "poe_enable": bool(w), "poe_power": f"{w or 0:.2f}", "stp_state": "forwarding", "enable": i != 46,
                        "native_networkconf_id": f"n{payload['node_vlans'].get(c, 1)}", "tx_bytes": i * 3_400_000_000 if p else 0, "rx_bytes": i * 210_000_000 if p else 0,
                        "tx_bytes-r": rate(names[c], "tx") if c else 0, "rx_bytes-r": rate(names[c], "rx") if c else 0,
                    })
            if kind == "ap":
                own = sorted({x["channel"] for x in links.values() if x["left"] == mac and x["wireless"]})
                chans = {RADIO[c]: c for c in own}
                d["radio_table"] = [{"radio": r, "channel": c, "ht": "20" if r == "ng" else "160" if r == "6e" else "80"} for r, c in chans.items()]
                d["vap_table"] = [
                    {"essid": s, "radio": r, "channel": c, "up": True, "num_sta": 0, "x_wep": "TAJNE"}
                    for r, c in chans.items() for s in ("Doma", "Doma IoT", "Doma Děti") if s != "Doma IoT" or r == "ng"
                ]
            devices.append(d)
            continue
        if down:
            continue
        c = {"mac": mac, "hostname": name, "ip": payload["client_ips"][mac], "vlan": payload["node_vlans"][mac], "is_wired": not e["wireless"]}
        if e["wireless"]:
            c |= {
                "ap_mac": e["left"], "essid": payload["node_ssids"][mac], "signal": e["connection"]["signal_dbm"], "channel": e["channel"], "radio": RADIO[e["channel"]],
                "channel_width": 20 if RADIO[e["channel"]] == "ng" else 80, "radio_proto": "ax" if e["channel"] > 14 else "ng", "rx_bytes-r": rate(name, "rx"), "tx_bytes-r": rate(name, "tx"),
            }
        else:
            c |= {"sw_mac": e["left"], "sw_port": port(e, 0), "wired_rate_mbps": e["speed"], "wired-rx_bytes-r": rate(name, "rx"), "wired-tx_bytes-r": rate(name, "tx")}
        clients.append(c)
    wlans = [{"name": n, "enabled": n != "Hosté", "x_passphrase": "TAJNE"} for n in ("Doma", "Doma IoT", "Doma Děti", "Hosté")]
    networks = [{"_id": f"n{v['id']}", "name": v["name"], "vlan": v["id"], "purpose": "corporate", "x_secret": "TAJNE"} for v in payload["vlan_info"].values()]
    return {"stat/device": devices, "stat/sta": clients, "rest/wlanconf": wlans, "rest/networkconf": [*networks, {"_id": "w", "name": "WAN", "purpose": "wan", "x_wan_password": "TAJNE"}]}
