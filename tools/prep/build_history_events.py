"""時代の出来事(政治・制度/技術革新/スポーツ史)を、ゲームで読める形に整える → data/derived/history_events_game_ready.csv
(2026-12-10 サトシさん「修正してアップロードして」。元の年表3本(data/raw/*_timeline.csv)は他のAIが作ったままにして、手を入れない)

整える内容:
1. 3つの年表を同じ列にそろえる(kind: politics / technology / sports)
2. 競技名を、ゲームの競技の key(sports.json の key)に結ぶ。複数に当たるときは ; でつなぐ。競技を問わないものは ALL
3. 国の欄を、ゲームの国の記号(NOC)だけにする。ゲームに無い記号(EUA・OAR・IOP など)は nocs_special へ、「他」「等」「か国」は nocs_partial=1
4. 文の「五輪」「オリンピック」を「世界大会」に、開催都市名つきの大会名は「(年)の世界大会」に直す
   (ゲームの文では「オリンピック」と開催都市名を書かない決まり)。直しきれなかった行は needs_review=1
5. 本文 text_game は説明文だけ(ゲームの画面に出す)。作る人向けの注意書きは design_note に分けた(画面に出さない)
6. 性別: 競技の欄の「男子」「女子」は消す(性別の差をなくす設計)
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

# 自動の直しでは開催都市名が残る12行の書き直し(2026-12-10)。(kind, 開始年, 元の題の先頭) → (題, 説明文)。ゲームの文には開催都市名を書かない決まり
OVERRIDES = {
    ("politics", "1916", "1916年の世界大会"): ("1916年の世界大会の中止（第一次世界大戦）", "第一次世界大戦のため、1916年の夏の大会は中止された。近代の世界大会で初の中止。"),
    ("politics", "1940", "1940年大会"): ("1940年の大会の中止（第二次世界大戦）", "第二次世界大戦のため、1940年の夏の大会も冬の大会も開催されなかった。予定地の返上と代わりの開催地探しも、戦争で実らなかった。"),
    ("politics", "1944", "1944年大会"): ("1944年の大会の中止（第二次世界大戦）", "第二次世界大戦が続くなか、1944年の夏の大会も冬の大会も中止された。"),
    ("politics", "1948", "1948年 ドイツ"): ("1948年 ドイツ・日本の不招待", "第二次世界大戦の枢軸国だったドイツと日本は、1948年の大会に招待されなかった。ソ連は招待されたが参加しなかった。"),
    ("politics", "1992", "1992年 旧ソ連"): ("1992年 旧ソ連合同チーム（EUN）", "ソ連は1991年12月に解体した。1992年はバルト3国が単独で参加し、残る共和国は合同チーム（EUN）として夏冬の大会に参加した。1994年以降は各国別の参加になった。"),
    ("politics", "1979", "1979年 名古屋"): ("1979年 中国とチャイニーズタイペイの名義の決議", "1979年の国際委員会の決議で、中国本土の委員会が「中国委員会」として復帰し、台湾の委員会は「チャイニーズタイペイ」となった。1981年の協定で旗・歌も定められ、台湾は1984年からTPE名義で復帰した。"),
    ("politics", "2020", "2020〜2022年"): ("2020〜2022年 ROC名義での参加", "ドーピング制裁（スポーツ仲裁裁判所の裁定、2020年12月〜2022年12月）により、ロシアは国名・国旗・国歌を使えず、2020年の世界大会（2021年開催）と2022年の冬の大会では「ROC」名義で参加した。選手個人の出場自体は認められた。"),
    ("politics", "2016", "難民選手団"): ("難民選手団の創設（2016年）", "国際委員会は2015年に難民選手団の創設を発表し、2016年の大会で10人の難民選手が世界大会旗のもとで初参加した。以後も継続している。"),
    ("technology", "2009", "傾斜付き"): ("傾斜付きスタート台（OSB11）", "FINAが2008年4月に後部足台（ウェッジ）付きスタート台を承認し、オメガOSB11が2009年の世界選手権で使われ、2012年の世界大会では国際標準になった。後ろ脚で蹴れるキックスタートが可能になり、スタート局面の記録が縮んだ。"),
    ("sports", "1863", "FA設立"): ("FA設立と初の統一ルール（Laws of the Game）", "イングランドでフットボール・アソシエーション（FA）が設立され、初の統一ルールが定められた。近代サッカーの原型が成立した。"),
    ("sports", "1882", "嘉納治五郎"): ("嘉納治五郎が講道館を創設", "嘉納治五郎が講道館を開き、柔術を再編した柔道が成立した。"),
    ("sports", "1956", "世界柔道選手権"): ("世界柔道選手権開始", "柔道の世界柔道選手権が1956年に初めて開催された。第1回は階級分けのない無差別級のみだった。"),
}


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
                         nocs=n, nocs_special=sp, nocs_partial=part, title=r["title_ja"], text=r["description_ja"], note=r["game_effect_note"],
                         effect_type=r["game_effect_type"], confidence=r["confidence"], source_url=r["source_url"]))
    for r in read("technology_innovation_timeline.csv"):
        keys, season = clean_scope(r["sport"], ja2key)
        rows.append(dict(kind="technology", year_start=r["year"], year_end=r["year"], category=r["category"], sport_keys=keys, season=season,
                         nocs="", nocs_special="", nocs_partial=0, title=r["innovation_ja"], text=r["description_ja"] + " " + r["effect_ja"], note=r["suggested_modifier"],
                         effect_type=r["game_effect_type"], confidence=r["confidence"], source_url=r["source_url"]))
    for r in read("sports_history_timeline.csv"):
        rows.append(dict(kind="sports", year_start=r["year"], year_end=r["year"], category=r["category"], sport_keys=r["sport_en"], season="",
                         nocs="", nocs_special="", nocs_partial=0, title=r["title_ja"], text=r["description_ja"], note=r["game_relevance_ja"],
                         effect_type="", confidence=r["confidence"], source_url=r["source_url"]))
    for r in rows:
        r["design_note"] = r.pop("note")   # 作る人向けのメモ。ゲームの画面には出さない
        r["title_game"], r["text_game"] = to_game_text(r.pop("title")), to_game_text(r.pop("text").strip())
        for (k, y, head), (t, x) in OVERRIDES.items():
            if r["kind"] == k and r["year_start"] == y and r["title_game"].startswith(head):
                r["title_game"], r["text_game"] = t, x
        r["needs_review"] = 1 if needs_review(r["title_game"] + r["text_game"]) else 0
    return rows


def game_json(rows):
    """ゲームが読む形(data/game/history.json)。画面に出す題と説明文、効きどころ(競技・国・種類)だけを持つ"""
    out = []
    for r in rows:
        if r["needs_review"]:
            continue
        out.append({"k": r["kind"], "y": int(r["year_start"]), "y2": int(r["year_end"]), "c": r["category"],
                    "sp": "ALL" if r["sport_keys"] == "ALL" else r["sport_keys"].split(";"),
                    "n": [x for x in r["nocs"].split(";") if x], "np": int(r["nocs_partial"]),
                    "t": r["title_game"], "x": r["text_game"], "fx": r["effect_type"], "cf": r["confidence"]})
    return out


def main():
    rows = build()
    common.write_json(common.GAME / "history.json", game_json(rows))
    cols = ["kind", "year_start", "year_end", "category", "sport_keys", "season", "nocs", "nocs_special", "nocs_partial",
            "title_game", "text_game", "design_note", "effect_type", "confidence", "needs_review", "source_url"]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    return len(rows), sum(r["needs_review"] for r in rows)


if __name__ == "__main__":
    print(main())
