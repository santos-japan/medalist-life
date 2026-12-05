// 関門とメダル判定(仕様 §9.1・§10.2・§10.3・§10.5)。
(function (MD) {
  const Q = 62, S_SCALE = 4, GOLD_GAP = 6;
  const R_BONUS = { S: 18, A: 12, B: 7, C: 3, D: 0 };
  const TEAM_COUNTRY = { S: 88, A: 82, B: 76, C: 70, D: 62 };
  const sig = x => 1 / (1 + Math.exp(-x));

  function heldFor(a, edition) {
    const ev = MD_DATA.editions.events, kinds = MD_DATA.sports.eventKinds;
    return edition.events.some(id => ev[id].sport === a.sportKey && (!a.kindKey || kinds[id] === a.kindKey));
  }

  // 判定の順: cancelled → boycott → notHeld → noWomen → tooYoung → belowQ → belowR
  function gates(a, edition) {
    const tier = MD.data.tier(a.sportKey, a.countryKey);
    const R = Q + R_BONUS[tier];
    const res = (reason, S) => ({ ok: !reason, reason: reason || null, S: S === undefined ? null : S, Q, R });
    if (edition.cancelled) return res("cancelled");
    if (!MD.data.participates(a.countryKey, edition)) return res("boycott");
    if (!heldFor(a, edition)) return res("notHeld");
    if (a.sex !== "M") {
      const wf = MD.data.womenFrom(a.sportKey);
      if (wf == null || edition.year < wf - 4) return res("noWomen");   // 女子は開始年の4年前から(§3.4 の緩和)
    }
    if (a.age < 14) return res("tooYoung");
    const S = MD.score.total(a);
    if (S < Q) return res("belowQ", S);
    if (S < R) return res("belowR", S);
    return res(null, S);
  }

  function medalProbs(S, M) {
    const medal = sig((S - M) / S_SCALE), gold = sig((S - M - GOLD_GAP) / S_SCALE);
    const rest = Math.max(0, medal - gold);
    return { medal, gold, silver: rest * 0.45, bronze: rest * 0.55 };
  }

  function borderFor(sportKey, team) {
    const T = MD.tuning, v = T.M[team ? sportKey + "/team" : sportKey];
    return v != null ? v : team ? T.M_TEAM : T.M_DEFAULT;
  }

  const teamScore = (a, S) => 0.35 * S + 0.65 * TEAM_COUNTRY[MD.data.tier(a.sportKey, a.countryKey)];

  // team を省くと、区分がいつも団体の競技かどうかで決める
  function final(a, rng, eventIndex = 0, team) {
    if (team === undefined) team = MD.defs.kind(a.kindKey).team === true;
    let S = MD.score.total(a, { eventIndex });
    if (team) S = teamScore(a, S);
    const p = medalProbs(S, borderFor(a.sportKey, team));
    const u = rng.next();
    return u < p.gold ? "g" : u < p.gold + p.silver ? "s" : u < p.medal ? "b" : null;
  }

  MD.judge = { Q, gates, medalProbs, borderFor, teamScore, final };
})(window.MD);
