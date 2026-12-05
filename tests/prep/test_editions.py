import json
import unittest
from functools import lru_cache

from tools.prep.build_editions import build, parse_sex


@lru_cache(maxsize=None)
def data():
    return build()


def edition(d, year, season):
    return next(e for e in d["editions"] if e["year"] == year and e["season"] == season)


def event(d, name):
    return next(e for e in d["events"] if e["name"] == name)


class TestEditions(unittest.TestCase):
    def test_parse_sex(self):
        self.assertEqual(parse_sex("Athletics Men's 100 metres"), "M")
        self.assertEqual(parse_sex("Cycling Road Road Race, Women"), "W")
        self.assertEqual(parse_sex("Judo Team, Mixed"), "X")
        self.assertEqual(parse_sex("Swimming 4 × 100 metres Medley Relay, Mixed"), "X")

    def test_counts(self):
        self.assertEqual(len(data()["events"]), 1270)
        self.assertEqual(len(data()["editions"]), 61)
        # 1956 夏は開催都市が2つ(メルボルン・ストックホルム)だが、1つの大会として扱う
        keys = [(e["year"], e["season"]) for e in data()["editions"]]
        self.assertEqual(len(keys), len(set(keys)))

    def test_cancelled(self):
        e = edition(data(), 1940, "Summer")
        self.assertTrue(e["cancelled"])
        self.assertEqual(e["events"], [])

    def test_boycotts_visible(self):
        self.assertNotIn("USA", edition(data(), 1980, "Summer")["nocs"])
        self.assertNotIn("URS", edition(data(), 1984, "Summer")["nocs"])
        self.assertIn("USA", edition(data(), 1984, "Summer")["nocs"])

    def test_team_flag(self):
        self.assertTrue(event(data(), "Basketball Men's Basketball")["team"])
        self.assertFalse(event(data(), "Athletics Men's 100 metres")["team"])

    def test_medalless_edition_still_lists_event(self):
        ids = edition(data(), 2020, "Summer")["events"]
        duet = event(data(), "Artistic Swimming Duet, Women")
        self.assertIn(duet["id"], ids)
        self.assertTrue(duet["team"])

    def test_no_city_or_banned_words(self):
        text = json.dumps(data(), ensure_ascii=False)
        for w in ("Olympic", "オリンピック", "Athina", "Tokyo"):
            self.assertNotIn(w, text)


if __name__ == "__main__":
    unittest.main()
