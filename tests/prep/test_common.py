import unittest
from tools.prep import common


class TestLoadAthletes(unittest.TestCase):
    def test_blank_noc_filled_from_same_athlete(self):
        rows = [r for r in common.load_athletes()
                if r["Name"] == "Federica Brignone" and r["Event"] == "Alpine Skiing Team, Mixed"]
        self.assertTrue(rows)
        self.assertTrue(all(r["NOC"] == "ITA" for r in rows))


if __name__ == "__main__":
    unittest.main()
