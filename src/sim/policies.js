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
  // ピークの年齢のころ(W1−3〜W2+3 歳)に、自国が参加し、その区分が行われ、その性別の種目がある大会の数
  function chances(a, sportKey, kindKey, fromYear) {
    const b = { sportKey, kindKey, sex: a.sex, type: a.type, birth: a.birth, countryKey: a.countryKey };
    const w = MD.growth.peakWindow(b);
    const wf = a.sex === "M" ? 0 : MD.data.womenFrom(sportKey);
    if (wf == null) return 0;
    let n = 0, y = fromYear;
    for (;;) {
      const e = MD.life.nextGames(b, y);
      if (!e) break;
      y = e.year;
      const age = e.year - a.birth;
      if (age > w.W2 + 3) break;
      if (!e.cancelled && age >= Math.max(14, w.W1 - 3) && e.year >= wf - 4 && MD.data.participates(a.countryKey, e)
        && (a.sex !== "M" || MD.life.eventsFor(b, e).length)) n++;   // 男子は男子(か混合)の種目がある大会だけ
    }
    return n;
  }
  // 見込み点 + 機会の多さ(2回目から1回 +1.5、最大 +4.5)。機会が無い区分は選ばない
  function value(a, o, fromYear) {
    const n = chances(a, o.sportKey, o.kindKey, fromYear);
    return n ? prospect(a, o.sportKey, o.kindKey) + Math.min(3, n - 1) * 1.5 : null;
  }
  function bestOption(a, opts, fromYear) {
    let best = null;
    for (const o of opts) {
      const v = value(a, o, fromYear);
      if (v != null && (!best || v > best.v)) best = { o, v };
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
      case "parent": {
        const v = value(a, s.parentKind, a.year);
        return v != null && v >= 70 ? "parent:yes" : "parent:no";
      }
      case "child":
      case "growthA": {
        // 早く始める区分に、12 歳で選べる区分より良いものがあれば「競技を始める」
        if (has(cs, "early")) {
          const e = bestOption(a, MD.life.earlyList(a), a.year);
          const later = bestOption(a, MD.life.sportOptions(a.birth + 12), a.birth + 12);
          if (e && (!later || e.v >= later.v)) return "early";
        }
        return cs[0].id;
      }
      case "lower": {
        // 今すぐ選べる競技に、12 歳で選べる区分と同じくらい良いものがあれば始める
        const now = bestOption(a, MD.life.sportOptions(a.year), a.year);
        const later = bestOption(a, MD.life.sportOptions(a.birth + 12), a.birth + 12);
        return now && (!later || now.v >= later.v) ? "lower:start" : "lower:play";
      }
      case "sport": {
        if (has(cs, "sport:more")) return "sport:more";   // 上手な遊び方は全部を見てから選ぶ
        const best = bestOption(a, cs.map(c => { const [sportKey, kindKey] = c.id.slice(6).split("|"); return { sportKey, kindKey, id: c.id }; }), a.year);
        return best ? best.o.id : cs[0].id;
      }
      case "train": {
        // 1年の方針(2026-12-11)。ケガ・大会直前の勝負・疲れたときの確認も、ここで選ぶ
        const ls = ids(cs), pick = (...xs) => xs.find(x => ls.includes(x));
        if (a.injured) return pick("treat", "review") || ls[0];
        if (ls.includes("peak:push")) return a.fatigue < 30 ? "peak:push" : "peak:tune";
        if (ls.includes("plan:keep")) return a.fatigue > 75 ? "plan:rest" : "plan:keep";
        const soon = s.games && s.games.year - a.year <= 2;
        return (a.fatigue > 50 && pick("plan:recover"))
          // プロ・アマ(2026-12-10): 出られる時代ならプロになり、出られない時代ならアマチュアに戻る
          || (!MD.era.amateur(a.year) && a.age >= 18 && pick("pro"))
          || (MD.era.amateur(s.games ? s.games.year : a.year) && pick("amateur"))
          || (a.age >= 15 && a.funds < 15 && pick("plan:work"))
          || (soon && a.fatigue < 30 && pick("plan:push"))
          || (a.funds >= 40 && pick("plan:camp"))
          || (a.year % 2 ? pick("plan:skill", "plan:basic") : pick("plan:basic"))
          || ls[0];
      }
      case "event": {
        const ls = ids(cs);
        return ["ev:coach:yes", "ev:elite:yes", "ev:abroad:yes", "ev:state:yes", "ev:dope:no", "ev:fixing:no", "ev:amateur:no",
          "ev:funds:borrow", "ev:sponsor:yes", "ev:media:no", "ev:work:quit", "ev:career:coach", "ev:patron:yes",
          a.funds >= 25 ? "ev:gear:buy" : "ev:gear:mend", a.funds >= 25 ? "ev:household:keep" : "ev:household:help"].find(x => ls.includes(x)) || ls[0];
      }
      case "entries": return cs[cs.length - 1].id;
      case "decide": {
        const w = MD.growth.peakWindow(a);
        if (a.age <= w.W2 + 2 && has(cs, "continue")) return "continue";
        if (has(cs, "switch")) {
          const now = value(a, { sportKey: a.sportKey, kindKey: a.kindKey }, a.year + 1) || -Infinity;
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

  MD.policies = { random, good, prospect, chances };
})(window.MD);
