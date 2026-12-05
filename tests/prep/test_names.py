import unittest
from functools import lru_cache

from tools.prep import common
from tools.prep.build_names import build, era_of, split_name


@lru_cache(maxsize=None)
def data():
    return build()


class TestNames(unittest.TestCase):
    def test_split_rules(self):
        self.assertEqual(split_name("Arthur Charles Blake"), ("Arthur", "Blake"))
        self.assertEqual(split_name("John (Jack) Smith"), ("John", "Smith"))
        self.assertEqual(split_name('Robert "Bob" Jones'), ("Robert", "Jones"))
        self.assertEqual(split_name("Jean-Pierre Martin"), ("Jean", "Martin"))
        self.assertEqual(split_name("J. Kenneth Doherty"), ("Kenneth", "Doherty"))
        self.assertIsNone(split_name("Spyridon"))

    def test_split_drops_broken_leading_letter(self):
        self.assertIsNone(split_name("zlem Mutlu"))

    def test_era(self):
        self.assertEqual(era_of(1936), "prewar")
        self.assertEqual(era_of(1948), "postwar")
        self.assertEqual(era_of(1994), "coldwar")
        self.assertEqual(era_of(1996), "modern")

    def test_small_pool_gets_fallback(self):
        # 30 未満のプールは、代わりの材料で広げてあるか、最後の段階まで試してある
        widened = 0
        for reg in data().values():
            for pool in reg["pools"].values():
                if pool["fallback"] != "none":
                    widened += 1
                if min(len(pool["first"]), len(pool["last"])) < 30:
                    self.assertEqual(pool["fallback"], "cluster_any_era")
        self.assertGreater(widened, 0)
        jp = data()["japan"]["pools"]["prewar:F"]
        self.assertGreaterEqual(min(len(jp["first"]), len(jp["last"])), 30)

    def test_large_pool_no_fallback(self):
        self.assertEqual(data()["usa"]["pools"]["modern:M"]["fallback"], "none")

    def test_exclude_contains_real_names(self):
        jp = data()["japan"]
        real = next(r for r in common.load_athletes() if r["NOC"] == "JPN" and split_name(r["Name"]))
        f, l = split_name(real["Name"])
        self.assertIn(f"{f} {l}", jp["exclude"])

    def test_excluded_noc_not_in_pools(self):
        self.assertNotIn("vietnam", data())

    def test_generated_names_avoid_real(self):
        import random
        jp = data()["japan"]
        pool, ex = jp["pools"]["prewar:F"], set(jp["exclude"])
        rng = random.Random(1)
        clean = [n for n in (f"{rng.choice(pool['first'])} {rng.choice(pool['last'])}" for _ in range(2000)) if n not in ex]
        self.assertGreater(len(clean), 1500)


if __name__ == "__main__":
    unittest.main()
