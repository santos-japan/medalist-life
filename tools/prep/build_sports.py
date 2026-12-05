"""競技の表 → data/game/sports.json"""
import re
from collections import Counter, defaultdict
from functools import lru_cache

from tools.prep import build_editions, common

OUT = common.GAME / "sports.json"
HERE = common.ROOT / "tools" / "prep"
COLORS = ["Gold", "Silver", "Bronze"]


@lru_cache(maxsize=None)
def _rules():
    return [(r["sport"], re.compile(r["pattern"]), r["kind"])
            for r in common.read_csv(HERE / "event_kind_rules.csv")]


def event_kind(sport, event):
    for sp, pat, kind in _rules():
        if sp == sport and pat.search(event):
            return kind
    return sport


def _num(v, nd=1):
    return round(float(v), nd) if v not in ("", None) else None


def _p99(values):
    v = sorted(values)
    return v[min(len(v) - 1, int(round(0.99 * (len(v) - 1))))]


def build():
    rows = common.load_athletes()
    ja = {r["key"]: r for r in common.read_csv(HERE / "sports_ja.csv")}
    seasons = defaultdict(set)
    colors = defaultdict(set)
    per_entry = Counter()      # (sport, ID, games) -> 出場種目数
    women_from = {}            # sport -> 女子選手が初めて出た年（混合種目も数える）
    for r in rows:
        seasons[r["Sport"]].add(r["Season"])
        if r["Sex"] == "F":
            y = int(r["Year"])
            women_from[r["Sport"]] = min(women_from.get(r["Sport"], y), y)
        if r["Medal"]:
            colors[r["Sport"]].add(r["Medal"])
        per_entry[(r["Sport"], r["ID"], r["Games"])] += 1
    entries = defaultdict(list)
    for (sp, _, _), c in per_entry.items():
        entries[sp].append(c)

    body = defaultdict(dict)
    for r in common.read_csv(common.DERIVED / "medalist_body_by_sport_sex.csv"):
        sx = "M" if r["Sex"] == "M" else "W"
        body[r["Sport"]][sx] = {"n": int(r["medal_rows"]), "hMed": _num(r["height_median"]),
                                "hP25": _num(r["height_p25"]), "hP75": _num(r["height_p75"]),
                                "bmiMed": _num(r["bmi_median"])}
    peak = defaultdict(dict)
    for r in common.read_csv(common.DERIVED / "peak_age_by_sport_sex.csv"):
        sx = "M" if r["Sex"] == "M" else "W"
        peak[r["Sport"]][sx] = {"n": int(r["gold_n"]), "p25": _num(r["gold_age_p25"]),
                                "med": _num(r["gold_age_median"]), "p75": _num(r["gold_age_p75"])}

    sports = []
    for key in sorted(seasons):
        sports.append({
            "key": key, "ja": ja[key]["ja"], "seasons": sorted(seasons[key]),
            "tagGroup": ja[key]["tag_group"] or None,
            "womenFrom": women_from.get(key),
            "medalColors": [c for c in COLORS if c in colors[key]],
            "maxEventsPerGames": max(1, _p99(entries[key])),
            "body": {sx: body[key].get(sx) for sx in ("M", "W")},
            "peak": {sx: peak[key].get(sx) for sx in ("M", "W")},
        })
    kinds = {str(e["id"]): event_kind(e["sport"], e["name"]) for e in build_editions.build()["events"]}
    return {"sports": sports, "eventKinds": kinds}


def main():
    return common.write_json(OUT, build())


if __name__ == "__main__":
    print(main())
