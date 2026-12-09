import json
import unittest

from tools.prep import build_countries_ja
from tools.prep.build_names import region_key
from tools.prep.common import GAME

EXCLUDE = ("", "EOR", "ROT", "IOA", "UNK")


class TestCountriesJa(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        build_countries_ja.main()
        cls.ja = json.loads((GAME / "countries_ja.json").read_text(encoding="utf-8"))

    def test_every_region_has_ja(self):
        env = json.loads((GAME / "country_env.json").read_text(encoding="utf-8"))
        keys = {region_key(v["region"]) for n, v in env.items() if n not in EXCLUDE and v.get("region")}
        self.assertEqual(keys - set(self.ja), set())
        self.assertEqual(self.ja["japan"]["ja"], "日本")
        self.assertIn([1922, 1991, "ソ連"], self.ja["russia"]["era"])
        self.assertIn([0, 1979, "ローデシア"], self.ja["zimbabwe"]["era"])
        self.assertEqual(self.ja["japan"]["era"], [])

    def test_no_banned_words(self):
        text = (GAME / "countries_ja.json").read_text(encoding="utf-8")
        for w in ("オリンピック", "オリンピアン", "Olympic"):
            self.assertNotIn(w, text)


if __name__ == "__main__":
    unittest.main()
