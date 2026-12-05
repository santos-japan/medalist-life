// 自動プレイの遊び方。choices(選べるものだけ)と state を受け取り、選ぶ id を返す。
(function (MD) {
  const ids = cs => cs.map(c => c.id);
  const has = (cs, id) => cs.some(c => c.id === id);

  // 見込み点: 能力 r=0.85・スキル Lv4・専門 0.8 と仮定した本番の点(上限 C・体格・国の強さだけで差がつく)。
  // 団体はチームの点に直し、決勝のライン M との差を標準のライン(M_DEFAULT)にそろえて返す。
  function prospect(a, sportKey, kindKey) {
    const b = JSON.parse(JSON.stringify(a));
    b.sportKey = sportKey; b.kindKey = kindKey;
    b.params.forEach(p => { p.r = 0.85; });
    MD.TAGS.forEach(t => { b.tags[t] = 4; });
    b.spec = 0.8; b.fatigue = 20; b.cond = 0; b.injured = false; b.doped = false;
    b.age = Math.max(18, Math.round(MD.growth.peakWindow(b).P));
    const team = MD.defs.kind(kindKey).team === true;
    let S = MD.score.total(b);
    if (team) S = MD.judge.teamScore(b, S);
    return S + MD.tuning.M_DEFAULT - MD.judge.borderFor(sportKey, team);
  }
  // 出られる見込みがある区分か(女子の開始年)
  function feasible(a, sportKey, year) {
    if (a.sex === "M") return true;
    const wf = MD.data.womenFrom(sportKey);
    return wf != null && wf - 4 <= year + 12;
  }
  function bestOption(a, opts, year) {
    let best = null;
    for (const o of opts) {
      if (!feasible(a, o.sportKey, year)) continue;
      const v = prospect(a, o.sportKey, o.kindKey);
      if (!best || v > best.v) best = { o, v };
    }
    return best;
  }

  function random(cs, s, rng) { return rng.pick(cs).id; }

  function good(cs, s) {
    const a = s.a;
    switch (s.node) {
      case "birth": {
        if (!has(cs, "reroll")) return "live";
        const best = bestOption(a, MD.life.sportOptions(a.birth + 12), a.birth + 12);
        return !best || best.v < 70 ? "reroll" : "live";
      }
      case "sport": {
        let best = null;
        for (const c of cs) {
          const [sk, kk] = c.id.slice(6).split("|");
          if (!feasible(a, sk, a.year)) continue;
          const v = prospect(a, sk, kk);
          if (!best || v > best.v) best = { id: c.id, v };
        }
        return best ? best.id : cs[0].id;
      }
      case "train": {
        const ls = ids(cs), pick = (...xs) => xs.find(x => ls.includes(x));
        const soon = s.games && s.games.year - a.year <= 2;
        return (a.injured && pick("treat", "review"))
          || (a.fatigue > 55 && pick("rest", "adjust"))
          || (soon && a.fatigue < 40 && pick("hard", "match"))
          || ((s.nodes % 2) ? pick("tech", "match", "basic", "camp") : pick("basic", "camp", "tech", "hard"))
          || ls.find(x => x.startsWith("tag:"))
          || ls[0];
      }
      case "event": {
        const ls = ids(cs);
        return ["ev:coach:yes", "ev:dope:no", "ev:funds:borrow", "ev:sponsor:yes"].find(x => ls.includes(x)) || ls[0];
      }
      case "entries": return cs[cs.length - 1].id;
      case "decide": {
        const w = MD.growth.peakWindow(a);
        if (a.age <= w.W2 + 2 && has(cs, "continue")) return "continue";
        if (has(cs, "switch")) {
          const now = prospect(a, a.sportKey, a.kindKey);
          const opts = MD.life.sportOptions(a.year + 1).filter(o => o.kindKey !== a.kindKey && !(a.sports || []).includes(o.kindKey)
            && MD.growth.peakWindow({ sportKey: o.sportKey, sex: a.sex, type: a.type }).W2 > a.age + 2);
          const best = bestOption(a, opts, a.year + 1);
          if (best && best.v > now) return "switch";
        }
        return has(cs, "retire") ? "retire" : cs[0].id;
      }
      default: return cs[0].id;
    }
  }

  MD.policies = { random, good, prospect };
})(window.MD);
