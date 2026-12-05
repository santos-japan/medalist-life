import unittest
from functools import lru_cache

from tools.prep import build_editions
from tools.prep.build_sports import build, event_kind


@lru_cache(maxsize=None)
def data():
    return build()


def sport(s, key):
    return next(x for x in s if x["key"] == key)


class TestSports(unittest.TestCase):
    def test_all_69_sports_have_ja(self):
        s = data()["sports"]
        self.assertEqual(len(s), 69)
        self.assertTrue(all(x["ja"] for x in s))

    def test_women_from(self):
        s = data()["sports"]
        self.assertEqual(sport(s, "Judo")["womenFrom"], 1992)
        self.assertEqual(sport(s, "Athletics")["womenFrom"], 1928)
        self.assertIsNone(sport(s, "Baseball")["womenFrom"])

    def test_medal_cells_198(self):
        s = data()["sports"]
        self.assertEqual(sum(len(x["medalColors"]) for x in s), 198)
        self.assertEqual(sport(s, "Aeronautics")["medalColors"], ["Gold"])
        self.assertEqual(sport(s, "Cricket")["medalColors"], ["Gold", "Silver"])

    def test_body_and_peak(self):
        s = data()["sports"]
        self.assertEqual(sport(s, "Basketball")["body"]["M"]["hMed"], 198)
        self.assertEqual(sport(s, "Swimming")["peak"]["W"]["med"], 19)

    def test_seasons(self):
        s = data()["sports"]
        self.assertEqual(sport(s, "Figure Skating")["seasons"], ["Summer", "Winter"])

    def test_tag_group(self):
        s = data()["sports"]
        self.assertEqual(sport(s, "Art Competitions")["tagGroup"], "A")
        self.assertEqual(sport(s, "Shooting")["tagGroup"], "B")
        self.assertEqual(sport(s, "Surfing")["tagGroup"], "C")
        self.assertIsNone(sport(s, "Swimming")["tagGroup"])

    def test_max_events(self):
        s = data()["sports"]
        self.assertEqual(sport(s, "Football")["maxEventsPerGames"], 1)
        self.assertGreaterEqual(sport(s, "Swimming")["maxEventsPerGames"], 3)

    def test_event_kind(self):
        self.assertEqual(event_kind("Athletics", "Athletics Men's 100 metres"), "athletics_sprint")
        self.assertEqual(event_kind("Athletics", "Athletics Men's Marathon"), "athletics_distance")
        self.assertEqual(event_kind("Athletics", "Athletics Men's High Jump"), "athletics_jump")
        self.assertEqual(event_kind("Swimming", "Marathon Swimming 10 kilometres, Men"), "swimming_open_water")
        self.assertEqual(event_kind("Swimming", "Swimming Men's 10 kilometres Open Water"), "swimming_open_water")
        self.assertEqual(event_kind("Cycling", "Cycling Road Road Race, Men"), "cycling_road")
        self.assertEqual(event_kind("Canoeing", "Canoe Slalom Kayak Singles (K1), Slalom, Men"), "canoe_slalom")
        self.assertEqual(event_kind("Karate", "Karate Kata, Men"), "karate_kata")

    def test_every_athletics_event_has_specific_kind(self):
        d = data()
        kinds = {d["eventKinds"][str(e["id"])] for e in build_editions.build()["events"] if e["sport"] == "Athletics"}
        self.assertNotIn("Athletics", kinds)


if __name__ == "__main__":
    unittest.main()
