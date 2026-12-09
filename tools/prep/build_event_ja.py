"""種目名の日本語 → data/game/event_ja.json({ 種目の id: "男子100m自由形" })

元の表: tools/prep/event_words_ja.csv(en,ja)。「競技|語句」の行はその競技だけで使う。
組み立て: 競技名を外す → 性別は種目の sex から「男子・女子・混合」にして前に置く →
数と単位を「100m・10km・60kg」にする → 残りの語句を表で置き換える(長い語句から)。
画面では「競泳 男子100m自由形」のように、競技名と並べて出す。
実行: python -m tools.prep.build_event_ja(99_apps/medalist-life で)
"""
import csv
import json
import re
from pathlib import Path

from tools.prep.common import GAME

SRC = Path(__file__).with_name("event_words_ja.csv")
SEX = {"M": "男子", "W": "女子", "X": "混合"}
UNIT = {"metres": "m", "metre": "m", "kilometres": "km", "km": "km", "kilograms": "kg", "kg": "kg",
        "miles": "マイル", "mile": "マイル", "yards": "ヤード", "yard": "ヤード", "Yards": "ヤード", "Yard": "ヤード",
        "feet": "フィート", "foot": "フィート", "Ton": "トン", "laps": "周", "Hours": "時間"}
NUM = r"\d[\d,]*(?:\.\d+)?"


def load_words():
    common, by_sport = {}, {}
    with SRC.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if "|" in r["en"]:
                sp, en = r["en"].split("|", 1)
                by_sport.setdefault(sp, {})[en] = r["ja"]
            else:
                common[r["en"]] = r["ja"]
    return common, by_sport


def numbers(t):
    t = re.sub(r"(\d),(\d{3})", r"\1\2", t)
    t = re.sub(r"(\d)-(pound|Man|Hours)", r"\1 \2", t)
    units = "|".join(sorted(UNIT, key=len, reverse=True))
    t = re.sub(rf"({NUM})\s*[x×]\s*({NUM})\s*({units})\b", lambda m: m[1] + "×" + m[2] + UNIT[m[3]], t)
    t = re.sub(rf"({NUM})\s*-\s*({NUM})\s*({units})\b", lambda m: m[1] + "〜" + m[2] + UNIT[m[3]], t)
    t = re.sub(rf"≤\s*({NUM})\s*({units})\b", lambda m: m[1] + UNIT[m[2]] + "以下", t)
    t = re.sub(rf"[>+]\s*({NUM})\s*({units})\b", lambda m: m[1] + UNIT[m[2]] + "超", t)
    t = re.sub(rf"({NUM})\s*({units})\b", lambda m: m[1] + UNIT[m[2]], t)
    t = re.sub(r"\bOne Mile\b", "1マイル", t)
    t = t.replace("+ Ton", "トン超")
    return t


def replace(t, words):
    for en in sorted(words, key=len, reverse=True):
        t = re.sub(rf"(?<![A-Za-zÀ-ÿ']){re.escape(en)}(?![A-Za-zÀ-ÿ])", words[en], t)
    return t


def translate(e, common, by_sport):
    name, sport = e["name"], e["sport"]
    t = name[len(sport) + 1:] if name.startswith(sport + " ") else name
    t = re.sub(r"\b(Men's|Women's|Mixed|Men|Women)\b", "", t)
    t = re.sub(r"\([A-Z]\d\)", "", t)   # 艇の記号(K1・C2 など)は日本語の名前に含まれるので外す
    t = numbers(t)
    t = replace(t, by_sport.get(sport, {}))
    t = replace(t, common)
    # かっこの中に英字が残ったら(艇の名前など)、かっこごと外す
    t = re.sub(r"\(([^)]*)\)", lambda m: "" if re.search(r"[A-Za-z]{2,}", re.sub(r"(?<=\d)(km|kg|m)", "", m[1])) else "(" + m[1].strip() + ")", t)
    t = t.replace(",", "・").replace("/", "")
    t = re.sub(r"\s+", "", t)
    t = re.sub(r"・+", "・", t).strip("・")
    return SEX.get(e["sex"], "") + t


def main():
    common, by_sport = load_words()
    events = json.loads((GAME / "editions.json").read_text(encoding="utf-8"))["events"]
    out = {str(e["id"]): translate(e, common, by_sport) for e in events}
    (GAME / "event_ja.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(out)


if __name__ == "__main__":
    print(main())
