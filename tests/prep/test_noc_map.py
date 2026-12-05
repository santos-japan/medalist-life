import unittest
from tools.prep import common, noc_map


class TestNocMap(unittest.TestCase):
    def test_every_athlete_noc_is_resolved(self):
        nocs = {r["NOC"] for r in common.load_athletes()}
        m = noc_map.noc_to_iso3()
        self.assertEqual(len(nocs), 236)
        self.assertEqual(nocs - set(m), set())

    def test_known_codes(self):
        m = noc_map.noc_to_iso3()
        self.assertEqual(m["JPN"], "JPN")
        self.assertEqual(m["GER"], "DEU")
        self.assertEqual(m["NED"], "NLD")
        self.assertEqual(m["URS"], "RUS")
        self.assertEqual(m["GDR"], "DEU")
        self.assertEqual(m["TCH"], "CZE")

    def test_hong_kong_is_separate(self):
        # 香港は自分の選手団を送るので、中国とは別の国にする(2026-12-06 サトシさん OK)
        self.assertEqual(noc_map.noc_to_region()["HKG"], "Hong Kong")
        self.assertEqual(noc_map.noc_to_iso3()["HKG"], "HKG")

    def test_region_merge(self):
        r = noc_map.noc_to_region()
        self.assertEqual(r["FRG"], r["GDR"])
        self.assertEqual(r["URS"], r["RUS"])


if __name__ == "__main__":
    unittest.main()
