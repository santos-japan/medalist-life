# 段階3 遊べる骨組み(文字だけで1人生) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 段階2の計算の部品(`MD.life`)を動かす画面 `index.html` を作り、スマホで「誕生 → 育成 → 世界大会 → 引退 → 結果」の1人生を、文字だけで最後まで遊べるようにする。

**Architecture:** 画面は `MD.life` の状態(`state.node`・`choices`)を読んで描くだけにする(計算は持たない)。文章は `src/ui/text.js` に集め、名前は `src/ui/names.js`、状態の表示は `src/ui/status.js`、画面の組み立てと操作は `src/ui/app.js`。国名の日本語は前処理で `data/game/countries_ja.json` と同じ中身の `.js` を作る。見た目(新聞風の紙面・アイコン・効果音)は段階5なので、ここでは読みやすい最小の見た目にとどめる。

**Tech Stack:** 段階2と同じ(素の JavaScript の普通の `<script>`、Python 3.12 標準ライブラリ、`tests/web/run.sh` で画面なしの Edge)。

**Spec:** [[handover-spec-v1]](§5 節目の流れ、§6 3択、§7.4 見せ方、§9.3 結果演出、§14 名前、§15 文体、§16 その他)、[[2026-12-05-implementation-design]]、段階2の [[2026-12-05-phase2-core]]、[[デザインの決まり]]

## Global Constraints

- 作業場所は `99_apps/medalist-life/`。`phase2-core` から枝 `phase3-skeleton` を切る。push はしない。
- 画面の文字に「オリンピック」「オリンピアン」「Olympic」を出さない。大会は「世界大会」「○○○○年の世界大会」。開催都市名は出さない。
- 保存はしない(localStorage などを使わない)。過去の人生の一覧はページを開いている間だけ持つ。
- `index.html` はダブルクリック(`file://`)で動くこと。
- 文体(§15): 育成は二人称「あなた」の普通のゲーム文、1節目 3〜6 文、能力の数値は文に出さない。大会・引退・訃報は新聞記事の文体。見出しは短い断定形で感嘆符なし、本文 3〜6 文、名前+年齢で指す、引用は1つまで、価値を否定しない締め。
- 見せ方(§7.4): 能力は「表示値 D とランク」と伸びしろの言葉。上限 C・重み・成長の型は見せない。国の強さは大まかな言葉だけ。疲労と調子は「自己管理」Lv が 2 未満なら 5 刻みの概数(実値と最大 5 ずれる)、2 以上なら 1 刻み。
- 名前(§14): ローマ字の「名 姓」。実在選手のフルネームと同じなら引き直す。同じページの中で同じ名前を二度出さない。
- 見た目は [[デザインの決まり]] に従う: 文の行間 1.35、色は3色まで、余白は 8px の倍数、長い文は左そろえ。形を決める前に、欄に入る文の長さをすべて洗い出す(Task 5)。
- 画面の幅は 360px 以上を想定する。
- 種目名の日本語化(「男子100m自由形」など)は段階4。ここでは「競泳 男子」「第2種目」のような区分名+性別で出す。

## Review Focus

1. 名前のファイルが読めない国(読み込み失敗・プールが空)でも、誕生の画面が止まらず仮の名前で進むこと。→ Task 2 のテスト。
2. 競技を選ぶ前(幼少期)に亡くなった人生でも、結果画面が「競技なし」で正しく出ること。→ Task 6 のテスト。
3. 選択肢のボタンを2回続けて押しても、1回分しか進まないこと。→ Task 6 のテスト。
4. 2026 年より先の大会が無い人生で、「データがまだない」理由の引退が文章として自然に出ること。→ Task 3 のテスト。
5. 幅 360px で、いちばん長い国名・競技名・選択肢でも、文字がはみ出さないこと。→ Task 5・Task 6 のテスト。

---

## ファイル構成

```
99_apps/medalist-life/
  tools/prep/countries_ja.csv     region_key,ja,era(時代ごとの名前。「1922-1991:ソ連;1992-1992:統一チーム」の形)
  tools/prep/build_countries_ja.py → data/game/countries_ja.json(build_js が js/countries_ja.js も書く)
  src/ui/names.js     名前を作る
  src/ui/text.js      節目の文章と記事
  src/ui/status.js    状態の表示(能力・スキル・疲れと調子・体格)
  src/ui/app.js       画面の組み立てと操作
  src/ui/style.css    最小の見た目
  index.html          ゲームの入り口
  tests/web/ui.test.js(tests.html に足す)
```

読み込み順(index.html): `data/game/js/*.js`(countries_ja.js を含む)→ `src/core/*.js`(段階2と同じ順)→ `src/ui/names.js` → `text.js` → `status.js` → `app.js`。

---

### Task 1: 国名の日本語(前処理)

**Files:**
- Create: `tools/prep/countries_ja.csv`, `tools/prep/build_countries_ja.py`, `tests/prep/test_countries_ja.py`
- Modify: `tools/prep/build_all.py`(build_countries_ja を呼ぶ)、`tools/prep/build_js.py`(`countriesJa` を足す)

**Interfaces:**
- Produces: `data/game/countries_ja.json` = `{ region_key: { ja: "日本", era: [[from, to, "ソ連"], …] } }`、`MD_DATA.countriesJa`
- 時代の名前(作る人が一般的な知識で書く。報告で一覧を見せる): ロシア 1922–1991 ソ連・1992 統一チーム、ドイツ 1949–1990 西ドイツ(地域でまとめているため東西を分けない。既知の近似)、チェコ 1918–1992 チェコスロバキア、セルビア 1918–2002 ユーゴスラビア・2003–2006 セルビア・モンテネグロ、ジンバブエ 〜1979 ローデシア、スリランカ 〜1971 セイロン、ミャンマー 〜1988 ビルマ、コンゴ民主共和国 1971–1997 ザイール、ブルキナファソ 〜1983 オートボルタ、ベナン 〜1974 ダホメ、タイ 〜1938 シャム、イラン 〜1934 ペルシャ、マレーシア 〜1962 マラヤ

- [ ] **Step 1: 失敗するテストを書く**

```python
def test_every_region_has_ja(self):
    build_countries_ja.main()
    ja = json.loads((GAME / "countries_ja.json").read_text(encoding="utf-8"))
    env = json.loads((GAME / "country_env.json").read_text(encoding="utf-8"))
    keys = {region_key(v["region"]) for n, v in env.items() if n not in ("", "EOR", "ROT", "IOA", "UNK")}
    self.assertEqual(keys - set(ja), set())
    self.assertEqual(ja["japan"]["ja"], "日本")
    self.assertIn([1922, 1991, "ソ連"], ja["russia"]["era"])
def test_no_banned_words(self):
    text = (GAME / "countries_ja.json").read_text(encoding="utf-8")
    for w in ("オリンピック", "オリンピアン", "Olympic"): self.assertNotIn(w, text)
```
- [ ] **Step 2: 失敗を確認** — `python -m unittest tests.prep.test_countries_ja` が ImportError
- [ ] **Step 3: 実装** — csv の 207 行を書き(実行時に数えると、まとめた国は 207 だった)、`build_countries_ja.main() -> int` で json を書く。`build_js.py` の CORE に `"countriesJa": "countries_ja.json"` を足す
- [ ] **Step 4: 合格を確認** — Python の全テスト OK
- [ ] **Step 5: コミット** — `git commit -m "feat: 国名の日本語(時代ごとの名前つき)"`

---

### Task 2: 名前を作る(names.js)

**Files:**
- Create: `src/ui/names.js`; Modify: `tests/web/tests.html`(names.js と ui.test.js を足す)、Create: `tests/web/ui.test.js`

**Interfaces:**
- Consumes: `MD_DATA.names[key]` = `{ pools: { "prewar:M": { first: [], last: [] }, … }, exclude: ["名 姓", …] }`(段階1の形)
- Produces:
  - `MD.names.eraOf(year) -> "prewar"|"postwar"|"coldwar"|"modern"`(段階1の `era_of` と同じ区切り: <1948 / <1972 / <1996 / それ以外)
  - `MD.names.make(rng, namesObj, sex /*"M"|"F"*/, birth, used /*Set*/) -> { first, last, full, fallback: boolean }` — 時代は `birth + 20` で決める。exclude か used にあれば引き直す(最大 50 回)。namesObj が無いか、その時代・性別のプールが空なら、国に依らない仮の一覧(`FALLBACK_FIRST_M`・`FALLBACK_FIRST_F`・`FALLBACK_LAST` を names.js に各 20 個)から引き、`fallback: true` を付ける
  - `MD.names.countryName(regionKey, year) -> string` — `MD_DATA.countriesJa` の era に year が入ればその名前、なければ ja。無い国は regionKey

- [ ] **Step 1: 失敗するテストを書く**(`MD_DATA.names` に japan を入れたテスト用の小さなプールを使う)

```js
const pool = { pools: { "modern:F": { first: ["Aoi", "Rin"], last: ["Ito", "Mori"] } }, exclude: ["Aoi Ito"] };
test("実在のフルネームは出さない", () => { const r = MD.makeRng(1), used = new Set();
  for (let i = 0; i < 30; i++) ok(MD.names.make(r, pool, "F", 1990, used).full !== "Aoi Ito"); });
test("同じページで同じ名前は二度出さない", () => { const r = MD.makeRng(2), used = new Set(), seen = new Set();
  for (let i = 0; i < 3; i++) { const n = MD.names.make(r, pool, "F", 1990, used).full; ok(!seen.has(n)); seen.add(n); } });
test("プールが無い国でも名前が付く", () => { const n = MD.names.make(MD.makeRng(3), null, "M", 1900, new Set()); ok(n.first && n.last); });
test("時代の区切り", () => { eq(MD.names.eraOf(1947), "prewar"); eq(MD.names.eraOf(1948), "postwar"); eq(MD.names.eraOf(1996), "modern"); });
test("国名は時代で変わる", () => { eq(MD.names.countryName("russia", 1980), "ソ連"); eq(MD.names.countryName("russia", 2000), "ロシア"); eq(MD.names.countryName("japan", 1900), "日本"); });
```
- [ ] **Step 2〜4**(失敗の確認 → 実装 → `tests/web/run.sh` で `FAIL 0`)
- [ ] **Step 5: コミット** — `git commit -m "feat: 名前と国名の表示"`

---

### 追加作業 A: 計算の部品に、1年ごとの流れ・早く始める道・親の出来事・候補の絞り込みを足す(2026-12-09 OK)

**Files:** Modify: `src/core/life.js`, `src/sim/policies.js`, `tests/web/life.test.js`

**Interfaces:**
- `state.timeline`: 1年進むごとに `{ year, age, h /*身長*/, notes: [] }` を足す。notes は `{ t: "spurt" }`(背が急に伸びた)、`{ t: "games", season, cancelled, absent /*自国が不参加*/, mine /*自分の区分がある*/ }`、`{ t: "war" }`(戦争の始まりの年)、`{ t: "death" }`。国名の変わり目は画面側で `MD.names.countryName` を年ごとに比べて出す
- `MD.life.startAge(sportKey, sex) -> number` = ピークの窓の W1(標準の型)− 8 を 4〜18 に収めた値。§5.3 の目安(体操 6〜9、競泳 9〜12 …)に近いことをテストで確かめる。競技の候補の補足に、年齢が startAge + 3 を超えたら「始めるには少し遅い。」を出す
- 早く始める道: 幼少期(5歳)と成長期・前半(10歳)の選択肢に「競技を始める」を足す。押すと、startAge が今の年齢 + 3 以下の区分だけの競技選びになる。成長期・後半(12歳)は今までどおり全部
- 親の出来事(node `parent`): 誕生で「生きる」を選んだあと、30% の人生で 3〜5 歳(等確率)に出す。すすめる区分は startAge 9 以下の区分から、自国の段階で重みをつけて選ぶ(S 4・A 3・B 2・C 1.5・D 1)。女子の種目が 15 年以内に無い区分は除く。選択肢 `parent:yes`(習う。その年齢で競技が決まり、育成へ)、`parent:no`(断る。5 歳の幼少期へ)。仮の数字は `MD.tuning.PARENT = { p: 0.3, ageFrom: 3, ageTo: 5 }`
- 競技の候補: 8つ。自国の段階が S・A・B の区分から share の大きい順に最大3つ、残りは他の区分から乱数で選ぶ。最後に `sport:more`(「ほかの競技を見る」)を足し、押すと全部の区分が候補になる。転向も同じ
- 自動プレイ(good): `parent` は、すすめられた区分の value が 70 以上なら習う。`sport` は全部の区分から選ぶため、候補に良いものが無ければ `sport:more` を押す。「競技を始める」は、早い区分の value が 70 以上のときだけ押す

テスト(life.test.js に足す): timeline が年ごとに1つずつ増え、年と年齢がつながっている／亡くなった年の notes に death がある／startAge が体操 ≤ 9・射撃 ≥ 14／親の出来事が 1,000 人生で 25〜35% 出る／競技の候補が「ほかの競技を見る」を入れて 9 つ以下で、段階 S・A・B の区分があれば先頭に来る／`sport:more` で全部の区分が出る／自動プレイで 300 人生が最後まで進む。

### 追加作業 B: 難しさの測り直し

`tests/web/calibration.html`(1,000 人生 × 種 1〜3)で測り直す。目標は段階2と同じ(上手 45〜55%、金 25% 以下、2個以上 30% 以下、適当 15% 以下)。外れたら全体と競技ごとの決勝のラインを 0.5 刻みで動かす(体操・アーティスティックスイミングは、遅く始める分を見込んで下げていたので、上げ直しを先に試す)。結果は `docs/2026-12-05-phase2-calibration.md` に節を足して書く。節目の平均と最大も確かめる(目安 26〜32、最大 34)。

### Task 3: 節目の文章と記事(text.js)

**Files:**
- Create: `src/ui/text.js`; Modify: `tests/web/ui.test.js`

**Interfaces:**
- Consumes: `state`(段階2の `MD.life`。`state.node`、`state.a`、`state.games`、`state.gamesResult = { year, gate, S, results: [{ event, color, team }] }`、`state.a.retireReason`、`state.a.died`)、`MD.names.countryName`、`MD.life.kindJa`
- Produces: `MD.text.screen(state, ctx) -> { label: string, title: string, body: string[], article: boolean }`
  - `ctx = { name: { first, last, full }, rng }`(文の言い回しを選ぶための乱数。ゲームの乱数とは別に持つ)
  - `label` は「誕生」「幼少期(5歳)」「2008年の世界大会」のような小見出し。`title` は普通の文なら1文、記事なら見出し。`body` は文の配列(3〜6 文)
  - 節目ごと: birth / child / growthA / growthB / sport / train(B 期・オフ・大会前年で書き分け)/ event(6種)/ injury / entries / decide(直前の大会の記事 + 判断の文)/ retired(引退の記事)/ result(人生のまとめ)、死亡は result の前に訃報の記事
  - 関門で止まったとき(gate が cancelled / boycott / notHeld / noWomen / tooYoung / belowQ / belowR)は、それぞれ1つの記事。文の中身は試作版 `prototype/index.html` の `gamesNode` と同じ趣旨
  - 記事の見出しは姓で書く(例「Ito、銀メダル ―― 競泳」)。日本の選手だけ姓・名の順にするかは段階4で決める

- [ ] **Step 1: 失敗するテストを書く**

```js
function lives(n, f) { const out = []; for (let i = 0; i < n; i++) { const s = MD.life.start(MD.makeRng(300 + i));
  const ctx = { name: { first: "Aoi", last: "Ito", full: "Aoi Ito" }, rng: MD.makeRng(i) };
  let k = 0; while (!s.done && k++ < 200) { out.push(MD.text.screen(s, ctx)); const cs = MD.life.choices(s).filter(c => !c.disabled); MD.life.choose(s, cs[(i + k) % cs.length].id); }
  out.push(MD.text.screen(s, ctx)); } return out; }
test("全部の節目に文がある", () => { for (const t of lives(60)) { ok(t.label && t.title, JSON.stringify(t)); ok(t.body.length >= 1 && t.body.length <= 6, t.label); } });
test("禁止の言葉・感嘆符・undefined・NaN が無い", () => { for (const t of lives(60)) { const all = [t.label, t.title, ...t.body].join("");
  ok(!/オリンピ|Olympic|undefined|NaN/.test(all), all); if (t.article) ok(!/[!！]/.test(t.title), t.title); } });
test("大会データの先が無いときの引退文", () => { const s = MD.life.start(MD.makeRng(3), { birth: 2004 });
  let k = 0; while (!s.done && s.node !== "retired" && k++ < 200) MD.life.choose(s, MD.life.choices(s).find(c => !c.disabled).id);
  if (s.node === "retired" && s.a.retireReason) ok(MD.text.screen(s, { name: { first: "A", last: "B", full: "A B" }, rng: MD.makeRng(1) }).body.join("").includes("まだ"), "理由の文"); });
```
- [ ] **Step 2〜4**
- [ ] **Step 5: コミット** — `git commit -m "feat: 節目の文章と記事"`

---

### Task 4: 状態の表示(status.js)

**Files:**
- Create: `src/ui/status.js`; Modify: `tests/web/ui.test.js`

**Interfaces:**
- Consumes: `MD.growth.display / rank / growthWord / height / weight / lv`、`MD.data.tier`
- Produces: `MD.status.view(state, rng) -> { body: string /*"身長 172.4cm・体重 64kg"*/, params: [{ name, value, rank, word }], tags: [{ name, lv }], fatigue: string, cond: string, funds: string, country: string }`
  - params は 16 個。競技を選ぶ前はランクを出さない(`rank: null`)
  - tags は Lv 0.5 以上だけ、Lv の高い順。Lv は小数1桁
  - 疲れ: 自己管理 Lv < 2 なら 5 刻みに丸め、`rng` で −5〜+5 ずらした概数を「およそ 40」と出す。Lv ≥ 2 なら整数で「42」。調子は「とても良い / 良い / ふつう / 悪い / とても悪い」(cond 2〜−2)
  - country は「自国は強豪国」など、§7.4 の大まかな言葉(段階 D は空文字)

- [ ] **Step 1: 失敗するテストを書く**

```js
function athleteState(lvSelf) { const s = MD.life.start(MD.makeRng(5)); s.a.age = 20; s.a.sportKey = "Swimming"; s.a.kindKey = "Swimming";
  s.a.tags["自己管理"] = lvSelf; s.a.fatigue = 42; return s; }
test("自己管理が低いと疲れは概数", () => { for (let i = 0; i < 20; i++) { const v = MD.status.view(athleteState(1), MD.makeRng(i));
  ok(/^およそ \d+$/.test(v.fatigue)); const n = +v.fatigue.split(" ")[1]; ok(n % 5 === 0 && Math.abs(n - 42) <= 5, v.fatigue); } });   // 実際の値から ±5 の中の 5 刻み(§7.4 の「最大 5 ずれる」)
test("自己管理が高いと正確", () => eq(MD.status.view(athleteState(3), MD.makeRng(1)).fatigue, "42"));
test("16能力が出て、上限は出ない", () => { const v = MD.status.view(athleteState(3), MD.makeRng(1)); eq(v.params.length, 16);
  ok(v.params.every(p => "SABCDE".includes(p.rank) && Number.isInteger(p.value))); ok(v.params.every(p => !("C" in p) && !("r" in p))); });
test("競技を選ぶ前はランクなし", () => { const s = MD.life.start(MD.makeRng(5)); ok(MD.status.view(s, MD.makeRng(1)).params.every(p => p.rank === null)); });
```
- [ ] **Step 2〜4**
- [ ] **Step 5: コミット** — `git commit -m "feat: 状態の表示"`

---

### Task 5: 画面の形を決める(文の長さの洗い出し)

**Files:**
- Create: `docs/2026-12-06-phase3-text-lengths.md`、`tools/measure_text.html`(ローカル用。公開物ではない)

[[デザインの決まり]] の「形を決める前に、入る文をすべて洗い出す」を行う作業。

- [ ] **Step 1:** `tools/measure_text.html` で、次の最大の字数を数える(全件): 国名(全 209 国・全時代の名前)、区分の日本語名(全 82 区分)、選択肢の label と note(`MD.life` の全 id と、Task 3 の文が作る全パターン)、記事の見出し(Task 3 の 300 人生分)、小見出し label。結果を表にして `docs/2026-12-06-phase3-text-lengths.md` に書く
- [ ] **Step 2:** 表をもとに、Task 6 の画面の欄の幅・行数を決める(最長 + 1 割)。決めた値を同じ文書に書く
- [ ] **Step 3: コミット** — `git commit -m "docs: 画面に入る文の長さの洗い出し"`

---

### Task 6: 画面の組み立て(index.html・app.js・style.css)

**Files:**
- Create: `index.html`, `src/ui/app.js`, `src/ui/style.css`; Modify: `tests/web/ui.test.js`, `tests/web/tests.html`(app.js を足す)

**Interfaces:**
- Consumes: `MD.life`、`MD.text.screen`、`MD.status.view`、`MD.names.make`、`MD.data.loadNames`
- Produces:
  - `MD.app.mount(root: HTMLElement, opts?: { seed?: number, instant?: boolean }) -> app` — root の中に画面を作る。`instant: true` なら大会の段階演出の待ち時間を 0 にする(テスト用)
  - `app.state`(今の `MD.life` の状態)、`app.click(id)`(画面のボタンを押したのと同じ)、`app.lives`(このページで遊んだ人生の一覧。保存しない)
- 画面の並び(上から): 小見出し → 見出し → 本文 → 選択肢のボタン(label を大きく、note を小さく)→ 折りたたみの「自分の状態」(Task 4 の内容)。誕生の画面だけ、状態を最初から開いておく
- 誕生・引き直しのたびに `MD.data.loadNames(regionKey, done, "")` で名前を読み、読めたら名前を作って描く。読めなければ仮の名前で描く
- 時間の流れ(2026-12-09 OK): 選んだあと、`state.timeline` の新しい年を1年ずつ約1秒おきに出す(年・年齢・その年の1行)。画面を押すと残りを一度に出す(早送り)。出し終わってから次の節目を描く。1行の文は `MD.text.yearLine(entry, prevEntry, ctx)` が返す(何も無い年は時期に合う短い文)。`instant: true` なら待たない
- 世界大会: 個人は「予選を通過 → 準決勝 → 結果」、団体は「一次リーグ → 結果」を 0.65 秒ごとに1行ずつ出す(§9.3、試作版と同じ)。出し終わるまで選択肢は出さない
- ボタンは押した瞬間に全部押せなくし、次の画面を描いたら戻す(2回押し対策)
- 結果画面: 名前・国(その時代の名前)・性別・生まれ年・享年、メダルを個人と団体に分けた数(§5.6)、競技の流れ、世界大会の記録の一覧、「もう一度」ボタン。このページで遊んだ人生の一覧も下に出す
- ヘルプ: 右上の「?」で、遊び方を重ねて表示する(ページは移らない。試作版で移ってしまった反省)
- style.css: 文字 16px・行間 1.35・最大幅 560px・左右の余白 16px・色は文字の黒、補足の灰、見出しのラベル色の3色。ボタンは幅いっぱい、高さ 48px 以上

- [ ] **Step 1: 失敗するテストを書く**

```js
function playUI(seed, pick) { const root = document.createElement("div"); root.style.width = "360px"; document.body.appendChild(root);
  const app = MD.app.mount(root, { seed, instant: true }); let k = 0;
  while (!app.state.done && k++ < 300) { const bs = [...root.querySelectorAll("button[data-id]:not(:disabled)")]; app.click(pick(bs, k).dataset.id); }
  return { app, root }; }
test("画面から30人生が最後まで遊べる", () => { for (let i = 0; i < 30; i++) { const { app, root } = playUI(i, (bs, k) => bs[k % bs.length]);
  ok(app.state.done, "seed " + i); ok(root.textContent.includes("もう一度")); root.remove(); } });
test("画面に禁止の言葉・undefined・NaN が出ない", () => { for (let i = 0; i < 10; i++) { const { root } = playUI(100 + i, bs => bs[0]);
  ok(!/オリンピ|Olympic|undefined|NaN/.test(root.textContent)); root.remove(); } });
test("2回押しても1回分しか進まない", () => { const root = document.createElement("div"); document.body.appendChild(root);
  const app = MD.app.mount(root, { seed: 7, instant: true }); const b = root.querySelector('button[data-id="live"]');
  b.click(); b.click(); eq(app.state.node, "child"); root.remove(); });
test("競技前に亡くなっても結果画面が出る", () => { for (let i = 0; i < 400; i++) { const { app, root } = playUI(2000 + i, bs => bs[0]);
  if (app.state.a.died && !app.state.a.sportKey) { ok(root.textContent.includes("競技なし")); root.remove(); return; } root.remove(); } });
test("幅360pxで文字がはみ出さない", () => { for (let i = 0; i < 10; i++) { const { root } = playUI(500 + i, bs => bs[bs.length - 1]);
  for (const el of root.querySelectorAll("*")) ok(el.scrollWidth <= el.clientWidth + 1 || getComputedStyle(el).overflowX !== "visible", el.className); root.remove(); } });
```
- [ ] **Step 2: 失敗を確認**
- [ ] **Step 3: 実装** — 試作版 `prototype/index.html` の画面の作り(header・show・段階演出・ヘルプの重ね表示)を、`MD.life` を動かす形に移す
- [ ] **Step 4: 合格を確認** — `tests/web/run.sh` で `FAIL 0`。あわせて `index.html` を file:// で開いて 1 人生を手で最後まで遊び、幅 360px の画面の写真を撮って目で見る(はみ出し・重なり)
- [ ] **Step 5: コミット** — `git commit -m "feat: 文字だけで1人生を遊べる画面"`

---

## 段階3で決めないこと

- 新聞風の紙面3種・アイコン・効果音(段階5)。結果画像と図鑑・共有(段階6)。合言葉の入り口(段階7)。
- 出来事 23 種と種目名の日本語化(段階4)。ここでは段階2で入れた6種のまま。
- 日本の選手の名前を姓・名の順やカタカナにするか(仕様 §14・§17-12。段階4で決める)。
