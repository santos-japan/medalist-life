"""国×競技の強さを、大会の年ごとに → data/game/country_strength_era.json(2026-12-10 サトシさん「国の強さを時代によって変更して」)

競技ごとに、その競技が行われた大会の年 y の並びを持つ。
- t(本当の強さ。判定に使う): y の前後 8 年の大会で数えたメダル行の割合。
  その国がその競技に選手を出した大会だけで割る(ボイコットの年を弱さと数えない)。
  小さな競技のぶれを抑えるため、全時代の割合へ少し寄せる(大会 0.3 回分の重み)。
  その国が初めて出る前と、その記号で最後に出た後は 0。出ていない年は、12 年以内の短い空き(ボイコットなど)なら前の値をそのまま使い、長い空きは 0。
- p(その時点で分かる実績。画面のヒントに使う): y と、その前 11 年までの大会だけで数えた割合(未来を含めない)。
  一度も出ていなければ載せない(= 実績なし)。
- f(出場国の数): その大会で、その競技に選手を出した国(NOC)の数。時代による難しさに使う。
数え方は country_strength.json と同じく、メダルの行(団体は選手全員の行)。割合は千分率の整数で持つ。
"""
from collections import Counter, defaultdict

from tools.prep import common

OUT = common.GAME / "country_strength_era.json"
HALF = 8      # 本当の強さの窓(前後の年)
PAST = 11     # 分かる実績の窓(さかのぼる年)
PRIOR = 0.3   # 全時代の割合へ寄せる重み(大会何回分か)


def build():
    medals = defaultdict(Counter)   # (sport, year) -> NOC -> メダル行
    entered = defaultdict(set)      # (sport, year) -> 選手を出した NOC
    years = defaultdict(set)
    for r in common.load_athletes():
        if not r["NOC"]:
            continue
        k = (r["Sport"], int(r["Year"]))
        entered[k].add(r["NOC"])
        years[r["Sport"]].add(k[1])
        if r["Medal"]:
            medals[k][r["NOC"]] += 1
    out = {}
    for sport in sorted(years):
        ys = sorted(years[sport])
        tot = {y: sum(medals[(sport, y)].values()) for y in ys}
        all_tot = sum(tot.values())
        if not all_tot:
            continue
        per_ed = all_tot / len(ys)
        nocs = sorted({n for y in ys for n in medals[(sport, y)]})
        t, p = {}, {}
        for noc in nocs:
            all_share = sum(medals[(sport, y)][noc] for y in ys) / all_tot
            tv, pv, last, seen = [], [], 0.0, False
            end = max(y for y in ys if noc in entered[(sport, y)])   # この記号で最後に出た年(ソ連→ロシアのように記号が変わる)
            for y in ys:
                if noc in entered[(sport, y)]:
                    seen = True
                win = [z for z in ys if abs(z - y) <= HALF and noc in entered[(sport, z)]]
                m = sum(medals[(sport, z)][noc] for z in win)
                T = sum(tot[z] for z in win)
                ins = [z for z in ys if noc in entered[(sport, z)]]
                prev = max([z for z in ins if z < y], default=None)
                gap = noc not in entered[(sport, y)] and not (prev is not None and y - prev <= 12 and y < end)
                if not seen or y > end or gap:
                    v = 0.0
                elif T:
                    v = (m + PRIOR * per_ed * all_share) / (T + PRIOR * per_ed)
                else:
                    v = last
                last = v
                tv.append(round(v * 1000))
                pw = [z for z in ys if y - PAST <= z <= y and noc in entered[(sport, z)]]
                PT = sum(tot[z] for z in pw)
                pv.append(round(1000 * sum(medals[(sport, z)][noc] for z in pw) / PT) if PT else -1)
            t[noc] = tv
            p[noc] = pv
        out[sport] = {"y": ys, "f": [len(entered[(sport, y)]) for y in ys], "t": t, "p": p}
    return out


def main():
    return common.write_json(OUT, build())


if __name__ == "__main__":
    print(main())
