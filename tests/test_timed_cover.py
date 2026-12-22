"""Poloha podle času (koment O86): výpočet polohy a ověření nastavení."""

import unittest

from ha_stubs import load

(mod,) = load("timed_cover")


class MotionTest(unittest.TestCase):
    def test_full_open_takes_open_time(self):
        m = mod.Motion(20, 10, 0)
        self.assertAlmostEqual(m.start(1, 100.0), 20)
        self.assertAlmostEqual(m.current(110.0), 50)
        self.assertAlmostEqual(m.current(500.0), 100)  # na konci se nezvětšuje dál
        m.finish()
        self.assertEqual(m.pos, 100)

    def test_partial_close_uses_close_time(self):
        m = mod.Motion(20, 10, 100)
        self.assertAlmostEqual(m.start(-1, 0.0, 40), 6)  # 60 % ze 10 s
        self.assertAlmostEqual(m.current(3.0), 70)
        self.assertAlmostEqual(m.current(99.0), 40)  # nepřejede cíl
        m.finish()
        self.assertEqual(m.pos, 40)

    def test_halt_keeps_position(self):
        m = mod.Motion(10, 10, 0)
        m.start(1, 0.0)
        m.halt(2.5)
        self.assertAlmostEqual(m.pos, 25)
        self.assertEqual(m.dir, 0)
        self.assertAlmostEqual(m.current(99.0), 25)

    def test_reverse_during_motion_starts_from_current(self):
        m = mod.Motion(10, 10, 0)
        m.start(1, 0.0)
        secs = m.start(-1, 5.0)  # v polovině obrátit
        self.assertAlmostEqual(m.p0, 50)
        self.assertAlmostEqual(secs, 5)


class CleanTest(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(mod.clean({"open_s": 30, "close_s": "25", "tilt_deg": 90, "name": " Lamely "}), {"open_s": 30.0, "close_s": 25.0, "tilt_deg": 90.0, "name": "Lamely"})

    def test_close_defaults_to_open(self):
        self.assertEqual(mod.clean({"open_s": 12})["close_s"], 12.0)

    def test_invalid(self):
        self.assertIsNone(mod.clean({"open_s": 0}))
        self.assertIsNone(mod.clean({"open_s": 9999}))
        self.assertIsNone(mod.clean({"open_s": "x"}))
        self.assertNotIn("tilt_deg", mod.clean({"open_s": 5, "tilt_deg": -3}))


class FoldNestedTest(unittest.TestCase):
    """Entity Vi omylem obalené další entitou Vi (koment O142)."""

    D = {"open_s": 30.0, "close_s": 30.0}

    def test_chain_keeps_measured_times(self):
        items = {
            "cover.lamely": dict(self.D),
            "cover.vi_lamely": {"open_s": 15.6, "close_s": 14.2, "tilt_deg": 150.0},
            "cover.vi_vi_lamely": dict(self.D),
            "cover.vi_vi_vi_lamely": dict(self.D),
        }
        out, nested = mod.fold_nested(items, lambda e: True)
        self.assertEqual(out, {"cover.lamely": {"open_s": 15.6, "close_s": 14.2, "tilt_deg": 150.0}})
        self.assertEqual(set(nested), {"cover.vi_lamely", "cover.vi_vi_lamely", "cover.vi_vi_vi_lamely"})

    def test_root_times_win(self):
        root = {"open_s": 20.0, "close_s": 18.0}
        out, _ = mod.fold_nested({"cover.a": root, "cover.vi_a": {"open_s": 5.0, "close_s": 5.0}}, lambda e: True)
        self.assertEqual(out, {"cover.a": root})

    def test_foreign_cover_with_same_prefix_stays(self):
        items = {"cover.a": dict(self.D), "cover.vi_a": dict(self.D)}
        self.assertEqual(mod.fold_nested(items, lambda e: False), (items, []))


if __name__ == "__main__":
    unittest.main()
