// 関門とメダル判定(仕様 §9.1・§10.2・§10.3・§10.5)。
(function (MD) {
  const Q = 62;
  const R_BONUS = { S: 18, A: 12, B: 7, C: 3, D: 0 };
  const TEAM_COUNTRY = { S: 88, A: 82, B: 76, C: 70, D: 62 };
  const sig = x => 1 / (1 + Math.exp(-x));

  function heldFor(a, edition) {
    const ev = MD_DATA.editions.events, kinds = MD_DATA.sports.eventKinds;
    return edition.events.some(id => ev[id].sport === a.sportKey && (!a.kindKey || kinds[id] === a.kindKey));
  }

  // 判定の順: cancelled → boycott → notHeld → noWomen → tooYoung → belowQ → belowR
  function gates(a, edition) {
    // 国の強さは、その大会の年の前後で数えた値(2026-12-10)
    const tier = MD.data.tier(a.sportKey, a.countryKey, edition.year);
    const R = Q + R_BONUS[tier];
    const res = (reason, S) => ({ ok: !reason, reason: reason || null, S: S === undefined ? null : S, Q, R });
    if (edition.cancelled) return res("cancelled");
    if (!MD.data.participates(a.countryKey, edition)) return res("boycott");
    // アマチュア規定の時代(1987年まで)は、プロは出られない(2026-12-10)
    if (a.pro && MD.era.amateur(edition.year)) return res("pro");
    if (!heldFor(a, edition)) return res("notHeld");
    // 性別による出場の差はなし(2026-12-09 サトシさん)。種目は MD.life.eventsFor が、無ければもう一方の性別の種目で代用する
    if (a.age < 14) return res("tooYoung");
    const S = MD.score.total(a);
    if (S < Q) return res("belowQ", S);
    if (S < R) return res("belowR", S);
    return res(null, S);
  }

  // 金のライン = M + GOLD_GAP、ばらつき S_SCALE(決定値 6・4。tuning で変えられる)
  function medalProbs(S, M) {
    const sc = MD.tuning.S_SCALE, gap = MD.tuning.GOLD_GAP;
    const medal = sig((S - M) / sc), gold = sig((S - M - gap) / sc);
    const rest = Math.max(0, medal - gold);
    return { medal, gold, silver: rest * 0.45, bronze: rest * 0.55 };
  }

  // year を渡すと、出場国の少ない時代ほどラインを下げる(時代による難しさ、2026-12-10)
  function borderFor(sportKey, team, year) {
    const T = MD.tuning, v = T.M[team ? sportKey + "/team" : sportKey];
    return (v != null ? v : team ? T.M_TEAM : T.M_DEFAULT) + MD.data.fieldShift(sportKey, year);
  }

  const teamScore = (a, S) => 0.35 * S + 0.65 * TEAM_COUNTRY[MD.data.tier(a.sportKey, a.countryKey, a.year)];

  // team を省くと、区分がいつも団体の競技かどうかで決める
  // 決勝の結果。メダルと同じ乱数で、決勝まで進んだかも決める(決勝のラインはメダルのラインより FINAL_GAP 低い)
  function finalResult(a, rng, eventIndex = 0, team) {
    if (team === undefined) team = MD.defs.kind(a.kindKey).team === true;
    let S = MD.score.total(a, { eventIndex });
    if (team) S = teamScore(a, S);
    const M = borderFor(a.sportKey, team, a.year), p = medalProbs(S, M);
    const u = rng.next();
    const color = u < p.gold ? "g" : u < p.gold + p.silver ? "s" : u < p.medal ? "b" : null;
    const reach = 1 / (1 + Math.exp(-(S - M + MD.tuning.FINAL_GAP) / MD.tuning.S_SCALE));
    return { color, finalist: !!color || u < reach };
  }
  function final(a, rng, eventIndex, team) { return finalResult(a, rng, eventIndex, team).color; }

  // 目標との距離の目盛り(2026-12-09 サトシさんOK)。今の力 S と、出場資格・代表・決勝・メダル・金のライン。
  // 団体の区分は、大会の判定と同じく国の強さを混ぜた値で比べる
  function lines(a) {
    const tier = MD.data.tier(a.sportKey, a.countryKey, a.year), team = MD.defs.kind(a.kindKey).team === true;
    let S = MD.score.total(a);
    if (team) S = teamScore(a, S);
    const M = borderFor(a.sportKey, team, a.year), T = MD.tuning;
    return { S, Q, R: Q + R_BONUS[tier], F: M - T.FINAL_GAP, M, G: M + T.GOLD_GAP };
  }
  // 今の力でのメダルと金の見込み。出られなかった大会の「もし出ていたら」に使う(2026-12-11)
  function chance(a) {
    const team = MD.defs.kind(a.kindKey).team === true;
    let S = MD.score.total(a);
    if (team) S = teamScore(a, S);
    return medalProbs(S, borderFor(a.sportKey, team, a.year));
  }
  MD.judge = { lines, Q, gates, medalProbs, borderFor, teamScore, final, finalResult, chance };
})(window.MD);
