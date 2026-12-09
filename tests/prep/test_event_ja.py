import json
import re
import unittest

from tools.prep import build_event_ja
from tools.prep.common import GAME

# 日本語の種目名に残ってよい英字(単位と、日本語でも使う記号)
ALLOWED = {"m", "km", "kg", "BMX", "A", "B", "C"}


class TestEventJa(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        build_event_ja.main()
        cls.ja = json.loads((GAME / "event_ja.json").read_text(encoding="utf-8"))
        cls.events = json.loads((GAME / "editions.json").read_text(encoding="utf-8"))["events"]

    def test_every_event_has_ja(self):
        self.assertEqual(len(self.ja), len(self.events))
        for e in self.events:
            self.assertTrue(self.ja[str(e["id"])], e["name"])

    def test_no_english_left(self):
        bad = []
        for e in self.events:
            words = set(re.findall(r"[A-Za-zÀ-ÖØ-öø-ÿ]+", self.ja[str(e["id"])])) - ALLOWED
            if words:
                bad.append((e["name"], self.ja[str(e["id"])]))
        self.assertEqual(bad, [])

    def test_examples(self):
        by = {e["name"]: self.ja[str(e["id"])] for e in self.events}
        self.assertEqual(by["Swimming Men's 100 metres Freestyle"], "男子100m自由形")
        self.assertEqual(by["Swimming Women's 4 x 200 metres Freestyle Relay"], "女子4×200mフリーリレー")
        self.assertEqual(by["Wrestling Men's Heavyweight, Freestyle"], "男子ヘビー級・フリースタイル")
        self.assertEqual(by["Weightlifting Light-Heavyweight (≤81 kg), Men"], "男子ライトヘビー級(81kg以下)")
        self.assertEqual(by["Athletics Discus Throw, Men"], "男子円盤投")


if __name__ == "__main__":
    unittest.main()
