# スポーツ史年表 ノート（2026-12-10 作成）

成果物：`data/raw/sports_history_timeline.csv`（161行）
列：year, sport_ja, sport_en, category, title_ja, description_ja, game_relevance_ja, confidence, source_url

## 既存年表との切り分け
- 政治・制度年表（`political_institutional_timeline.csv`）、技術革新年表（`technology_innovation_timeline.csv`）とは別物として、「競技そのものの歴史」（初実施・廃止・復帰・連盟設立・起源・世界選手権・普及の転機）だけを扱った。
- 例外的に近代五種の起源（1912）は、同競技の「五輪初実施」行と同じ年だが、考案の経緯を扱う別カテゴリとして併記した。

## 収録対象外にしたもの（ユーザー決定）
- **性別差をなくす設計のため、女子実施史は収録対象外**とした。カテゴリ「女子初実施」は使わず、全69競技の女子初実施の行は入れていない。game_relevance_ja にも性別の選択可否には触れていない。普及の転機でも、女子種目の採用を主題にした項目（例：1984年の女子マラソン採用）は入れていない。

## 作り方
### A・B（91行、source_url = athlete_events_through_2026.csv、confidence=high）
機械的に生成し、sports-list.md と突き合わせて検証した。
- 五輪初実施（69行）：全69競技。sports-list.md の実施期間の開始年と、選手データの競技別最小年が全競技で一致することを確認（ラグビーの英語名表記差異を除く）。
- 五輪除外・廃止（16行）：sports-list.md で「廃止」「ネタ枠」に分類された15競技の最終実施年。加えて空手（sports-list では現行区分だが、選手データでは2020年のみで2024年は不実施のため1行追加）。
- 五輪復帰・再追加（6行）：選手データの実施年の長期空白から抽出し手で確認したもの。アーチェリー1972、テニス1988、カーリング1998、ゴルフ2016、スケルトン1948・2002。

### C（70行、42競技）
ウェブ検索で年を裏取りしたものだけを収録した。主な出典：
- 国際連盟設立年：Wikipedia「List of international sports federations」、冬季競技は「Association of International Olympic Winter Sports Federations」（FIG 1881、ISU 1892、FIFA 1904、FINA 1908、IAAF 1912、IJF 1951、FIS 1924、IBSF 1923、FIL 1957、WCF 1966、IBU 1993 など38行）。IJF は IJF 公式 History、ITU は World Triathlon 公式、IFSC は Gripped の競技史記事（confidence=medium）。
- 起源・成立：IFAB 公式（サッカー1863ルール原型）、IJF 公式（講道館1882）、Olympics.com（バスケットボール1891／バレーボール1895）、FIVB 公式（バレーボール1895）、UIPM 公式（近代五種）、Britannica（スノーボード1965／ブレイキン1973、後者は medium）、World Triathlon 公式（1974）、Olympics.com（スポーツクライミング1985 SportRoccia）。
- 世界選手権等の開始：World Athletics 公式（1983）、FIFA アーカイブ（1930 W杯）、IJF／大会ページ（柔道1956）、FIG・ISU・FIS の各選手権ページ（1903／1896／1931）。一覧表（List of world sports championships、world championships by sport）で確認したものは confidence=medium とした（18行）。
- 普及の転機・ルール原型：マラソン距離の原型1908（EBSCO Research Starters）、2016年IOC総会での東京大会追加競技承認（スケートボード／サーフィン／スポーツクライミング）と2020年IOC理事会でのブレイキン正式承認（Olympic programme 資料）。

## 件数内訳
- カテゴリ別：五輪初実施69／国際連盟設立38／世界選手権等の開始18／五輪除外・廃止16／競技の起源・成立8／五輪復帰・再追加6／普及・グローバル化の転機4／ルール・形式の原型成立2
- confidence：high 148／medium 13／low 0

## 未カバー領域（正直な記録）
- 世界選手権の開始年は主要18競技のみ。ローイング（1962）やフェンシング（1921）などは、今回の検索では出典の質が十分な裏取りに届かず未収録。
- 連盟設立は38行。野球・ソフトボール（WBSC）、空手（WKF）、サーフィン（ISA）、ブレイキン（WDSF）など新競技・ネタ枠競技の連盟は未収録。
- 起源が古代・中世に遡る競技（アーチェリー、レスリング、馬術、セーリング等）は「成立年」を特定できないため起源行を入れていない（五輪初実施と連盟設立のみ）。
- スケートボードの起源（1950年代カリフォルニア）は年を特定できる裏取りができず未収録。サーフィンの近代化（20世紀初頭のハワイ）も同様。
- 大会ごとの実施・不実施の完全な系列は本年表ではなく選手データ側（大会別実施競技リスト）で扱う前提。本年表の復帰行は長期空白のみを拾ったもので、戦争等による数大会の欠落は含めていない。
- 野球・ソフトボールは選手データ上2020年が最後だが、sports-list.md の区分（現行）に従い除外行は入れていない。
