"""Nastavení Vi: přihlášení se ukládají vedle ostatních voleb a heslo se nedostane jinam."""

import asyncio
import json
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from ha_stubs import ROOT, load


class _Flow:
    """Náhrada OptionsFlow: vrací, co by HA ukázal nebo uložil."""

    def __init_subclass__(cls, **_):
        pass

    def async_create_entry(self, **kw):
        return {"saved": kw["data"], "title": kw.get("title")}

    def async_show_form(self, **kw):
        return {"form": kw["step_id"], "errors": kw.get("errors") or {}, "schema": kw["data_schema"]}

    def async_show_menu(self, **kw):
        return {"menu": kw["menu_options"], **kw.get("description_placeholders", {})}

    def async_abort(self, **kw):
        return {"abort": kw["reason"]}

    def async_update_and_abort(self, _entry, _sub, **kw):
        return {"updated": kw["data"], "title": kw["title"]}

    def _get_entry(self):
        return self.entry

    def _get_reconfigure_subentry(self):
        return self.sub


load()
sys.modules["homeassistant.config_entries"] = MagicMock(ConfigFlow=_Flow, OptionsFlow=_Flow, ConfigSubentryFlow=_Flow, ConfigSubentry=SimpleNamespace)
sys.modules["homeassistant.helpers.selector"] = MagicMock()
sys.modules["homeassistant.helpers"].selector = sys.modules["homeassistant.helpers.selector"]
sys.modules.pop("vi.config_flow", None)
sys.modules.pop("vi.logins", None)
(cf, lg) = load("config_flow", "logins")
# Pole formuláře jako dvojice (název, výchozí hodnota), ať jde zkontrolovat, že v nich není heslo.
cf.vol = SimpleNamespace(Schema=lambda x: x, Required=lambda k, **kw: (k, str(kw)), Optional=lambda k, **kw: (k, str(kw)), UNDEFINED="")
KODI = {"host": "10.0.0.5", "port": 8080, "ssl": False, "username": "u", "password": "tajne"}
UFP = {"host": "10.0.0.1", "port": 443, "username": "vi", "password": "tajne", "verify_ssl": False, "name": "Dům"}


ACC = {k: v for k, v in UFP.items() if k != "name"}
CAMS = {**ACC, "console": "n1", "name": "Dům"}
NET = {**ACC, "network": "s1", "site": "default", "site_name": "Síť"}
FULL = {**CAMS, **NET}
BOTH = ((None, "n1", "Dům"), (None, "s1", "Síť", "default"))


def see(cameras, network):
    """Co účet na konzoli uvidí."""
    lg.protect.check = AsyncMock(return_value=cameras)
    lg.network.check = AsyncMock(return_value=network)


def unifi(sub_id, data):
    return SimpleNamespace(subentry_type="unifi_login", subentry_id=sub_id, data=data, unique_id=lg.unifi_unique_id(data), title="")


def saved(kind, ident, login):
    return SimpleNamespace(subentry_type=kind, data={**login, lg.KEY[kind]: ident}, unique_id=f"{kind}_{ident}")


def flow(cls, *subs, edit=None):
    """Nové přihlášení, nebo s `edit` úprava uloženého."""
    f = cls()
    f.entry = SimpleNamespace(subentries=dict(enumerate(subs)), options={})
    f.source, f.sub = ("reconfigure", edit) if edit else ("user", None)
    f.hass = MagicMock()
    f.hass.states.get.return_value = SimpleNamespace(name="Kodi obývák")
    ents = {"media_player.tv": SimpleNamespace(platform="kodi", id="r1", entity_id="media_player.tv", name=None, original_name=None, device_id="d1"), "media_player.x": SimpleNamespace(platform="cast", id="r2", entity_id="media_player.x")}
    ents["r1"] = ents["media_player.tv"]
    cf.er = lg.er = SimpleNamespace(async_get=lambda _h: SimpleNamespace(async_get=ents.get))
    cf.dr = lg.dr = SimpleNamespace(async_get=lambda _h: SimpleNamespace(devices={}, async_get=lambda _i: SimpleNamespace(name_by_user=None, name="TV Kodi")), async_entries_for_config_entry=lambda _r, _e: [])
    return f


def run(x):
    return asyncio.run(x)


class Options(unittest.TestCase):
    def test_general_keeps_the_rest(self):
        f = cf.ViOptionsFlow()
        f.config_entry = SimpleNamespace(options={"x": 1})
        self.assertEqual(run(f.async_step_init({"kodi_entities": True}))["saved"], {"x": 1, "kodi_entities": True})

    def test_console_address_suggested(self):
        dev = SimpleNamespace(identifiers={("unifiprotect", "aa")}, configuration_url="https://10.0.0.1/x")
        hass = MagicMock()
        hass.config_entries.async_entries = lambda d: [SimpleNamespace(entry_id=d)] if d == "unifiprotect" else []
        cf.dr = SimpleNamespace(async_get=lambda _h: None, async_entries_for_config_entry=lambda _r, _e: [SimpleNamespace(configuration_url=None), dev])
        self.assertEqual(cf.console_host(hass), "10.0.0.1")
        self.assertEqual(cf.console_host(hass, "unifi"), "")
        dev.configuration_url = None
        self.assertEqual(cf.console_host(hass), "")


class Logins(unittest.TestCase):
    def test_kodi(self):
        cf.kodi.check = AsyncMock(return_value=None)
        f = flow(cf.KodiLoginFlow)
        self.assertEqual(run(f.async_step_user({"entity": "media_player.x"}))["errors"], {"entity": "not_kodi"})
        self.assertEqual(run(f.async_step_user({"entity": "media_player.tv"}))["form"], "login")
        got = run(f.async_step_login({**KODI, "save_anyway": False}))
        self.assertEqual(got, {"saved": {**KODI, "entity": "r1"}, "title": "Kodi obývák (10.0.0.5)"})
        again = flow(cf.KodiLoginFlow, saved("kodi_login", "r1", KODI))
        self.assertEqual(run(again.async_step_user({"entity": "media_player.tv"}))["errors"], {"entity": "already_configured"})

    def test_kodi_problems(self):
        f = flow(cf.KodiLoginFlow)
        run(f.async_step_user({"entity": "media_player.tv"}))
        cf.kodi.check = AsyncMock(return_value="cannot_connect")
        self.assertEqual(run(f.async_step_login(KODI))["errors"], {"base": "cannot_connect"})
        self.assertIn("saved", run(f.async_step_login({**KODI, "save_anyway": True})))
        cf.kodi.check = AsyncMock(return_value="invalid_auth")
        self.assertEqual(run(f.async_step_login({**KODI, "save_anyway": True}))["errors"], {"base": "invalid_auth"})
        self.assertEqual(run(f.async_step_login({**KODI, "host": "http://10.0.0.5"}))["errors"], {"host": "invalid_host"})

    def test_password_never_shown_nor_sent_elsewhere(self):
        cf.kodi.check = AsyncMock(return_value=None)
        old = saved("kodi_login", "r1", KODI)
        f = flow(cf.KodiLoginFlow, old, edit=old)
        self.assertNotIn("tajne", str(run(f.async_step_reconfigure())["schema"]))
        blank = {**KODI, "password": ""}
        self.assertEqual(run(f.async_step_login(blank))["updated"], {**KODI, "entity": "r1"})
        self.assertEqual(run(f.async_step_login({**blank, "host": "10.0.0.66"}))["updated"]["password"], "")

    def test_unifi_one_login(self):
        """Jedno přihlášení pro kamery i síť; účet, který vidí jen část, se uloží až po upozornění."""
        see(BOTH[0], BOTH[1])
        f = flow(cf.UnifiLoginFlow)
        self.assertEqual(run(f.async_step_user())["form"], "login")
        self.assertEqual(run(f.async_step_login(ACC)), {"saved": FULL, "title": "Dům (10.0.0.1)"})
        self.assertEqual(run(f.async_step_login({**ACC, "password": ""}))["errors"], {"base": "invalid_auth"})
        see(BOTH[0], ("no_access", "", "", ""))
        self.assertEqual(run(f.async_step_login(ACC))["form"], "only_cameras")
        self.assertEqual(run(f.async_step_only_cameras({}))["saved"], CAMS)
        see(("cannot_connect", "", ""), BOTH[1])
        self.assertEqual(run(f.async_step_login(ACC))["form"], "only_network")
        self.assertEqual(run(f.async_step_only_network({})), {"saved": NET, "title": "Síť (10.0.0.1)"})
        for a, b, code in (("no_access", "cannot_connect", "no_access"), ("cannot_connect", "cannot_connect", "cannot_connect"), ("invalid_auth", None, "invalid_auth")):
            see((a, "", ""), (b, "", "", ""))
            self.assertEqual(run(f.async_step_login(ACC))["errors"], {"base": code})

    def test_unifi_duplicates_and_edit(self):
        see(*BOTH)
        self.assertEqual(run(flow(cf.UnifiLoginFlow, unifi("a", FULL)).async_step_login(ACC)), {"abort": "already_configured"})
        # Kamery už má jiné přihlášení: uloží se jen síť, bez upozornění na chybějící právo.
        self.assertNotIn("console", run(flow(cf.UnifiLoginFlow, unifi("a", CAMS)).async_step_login(ACC))["saved"])
        mine = unifi("a", CAMS)
        f = flow(cf.UnifiLoginFlow, mine, edit=mine)
        self.assertNotIn("tajne", str(run(f.async_step_reconfigure())["schema"]))
        self.assertEqual(run(f.async_step_login({**ACC, "password": ""}))["updated"], FULL)
        # Síť jen chvíli neodpovídá: z uloženého se neztratí; bez práva zmizí.
        mine = unifi("a", FULL)
        see(BOTH[0], ("cannot_connect", "", "", ""))
        self.assertEqual(run(flow(cf.UnifiLoginFlow, mine, edit=mine).async_step_login(ACC))["updated"], FULL)
        see(BOTH[0], ("no_access", "", "", ""))
        self.assertEqual(run(flow(cf.UnifiLoginFlow, mine, edit=mine).async_step_login(ACC))["form"], "only_cameras")

    def test_title_right_after_start(self):
        f = flow(cf.KodiLoginFlow)
        f.hass.states.get.return_value = None
        self.assertEqual(lg.kodi_title(f.hass, "r1", "10.0.0.5"), "TV Kodi (10.0.0.5)")
        self.assertEqual(lg.kodi_title(f.hass, "gone", "10.0.0.5"), "Kodi (10.0.0.5)")

    def entry(self, options=None, *subs):
        """Záznam integrace s podpoložkami; vrací (hass, entry)."""
        e = SimpleNamespace(options=options or {}, subentries={s.subentry_id: s for s in subs})
        hass = flow(cf.KodiLoginFlow).hass

        def add(entry, s):
            s.subentry_id = s.unique_id
            entry.subentries[s.subentry_id] = s

        hass.config_entries.async_add_subentry = add
        hass.config_entries.async_remove_subentry = lambda entry, i: entry.subentries.pop(i)
        hass.config_entries.async_update_entry = lambda entry, options: setattr(entry, "options", options)
        hass.config_entries.async_update_subentry = lambda _e, s, **kw: vars(s).update(kw)
        return hass, e

    def test_missing_part_found_after_start(self):
        async def none(_s):
            pass

        lg.shared, old_sleep, lg.asyncio = MagicMock(), lg.asyncio, SimpleNamespace(sleep=none)
        try:
            hass, e = self.entry(None, unifi("a", CAMS))
            lg.network.check = AsyncMock(side_effect=[("cannot_connect", "", "", ""), BOTH[1]])
            run(lg._complete(hass, e, "a"))
            self.assertEqual(dict(e.subentries["a"].data), FULL)
            hass, e = self.entry(None, unifi("a", CAMS))
            lg.network.check = AsyncMock(return_value=("no_access", "", "", ""))
            run(lg._complete(hass, e, "a"))
            self.assertEqual((dict(e.subentries["a"].data), lg.network.check.call_count), (CAMS, 1))
        finally:
            lg.asyncio = old_sleep


class Texts(unittest.TestCase):
    def test_same_keys_everywhere(self):
        def keys(x, at=""):
            return {k for a, b in x.items() for k in keys(b, f"{at}.{a}")} if isinstance(x, dict) else {at}

        files = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in Path(ROOT / "custom_components/vi/translations").glob("*.json")}
        self.assertEqual(len(files), 12)
        for lang, data in files.items():
            self.assertEqual(keys(data), keys(files["en"]), lang)


class Foreign(unittest.TestCase):
    def test_no_foreign_logins(self):
        """Podmínka Marketplace: Vi nesahá na přihlášení, spojení ani entity jiných integrací."""
        bad = ("runtime_data", "entry.data", "async_loaded_entries", "async_get_entry(", "get_entity(", "ZoneInfo(", 'hass.data["', 'hass.data.get("')
        for f in (ROOT / "custom_components/vi").glob("*.py"):
            text = f.read_text(encoding="utf-8")
            for b in bad:
                self.assertNotIn(b, text, f.name)


if __name__ == "__main__":
    unittest.main()
