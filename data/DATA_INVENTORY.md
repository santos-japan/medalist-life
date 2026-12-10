# オリンピック データ収集メモ（2026-12-02 取得・検証済み）

保存先: ~/workspace/olympian-life-game/data/raw/

## 1. athlete_events_through_2026.csv ★メイン候補
- 出典: Rパッケージ olympicAthletes (moderndive) の data-raw。
  1896-2016 は rgriff23 Olympic_history（sports-reference 由来）、
  2018-2026 は Olympedia から取得した拡張分。ライセンス CC BY 4.0。
- 315,094 行 / 15列: ID, Name, Sex, Age, Height, Weight, Team, NOC, Games, Year, Season, City, Sport, Event, Medal
- 年範囲: 1896–2026 / 競技数: 69
- 身長カバー率 74.2% / 体重カバー率 72.4%（残りは欠損。初期大会ほど欠損が多い想定）
- メダル行数: Gold 14,772 / Silver 14,520 / Bronze 14,806（団体競技は選手全員に付く）

## 2. athlete_events_1896-2016.csv（原典・照合用）
- 出典: rgriff23/Olympic_history（Kaggle「120 years of Olympic history」と同一データ）
- 271,116 行 / 年範囲 1896–2016 / 競技数 66
- 身長 77.8% / 体重 76.8%
- メダル: Gold 13,372 / Silver 13,116 / Bronze 13,295

## 3. 補助ファイル
- edition_metadata.csv: 62大会分（1896–2026、中止大会含む）。参加者数、NOC数、メダル種目数、開催地など。
  → 時代の壁（中止・種目の増減）の実装に使える。
- medal_table_summary.csv: 大会×国別の金銀銅集計 1,929行。
  → 国×時代の強さの検証用。
- noc_regions.csv: NOCコード 230件 → 国・地域名の対応表。

## 4. height_men_birth_cohort_owid.csv / height_women_birth_cohort_owid.csv（2026-12-02 取得）
- 出典: NCD-RisC（eLife 2016、出生コホート別・18歳時平均身長）を Our World in Data 経由で取得。
- 各21,008行: 208の国・地域 × 出生年1896–1996、男女別。
- 検証: 1996年生まれ男性 オランダ182.5cm／東ティモール159.8cm、女性 ラトビア169.8cm／グアテマラ149.4cm（既知の公表値と一致）。
  日本: 男性 1896年生まれ156.2cm → 1996年生まれ170.8cm、女性 142.3cm → 158.3cm。
- 注意: 1997年以降の出生コホートはこの系列にない（近年の選手の生まれは最新コホート＋傾向で補う設計が必要）。
  NCD-RisC公式の Lancet 2020 ファイル（5–19歳、1985–2019）は別途取得候補。

## 5. worldbank_indicators_1960-2024.csv（2026-12-02 取得）
- 出典: World Bank API（キー不要）。全261の国・地域コード × 1960–2024。
- 103,810値、10指標:
  1人あたりGDP（14,577）、1人あたりGNI（13,013）、平均寿命（17,191）、医療支出%GDP（5,716）、
  貧困率$3/日（3,009）、児童低体重%（1,477、栄養の代理）、中等教育就学率（8,298）、
  失業率（7,981）、総人口（17,195）、農地%（15,353）。
- 外部要因（収入・栄養・教育＝トレーニング時間の代理など）の基礎データ。
- 注意: 1960年以前はこの系列にない（戦前・戦後直後の時代は欠損として扱う設計が必要）。

## 6. who_mean_bmi_by_country_year_sex.csv（2026-12-02 取得・検証済み）
- 出典: WHO Global Health Observatory API、指標 NCD_BMI_MEAN（平均BMI、年齢標準化）。
- 国別行 24,490（全体25,823行）: 195カ国 × 1975–2016年 × 男女別・両性。
  例: 日本 男性 1975年22.0 → 2016年23.6、女性 22.1 → 21.8。
- 平均体重の推定用（平均体重 ≒ BMI × 平均身長²）。身長が出生コホート別、BMIが測定年別なので、結合方法は要設計。
- 注意: 1975年より前のBMIはない。

## 次にやること
- 派生集計（未作成）: 種目×性別ごとのメダリスト身長・体重・年齢分布、ピーク年齢、
  国×種目のメダルシェア、同一選手の複数競技出場（転向ペア）、1大会の複数種目出場数。

## 7. 派生表（2026-12-03 作成・検証済み）
保存先: `data/derived/`（元データ `athlete_events_through_2026.csv` から集計）
- `medalist_body_by_sport_sex.csv`（122行＝69競技×男女）: メダリストの身長・体重・年齢の中央値／平均／四分位、BMI中央値、メダル行数とユニーク選手数。検証: メダル行数は金14,772／銀14,520／銅14,806で生データと一致。
- `peak_age_by_sport_sex.csv`（122行）: 金メダリストの年齢中央値・四分位と最頻5歳帯。例: 女子水泳・女子体操の金メダル年齢中央値は19歳、男子バスケのメダリスト身長中央値は198cm。
- `country_sport_medal_share_top5.csv`（311行）: 競技ごとのメダル上位5カ国とシェア。例: 水泳はUSA 34.8%、陸上はUSA 26.8%。
- `sport_switch_pairs_top50.csv`: 複数競技に出た選手は1,249人。多いペアは水泳×水球158人、クロカン×ノルディック複合129人、バイアスロン×クロカン98人。
- `multi_event_per_games_distribution.csv`: 1大会あたりの出場種目数分布。1種目が163,723人大会分で最多、8種目が1,360（体操・水泳の複数種目出場による）、最大15種目。
- 注意点: `Art Competitions`（1912–1948年の芸術競技）が競技として混ざっており、金メダル年齢中央値40歳と外れ値になる。ゲーム設計では除外の検討が必要。Skateboarding女子（n=9）やBreaking女子（n=3）など新種目はサンプルが小さく、中央値の信頼性が低い。

## 8. maddison_gdp_per_capita.csv（2026-12-03 取得・検証済み）★1960年以前のGDP補完
- 出典: Maddison Project Database 2023（Bolt and van Zanden、GGDC）を Our World in Data grapher 経由で取得。
  URL: https://ourworldindata.org/grapher/gdp-per-capita-maddison.csv
  ライセンス: MPD は CC BY 4.0（GGDC 公表）。単位は 2011年価格の国際ドル（World Bank 系列とは価格基準が違うため、接続時は重なる年で水準調整が必要＝仕様書の決定通り）。
- 21,586行 / 4列（Entity, Code, Year, GDP per capita）: 178の国・地域 × 西暦1–2022年（古代は極めて疎）。
- カバー密度: 1800年 21カ国、1850年 44、1900年 57、1913年 75、1950年 155、1959年 152。
  → 戦前は主要国中心で、全時代・全国カバーではない（欠けた国は地域値・近隣年で補う設計が必要）。
- 検証（MPD2023 公表値と整合）: 1900年 アメリカ 8,038／イギリス 7,594／日本 2,123／オランダ 5,306、世界平均 2,265。
  日本 1950年 3,062 → 1960年 6,354。

## 9. owid_life_expectancy_long.csv（2026-12-03 取得・検証済み）★長期の平均寿命
- 出典: Our World in Data の長期系列（Riley 2005、Zijdeman et al. 2015（Clio Infra）、Human Mortality Database 2025、UN WPP 2024 の統合・加工）。
  URL: https://ourworldindata.org/grapher/life-expectancy.csv ／ ライセンス: OWID は CC BY 4.0。
- 21,565行 / 4列（Entity, Code, Year, Life expectancy）: 265の国・地域 × 1543–2023年（初期は一部国のみ）。
- カバー密度: 1800年 3カ国、1850年 12、1900年 43、1950年 261。→ 1900年以前は先進国中心で疎。
- 検証: 日本 1950年 59.25歳（UN 推計と整合）／1900年 38.6／2023年 84.71。イギリス 1900年 45.62、スウェーデン 1900年 52.23、世界 1950年 46.39／2019年 72.61（いずれも既知の推計と整合）。

## 10. WPP2024_Life_Table_Abridged_Medium_1950-2023.csv.gz（2026-12-03 取得・検証済み）★年齢別死亡率の本命
- 出典: 国連 World Population Prospects 2024（UN DESA 人口部）、簡略生命表（Medium variant、推計区間 1950–2023）。
  URL: https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Life_Table_Abridged_Medium_1950-2023.csv.gz
  ライセンス: CC BY 3.0 IGO。登録不要で直接ダウンロード可能。ファイルは gzip のまま保存（144MB、展開せず利用時に読む想定）。
- 2,710,620行 / 29列: 地域・国 × 年 × 性別（Male/Female/Total）× 年齢階級（0、1-4、5-9、…、95-99、100+ の22階級）。
  国・地域（LocTypeName = Country/Area）は 237件。列には mx（死亡率）、qx（死亡確率）、lx、ex（平均余命）等、生命表の全要素を含む。
  → ゲームの死亡イベント確率は、この qx を年齢階級ごとに引くのが本命ルート。
- 検証: 日本 1950年 男性 出生時平均余命 57.57歳（日本の公式生命表 57.68 と近似）／女性 60.88、乳児 qx 男性 0.0594（1950年乳児死亡率 約60/1000 と整合）。
  日本 2023年 男性 81.69／女性 87.74。男性 qx: 20-24歳 1950年 0.0245 → 2023年 0.00236、60-64歳 1950年 0.150 → 2023年 0.0371（時代変化として妥当）。

## 11. 年齢別死亡の補助ファイル（2026-12-03 取得・検証済み）
- `owid_probability_of_dying_by_age.csv`: WHO Global Health Observatory（2026）を OWID 経由。
  4,224行: 192カ国 × 2000–2021年、年齢帯別（<1、1-4、5-9、…、80-84）の死亡確率 nqx（両性合計のみ）。
  検証: 日本 <1歳 2000年 0.00325（乳児死亡率 約3.2/1000 と一致）→ 2019年 0.00196。
  → WPP 生命表のクロスチェック用・近年の簡易参照用。
- `owid_child_mortality_long.csv`: Gapminder（2015）＋ UN IGME（2025）を OWID 経由。
  17,066行: 213の国・地域 × 1751–2024年、5歳未満死亡率（出生100あたり）。
  検証: 日本 1920年 27.0／1950年 9.15／2019年 0.25、スウェーデン 1800年 38.11、世界 1950年 24.7（既知の推計と整合）。
  → 1950年より前の「若年層の死亡の重さ」を国別に引ける唯一の長期系列（ただし 5歳未満のみ）。

## 12. 政治・制度年表（2026-12-10 収集・検証済み）
- `data/raw/political_institutional_timeline.csv`：51件。カテゴリ内訳：NOC変遷12／参加禁止・除外11／ボイコット9／国家育成6／プロ解禁6／大会中止3／資金制度2／その他2。confidence high48／medium3。
- 出典・未カバー領域は `data/sources/political_institutional_timeline_notes.md`。未カバー：ボイコット参加国の完全NOCリスト、国別メダル報奨金の制度史。

## 13. 技術革新年表（2026-12-10 収集・検証済み）
- `data/raw/technology_innovation_timeline.csv`：50件（1912–2024）。カテゴリ内訳：用具26／計測・判定11／トレーニング科学6／施設3／医療・回復3／情報・映像1。confidence high41／medium7／low2。
- 出典・資料が割れた箇所の採用判断・未カバー領域は `data/sources/technology_innovation_notes.md`。

## 14. 国×競技の得意説明と補正（2026-12-10 作成・検証済み）
- `data/derived/country_sport_affinity_explanations.csv`：311行（`country_sport_medal_share_top5.csv` の全組合せ）。理由カテゴリ、説明文、補正の方向・強さ、confidence（high72／medium133／low106）付き。
- カテゴリ定義・出典・注意は `data/sources/country_sport_affinity_notes.md`。
- 重要な限界：Sport単位の集計のため、ケニア／エチオピアの陸上長距離のような Event 単位の強さが埋もれる。再現には Event 単位の占有率表が別途必要。

## 15. スポーツ史年表（2026-12-10 収集・検証済み）
- `data/raw/sports_history_timeline.csv`：161行。カテゴリ内訳：五輪初実施69（全競技）／国際連盟設立38／世界選手権開始18／除外・廃止16／起源・成立8／復帰・再追加6／普及の転機4／ルール原型2。confidence high148／medium13。
- 性別差をなくす設計（2026-12-10 本人決定）のため、女子実施史は収録対象外（CSV内に「女子」の記載なしを検証済み）。
- 出典・作り方・未カバー領域は `data/sources/sports_history_timeline_notes.md`。

## 16. ゲームで読める形の出来事の表（2026-12-10 作成）
- `data/derived/history_events_game_ready.csv`：262行（政治51・技術50・スポーツ史161）。上の12〜15の年表3本を、同じ列にそろえ、ゲームの競技の key・国の記号（NOC）に結び、文を「世界大会」の書き方に直したもの。作り方は `python -m tools.prep.build_history_events`（99_apps/medalist-life で）。元の年表は変えていない。
- 競技の欄 `sport_keys`：ゲームの競技の key（複数は ;）。競技を問わないものは `ALL`（54行）。「男子」「女子」は消した。
- 国の欄 `nocs`：ゲームに在る国の記号だけ。ゲームに無い記号（`ALL`・`EUA`・`OAR`・`IOP`）は `nocs_special`、「他」「等」「か国」を含む行は `nocs_partial=1`（4行）。完全なリストではない。
- 文の欄 `title_game`・`text_game`：「五輪」「オリンピック」を「世界大会」に、「（開催都市名）＋大会」を「（年）の世界大会」に直した。直しきれず開催都市名などが残る12行は `needs_review=1`（ゲームの文に使う前に目で見て直す）。
- 本文 `text_game` は説明文だけ（画面に出す）。作る人向けの注意書きは `design_note` に分けた（画面に出さない）。開催都市名が残った12行は書き直し文を用意し（`OVERRIDES`）、いまは `needs_review=1` が0行。
- ゲームが読む形：同じ手順で `data/game/history.json`（262行）を作り、`python -m tools.prep.build_js` が `data/game/js/history.js` にする。画面の「時代の報せ」（`src/core/events.js`）がこれを読む。
- 使い方の注意：ゲームの文に使うときは、`title_game`・`text_game` を使い、`needs_review=1` の行は書き直す。信頼度 `confidence` が low の行は、補正を弱めるか使わない。

## 残るギャップ（2026-12-03 時点）
- **1950年より前の年齢別死亡率（成人含む）が国別に無い。** 本来の本命は Human Mortality Database（1751年スウェーデン〜、約40カ国）だが、
  ダウンロードには無料登録（アカウント作成）が必要なため、今回は登録せず見送り。Human Life-Table Database も同様の手続き系。
  当面の代替: 1950年以降は WPP 生命表 qx、1950年以前の若年層は上記 5歳未満死亡率＋長期平均寿命系列からの推定で設計する。
- Maddison の戦前カバーは主要国のみ（1900年 57カ国）。選手データにある全 NOC を戦前まで収入で引けるわけではない。
- 平均寿命の長期系列も 1900年時点で 43カ国と疎。戦前の「国×時代」の死亡・栄養まわりは、地域値や近隣国での代用が要る場面が出る。
