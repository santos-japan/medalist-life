"""images/share/*.jpg を、シェアの画像に使う写真として data/game/js/sharePhotos.js に書く。

写真は data: の文字(base64)にして埋め込む。こうすると file:// で開いても
canvas が「よその画像」扱いにならず、画像を保存・シェアできる(2026-12-11)。
写真は Cloudflare Workers AI の FLUX.2 [klein] 4B で作り(商用利用可)、680x630 に切り出したもの。
  g=金(スタジアムの階段で金メダルを握る年配の選手) s=銀(ベンチの銀メダルと靴)
  b=銅(銅メダルを持つ手) none=メダルなし(朝の走路の靴) never=大会に届かず(ベンチの靴とタオル)
実行: python -m tools.prep.build_share_photos（99_apps/medalist-life で）
"""
import base64
import json
from pathlib import Path

from tools.prep.common import GAME

SRC = Path(__file__).resolve().parents[2] / "images" / "share"
KEYS = ["g", "s", "b", "none", "never"]


def main():
    photos = {k: "data:image/jpeg;base64," + base64.b64encode((SRC / f"{k}.jpg").read_bytes()).decode("ascii") for k in KEYS}
    out = GAME / "js" / "sharePhotos.js"
    out.write_text("window.MD_DATA=window.MD_DATA||{};window.MD_DATA.sharePhotos=" + json.dumps(photos, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
