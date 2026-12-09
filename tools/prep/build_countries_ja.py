"""国名の日本語（時代ごとの名前つき）→ data/game/countries_ja.json

元の表: tools/prep/countries_ja.csv（region_key,ja,era）
era は「1922-1991:ソ連;1992-1992:統一チーム」の形。0 は「始まりなし」。
実行: python -m tools.prep.build_countries_ja（99_apps/medalist-life で）
"""
import csv
import json
from pathlib import Path

from tools.prep.common import GAME

SRC = Path(__file__).with_name("countries_ja.csv")


def parse_era(text):
    out = []
    for part in filter(None, (text or "").split(";")):
        span, name = part.split(":", 1)
        a, b = span.split("-")
        out.append([int(a), int(b), name])
    return out


def main():
    with SRC.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    data = {r["region_key"]: {"ja": r["ja"], "era": parse_era(r["era"])} for r in rows}
    (GAME / "countries_ja.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(data)


if __name__ == "__main__":
    print(main())
