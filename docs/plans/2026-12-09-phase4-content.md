# 段階4 中身を厚くする(出来事23種・時代の条件・種目名) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 出来事を仕様 §11 の23種にし、国と時代で起きることが変わるようにする。種目名を日本語にし、その時代に無い国に生まれないようにする。

**Architecture:** 出来事は `src/core/events.js` の表(条件・重み・選択肢・効果)に集め、`life.js` は節目ごとに「この節目で出来事を引くか」だけを決める。時代と国の条件は `src/core/era.js` に集める。種目名の日本語は前処理で作り、`MD_DATA.eventJa` から読む。文は段階3と同じく `src/ui/text.js`。

**Tech Stack:** 段階2・3と同じ。

**Spec:** [[handover-spec-v1]](§11 出来事、§9 関門、§14 名前、§17-7・§17-12)、調べ物 [[2026-12-09_世界大会の時代の条件]]、段階3の [[2026-12-06-phase3-skeleton]]

## Global Constraints

- 枝は `phase3-skeleton` から `phase4-content` を切る。push はしない。
- 画面の文字に「オリンピック」「オリンピアン」「Olympic」を出さない。開催都市名も出さない。
- 出来事は大きな節目だけ。1人生の目安は 5〜9 回(仕様 §11 の下案)。人気は見せない(内部の値だけ)。
- 記事風の出来事は見出し + 3〜4 文。普通の出来事は「あなた」の文。
- 数字の仮の値は `MD.tuning.EVENTS` に集め、報告で一覧にする。

## Review Focus

1. 出来事が 1 人生で 10 回を超えたり、0 回が続いたりしないこと → Task 3 のテスト(1,000 人生の平均 5〜9、最大 12 以下)。
2. 条件の時代の外で出来事が出ないこと(例: 1967 年以前にドーピング検査の記事、1988 年以降にアマチュア規定) → Task 2・3 のテスト。
3. 種目名の日本語に英字が残らないこと(m・km・kg と人名を除く) → Task 1 のテスト。
4. 生まれた国が、その人の現役の時期に一度も大会に参加していない人生が出ないこと → Task 4 のテスト。
5. 出来事を足しても、節目の数が平均 26〜32・最大 34 に収まること → Task 6 の測り直し。

---

### Task 1: 種目名の日本語(前処理)

**Files:** Create `tools/prep/event_words_ja.csv`(英語の語句,日本語)、`tools/prep/build_event_ja.py`、`tests/prep/test_event_ja.py`。Modify `build_all.py`・`build_js.py`(`eventJa`)。

- 組み立て: 先頭の競技名(例 "Swimming"、"Cross Country Skiing")を外す → 性別("Men's"・"Women's"・"Mixed"・"Men"・"Women")を「男子・女子・混合」にして前に置く → 「数 + metres/kilometres/kilograms」を「100m・10km・60kg」に、"4 x 100 metres" を「4×100m」にする → 残りの語句は表で置き換える(長い語句から先に)。
- 出力: `data/game/event_ja.json` = `{ 種目の id: "男子100m自由形" }`。画面では「競泳 男子100m自由形」のように競技名と並べる。
- テスト: 1,270 種目すべてに日本語があり、m・km・kg 以外の英字が残らない。「Swimming Men's 100 metres Freestyle」が「男子100m自由形」になる。

### Task 2: 時代と国の条件(era.js)

**Files:** Create `src/core/era.js`、`tests/web/era.test.js`。

- `MD.era.amateur(year)`: 1987 年以前なら true(1988 年の大会からプロが出られるようになったため。採決の年は資料で 1986・1987 に分かれるが、大会の年で区切る)。
- `MD.era.testing(year)`: 0(1967 年以前、検査なし)・1(1968〜1999 年)・2(2000 年以降、血液検査と大会の外の検査)。ドーピングの発覚の確率は 0・0.18(段階2の値)・0.35(仮)。
- `MD.era.stateDoping(countryKey, year)`: ドイツ 1974〜1989 年(東ドイツの国の計画。東西をまとめているための近似)なら true。誘いの重みを 3 倍にする(仮)。
- `MD.era.statePrograms(countryKey, year)`: 「支援制度に選ばれる」が出やすい国と時代。ソ連 1952〜1991 年、ドイツ 1949〜1990 年、そのほかは豊かな国(GDP が上位)で 1970 年以降(仮の決め方。報告で確認する)。
- `MD.era.inWar(year)`: 1914〜1918・1939〜1945(段階2と同じ)。

### Task 3: 出来事の表(events.js)と、節目での引き方

**Files:** Create `src/core/events.js`、`tests/web/events.test.js`。Modify `src/core/life.js`(`pickEvent`・`doEvent` を表に置き換える)、`src/sim/policies.js`。

- 表の1行: `{ key, at: ["child","train","games","decide","retire"], cond(s) -> bool, w(s) -> number, choices: [{ id, label, note }], apply(s, id) }`。結果だけの出来事は選択肢1つ(「先へ進む」)。
- 出す節目: 幼少期・成長期(家族、急成長)、育成と練習(多く)、大会のあと(一躍時の人・スポンサー・バッシング)、引退(引退後の引き合い。結果だけで、引退の記事に反映)。
- 回数: 節目ごとの確率は `MD.tuning.EVENTS.p`(仮 0.3)。1 人生 10 回まで。目標の平均 5〜9 回に合わせて p を決める。
- 23 種の効果は、仕様 §11 の効果の向きに合わせ、大きさは段階2の6種と同じくらいにする(資金 ±10〜40、成長の効率 ×0.9〜1.15、調子 ±1 など)。一覧は報告で示す。
- テスト: 23 種すべてが 1,000 人生のどこかで出る/1 人生の平均 5〜9 回・最大 12 以下/条件の時代の外で出ない/選択肢の id がすべて効果を持つ。

### Task 4: その時代に無い国に生まれない

**Files:** Modify `src/core/life.js`(`newLifeAthlete`)、`tests/web/life.test.js`。

- 生まれる国の候補を「生まれ年 + 14〜40 歳のあいだに、その国が一度でも大会に参加している国」に絞る(仕様 §17-12「消滅国の扱い」の案。報告で確認する)。国の候補は今までどおり均等。
- テスト: 1,000 人生で、生まれた国が現役の時期(14〜40 歳)に一度も参加していない人生が 0。

### Task 5: 文章(text.js)

**Files:** Modify `src/ui/text.js`、`tests/web/ui.test.js`。

- 23 種の文。記事風(一躍時の人・国の体制変化・バッシング・ドーピングの発覚・引退後の引き合い)は見出し + 3〜4 文、ほかは「あなた」の文 2〜3 文。
- 大会の記事の種目名を `MD_DATA.eventJa` で日本語にする。
- テスト: 段階3の文のテスト(禁止の言葉・感嘆符・undefined)を 23 種すべてに広げる。

### Task 6: 難しさの測り直しと、文の長さの見直し

- `tests/web/calibration.html` で測り直し、目標(上手 45〜55%、金 25% 以下、2個以上 30% 以下、適当 15% 以下)に入れる。節目の平均と最大も確かめる。
- `tools/measure_text.html` で文の長さを測り直し、`docs/2026-12-06-phase3-text-lengths.md` に追記する。

## 段階4で決めないこと

- 名前の表示: ローマ字の「名 姓」のまま、記事の見出しは姓だけで書く(段階3と同じ)。カタカナにはしない(仕様 §17-12 の案。報告で確認する)。
- 見た目(段階5)、結果画像・図鑑(段階6)。

## 進み具合(2026-12-09)

- 作業1〜6 すべて完了(記録 0831e04・e24f494・37a8d97・4f0af10・68ccf48 と、作業6の記録)。
- 仮の値: 出来事を出す確率(幼少期 0.5・育成 0.65・大会のあと 0.7・引退 0.9)、1人生の上限 10 回、節目 26 を超えたら出さない。決勝のラインは全部 −2。どれも遊んでから直す。
