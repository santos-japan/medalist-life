"""競技・性別ごとの、世界大会に出た選手の年齢(平均と、下 10%〜上 10% を除いた幅)を data/game/sport_ages.json に書く。

競技を選ぶ画面の「選手の平均年齢」と「選手寿命の目安」に使う(2026-12-09 サトシさんの依頼)。
元データ: data/raw/athlete_events_through_2026.csv(1人が同じ大会・同じ競技に何種目出ても1回と数える)。
1960 年以降の出場が 50 人以上あればそれだけを使い、少なければ全部の年を使う(今の選手に近い値にするため)。
実行: python -m tools.prep.build_sport_ages（99_apps/medalist-life で）
"""
import json
from collections import defaultdict

from tools.prep.common import GAME, RAW, read_csv


def _pct(xs, q):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, max(0, round(q * (len(xs) - 1))))]


def main():
    seen, ages = set(), defaultdict(lambda: {"all": [], "recent": []})
    for r in read_csv(RAW / "athlete_events_through_2026.csv"):
        if not r["Age"] or r["Sex"] not in ("M", "F"):
            continue
        key = (r["ID"], r["Games"], r["Sport"])
        if key in seen:
            continue
        seen.add(key)
        age = float(r["Age"])
        d = ages[(r["Sport"], "M" if r["Sex"] == "M" else "W")]
        d["all"].append(age)
        if int(r["Year"]) >= 1960:
            d["recent"].append(age)
    out = defaultdict(dict)
    for (sport, sx), d in sorted(ages.items()):
        xs = d["recent"] if len(d["recent"]) >= 50 else d["all"]
        if len(xs) < 10:
            continue
        out[sport][sx] = {"n": len(xs), "mean": round(sum(xs) / len(xs), 1), "p10": int(_pct(xs, .1)), "p90": int(_pct(xs, .9))}
    (GAME / "sport_ages.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(out)


if __name__ == "__main__":
    print(main())
