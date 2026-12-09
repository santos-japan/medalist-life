"""data/game/ を全部作り直し、_report.txt に大きさと抜けを書く。

実行: python -m tools.prep.build_all（99_apps/medalist-life で）
"""
import json
from collections import Counter

from tools.prep import (build_climate, build_sport_ages, build_countries_ja, build_country_env, build_event_ja, build_country_strength, build_country_strength_era, build_editions,
                        build_js, build_names, build_sports, common)

CORE = ["editions.json", "sports.json", "country_strength.json", "country_env.json"]


def main():
    build_editions.main()
    build_sports.main()
    build_country_strength.main()
    build_country_strength_era.main()
    build_country_env.main()
    build_names.main()
    build_countries_ja.main()
    build_event_ja.main()
    build_climate.main()
    build_sport_ages.main()

    lines = ["# data/game の報告", "", "## ファイルの大きさ（バイト）"]
    core_total = 0
    for f in CORE:
        n = (common.GAME / f).stat().st_size
        core_total += n
        lines.append(f"{f}\t{n:,}")
    names = sorted((common.GAME / "names").glob("*.json"))
    names_total = sum(p.stat().st_size for p in names)
    lines += [f"（名前以外の合計）\t{core_total:,}",
              f"names/ {len(names)} files\t{names_total:,}（最大 {max(p.stat().st_size for p in names):,}）", ""]

    env = json.loads((common.GAME / "country_env.json").read_text(encoding="utf-8"))
    lines.append("## country_env で系列が無い NOC の数")
    for field in ("heightM", "heightW", "gdp", "life", "u5", "bmiM", "bmiW"):
        lines.append(f"{field}\t{sum(1 for v in env.values() if v[field] is None)}")
    lines.append("")

    fb = Counter()
    for p in names:
        for pool in json.loads(p.read_text(encoding="utf-8"))["pools"].values():
            fb[pool["fallback"]] += 1
    lines.append("## 名前プールの fallback 段階ごとの件数")
    for k in ("none", "era", "cluster", "cluster_any_era"):
        lines.append(f"{k}\t{fb[k]}")
    (common.GAME / "_report.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    build_js.main()
    return core_total


if __name__ == "__main__":
    print(main())
