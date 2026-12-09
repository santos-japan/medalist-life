"""国(NOC)ごとの「いちばん寒い月の平均気温(℃)」を data/game/climate.json に書く。

元データ: World Bank Climate Change Knowledge Portal(CCKP)の観測データ
CRU TS 4.08、1991〜2020年の月別平均気温(国の面積平均)。
data/raw/cckp_tas_monthly_1991-2020.json に、次の窓口から取ったものを保存してある(2026-12-09 取得):
https://cckpapi.worldbank.org/cckp/v1/cru-x0.5_climatology_tas_climatology_monthly_1991-2020_mean_historical_cru_ts4.08_mean/all_countries?_format=json
NOC と ISO3 の対応は country_env.json の iso3 を使う。コソボだけ、CCKP では XKX ではなく KSV。値が無い NOC は書かない。
実行: python -m tools.prep.build_climate（99_apps/medalist-life で）
"""
import json

from tools.prep.common import GAME, RAW


CCKP_CODE = {"XKX": "KSV"}


def coldest(months):
    vals = [v for v in months.values() if v is not None]
    return round(min(vals), 1) if vals else None


def main():
    tas = json.loads((RAW / "cckp_tas_monthly_1991-2020.json").read_text(encoding="utf-8"))["data"]
    env = json.loads((GAME / "country_env.json").read_text(encoding="utf-8"))
    out = {}
    for noc, v in sorted(env.items()):
        iso = CCKP_CODE.get(v.get("iso3"), v.get("iso3"))
        c = coldest(tas[iso]) if iso in tas else None
        if c is not None:
            out[noc] = c
    (GAME / "climate.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(out)


if __name__ == "__main__":
    print(main())
