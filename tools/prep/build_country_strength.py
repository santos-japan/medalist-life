"""国×競技の強さ（全 NOC 版）→ data/game/country_strength.json

share = その競技の全メダル行に占める、その NOC のメダル行の割合（派生表と同じ数え方。
団体は選手全員の行を数える）。share が 0 の国は載せない（ゲーム側は「無い = D」）。
"""
from collections import Counter, defaultdict

from tools.prep import common

OUT = common.GAME / "country_strength.json"
TIERS = [(0.20, "S"), (0.10, "A"), (0.04, "B"), (0.01, "C")]


def tier(share):
    for th, name in TIERS:
        if share >= th:
            return name
    return "D"


def build():
    rows_by_sport = defaultdict(Counter)
    for r in common.load_athletes():
        if r["Medal"]:
            rows_by_sport[r["Sport"]][r["NOC"]] += 1
    out = {}
    for sport, c in sorted(rows_by_sport.items()):
        total = sum(c.values())
        out[sport] = {noc: [round(n / total, 4), tier(n / total)]
                      for noc, n in sorted(c.items(), key=lambda x: -x[1]) if noc}
    return out


def main():
    return common.write_json(OUT, build())


if __name__ == "__main__":
    print(main())
