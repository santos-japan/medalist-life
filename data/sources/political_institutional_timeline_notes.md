# 政治・制度年表 調査ノート

対象ファイル: `data/raw/political_institutional_timeline.csv`（51件、2026-12-10 作成）
ゲーム: 『メダリストの一生』（対象1896–2026、夏季・冬季）

## 調査範囲と方法

- 仕様書 v0.1 の決定事項（自国がボイコットした大会には出場できない／大会中止・ボイコット・アマチュア規定は史実通り効かせる／戦争時代の死亡リスク上昇）を前提に、「ゲームの判定に効く政治・制度イベント」を優先して収録した。
- 年号はすべてウェブ検索で裏取りした。原則として検索結果で2件以上のソースが一致する年を採用し、1件のみ・資料差があるものは `confidence` を medium に下げ、description にその旨を書いた。
- 収録51件の内訳: 国の成立・消滅・NOC変遷 12件／参加禁止・除外 11件／ボイコット・不参加 9件／国家育成制度 6件／アマチュア・プロ解禁 6件／大会中止・戦争 3件／資金制度 2件／その他制度 2件。confidence は high 48件・medium 3件・low 0件。

## 出典一覧（主なもの）

- 中止大会（1916／1940／1944）: The Mainichi “A look back at Olympics that never were”、Wikipedia “Olympic Games”
- 戦後の不招待（1920／1924／1948）: Al Jazeera “Which countries have been banned from participating in the Olympics?”
- 1956年ボイコット: Wikipedia “1956 Summer Olympics”、Olympedia 1956大会ページ
- 1976年ボイコット: Wikipedia “1976 Summer Olympics”
- 1980／1984年ボイコット: History.com “6 Times the Olympics Were Boycotted”
- 1988年・ローデシア: Wikipedia “List of Olympic Games boycotts”
- 南アフリカ: Wikipedia “Apartheid-era South Africa and the Olympics”
- ドイツ合同・分離・統一: Wikipedia “Germany at the Olympics”“United Team of Germany”
- ソ連初参加・国家体制・EUN: Wikipedia “Soviet Union at the Olympics”
- ユーゴスラビア制裁・チェコスロバキア分離後のNOC承認: Olympic History timeline 1990–1999（olympic-history.wikidot.com）
- 中国の離脱・名古屋決議: Wikipedia “China at the Olympics”、Taipei Times（名古屋決議・ローザンヌ協定の経緯）、中国オリンピック委員会公式サイト
- アフガニスタン: Wikipedia “Afghanistan at the Olympics”、Olympedia AFGページ
- 東ドイツの国家ドーピング: New Zealand Medical Journal “Drug misuse in sport: a historical perspective”（国家計画14.25）
- プロ解禁: Wikipedia “Tennis at the Summer Olympics”“Football at the Summer Olympics”“Amateur boxing”、Sport on Earth（FIBA 1989年決定）、Olympic.ca（NHL参加FAQ）
- 国家育成・資金: Australian Sports Commission公式（AIS 40周年）、UK Sport公式（宝くじ資金25周年）、Congress.gov（Amateur Sports Act of 1978）、香港立法会調査資料（JOC 1989年独立）、Aspen Institute 世界スポーツ制度報告（スポーツ庁2015年）、スポーツ庁公式（totoの経緯）
- ロシア制裁（OAR／ROC／AIN）: Sports Shorts / sports.legal “Paris Olympics & Paralympics – Pre-Games Spotlight”（年表形式で 2016 Rio の一部除外→2017年資格停止→CAS裁定→2023年ROC資格停止→AIN を確認）
- 難民選手団: Olympics.com（IOC公式ニュース）
- 東京2020延期: Britannica “Tokyo 2020 Olympic Games”

## ゲームへの使い方の注意

- **ボイコット／除外は「大会単位」で効かせるのが基本。** 仕様書の決定通り、該当国生まれはその大会に出場できない（個人の例外なし）。逆に強豪国が抜けた大会（1980年・1984年）は、参加国側のメダル確率が上がる大会として `medal_table_summary.csv` や選手データ側の実績と合わせて扱うと史実に近くなる。本表の game_effect はあくまで分類であり、数値の大きさは未設定。
- **中立名義（EUN／IOP／OAR／ROC／AIN／ROT）は「国が消えた」わけではない。** 選手データ（`athlete_events_through_2026.csv`）にも別コードで記録されているので、NOCコードの対応を崩さないこと。特に EUN は1992年のみ、ROC は 2020–2022 のロシア、AIN は 2024年以降のロシア・ベラルーシ個人資格。
- **国家育成・資金制度は「転機の年」であって即効の数値ではない。** AIS（1981年）やUK宝くじ資金（1997年）の効果は数年かけて現れた。実装時は年単位の段差ではなく、数大会かけて補正が立ち上がる形が史実に近い。
- **アマチュア規定は競技ごとに解禁年が違う。** 全体方針は1988年だが、バスケットボールは1989年FIBA決定→1992年実施、アイスホッケーNHLは1998年、ボクシングは2016年でも実質アマチュア中心、男子サッカーは逆に1992年からU-23制限が入った。競技横断で一律に扱わないこと。
- **東京2020の年号のずれ**: 選手データ上は2020年大会だが実開催は2021年。年齢・ピーク計算で1年のずれが出る。
- **ドーピング関連（東ドイツ国家計画14.25、ロシア国家ぐるみ）** は仕様書のドーピング選択肢の「時代・国による誘いの強さと検査の厳しさ」の係数素材として使う想定。史実の記述であり、特定国の現在の選手への評価ではない点に注意して文章化すること。

## 網羅できていない部分（正直に）

- **ボイコット国の完全リスト**: 1980年（65か国）と1976年（29か国）は代表例のみで、全NOCの確定リストは未収録。実装で「出場不可」を厳密に判定するには、選手データ側の大会別参加NOCリストと突き合わせるのが確実（本表は理由と大枠の把握用）。
- **メダル報奨金**: 国ごとの報奨金額の制度史（金額・開始年）は未調査。シンガポール等の高額報奨金は有名だが、国・年を網羅する信頼できる一覧が得られなかったため入れていない。
- **中国の国家育成体制（挙国体制）**: 制度としての転機年を特定できる一次寄りの出典が今回の調査では固められず、未収録。中国は「1984年本格復帰」までで止めている。
- **その他のNOC資格停止**: インド（2012–2014年、旗なし参加）、クウェート（2015–2019年、2016年は個人参加）、北朝鮮の2020大会不参加による2022年冬季の資格停止などは、ゲームへの影響が小さいと判断して今回は見送った。
- **セルビア・モンテネグロの分離（2006年）や南スーダン独立（2011年承認・2016年初参加）など、2000年代以降の小規模なNOC変遷** は未収録。選手データ側にはコードとして存在する。
- **冬季だけの細かな参加可否**（例: 1948年冬季の個別事情、各大会の馬術など分離開催時の扱い）は追っていない。
- **各国のスポーツ予算・報奨金の金額系列** は本表の範囲外（資金制度は転機のみ）。
- 東ドイツ国家計画14.25の「公式化の年」は資料により1974年頃〜1970年代半ばと幅があるため、年表では育成体制全体の期間（1968–1989年）で登録し confidence=medium とした。
