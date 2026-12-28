"""Rozměry log integrace: stejná pravidla jako hassfest (BRAND_IMAGES), jinak Marketplace vydání nepřijme."""

import struct
import unittest
from pathlib import Path

BRAND = Path(__file__).resolve().parent.parent / "custom_components" / "vi" / "brand"
# název: (nejmenší, největší kratší strana, musí být čtverec)
RULES = {
    "icon.png": (256, 256, True),
    "icon@2x.png": (512, 512, True),
    "logo.png": (128, 256, False),
    "logo@2x.png": (256, 512, False),
}


class BrandImages(unittest.TestCase):
    def test_sizes(self):
        names = {f.name for f in BRAND.iterdir()}
        self.assertEqual(names, set(RULES) | {f"dark_{n}" for n in RULES})
        for name in names:
            low, high, square = RULES[name.removeprefix("dark_")]
            data = (BRAND / name).read_bytes()
            self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n", name)
            width, height = struct.unpack(">II", data[16:24])
            self.assertTrue(low <= min(width, height) <= high, f"{name}: {width}x{height}")
            if square:
                self.assertEqual(width, height, name)


if __name__ == "__main__":
    unittest.main()
