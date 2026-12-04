"""前処理の共通部分: パス、CSV 読み込み、JSON 書き出し。"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"
DERIVED = ROOT / "data" / "derived"
GAME = ROOT / "data" / "game"

_athletes = None


def read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _fill_blank_noc(rows):
    """2018年以降の一部の行は NOC が空。同じ選手 ID の別の行で国が1つに決まるなら補う。"""
    known = {}
    for r in rows:
        if r["NOC"]:
            known.setdefault(r["ID"], set()).add(r["NOC"])
    for r in rows:
        if not r["NOC"]:
            nocs = known.get(r["ID"], set())
            if len(nocs) == 1:
                r["NOC"] = next(iter(nocs))
    return rows


def load_athletes():
    """選手データ全行。1回目に読んで保持する。空の NOC は補える分だけ補う。"""
    global _athletes
    if _athletes is None:
        _athletes = _fill_blank_noc(read_csv(RAW / "athlete_events_through_2026.csv"))
    return _athletes


def write_json(path, obj):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    path.write_text(data, encoding="utf-8")
    return len(data.encode("utf-8"))
