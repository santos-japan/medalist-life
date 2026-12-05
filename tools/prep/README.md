# 前処理（data/game の作り方）

元データ（`data/raw/`・`data/derived/`）から、ゲームが読む軽い JSON（`data/game/`）を作ります。

## 作り直し方

`99_apps/medalist-life` のフォルダで、次を実行します。

```
python -m tools.prep.build_all
python -m unittest discover -s tests -t .
```

結果の大きさと抜けは `data/game/_report.txt` に書かれます。

## 手で決める表

- `noc_iso_overrides.csv`：国名だけでは対応しない国コード（消滅国・特殊な選手団など）
- `sports_ja.csv`：競技の日本語名と、タグ重視の群（A・B・C）
- `event_kind_rules.csv`：種目名から区分（陸上・短距離など）を決める決まり。上から順に、最初に合った行を使います
- `name_clusters.csv`：名前を借りるときの文化圏
- `name_exclude_nocs.csv`：名前の材料から外す国（文字が欠けているもの）

## 元データの出典とライセンス

- 選手データ：R パッケージ olympicAthletes（moderndive）。1896–2016 は rgriff23 の Olympic_history（sports-reference 由来）、2018–2026 は Olympedia 由来。CC BY 4.0
- 平均身長：NCD-RisC（Our World in Data 経由）。CC BY 4.0
- 一人あたり GDP：Maddison Project Database 2023（Our World in Data 経由）。CC BY 4.0
- 平均寿命・5歳未満死亡率：Our World in Data。CC BY 4.0
- 平均 BMI：WHO Global Health Observatory

詳しくは `data/DATA_INVENTORY.md` を見てください。

## 元データの注意点

- 2018年以降の一部の行は国コードが空です。同じ選手の別の行から補える分だけ補います（`common.load_athletes`）。
- アルファベット以外の文字が抜けている名前があります（例：Özlem → zlem）。頭の文字が欠けたものは使いません。
- 2018年以降のリレーの種目名に、文字化け（`4 �~ 100`）があります。
