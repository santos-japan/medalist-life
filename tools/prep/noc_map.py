"""NOC コード → 国名(region)・ISO3。"""
from functools import lru_cache

from tools.prep import common

OVERRIDES = common.ROOT / "tools" / "prep" / "noc_iso_overrides.csv"


@lru_cache(maxsize=None)
def _overrides():
    return {r["NOC"]: r for r in common.read_csv(OVERRIDES)}


def _all_nocs():
    nocs = {r["NOC"] for r in common.load_athletes()}
    nocs |= {r["NOC"] for r in common.read_csv(common.RAW / "noc_regions.csv")}
    return nocs


@lru_cache(maxsize=None)
def _noc_to_region():
    base = {r["NOC"]: (r["region"] or r["notes"] or r["NOC"])
            for r in common.read_csv(common.RAW / "noc_regions.csv")}
    out = {}
    for noc in _all_nocs():
        ov = _overrides().get(noc)
        if ov and ov["region"]:
            out[noc] = ov["region"]
        else:
            out[noc] = base.get(noc) or noc or "Unknown"
    return out


def noc_to_region():
    return dict(_noc_to_region())


@lru_cache(maxsize=None)
def _noc_to_iso3():
    entity_code = {}
    for r in common.read_csv(common.RAW / "height_men_birth_cohort_owid.csv"):
        if r["Code"]:
            entity_code[r["Entity"]] = r["Code"]
    region = _noc_to_region()
    out = {}
    for noc in _all_nocs():
        ov = _overrides().get(noc)
        if ov is not None:
            out[noc] = ov["iso3"] or None
        else:
            out[noc] = entity_code.get(region.get(noc))
    return out


def noc_to_iso3():
    return dict(_noc_to_iso3())
