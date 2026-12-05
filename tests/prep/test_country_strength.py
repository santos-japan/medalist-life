import unittest
from functools import lru_cache

from tools.prep import common
from tools.prep.build_country_strength import build, tier


@lru_cache(maxsize=None)
def data():
    return build()


class TestCountryStrength(unittest.TestCase):
    def test_tier_boundaries(self):
        self.assertEqual(tier(0.20), "S")
        self.assertEqual(tier(0.1999), "A")
        self.assertEqual(tier(0.10), "A")
        self.assertEqual(tier(0.04), "B")
        self.assertEqual(tier(0.01), "C")
        self.assertEqual(tier(0.0099), "D")

    def test_known_values(self):
        d = data()
        self.assertAlmostEqual(d["Swimming"]["USA"][0], 0.348, places=3)
        self.assertEqual(d["Swimming"]["USA"][1], "S")
        self.assertAlmostEqual(d["Judo"]["JPN"][0], 0.155, places=3)
        self.assertEqual(d["Judo"]["JPN"][1], "A")
        self.assertEqual(d["Judo"]["BRA"][1], "B")

    def test_matches_top5_table(self):
        d = data()
        for row in common.read_csv(common.DERIVED / "country_sport_medal_share_top5.csv"):
            self.assertAlmostEqual(d[row["Sport"]][row["NOC"]][0], float(row["share"]), delta=0.0006)  # 派生表は小数3桁で丸め


if __name__ == "__main__":
    unittest.main()
