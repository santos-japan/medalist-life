"""国の環境データ → data/game/country_env.json

NOC ごとに、出生年ごとの平均身長・一人あたり GDP・平均寿命・5歳未満死亡率・平均 BMI を持つ。
消滅国は後継国の ISO3 の系列を使う（noc_map）。系列が無い国は null。
年ごとの補間や、平均寿命から年齢別死亡率を作る計算は段階2で行う。
"""
from collections import defaultdict

from tools.prep import common, noc_map

OUT = common.GAME / "country_env.json"


def _series_by_code(filename, column, nd):
    out = defaultdict(dict)
    for r in common.read_csv(common.RAW / filename):
        if r["Code"] and r[column] != "":
            out[r["Code"]][int(r["Year"])] = round(float(r[column]), nd)
    return out


def _dense(by_year, start, end):
    """start〜end 年の配列（欠けは null）。1つも無ければ null。"""
    if not by_year:
        return None
    return {"from": start, "v": [by_year.get(y) for y in range(start, end + 1)]}


def _sparse(by_year, as_int=False):
    if not by_year:
        return None
    return {str(y): (int(v) if as_int else v) for y, v in sorted(by_year.items())}


def build():
    h_m = _series_by_code("height_men_birth_cohort_owid.csv", "Mean male height (cm)", 1)
    h_w = _series_by_code("height_women_birth_cohort_owid.csv", "Mean female height (cm)", 1)
    gdp = _series_by_code("maddison_gdp_per_capita.csv", "GDP per capita", 0)
    life = _series_by_code("owid_life_expectancy_long.csv", "Life expectancy", 1)
    u5 = _series_by_code("owid_child_mortality_long.csv", "Under-five mortality rate (selected)", 2)
    bmi = {"SEX_MLE": defaultdict(dict), "SEX_FMLE": defaultdict(dict)}
    for r in common.read_csv(common.RAW / "who_mean_bmi_by_country_year_sex.csv"):
        if r["spatial_type"] == "COUNTRY" and r["sex"] in bmi and r["mean_bmi"]:
            bmi[r["sex"]][r["country_iso3"]][int(r["year"])] = round(float(r["mean_bmi"]), 1)

    iso = noc_map.noc_to_iso3()
    region = noc_map.noc_to_region()
    nocs = sorted({r["NOC"] for r in common.load_athletes()})
    out = {}
    for noc in nocs:
        code = iso.get(noc)
        get = (lambda s: s.get(code, {})) if code else (lambda s: {})
        out[noc] = {
            "region": region.get(noc, "Unknown"), "iso3": code,
            "heightM": _dense(get(h_m), 1896, 1996), "heightW": _dense(get(h_w), 1896, 1996),
            "gdp": _sparse(get(gdp), as_int=True), "life": _sparse(get(life)), "u5": _sparse(get(u5)),
            "bmiM": _dense(get(bmi["SEX_MLE"]), 1975, 2016), "bmiW": _dense(get(bmi["SEX_FMLE"]), 1975, 2016),
        }
    return out


def main():
    return common.write_json(OUT, build())


if __name__ == "__main__":
    print(main())
