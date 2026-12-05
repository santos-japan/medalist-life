import unittest
from functools import lru_cache

from tools.prep.build_country_env import build


@lru_cache(maxsize=None)
def data():
    return build()


class TestCountryEnv(unittest.TestCase):
    def test_japan_values(self):
        j = data()["JPN"]
        self.assertEqual(j["heightM"]["from"], 1896)
        self.assertAlmostEqual(j["heightM"]["v"][0], 156.2, places=1)
        self.assertAlmostEqual(j["heightM"]["v"][1996 - 1896], 170.8, places=1)
        self.assertEqual(j["gdp"]["1900"], 2123)
        self.assertAlmostEqual(j["life"]["1950"], 59.2, delta=0.1)
        self.assertEqual(j["bmiM"]["from"], 1975)
        self.assertAlmostEqual(j["bmiM"]["v"][0], 22.0, places=1)

    def test_historic_noc_uses_successor(self):
        d = data()
        self.assertEqual(d["URS"]["iso3"], "RUS")
        self.assertIsNotNone(d["URS"]["heightM"])

    def test_unmapped_noc_has_nulls_not_crash(self):
        d = data()
        nones = [k for k, v in d.items() if v["iso3"] is None]
        self.assertTrue(nones)
        for k in nones:
            self.assertIsNone(d[k]["heightM"])
            self.assertIsNone(d[k]["gdp"])
        self.assertEqual(len(d), 236)


if __name__ == "__main__":
    unittest.main()
