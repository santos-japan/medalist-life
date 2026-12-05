# 段階1 データの前処理 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 元データ(`data/raw/`, `data/derived/`)から、ブラウザのゲームが読む軽い JSON(`data/game/`)を、何度でも作り直せる Python プログラムで作る。

**Architecture:** `tools/prep/` に表ごとの build スクリプトを置き、`build_all.py` が全部を順に実行する。共通の読み込みと書き出しは `common.py`。手で決める対応表(国コード、競技の日本語名、種目の区分、名前の文化圏)は CSV にして、コードと分ける。

**Tech Stack:** Python 3.12 の標準ライブラリだけ(csv, json, re, statistics, unittest)。pandas・pytest は入っていないので使わない。

**Spec:** [[handover-spec-v1]](正本)、[[2026-12-05-implementation-design]](作り方)

## Global Constraints

- 作業場所は `99_apps/medalist-life/` の中だけ。ここで `git init` する。GitHub への push はしない(サトシさんの OK が要る)。
- `data/raw/` は Git に入れない(`.gitignore`)。42MB あり、公開サイトに載せる必要がないため。`data/derived/` と `data/game/` は入れる。
- 出力 JSON は UTF-8、`ensure_ascii=False`、`separators=(",", ":")`(空白なし)。
- 出力のどこにも「オリンピック」「オリンピアン」「Olympic」の語を入れない。開催都市名(City 列)も出力しない。
- 競技は 69(データの Sport 列そのまま)。種目は延べ 1,270(Sport×Event の組)。
- メダル図鑑の実在セルは 198。欠けるのは Aeronautics/Alpinism/Basque Pelota/Motorboating(金のみ)と Cricket(金・銀のみ)。
- 国×競技の強さの段階: S ≧ 20%、A ≧ 10%、B ≧ 4%、C ≧ 1%、D < 1%(share は、その競技の全メダル行に占める自国のメダル行の割合)。
- 名前プールの時代区分: 戦前 1896–1936 / 戦後 1948–1968 / 冷戦後期 1972–1992 / 現代 1996–2026。1994 年(冬季)は冷戦後期に入れる(境界は「1948 未満・1972 未満・1996 未満・それ以降」)。
- 名前プールの採用条件: 名・姓とも 30 以上。性別は最後まで混ぜない。
- テストの実行: `python -m unittest discover -s tests -t .`(`99_apps/medalist-life/` で実行)。

## Review Focus

1. 2018 年以降の種目名は書式が違う(`Cycling Road Road Race, Men` と `Cycling Men's Road Race, Individual`)。性別の読み取りは両方の書式で正しく動くこと。→ Task 2 のテストに入れる。
2. メダル行のない大会の種目(アーティスティックスイミング 2020・2024)も、その大会の実施種目として載り、団体かどうかは他の大会から引き継ぐこと。→ Task 2。
3. 中止大会(1916 夏、1940 夏冬、1944 夏冬)は選手行がない。落ちずに `cancelled: true`・種目なしで出ること。→ Task 2。
4. 消滅国・特殊な NOC(URS, GDR, FRG, EUN, IOA, ROT など)。国コード対応で落ちず、データがなければ null を返すこと。→ Task 1・Task 5。
5. 小さい名前プール(日本・戦前・女子は名 33・姓 33)。代わりのプールで広げたうえ、実在選手のフルネームと一致しないこと。→ Task 6。

---

## ファイル構成

```
99_apps/medalist-life/
  .gitignore
  tools/prep/
    common.py                 パス・CSV 読み込み(選手データはキャッシュ)・JSON 書き出し
    noc_map.py                NOC → 国名(region)・ISO3
    noc_iso_overrides.csv     自動で対応しない NOC の手書き表
    build_editions.py         → data/game/editions.json
    build_sports.py           → data/game/sports.json
    sports_ja.csv             競技の日本語名・季節・タグ重視の群
    event_kind_rules.csv      種目名 → 区分(陸上・短距離 など)
    build_country_strength.py → data/game/country_strength.json
    build_country_env.py      → data/game/country_env.json
    build_names.py            → data/game/names/<region_key>.json
    name_clusters.csv         国(region)→ 文化圏
    build_all.py              全部を実行し、大きさと抜けの報告を出す
  tests/prep/
    test_noc_map.py / test_editions.py / test_sports.py /
    test_country_strength.py / test_country_env.py / test_names.py / test_build_all.py
  data/game/                  出力(Git に入れる)
```

---

### Task 1: 土台と国コードの対応

**Files:**
- Create: `.gitignore`, `tools/prep/__init__.py`, `tools/prep/common.py`, `tools/prep/noc_map.py`, `tools/prep/noc_iso_overrides.csv`, `tests/__init__.py`, `tests/prep/__init__.py`, `tests/prep/test_noc_map.py`

**Interfaces:**
- Produces:
  - `common.ROOT: Path`(`99_apps/medalist-life`)、`common.RAW`, `common.DERIVED`, `common.GAME`
  - `common.load_athletes() -> list[dict]`(選手データ全行。1回目に読んでモジュール内に保持)
  - `common.read_csv(path: Path) -> list[dict]`
  - `common.write_json(path: Path, obj) -> int`(書いたバイト数を返す。親フォルダを作る)
  - `noc_map.noc_to_region() -> dict[str, str]`(`noc_regions.csv` の region。空なら notes、それも空なら NOC)
  - `noc_map.noc_to_iso3() -> dict[str, str | None]`(全 NOC。対応なしは None)

- [ ] **Step 1: 失敗するテストを書く**

```python
class TestNocMap(unittest.TestCase):
    def test_every_athlete_noc_is_resolved(self):
        nocs = {r["NOC"] for r in common.load_athletes()}
        m = noc_map.noc_to_iso3()
        self.assertEqual(len(nocs), 236)
        self.assertEqual(nocs - set(m), set())          # 全 NOC がキーにある(値 None は可)

    def test_known_codes(self):
        m = noc_map.noc_to_iso3()
        self.assertEqual(m["JPN"], "JPN")
        self.assertEqual(m["GER"], "DEU")
        self.assertEqual(m["NED"], "NLD")
        self.assertEqual(m["URS"], "RUS")
        self.assertEqual(m["GDR"], "DEU")
        self.assertEqual(m["TCH"], "CZE")

    def test_region_merge(self):
        r = noc_map.noc_to_region()
        self.assertEqual(r["FRG"], r["GDR"])
        self.assertEqual(r["URS"], r["RUS"])
```

- [ ] **Step 2: 実行して失敗を確認** — `python -m unittest tests.prep.test_noc_map -v` → ImportError
- [ ] **Step 3: 実装する** — ISO3 は「region 名 → OWID の身長 CSV の Entity 名 → Code」で自動対応させ、合わないものを `noc_iso_overrides.csv`(列 `NOC,iso3`、対応なしは iso3 を空)に書く。消滅国は後継国(URS/EUN→RUS、FRG/GDR/SAA→DEU、TCH/BOH→CZE、YUG/SCG→SRB)。`.gitignore` に `data/raw/` と `__pycache__/` を入れる。
- [ ] **Step 4: 実行して合格を確認** — 同じコマンド → OK
- [ ] **Step 5: コミット** — `git init` のあと `git add .gitignore tools tests data/derived docs data/DATA_INVENTORY.md images` → `git commit -m "chore: 前処理の土台と国コード対応"`

---

### Task 2: 大会と種目の表(editions.json)

**Files:**
- Create: `tools/prep/build_editions.py`, `tests/prep/test_editions.py`

**Interfaces:**
- Consumes: `common.load_athletes`, `common.read_csv`, `common.write_json`
- Produces:
  - `build_editions.parse_sex(event: str) -> str`("M" / "W" / "X")
  - `build_editions.build() -> dict` を `data/game/editions.json` に書く。形:
    ```
    {"events": [{"id": int, "name": str, "sport": str, "sex": "M|W|X", "team": bool}],
     "editions": [{"year": int, "season": "Summer|Winter", "cancelled": bool,
                   "nocs": [str], "events": [int]}]}
    ```
    `events[].id` は Sport×Event を並べ替えた順の番号。editions は (year, season) 順で `edition_metadata.csv` の 62 大会すべて。

- [ ] **Step 1: 失敗するテストを書く**

```python
def test_parse_sex(self):
    self.assertEqual(parse_sex("Athletics Men's 100 metres"), "M")
    self.assertEqual(parse_sex("Cycling Road Road Race, Women"), "W")
    self.assertEqual(parse_sex("Judo Team, Mixed"), "X")
    self.assertEqual(parse_sex("Swimming 4 × 100 metres Medley Relay, Mixed"), "X")

def test_counts(self):
    d = build()
    self.assertEqual(len(d["events"]), 1270)
    self.assertEqual(len(d["editions"]), 62)

def test_cancelled(self):
    e = edition(build(), 1940, "Summer")
    self.assertTrue(e["cancelled"]); self.assertEqual(e["events"], [])

def test_boycotts_visible(self):
    d = build()
    self.assertNotIn("USA", edition(d, 1980, "Summer")["nocs"])
    self.assertNotIn("URS", edition(d, 1984, "Summer")["nocs"])

def test_team_flag(self):
    d = build()
    self.assertTrue(event(d, "Basketball Men's Basketball")["team"])
    self.assertFalse(event(d, "Athletics Men's 100 metres")["team"])

def test_medalless_edition_still_lists_event(self):
    d = build()
    ids = edition(d, 2020, "Summer")["events"]
    duet = event(d, "Artistic Swimming Duet, Women")
    self.assertIn(duet["id"], ids)
    self.assertTrue(duet["team"])

def test_no_city_or_banned_words(self):
    text = json.dumps(build(), ensure_ascii=False)
    for w in ("Olympic", "オリンピック", "Athina", "Tokyo"):
        self.assertNotIn(w, text)
```
(`edition(d, year, season)` と `event(d, name)` はテスト内の小さな検索関数)

- [ ] **Step 2: 失敗を確認** — `python -m unittest tests.prep.test_editions -v`
- [ ] **Step 3: 実装する** — 性別は「`Men's` か `, Men` で終わる → M」「`Women's` か `, Women` → W」「それ以外 → X」(Women を先に判定)。団体は、どこかの大会で同じ (大会, 種目, NOC, メダル色) に 2 行以上あれば True(種目単位で1つの値)。メダル行が一度もない種目(`Artistic Swimming Duet, Women` など)は、出場した各 NOC の人数の中央値が 2 以上なら True とする。中止は `notes` が `Cancelled` で始まる大会。
- [ ] **Step 4: 合格を確認**
- [ ] **Step 5: コミット** — `git commit -m "feat: 大会と種目の表"`

---

### Task 3: 競技の表(sports.json)

**Files:**
- Create: `tools/prep/build_sports.py`, `tools/prep/sports_ja.csv`, `tools/prep/event_kind_rules.csv`, `tests/prep/test_sports.py`

**Interfaces:**
- Consumes: Task 2 の `build_editions.build()`(種目一覧)、`data/derived/medalist_body_by_sport_sex.csv`, `peak_age_by_sport_sex.csv`
- Produces:
  - `build_sports.event_kind(sport: str, event: str) -> str`
  - `data/game/sports.json` の形:
    ```
    {"sports": [{"key": str, "ja": str, "seasons": ["Summer"|"Winter"], "tagGroup": "A"|"B"|"C"|null,
                 "medalColors": ["Gold","Silver","Bronze"の部分集合],
                 "maxEventsPerGames": int,
                 "body": {"M"|"W": {"n", "hMed", "hP25", "hP75", "bmiMed"}},
                 "peak": {"M"|"W": {"n", "p25", "med", "p75"}}}],
     "eventKinds": {"<event id>": "<kind>"}}
    ```
    データのない性別・値は null。

- `sports_ja.csv`(列 `key,ja,tag_group`)の日本語名: Aeronautics エアロノーティクス / Alpine Skiing アルペンスキー / Alpinism アルピニズム / Archery アーチェリー / Art Competitions 芸術競技 / Athletics 陸上競技 / Badminton バドミントン / Baseball 野球 / Basketball バスケットボール / Basque Pelota バスク・ペロタ / Biathlon バイアスロン / Bobsleigh ボブスレー / Boxing ボクシング / Breaking ブレイキン / Canoeing カヌー / Cricket クリケット / Croquet クロッケー / Cross Country Skiing クロスカントリースキー / Curling カーリング / Cycling 自転車 / Diving 飛込 / Equestrianism 馬術 / Fencing フェンシング / Figure Skating フィギュアスケート / Football サッカー / Freestyle Skiing フリースタイルスキー / Golf ゴルフ / Gymnastics 体操 / Handball ハンドボール / Hockey ホッケー / Ice Hockey アイスホッケー / Jeu De Paume ジュ・ド・ポーム / Judo 柔道 / Karate 空手 / Lacrosse ラクロス / Luge リュージュ / Military Ski Patrol ミリタリースキーパトロール / Modern Pentathlon 近代五種 / Motorboating モーターボート / Nordic Combined ノルディック複合 / Polo ポロ / Racquets ラケッツ / Roque ローク / Rowing ローイング / Rugby ラグビー / Rugby Sevens 7人制ラグビー / Sailing セーリング / Shooting 射撃 / Short Track Speed Skating ショートトラック / Skateboarding スケートボード / Skeleton スケルトン / Ski Jumping スキージャンプ / Ski Mountaineering スキー登山 / Snowboarding スノーボード / Softball ソフトボール / Speed Skating スピードスケート / Sport Climbing スポーツクライミング / Surfing サーフィン / Swimming 競泳 / Synchronized Swimming アーティスティックスイミング / Table Tennis 卓球 / Taekwondo テコンドー / Tennis テニス / Triathlon トライアスロン / Tug-Of-War 綱引き / Volleyball バレーボール / Water Polo 水球 / Weightlifting ウエイトリフティング / Wrestling レスリング
- tag_group(仕様 §7.5): A = Art Competitions, Aeronautics, Croquet, Roque, Motorboating / B = Shooting, Archery, Curling, Equestrianism, Sailing, Golf, Ski Jumping / C = Luge, Skeleton, Sport Climbing, Surfing / ほかは空。
- `event_kind_rules.csv`(列 `sport,pattern,kind`、上から順に最初に合った行を使う。合わなければ kind = sport の key): 陸上は `athletics_sprint`(100/200/400 metres とリレー)、`athletics_distance`(800 metres 以上・Marathon)、`athletics_hurdles_walk`(Hurdles・Steeplechase・Walk)、`athletics_jump`、`athletics_throw`、`athletics_combined`(Decathlon・Heptathlon・Pentathlon)。競泳は `swimming_open_water`(10 kilometres)。自転車は `cycling_track` / `cycling_road` / `cycling_bmx_mtb`。カヌーは `canoe_slalom`(Slalom を含む)/ `canoe_sprint`。空手は `karate_kata` / `karate_kumite`。体操は `gymnastics_rhythmic` / `gymnastics_trampoline` / `gymnastics_artistic`。バレーボールは `volleyball_beach`(Beach)/ `volleyball`。

- [ ] **Step 1: 失敗するテストを書く**

```python
def test_all_69_sports_have_ja(self):
    s = build()["sports"]
    self.assertEqual(len(s), 69)
    self.assertTrue(all(x["ja"] for x in s))

def test_medal_cells_198(self):
    s = build()["sports"]
    self.assertEqual(sum(len(x["medalColors"]) for x in s), 198)
    self.assertEqual(sport(s, "Aeronautics")["medalColors"], ["Gold"])
    self.assertEqual(sport(s, "Cricket")["medalColors"], ["Gold", "Silver"])

def test_body_and_peak(self):
    s = build()["sports"]
    self.assertEqual(sport(s, "Basketball")["body"]["M"]["hMed"], 198)
    self.assertEqual(sport(s, "Swimming")["peak"]["W"]["med"], 19)

def test_seasons(self):
    s = build()["sports"]
    self.assertEqual(sport(s, "Figure Skating")["seasons"], ["Summer", "Winter"])

def test_max_events(self):
    s = build()["sports"]
    self.assertEqual(sport(s, "Football")["maxEventsPerGames"], 1)
    self.assertGreaterEqual(sport(s, "Swimming")["maxEventsPerGames"], 3)

def test_event_kind(self):
    self.assertEqual(event_kind("Athletics", "Athletics Men's 100 metres"), "athletics_sprint")
    self.assertEqual(event_kind("Athletics", "Athletics Men's Marathon"), "athletics_distance")
    self.assertEqual(event_kind("Athletics", "Athletics Men's High Jump"), "athletics_jump")
    self.assertEqual(event_kind("Swimming", "Marathon Swimming 10 kilometres, Men"), "swimming_open_water")
    self.assertEqual(event_kind("Swimming", "Swimming Men's 10 kilometres Open Water"), "swimming_open_water")
    self.assertEqual(event_kind("Cycling", "Cycling Road Road Race, Men"), "cycling_road")
    self.assertEqual(event_kind("Canoeing", "Canoe Slalom Kayak Singles (K1), Slalom, Men"), "canoe_slalom")
    self.assertEqual(event_kind("Karate", "Karate Kata, Men"), "karate_kata")

def test_every_athletics_event_has_specific_kind(self):
    d = build()
    kinds = {d["eventKinds"][str(e["id"])] for e in editions_events() if e["sport"] == "Athletics"}
    self.assertNotIn("Athletics", kinds)
```

- [ ] **Step 2: 失敗を確認**
- [ ] **Step 3: 実装する** — `maxEventsPerGames` は「その競技で、1人の選手が1大会に出た種目数」の 99 パーセンタイルを四捨五入し、最低 1(作る人の判断。仕様は「実績データから決める」だけを決めている)。体格・ピーク年齢は派生表の値をそのまま使う。
- [ ] **Step 4: 合格を確認**
- [ ] **Step 5: コミット** — `git commit -m "feat: 競技の表と種目の区分"`

---

### Task 4: 国×競技の強さ(全 NOC 版、仕様 §17-2)

**Files:**
- Create: `tools/prep/build_country_strength.py`, `tests/prep/test_country_strength.py`

**Interfaces:**
- Consumes: `common.load_athletes`
- Produces:
  - `build_country_strength.tier(share: float) -> str`("S"〜"D")
  - `data/game/country_strength.json` の形: `{"<sport key>": {"<NOC>": [share(小数4桁), "tier"]}}`。share が 0 の国は載せない(ゲーム側は「無い = D」と読む)。

- [ ] **Step 1: 失敗するテストを書く**

```python
def test_tier_boundaries(self):
    self.assertEqual(tier(0.20), "S"); self.assertEqual(tier(0.1999), "A")
    self.assertEqual(tier(0.10), "A"); self.assertEqual(tier(0.04), "B")
    self.assertEqual(tier(0.01), "C"); self.assertEqual(tier(0.0099), "D")

def test_known_values(self):
    d = build()
    self.assertAlmostEqual(d["Swimming"]["USA"][0], 0.348, places=3); self.assertEqual(d["Swimming"]["USA"][1], "S")
    self.assertAlmostEqual(d["Judo"]["JPN"][0], 0.155, places=3);     self.assertEqual(d["Judo"]["JPN"][1], "A")
    self.assertEqual(d["Judo"]["BRA"][1], "B")

def test_matches_top5_table(self):
    d = build()
    for row in read_csv(DERIVED / "country_sport_medal_share_top5.csv"):
        self.assertAlmostEqual(d[row["Sport"]][row["NOC"]][0], float(row["share"]), places=3)
```

- [ ] **Step 2: 失敗を確認**
- [ ] **Step 3: 実装する** — 数え方は派生表と同じ(メダル行の数。団体は選手全員の行を数える)。
- [ ] **Step 4: 合格を確認**
- [ ] **Step 5: コミット** — `git commit -m "feat: 全NOC版の国×競技の強さ"`

---

### Task 5: 国の環境データ(country_env.json)

**Files:**
- Create: `tools/prep/build_country_env.py`, `tests/prep/test_country_env.py`

**Interfaces:**
- Consumes: `noc_map.noc_to_iso3`, `noc_map.noc_to_region`, raw の身長(男女)・Maddison GDP・平均寿命・5歳未満死亡率・WHO BMI
- Produces: `data/game/country_env.json` の形:
  ```
  {"<NOC>": {"region": str, "iso3": str|null,
             "heightM": {"from": 1896, "v": [float|null, ...]},   出生年ごと・小数1桁
             "heightW": {...},
             "gdp":   {"<年>": int},        Maddison の実在年だけ(補間は段階2)
             "life":  {"<年>": float},      小数1桁
             "u5":    {"<年>": float},      小数2桁
             "bmiM":  {"from": 1975, "v": [...]}, "bmiW": {...}}}
  ```
  データのない系列は null。死亡率の計算(平均寿命 → 年齢別)は段階2で行う。

- [ ] **Step 1: 失敗するテストを書く**

```python
def test_japan_values(self):
    j = build()["JPN"]
    self.assertAlmostEqual(j["heightM"]["v"][0], 156.2, places=1)          # 1896 年生まれ
    self.assertAlmostEqual(j["heightM"]["v"][1996 - 1896], 170.8, places=1)
    self.assertEqual(j["gdp"]["1900"], 2123)
    self.assertAlmostEqual(j["life"]["1950"], 59.2, delta=0.1)
    self.assertAlmostEqual(j["bmiM"]["v"][0], 22.0, places=1)               # 1975 年

def test_historic_noc_uses_successor(self):
    d = build()
    self.assertEqual(d["URS"]["iso3"], "RUS")
    self.assertIsNotNone(d["URS"]["heightM"])

def test_unmapped_noc_has_nulls_not_crash(self):
    d = build()
    nones = [k for k, v in d.items() if v["iso3"] is None]
    for k in nones:
        self.assertIsNone(d[k]["heightM"])
    self.assertEqual(len(d), 236)
```

- [ ] **Step 2: 失敗を確認**
- [ ] **Step 3: 実装する** — BMI は `spatial_type == "COUNTRY"` で `SEX_MLE` / `SEX_FMLE` の行を使う。
- [ ] **Step 4: 合格を確認**
- [ ] **Step 5: コミット** — `git commit -m "feat: 国の環境データ"`

---

### Task 6: 名前プール(仕様 §14)

**Files:**
- Create: `tools/prep/build_names.py`, `tools/prep/name_clusters.csv`, `tools/prep/name_exclude_nocs.csv`, `tests/prep/test_names.py`

**Interfaces:**
- Consumes: `common.load_athletes`, `noc_map.noc_to_region`
- Produces:
  - `build_names.split_name(full: str) -> tuple[str, str] | None`
  - `build_names.era_of(year: int) -> str`("prewar" / "postwar" / "coldwar" / "modern")
  - `build_names.build() -> dict[str, dict]` を `data/game/names/<region_key>.json` に1国1ファイルで書く。`region_key` は region を英小文字・空白を `_` にしたもの。形:
    ```
    {"region": str,
     "pools": {"<era>:<M|F>": {"first": [str], "last": [str], "fallback": "none|era|cluster|cluster_any_era"}},
     "exclude": [str]}        その region の実在フルネーム("名 姓" に整えたもの)
    ```

- 分割の決まり(仕様 §14 そのまま): 1 括弧内を消す → 2 引用符で囲まれた部分を消す → 3 ハイフンで分け、連結名は先頭の要素を名にする → 4 1文字＋ピリオドの要素を捨てる → 5 先頭を名、末尾を姓、間は捨てる → 6 要素が2つ未満なら None。選手の時代は初出場年で決める。
- 代わりのプール(名・姓のどちらかが 30 未満のとき、順に足していく): era = 同じ国の隣の時代 → cluster = 同じ文化圏・同じ時代 → cluster_any_era = 同じ文化圏・全時代。性別は混ぜない。`name_clusters.csv`(列 `region,cluster`)は仕様 §14 の下案の 14 圏で作り、どこにも入らない国は `other` 圏にまとめる。
- `name_exclude_nocs.csv`(列 `NOC,reason`)は、まず `VIE,文字の欠け` の1行で始める。ここに載った NOC の選手はプールに入れない。

- [ ] **Step 1: 失敗するテストを書く**

```python
def test_split_rules(self):
    self.assertEqual(split_name("Arthur Charles Blake"), ("Arthur", "Blake"))
    self.assertEqual(split_name("John (Jack) Smith"), ("John", "Smith"))
    self.assertEqual(split_name('Robert "Bob" Jones'), ("Robert", "Jones"))
    self.assertEqual(split_name("Jean-Pierre Martin"), ("Jean", "Martin"))
    self.assertEqual(split_name("J. Kenneth Doherty"), ("Kenneth", "Doherty"))
    self.assertIsNone(split_name("Spyridon"))

def test_era(self):
    self.assertEqual(era_of(1936), "prewar"); self.assertEqual(era_of(1948), "postwar")
    self.assertEqual(era_of(1994), "coldwar"); self.assertEqual(era_of(1996), "modern")

def test_small_pool_gets_fallback(self):
    jp = build()["japan"]["pools"]["prewar:F"]
    self.assertNotEqual(jp["fallback"], "none")
    self.assertGreaterEqual(min(len(jp["first"]), len(jp["last"])), 30)

def test_large_pool_no_fallback(self):
    us = build()["usa"]["pools"]["modern:M"]
    self.assertEqual(us["fallback"], "none")

def test_exclude_contains_real_names(self):
    jp = build()["japan"]
    some_real = next(r for r in load_athletes() if r["NOC"] == "JPN" and split_name(r["Name"]))
    f, l = split_name(some_real["Name"])
    self.assertIn(f"{f} {l}", jp["exclude"])

def test_excluded_noc_not_in_pools(self):
    self.assertNotIn("vietnam", build())
```

- [ ] **Step 2: 失敗を確認**
- [ ] **Step 3: 実装する** — 文化圏の `other` でも 30 に届かないときは、届いた分だけで出す(`fallback` は最後に試した段階)。
- [ ] **Step 4: 合格を確認**
- [ ] **Step 5: コミット** — `git commit -m "feat: 名前プール"`

---

### Task 7: まとめて作る・報告する

**Files:**
- Create: `tools/prep/build_all.py`, `tests/prep/test_build_all.py`, `tools/prep/README.md`

**Interfaces:**
- Consumes: Task 2〜6 の `build()` と書き出し
- Produces: `python -m tools.prep.build_all` で `data/game/` を全部作り直し、`data/game/_report.txt`(ファイルごとのバイト数、country_env で null の系列の数、名前プールの fallback 段階ごとの件数)を書く。

- [ ] **Step 1: 失敗するテストを書く**

```python
def test_core_size_budget(self):
    build_all.main()
    core = ["editions.json", "sports.json", "country_strength.json", "country_env.json"]
    total = sum((GAME / f).stat().st_size for f in core)
    self.assertLess(total, 3_000_000)          # 名前以外で 3MB 未満(スマホの初回読み込みの目安)

def test_no_banned_words_anywhere(self):
    build_all.main()
    for p in GAME.rglob("*.json"):
        t = p.read_text(encoding="utf-8")
        self.assertNotIn("Olympic", t); self.assertNotIn("オリンピック", t)
```

- [ ] **Step 2: 失敗を確認**
- [ ] **Step 3: 実装する** — README には「作り直し方」「元データの出典とライセンス(DATA_INVENTORY の表記を写す)」を書く。
- [ ] **Step 4: 全テスト合格を確認** — `python -m unittest discover -s tests -t .` → 全部 OK
- [ ] **Step 5: コミット** — `git add data/game tools tests` → `git commit -m "feat: 前処理の一括実行と報告"`

---

## 段階1で決めないこと(段階2以降)

- 国の決め方に消滅国をまとめるか(§17-12)。country_env は NOC 単位で持ち、region も入れてあるので、どちらでも使える。
- 平均寿命から年齢別の死亡率を作る計算(段階2)。
- 名前の表示(ローマ字・カタカナ)。

---

## 決めたことの記録（作業中に Claude が決めたこと）

2026-12-05 実施。全7作業が完了し、テストは36件すべて合格しました。

| 作業 | 決めたこと | 理由 | まちがっていた場合の影響 |
|---|---|---|---|
| 準備 | Git の作者名を Enryo Simulator と同じにした | 既存のアプリで使っている設定のため | あとで直せる |
| 1 | 国コードが空の行は「国不明」として扱う | 236 か国という数を保つため | その行は環境データなし（影響小） |
| 2 | 2018年以降の空の国コード（1万行、メダルなし）を、同じ選手の別の行から補う | 大会の参加国と名前に本物の国が要るため | 全部が空の国だけ、参加国から漏れる |
| 2 | 団体かどうかは「メダルの組の半分以上が複数人」で決める。メダルのない種目は名前（Team・Duet・Relay など）で決める | 同着で団体と誤るのを防ぐため。2020年以降のデュエットの人数が崩れていたため | まれな種目で個人・団体が逆になる |
| 2 | 種目名の「Olympic Distance」を「Standard Distance」に置き換える | 出力に「Olympic」を入れない決まりのため | なし（表示は日本語名に置き換える） |
| 3 | 陸上の短距離にリレーも含める。文字化けしたリレー名も拾う | 2018年以降のリレー名が崩れているため | リレーが長距離に入る |
| 4 | 派生表との照合は、丸めの差（0.0006）まで許す | 派生表は小数3桁で丸めてあるため | なし（数えた数は同じ） |
| 5 | 国不明の行も、空の環境データとして持つ | 236 か国という数を保つため | 空の項目が1つ増える |
| 6 | 文化圏の表は国コードで持ち、仕様の例より国を足した。どこにも入らない国は「その他」 | 仕様の例は「…」で途中までのため | 一部の国が別の文化圏の名前を借りる |
| 6 | 名前から外す単位を国名にした（旧南ベトナムも外れる） | 同じ文字の欠けがあるため | 旧南ベトナムの名前が使えない |
| 6 | 頭の文字が欠けた名前（zlem など）は使わない | 元データでアルファベット以外の文字が抜けているため | 小文字で始まる名前が少し減る |
| 6 | 名前プールのテストを「30未満のプールは必ず広げる」に直した | 日本・戦前・女子はもともと33ずつあったため | なし |
| 6 | 1つのプールの名・姓は、多い順に300まで | 国ごとのファイルを小さくするため | 珍しい名前が出ない |

### 後回しにした小さな点

- 大会の表に1906年の大会が入っている。ゲーム側で飛ばす（試作版は飛ばし済み）。
- 一人あたりの収入が無い国が47、平均身長が無い国が16ある。段階2で、近くの国や地域の値で補う。
- 2018年以降のリレーの種目名に文字化けが残っている。表示は日本語名に置き換える。

### 段階2で見つけて直したこと

- 2026-12-06：1956年の夏の大会が、同じ中身で2回入っていた(馬術だけストックホルムで開かれたため、元の大会一覧に2行ある)。1つにまとめ、大会の数は61になった。テストも「61大会・同じ年と季節は1つだけ」に直した。
- 2026-12-06：競技ごとに「女子選手が初めて出た年」(`womenFrom`)を sports.json に足した。混合種目しかない競技(馬術など)でも、女子がいつから出たか分かるようにするため。
