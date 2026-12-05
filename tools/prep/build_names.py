"""名前プール（仕様 §14）→ data/game/names/<region_key>.json

国（region 単位。消滅国は後継国に統合）× 時代 × 性別ごとに、名と姓の一覧を持つ。
名・姓のどちらかが 30 未満なら、隣の時代 → 同じ文化圏 → 同じ文化圏の全時代 の順に足す。
実在選手のフルネームは exclude に持ち、ゲーム側で一致したら引き直す。
"""
import re
from collections import Counter, defaultdict

from tools.prep import common, noc_map

OUT_DIR = common.GAME / "names"
HERE = common.ROOT / "tools" / "prep"
ERAS = ["prewar", "postwar", "coldwar", "modern"]
MIN_POOL = 30
MAX_POOL = 300   # 1つのプールに入れる名・姓の上限（多いものから）

_PAREN = re.compile(r"\([^)]*\)")
_QUOTE = re.compile(r"\"[^\"]*\"|“[^”]*”")
_INITIAL = re.compile(r"^\w\.$")


def split_name(full):
    s = _QUOTE.sub(" ", _PAREN.sub(" ", full))
    parts = []
    for tok in s.split():
        if _INITIAL.match(tok):
            continue
        parts.append(tok.split("-")[0] if not parts else tok.split("-")[-1])
    parts = [p for p in parts if p]
    if len(parts) < 2:
        return None
    first, last = parts[0], parts[-1]
    # 元データで頭の文字が欠けた名前（例: Özlem → zlem）は使わない
    if not (first[:1].isupper() and last[:1].isupper()):
        return None
    return first, last


def era_of(year):
    if year < 1948:
        return "prewar"
    if year < 1972:
        return "postwar"
    if year < 1996:
        return "coldwar"
    return "modern"


def region_key(region):
    return re.sub(r"[^a-z0-9]+", "_", region.lower()).strip("_")


def _top(counter):
    return [n for n, _ in counter.most_common(MAX_POOL)]


def build():
    region = noc_map.noc_to_region()
    # 外す単位は国（region）。同じ国名の別コード（例: 旧南ベトナム）もまとめて外す
    excluded = {region[r["NOC"]] for r in common.read_csv(HERE / "name_exclude_nocs.csv")}
    cluster_of_noc = {r["NOC"]: r["cluster"] for r in common.read_csv(HERE / "name_clusters.csv")}

    first_year = {}
    person = {}
    for r in common.load_athletes():
        y = int(r["Year"])
        if r["ID"] not in first_year or y < first_year[r["ID"]]:
            first_year[r["ID"]] = y
            person[r["ID"]] = r
    firsts = defaultdict(Counter)   # (region, era, sex) -> 名
    lasts = defaultdict(Counter)
    real = defaultdict(set)
    cluster_of_region = {}
    for pid, r in person.items():
        if not r["NOC"] or region[r["NOC"]] in excluded:
            continue
        sp = split_name(r["Name"])
        if not sp:
            continue
        reg = region[r["NOC"]]
        cluster_of_region.setdefault(reg, cluster_of_noc.get(r["NOC"], "other"))
        key = (reg, era_of(first_year[pid]), r["Sex"])
        firsts[key][sp[0]] += 1
        lasts[key][sp[1]] += 1
        real[reg].add(f"{sp[0]} {sp[1]}")

    def merged(keys):
        f, l = Counter(), Counter()
        for k in keys:
            f.update(firsts.get(k, {}))
            l.update(lasts.get(k, {}))
        return f, l

    regions_in_cluster = defaultdict(list)
    for reg, cl in cluster_of_region.items():
        regions_in_cluster[cl].append(reg)

    out = {}
    for reg in sorted(real):
        cl = cluster_of_region[reg]
        pools = {}
        for i, era in enumerate(ERAS):
            for sex in ("M", "F"):
                steps = [
                    ("none", [(reg, era, sex)]),
                    ("era", [(reg, e, sex) for e in ERAS[max(0, i - 1):i + 2]]),
                    ("cluster", [(r2, era, sex) for r2 in regions_in_cluster[cl]] + [(reg, e, sex) for e in ERAS[max(0, i - 1):i + 2]]),
                    ("cluster_any_era", [(r2, e, sex) for r2 in regions_in_cluster[cl] for e in ERAS]),
                ]
                for name, keys in steps:
                    f, l = merged(keys)
                    if len(f) >= MIN_POOL and len(l) >= MIN_POOL:
                        break
                if not f or not l:
                    continue
                pools[f"{era}:{sex}"] = {"first": _top(f), "last": _top(l), "fallback": name}
        out[region_key(reg)] = {"region": reg, "pools": pools, "exclude": sorted(real[reg])}
    return out


def main():
    total = 0
    for key, obj in build().items():
        total += common.write_json(OUT_DIR / f"{key}.json", obj)
    return total


if __name__ == "__main__":
    print(main())
