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


def load_athletes():
    """選手データ全行。1回目に読んで保持する。"""
    global _athletes
    if _athletes is None:
        _athletes = read_csv(RAW / "athlete_events_through_2026.csv")
    return _athletes


def write_json(path, obj):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    path.write_text(data, encoding="utf-8")
    return len(data.encode("utf-8"))
