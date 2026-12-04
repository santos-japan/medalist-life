"""試作版用の小さなデータを本物のデータから作る → prototype/data.js"""
import json
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.prep import common  # noqa: E402

SPORTS = ["Swimming", "Athletics", "Gymnastics", "Judo", "Shooting", "Equestrianism",
          "Basketball", "Figure Skating", "Speed Skating", "Biathlon"]

# 国キー: (日本語名, 含める NOC, ISO3)
COUNTRIES = {
    "JPN": ("日本", ["JPN"], "JPN"), "USA": ("アメリカ", ["USA"], "USA"),
    "CHN": ("中国", ["CHN"], "CHN"), "GBR": ("イギリス", ["GBR"], "GBR"),
    "FRA": ("フランス", ["FRA"], "FRA"), "GER": ("ドイツ", ["GER", "FRG", "GDR", "EUA", "SAA"], "DEU"),
    "RUS": ("ロシア", ["URS", "EUN", "RUS", "ROC", "AIN"], "RUS"), "ITA": ("イタリア", ["ITA"], "ITA"),
    "CAN": ("カナダ", ["CAN"], "CAN"), "AUS": ("オーストラリア", ["AUS", "ANZ"], "AUS"),
    "KOR": ("韓国", ["KOR", "COR"], "KOR"), "BRA": ("ブラジル", ["BRA"], "BRA"),
    "KEN": ("ケニア", ["KEN"], "KEN"), "ETH": ("エチオピア", ["ETH"], "ETH"),
    "JAM": ("ジャマイカ", ["JAM"], "JAM"), "NOR": ("ノルウェー", ["NOR"], "NOR"),
    "SWE": ("スウェーデン", ["SWE"], "SWE"), "FIN": ("フィンランド", ["FIN"], "FIN"),
    "NED": ("オランダ", ["NED"], "NLD"), "HUN": ("ハンガリー", ["HUN"], "HUN"),
    "CUB": ("キューバ", ["CUB"], "CUB"), "ESP": ("スペイン", ["ESP"], "ESP"),
    "MEX": ("メキシコ", ["MEX"], "MEX"), "IND": ("インド", ["IND"], "IND"),
    "EGY": ("エジプト", ["EGY", "UAR"], "EGY"), "NZL": ("ニュージーランド", ["NZL"], "NZL"),
    "ROU": ("ルーマニア", ["ROU"], "ROU"), "POL": ("ポーランド", ["POL"], "POL"),
    "TUR": ("トルコ", ["TUR"], "TUR"), "ARG": ("アルゼンチン", ["ARG"], "ARG"),
}


def main():
    rows = common.load_athletes()
    noc2key = {n: k for k, (_, nocs, _) in COUNTRIES.items() for n in nocs}

    # 大会: 実施競技と参加国
    meta = common.read_csv(common.RAW / "edition_metadata.csv")
    held = defaultdict(set)
    part = defaultdict(set)
    for r in rows:
        g = f'{r["Year"]}{r["Season"][0]}'
        if r["Sport"] in SPORTS:
            held[g].add(r["Sport"])
        if r["NOC"] in noc2key:
            part[g].add(noc2key[r["NOC"]])
    editions = []
    for m in meta:
        g = f'{m["year"]}{m["season"][0]}'
        editions.append({"y": int(m["year"]), "s": m["season"][0],
                         "x": m["notes"].startswith("Cancelled"),
                         "sp": sorted(held[g]), "c": sorted(part[g])})
    editions.sort(key=lambda e: (e["y"], e["s"]))

    # 国×競技の強さ(メダル行の占有率)
    medal = defaultdict(Counter)
    for r in rows:
        if r["Medal"] and r["Sport"] in SPORTS:
            medal[r["Sport"]][noc2key.get(r["NOC"], "_other")] += 1
    share = {s: {k: round(c / sum(medal[s].values()), 4) for k, c in medal[s].items() if k != "_other"}
             for s in SPORTS}

    # 体格・ピーク年齢
    body = {}
    for r in common.read_csv(common.DERIVED / "medalist_body_by_sport_sex.csv"):
        if r["Sport"] in SPORTS:
            body.setdefault(r["Sport"], {})[r["Sex"]] = {
                "h": float(r["height_median"] or 0), "h25": float(r["height_p25"] or 0),
                "h75": float(r["height_p75"] or 0), "bmi": float(r["bmi_median"] or 0)}
    peak = {}
    for r in common.read_csv(common.DERIVED / "peak_age_by_sport_sex.csv"):
        if r["Sport"] in SPORTS:
            peak.setdefault(r["Sport"], {})[r["Sex"]] = {
                "p25": float(r["gold_age_p25"]), "med": float(r["gold_age_median"]),
                "p75": float(r["gold_age_p75"])}

    # 国の平均身長(出生年 1896–1996)
    height = {}
    for sex, fn in (("M", "height_men_birth_cohort_owid.csv"), ("F", "height_women_birth_cohort_owid.csv")):
        col = None
        for r in common.read_csv(common.RAW / fn):
            col = col or [c for c in r if c.startswith("Mean")][0]
            for k, (_, _, iso) in COUNTRIES.items():
                if r["Code"] == iso:
                    height.setdefault(k, {}).setdefault(sex, {})[int(r["Year"])] = round(float(r[col]), 1)
    height = {k: {s: [v[y] for y in range(1896, 1997, 10)] for s, v in d.items()} for k, d in height.items()}

    # 名前(各国・性別ごとに、名と姓を最大60ずつ。実在のフルネームは除外リストに)
    first = defaultdict(Counter)
    last = defaultdict(Counter)
    real = defaultdict(set)
    for r in rows:
        k = noc2key.get(r["NOC"])
        if not k or "(" in r["Name"] or '"' in r["Name"]:
            continue
        parts = [p for p in r["Name"].replace("-", " ").split() if not (len(p) == 2 and p.endswith("."))]
        if len(parts) < 2:
            continue
        # 元データで頭の文字が欠けた名前（例: Özlem → zlem）は使わない
        if not (parts[0][0].isupper() and parts[-1][0].isupper()) or not (parts[0].isalpha() and parts[-1].isalpha()):
            continue
        first[(k, r["Sex"])][parts[0]] += 1
        last[k][parts[-1]] += 1
        real[k].add(f"{parts[0]} {parts[-1]}")
    names = {}
    for k in COUNTRIES:
        names[k] = {"M": [n for n, _ in first[(k, "M")].most_common(60)],
                    "F": [n for n, _ in first[(k, "F")].most_common(60)],
                    "L": [n for n, _ in last[k].most_common(80)]}
    exclude = {k: sorted(v & {f"{a} {b}" for s in "MF" for a in names[k][s] for b in names[k]["L"]})
               for k, v in real.items()}

    women_from = {}
    for r in rows:
        if r["Sport"] in SPORTS and r["Sex"] == "F":
            y = int(r["Year"])
            women_from[r["Sport"]] = min(women_from.get(r["Sport"], 9999), y)

    data = {"womenFrom": women_from, "editions": editions, "share": share, "body": body, "peak": peak,
            "height": height, "names": names, "exclude": exclude,
            "countries": {k: v[0] for k, v in COUNTRIES.items()}}
    text = "window.GAME_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    out = Path(__file__).with_name("data.js")
    out.write_text(text, encoding="utf-8")
    print(out, len(text.encode("utf-8")), "bytes")


if __name__ == "__main__":
    main()
