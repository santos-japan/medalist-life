import json
import unittest

from tools.prep import build_js
from tools.prep.common import GAME


class TestBuildJs(unittest.TestCase):
    def test_js_wrappers_match_json(self):
        build_js.main()
        for key, fn in [("editions", "editions.json"), ("sports", "sports.json"),
                        ("strength", "country_strength.json"), ("env", "country_env.json")]:
            js = (GAME / "js" / f"{key}.js").read_text(encoding="utf-8")
            body = js.split(f"MD_DATA.{key}=", 1)[1].rstrip().rstrip(";")
            self.assertEqual(json.loads(body), json.loads((GAME / fn).read_text(encoding="utf-8")))
        self.assertTrue((GAME / "js" / "names" / "japan.js").exists())


if __name__ == "__main__":
    unittest.main()
