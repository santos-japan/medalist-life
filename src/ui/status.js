// 自分の状態の表示(仕様 §7.4)。上限 C・重み・成長の型は見せない。
(function (MD) {
  const TIER_WORD = { S: "自国は世界最強クラス", A: "自国は強豪国", B: "自国は中堅国", C: "自国はたまにメダルが出る国", D: "" };
  const COND_WORD = { 2: "とても良い", 1: "良い", 0: "ふつう", "-1": "悪い", "-2": "とても悪い" };

  // 自己管理 Lv が 2 未満なら、実際の値から ±5 の中にある 5 刻みの数を1つ選んだ概数(§7.4)
  function fatigueText(a, rng) {
    const f = Math.round(a.fatigue);
    if (MD.growth.lv(a, "自己管理") >= 2) return String(f);
    const cand = [];
    for (let v = Math.ceil((f - 5) / 5) * 5; v <= f + 5; v += 5) if (v >= 0 && v <= 100) cand.push(v);
    return "およそ " + rng.pick(cand);
  }

  function view(state, rng) {
    const a = state.a, g = MD.growth;
    const params = MD.PARAMS.map((name, i) => ({
      name,
      value: g.display(a.params[i].r),
      // 伸びが上限(0.995)に届いた能力は、数値の代わりに「限界」(2026-12-09 サトシさん OK)
      shown: a.params[i].r >= 0.995 ? "限界" : String(g.display(a.params[i].r)),
      rank: a.kindKey ? g.rank(a, i) : null,
      word: g.growthWord(a.params[i].r),
    }));
    const tags = Object.entries(a.tags)
      .filter(([, v]) => v >= 0.5)
      .sort((x, y) => y[1] - x[1])
      // Lv は 1〜5 の整数で見せる(中の値は小数のまま計算に使う。2026-12-09 サトシさん指示)
      .map(([name, v]) => ({ name, lv: Math.min(5, Math.max(1, Math.round(v))) }));
    return {
      body: "身長 " + g.height(a).toFixed(1) + "cm・体重 " + g.weight(a) + "kg",
      params, tags,
      fatigue: fatigueText(a, rng),
      cond: COND_WORD[Math.max(-2, Math.min(2, Math.round(a.cond)))],
      funds: String(Math.round(a.funds)),
      // 自国の強さは、その時点で分かっている実績(2026-12-10)
      country: a.sportKey ? TIER_WORD[MD.data.knownTier(a.sportKey, a.countryKey, a.year) || "D"] : "",
      // 画面でアイコンの札にするための値(2026-12-09 サトシさんの依頼)
      height: g.height(a).toFixed(1), weight: g.weight(a),
      // 見つかった素質だけを見せる(見つかっていないものは本人にも分からない)
      talents: MD.talent ? MD.talent.found(a).map(t => ({ name: MD.talent.BY[t.key].name, p: MD.talent.BY[t.key].p })) : [],
      condN: Math.max(-2, Math.min(2, Math.round(a.cond))),
      // スペシャルスキルとプロ・アマ(2026-12-10)
      specials: (a.specials || []).map(k => MD.special.BY[k]),
      pro: a.sportKey && a.age >= MD.tuning.PRO.age ? (a.pro ? "プロの選手" : "アマチュアの選手") : "",
      tier: a.sportKey && TIER_WORD[MD.data.knownTier(a.sportKey, a.countryKey, a.year) || "D"] ? MD.data.knownTier(a.sportKey, a.countryKey, a.year) : null,
    };
  }

  MD.status = { view };
})(window.MD);
