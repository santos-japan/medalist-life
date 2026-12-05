import unittest

from tools.prep import build_all
from tools.prep.common import GAME


class TestBuildAll(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        build_all.main()

    def test_core_size_budget(self):
        core = ["editions.json", "sports.json", "country_strength.json", "country_env.json"]
        total = sum((GAME / f).stat().st_size for f in core)
        self.assertLess(total, 3_000_000)

    def test_no_banned_words_anywhere(self):
        for p in GAME.rglob("*.json"):
            t = p.read_text(encoding="utf-8")
            self.assertNotIn("Olympic", t, p.name)
            self.assertNotIn("オリンピック", t, p.name)

    def test_report_written(self):
        t = (GAME / "_report.txt").read_text(encoding="utf-8")
        self.assertIn("editions.json", t)
        self.assertIn("fallback", t)


if __name__ == "__main__":
    unittest.main()
