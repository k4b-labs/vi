"""Ruční nabíjení „nabít do“: zapne, hlídá, vypne a vypnutí opakuje; cizí změnu nepřepisuje."""

import asyncio
import unittest
from unittest.mock import AsyncMock, MagicMock

from ha_stubs import load

(mod,) = load("charge")
SOC, USE, MAN = "sensor.soc", "select.use", "select.manual"
START = [{"entity": USE, "value": "Manual"}, {"entity": MAN, "value": "Force"}]
STOP = [{"entity": MAN, "value": "Stop"}, {"entity": USE, "value": "Self"}]


def make(apply=True):
    st = {SOC: "50", USE: "Self", MAN: "Stop"}
    calls = []

    async def call(domain, service, data, **_kw):
        calls.append((data["entity_id"], data.get("option")))
        if apply and "option" in data:
            st[data["entity_id"]] = data["option"]

    hass = MagicMock()
    hass.states.get = lambda e: MagicMock(state=st[e]) if e in st else None
    hass.services.async_call = call
    m = mod.ManualCharge(hass)
    m.store = MagicMock(async_save=AsyncMock())
    return m, st, calls


async def start(m, target=80):
    return await m.async_start(SOC, target, START, STOP, 0)


class Charge(unittest.IsolatedAsyncioTestCase):
    async def test_until_target(self):
        m, st, calls = make()
        self.assertIsNone(await start(m))
        self.assertEqual(calls, [(USE, "Manual"), (MAN, "Force")])
        await m.async_tick()
        st[SOC] = "unavailable"
        await m.async_tick()
        self.assertTrue(m.snapshot(SOC)["active"])
        st[SOC] = "80"
        await m.async_tick()
        self.assertEqual(calls[2:], [(MAN, "Stop"), (USE, "Self")])
        await m.async_tick()
        self.assertEqual(m.snapshot(SOC), {"active": False, "phase": None, "target": 80, "hold_until": None})

    async def test_refused(self):
        m, st, calls = make()
        self.assertEqual(await start(m, 40), "reached")
        st[SOC] = "unknown"
        self.assertEqual(await start(m), "no_soc")
        st.update({SOC: "50", MAN: "unavailable"})
        self.assertEqual(await start(m), "unavailable")
        self.assertEqual(await m.async_start(SOC, 80, [{"entity": "lock.dvere", "value": "x"}], STOP, 0), "invalid")
        self.assertEqual(calls, [])

    async def test_stop_repeats_until_confirmed(self):
        m, st, calls = make(apply=False)
        await start(m)
        st.update({USE: "Manual", MAN: "Force"})
        await m.async_tick()
        await m.async_stop(SOC)
        n = len(calls)
        await m.async_tick()
        self.assertEqual(len(calls), n)  # čeká na potvrzení
        m.jobs[SOC]["asked"] -= 100
        await m.async_tick()
        self.assertEqual(len(calls), n + 2)
        st.update({USE: "unavailable", MAN: "Stop"})
        await m.async_tick()
        self.assertIn(SOC, m.jobs)
        st[USE] = "Self"
        await m.async_tick()
        self.assertNotIn(SOC, m.jobs)

    async def test_foreign_change_is_kept(self):
        m, st, calls = make()
        await start(m)
        await m.async_tick()
        st[USE] = "Backup"
        await m.async_tick()
        await m.async_tick()
        self.assertNotIn(SOC, m.jobs)
        # Zvolený režim zůstane, jen čekající povel k nabíjení se vypne.
        self.assertEqual(calls[2:], [(MAN, "Stop")])
        self.assertEqual(st[USE], "Backup")

    async def test_foreign_command_is_kept(self):
        m, st, calls = make()
        await start(m)
        await m.async_tick()
        st[MAN] = "Discharge"
        await m.async_tick()
        await m.async_tick()
        self.assertNotIn(SOC, m.jobs)
        self.assertEqual(len(calls), 2)

    async def test_foreign_change_before_confirmation(self):
        m, st, calls = make()
        await start(m)
        st[USE] = "Backup"  # ještě před první kontrolou
        await m.async_tick()
        await m.async_tick()
        self.assertNotIn(SOC, m.jobs)
        self.assertEqual((st[USE], calls[2:]), ("Backup", [(MAN, "Stop")]))

    async def test_unlock_step_is_not_watched(self):
        m, st, calls = make()
        st["select.lock"] = "Locked"
        self.assertIsNone(await m.async_start(SOC, 80, [{"entity": "select.lock", "value": "Unlocked"}, *START], STOP, 0))
        await m.async_tick()
        st["select.lock"] = "Locked"  # střídač se sám zamkl
        await m.async_tick()
        await m.async_tick()
        self.assertIn(SOC, m.jobs)
        self.assertEqual(len(calls), 3)

    async def test_error_text_is_kept(self):
        m, _st, _calls = make()

        async def fail(*_a, **_k):
            raise RuntimeError("write failed")

        m.hass.services.async_call = fail
        self.assertEqual(await start(m), "failed")
        self.assertEqual(m.error[SOC], "write failed")

    async def test_unconfirmed_start_goes_back(self):
        m, _st, calls = make(apply=False)
        await start(m)
        m.jobs[SOC]["asked"] -= 400
        await m.async_tick()
        self.assertEqual(calls[2:], [(MAN, "Stop"), (USE, "Self")])

    async def test_failed_start_goes_back(self):
        m, _st, calls = make()
        ok = m.hass.services.async_call

        async def call(domain, service, data, **kw):
            if data.get("option") == "Force":
                raise RuntimeError("modbus")
            await ok(domain, service, data, **kw)

        m.hass.services.async_call = call
        self.assertEqual(await start(m), "failed")
        self.assertEqual(calls[-2:], [(MAN, "Stop"), (USE, "Self")])

    async def full(self, hold=60):
        m, st, calls = make()
        await m.async_start(SOC, 100, START, STOP, 0, hold=hold)
        await m.async_tick()
        st[SOC] = "100"
        await m.async_tick()
        return m, st, calls

    async def test_holds_full_battery(self):
        m, st, calls = await self.full(hold=120)
        snap = m.snapshot(SOC)
        self.assertEqual((snap["active"], snap["phase"]), (True, "running"))
        self.assertAlmostEqual(snap["hold_until"], m.jobs[SOC]["full_at"] + 7200)
        at = m.jobs[SOC]["full_at"]
        st[SOC] = "99"  # pokles odpočet nevrací, hodina bez změny držení nezkrátí
        await m.async_tick()
        m.jobs[SOC]["top_at"] -= 5000
        await m.async_tick()
        self.assertEqual((m.jobs[SOC]["full_at"], len(calls)), (at, 2))
        m.jobs[SOC]["full_at"] -= 7200
        await m.async_tick()
        self.assertEqual(calls[2:], [(MAN, "Stop"), (USE, "Self")])

    async def test_hold_survives_restart(self):
        m, _st, _calls = await self.full()
        saved = m.store.async_save.call_args[0][0]
        m2, st2, calls2 = make()
        st2.update({USE: "Manual", MAN: "Force", SOC: "99"})
        m2.store.async_load = AsyncMock(return_value=saved)
        await m2.async_load()
        await m2.async_tick()
        self.assertEqual((m2.jobs[SOC]["full_at"], calls2), (m.jobs[SOC]["full_at"], []))

    async def test_lower_target_ends_hold(self):
        m, _st, calls = await self.full()
        self.assertTrue(await m.async_target(SOC, 80))
        self.assertEqual(calls[2:], [(MAN, "Stop"), (USE, "Self")])

    async def test_no_hold(self):
        _m, _st, calls = await self.full(hold=0)
        self.assertEqual(calls[2:], [(MAN, "Stop"), (USE, "Self")])

    async def test_target_and_restart(self):
        m, st, calls = make()
        await start(m)
        await m.async_tick()
        self.assertTrue(await m.async_target(SOC, 60))
        saved = m.store.async_save.call_args[0][0]
        m2, st2, calls2 = make()
        st2.update({USE: "Manual", MAN: "Force", SOC: "61"})
        m2.store.async_load = AsyncMock(return_value=saved)
        await m2.async_load()
        await m2.async_tick()
        self.assertEqual(calls2, [(MAN, "Stop"), (USE, "Self")])
        self.assertEqual(len(calls), 2)


if __name__ == "__main__":
    unittest.main()
