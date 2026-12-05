"""大会と種目の表 → data/game/editions.json"""
import re
from collections import Counter, defaultdict

from tools.prep import common

OUT = common.GAME / "editions.json"


def parse_sex(event):
    if "Women's" in event or event.endswith(", Women"):
        return "W"
    if "Men's" in event or event.endswith(", Men"):
        return "M"
    return "X"


TEAM_WORDS = re.compile(r"\b(Team|Teams|Duet|Relay|Doubles|Pairs|Two|Four|Fours|Eight|Eights|Group)\b")
BANNED = [("Olympic Distance", "Standard Distance")]


def clean_name(event):
    """出力に使えない語を置き換える(「Olympic」を出さない決まり)。"""
    for old, new in BANNED:
        event = event.replace(old, new)
    return event


def _team_flags(rows, keys):
    """メダルの組(大会・種目・国・色)の半分以上が複数人なら団体。
    同着で同じ国が2人になる個人種目を団体と誤らないため。
    メダル行のない種目は、種目名の語で決める。"""
    medal_rows = Counter()
    for r in rows:
        if r["Medal"]:
            medal_rows[((r["Sport"], r["Event"]), r["Games"], r["NOC"], r["Medal"])] += 1
    groups = defaultdict(lambda: [0, 0])   # (sport, event) -> [組の数, 複数人の組の数]
    for (k, *_), c in medal_rows.items():
        groups[k][0] += 1
        groups[k][1] += c > 1
    flags = {}
    for k in keys:
        if k in groups:
            total, multi = groups[k]
            flags[k] = multi * 2 >= total
        else:
            flags[k] = bool(TEAM_WORDS.search(k[1]))
    return flags


def build():
    rows = common.load_athletes()
    keys = sorted({(r["Sport"], r["Event"]) for r in rows})
    ids = {k: i for i, k in enumerate(keys)}
    team = _team_flags(rows, keys)
    events = [{"id": ids[k], "name": clean_name(k[1]), "sport": k[0], "sex": parse_sex(k[1]), "team": team[k]}
              for k in keys]

    nocs = defaultdict(set)
    evs = defaultdict(set)
    for r in rows:
        g = (int(r["Year"]), r["Season"])
        if r["NOC"]:
            nocs[g].add(r["NOC"])
        evs[g].add(ids[(r["Sport"], r["Event"])])

    editions = []
    seen = set()
    for m in common.read_csv(common.RAW / "edition_metadata.csv"):
        g = (int(m["year"]), m["season"])
        if g in seen:   # 1956 夏の馬術(ストックホルム)は同じ大会の別会場なので1つにまとめる
            continue
        seen.add(g)
        editions.append({
            "year": g[0], "season": g[1],
            "cancelled": m["notes"].startswith("Cancelled"),
            "nocs": sorted(nocs[g]),
            "events": sorted(evs[g]),
        })
    editions.sort(key=lambda e: (e["year"], e["season"]))
    return {"events": events, "editions": editions}


def main():
    return common.write_json(OUT, build())


if __name__ == "__main__":
    print(main())
