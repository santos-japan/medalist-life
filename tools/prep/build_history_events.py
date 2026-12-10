"""時代の出来事(政治・制度/技術革新/スポーツ史)を、ゲームで読める形に整える → data/derived/history_events_game_ready.csv
(2026-12-10 サトシさん「修正してアップロードして」。元の年表3本(data/raw/*_timeline.csv)は他のAIが作ったままにして、手を入れない)

整える内容:
1. 3つの年表を同じ列にそろえる(kind: politics / technology / sports)
2. 競技名を、ゲームの競技の key(sports.json の key)に結ぶ。複数に当たるときは ; でつなぐ。競技を問わないものは ALL
3. 国の欄を、ゲームの国の記号(NOC)だけにする。ゲームに無い記号(EUA・OAR・IOP など)は nocs_special へ、「他」「等」「か国」は nocs_partial=1
4. 文の「五輪」「オリンピック」を「世界大会」に、開催都市名つきの大会名は「(年)の世界大会」に直す
   (ゲームの文では「オリンピック」と開催都市名を書かない決まり)。直しきれなかった行は needs_review=1
5. 性別: 競技の欄の「男子」「女子」は消す(性別の差をなくす設計)
実行: python -m tools.prep.build_history_events(99_apps/medalist-life で)
"""
import csv
import json
import re

from tools.prep import common

RAW = common.RAW
OUT = common.ROOT / "data" / "derived" / "history_events_game_ready.csv"
CITIES = ("ストックホルム|ロサンゼルス|ロンドン|ヘルシンキ|メルボルン|ローマ|東京|メキシコシティ|モントリオール|モスクワ|ソウル|バルセロナ|"
          "アトランタ|シドニー|アテネ|北京|リオデジャネイロ|リオ|パリ|ベルリン|長野|ミュンヘン|アムステルダム|アントワープ|ヘルシンキ|"
          "サラエボ|カルガリー|リレハンメル|ソルトレークシティ|トリノ|バンクーバー|ソチ|平昌|サンモリッツ|ガルミッシュ|レークプラシッド|"
          "オスロ|コルチナダンペッツォ|スコーバレー|インスブルック|グルノーブル|札幌|アルベールビル|シャモニー|ラハティ|ミラノ")
SEASON = {"夏季": "Summer", "冬季": "Winter"}


def read(name):
    with open(RAW / name, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def sports_maps():
    sp = json.loads((common.GAME / "sports.json").read_text(encoding="utf-8"))["sports"]
    ja2key = {}
    for s in sp:
        ja2key.setdefault(s["ja"], []).append(s["key"])
    # 年表の言い方とゲームの名前が違うもの
    ja2key.update({"陸上": ["Athletics"], "登山": ["Alpinism"], "ラグビー": ["Rugby"], "ラグビー（15人制）": ["Rugby"], "ラグビー（7人制）": ["Rugby Sevens"]})
    return ja2key, {s["key"] for s in sp}


def noc_set():
    return set(json.loads((common.GAME / "country_env.json").read_text(encoding="utf-8")))


def clean_scope(text, ja2key):
    """競技の欄(日本語)→ (key の ; つなぎ, 季節)。競技を問わなければ ALL"""
    season = ""
    has_s, has_w = "夏季" in text, "冬季" in text
    season = "Both" if has_s and has_w else "Summer" if has_s else "Winter" if has_w else ""
    t = re.sub(r"（男子）|（女子）|男子|女子", "", text)
    if t.startswith("全競技") or t.startswith("横断") or t in ("", "全競技"):
        return "ALL", season
    keys = []
    for tok in re.split(r"[・、 ]|ほか", t):
        tok = tok.strip("（） ")
        for k in ja2key.get(tok, []):
            if k not in keys:
                keys.append(k)
    return ";".join(keys) if keys else "ALL", season


def clean_nocs(text, known):
    toks = re.findall(r"\b[A-Z]{3}\b", text or "")
    nocs, special = [], []
    for t in toks:
        if t == "ALL" or t not in known:
            if t not in special:
                special.append(t)
        elif t not in nocs:
            nocs.append(t)
    partial = 1 if re.search(r"他|等|か国|ほか", text or "") else 0
    return ";".join(nocs), ";".join(special), partial


def to_game_text(s):
    """五輪・オリンピック・開催都市名を、世界大会の書き方に直す(2026-12-10)"""
    if not s:
        return s
    s = re.sub(r"(国際|国内)?オリンピック委員会(（IOC）|（NOC）)?", lambda m: (m.group(1) or "") + "委員会", s)   # 委員会の名前(世界大会委員会にはしない)
    s = re.sub(r"東京2020", "2020年の世界大会", s)
    s = re.sub(r"(\d{4})年?(?:冬季|夏季)?(?:%s)(?:冬季|夏季)?(?:五輪|オリンピック|大会)" % CITIES, r"\1年の世界大会", s)
    s = re.sub(r"(?:%s)(?:冬季|夏季)?(?:五輪|オリンピック|大会)" % CITIES, "世界大会", s)
    s = s.replace("オリンピアン", "世界大会の選手").replace("オリンピック", "世界大会").replace("五輪", "世界大会")
    s = s.replace("世界大会世界大会", "世界大会")
    return s


def needs_review(s):
    return bool(re.search(CITIES, s or "")) or bool(re.search(r"Olympi|オリンピ|五輪", s or ""))


def build():
    ja2key, _ = sports_maps()
    known = noc_set()
    rows = []
    for r in read("political_institutional_timeline.csv"):
        keys, season = clean_scope(r["sports_scope"], ja2key)
        n, sp, part = clean_nocs(r["countries_noc"], known)
        rows.append(dict(kind="politics", year_start=r["year_start"], year_end=r["year_end"] or r["year_start"], category=r["category"], sport_keys=keys, season=season,
                         nocs=n, nocs_special=sp, nocs_partial=part, title=r["title_ja"], text=r["description_ja"] + " " + r["game_effect_note"],
                         effect_type=r["game_effect_type"], confidence=r["confidence"], source_url=r["source_url"]))
    for r in read("technology_innovation_timeline.csv"):
        keys, season = clean_scope(r["sport"], ja2key)
        rows.append(dict(kind="technology", year_start=r["year"], year_end=r["year"], category=r["category"], sport_keys=keys, season=season,
                         nocs="", nocs_special="", nocs_partial=0, title=r["innovation_ja"], text=r["description_ja"] + " " + r["effect_ja"],
                         effect_type=r["game_effect_type"], confidence=r["confidence"], source_url=r["source_url"]))
    for r in read("sports_history_timeline.csv"):
        rows.append(dict(kind="sports", year_start=r["year"], year_end=r["year"], category=r["category"], sport_keys=r["sport_en"], season="",
                         nocs="", nocs_special="", nocs_partial=0, title=r["title_ja"], text=r["description_ja"] + " " + r["game_relevance_ja"],
                         effect_type="", confidence=r["confidence"], source_url=r["source_url"]))
    for r in rows:
        r["title_game"], r["text_game"] = to_game_text(r.pop("title")), to_game_text(r.pop("text").strip())
        r["needs_review"] = 1 if needs_review(r["title_game"] + r["text_game"]) else 0
    return rows


def main():
    rows = build()
    cols = ["kind", "year_start", "year_end", "category", "sport_keys", "season", "nocs", "nocs_special", "nocs_partial",
            "title_game", "text_game", "effect_type", "confidence", "needs_review", "source_url"]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    return len(rows), sum(r["needs_review"] for r in rows)


if __name__ == "__main__":
    print(main())
