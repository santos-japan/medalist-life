"""data/game/*.json と同じ中身の .js を data/game/js/ に書く。

ブラウザで file:// のダブルクリックでも読めるように、JSON を
window.MD_DATA に入れる普通のスクリプトとして書き出す。
実行: python -m tools.prep.build_js（99_apps/medalist-life で）
"""
import json

from tools.prep.common import GAME

CORE = {"editions": "editions.json", "sports": "sports.json",
        "strength": "country_strength.json", "env": "country_env.json",
        "countriesJa": "countries_ja.json", "eventJa": "event_ja.json",
        "climate": "climate.json", "sportAges": "sport_ages.json", "history": "history.json"}
HEAD = "window.MD_DATA=window.MD_DATA||{};"


def _dump(path):
    return json.dumps(json.loads(path.read_text(encoding="utf-8")),
                      ensure_ascii=False, separators=(",", ":"))


def main():
    out = GAME / "js"
    (out / "names").mkdir(parents=True, exist_ok=True)
    total = 0
    for key, fn in CORE.items():
        text = f"{HEAD}MD_DATA.{key}={_dump(GAME / fn)};\n"
        if key == "strength":   # 時代ごとの強さも同じファイルに入れる(読み込むページを増やさないため。2026-12-10)
            text += f"MD_DATA.strengthEra={_dump(GAME / 'country_strength_era.json')};\n"
        (out / f"{key}.js").write_text(text, encoding="utf-8")
        total += len(text.encode("utf-8"))
    for p in sorted((GAME / "names").glob("*.json")):
        text = (f'{HEAD}MD_DATA.names=MD_DATA.names||{{}};'
                f'MD_DATA.names["{p.stem}"]={_dump(p)};\n')
        (out / "names" / f"{p.stem}.js").write_text(text, encoding="utf-8")
        total += len(text.encode("utf-8"))
    return total


if __name__ == "__main__":
    print(main())
