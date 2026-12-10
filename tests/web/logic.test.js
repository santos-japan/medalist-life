// 話のつじつまの点検(2026-12-10)で直した所が戻らないためのテスト。
// まとめての点検は tests/web/audit.html(人生を自動で回して全部の画面の文を書き出す)で行う
(function () {
  const ctx = { name: { first: "太郎", last: "山田", full: "山田太郎" }, rng: MD.makeRng(1) };
  const life = (seed, opts) => MD.life.start(MD.makeRng(seed), opts);
  test("つじつま: 戦争の出来事は開戦の年から(前の年には出ない)", () => {
    const war = MD.events.byKey.war, s = life(1, { birth: 1890 });
    s.a.year = 1913; ok(!war.cond(s), "1913");
    s.a.year = 1914; ok(war.cond(s), "1914");
    s.a.year = 1938; ok(!war.cond(s), "1938");
  });
  test("つじつま: 戦争で中止の報せは、開戦の前には出ない", () => {
    const s = life(2, { birth: 1895 });
    s.a.sportKey = "Athletics"; s.a.kindKey = "athletics_sprint"; s.cycle = 1; s.step = 2;
    s.games = MD_DATA.editions.editions.find(e => e.year === 1916);
    s.a.year = 1912; ok(!MD.text.screen(Object.assign(s, { node: "train" }), ctx).body.join("").includes("戦争のため中止"), "1912");
    s.a.year = 1914; ok(MD.text.screen(s, ctx).body.join("").includes("戦争のため中止"), "1914");
  });
  test("つじつま: 最後の紙面は、いちばんよい色のメダルで書く", () => {
    const s = life(3); s.node = "result"; s.done = true; s.a.deathAge = 70;
    s.a.medals = [{ year: 1932, color: "b" }, { year: 1932, color: "s" }];
    ok(MD.text.screen(s, ctx).title.includes("銀メダル"));
  });
  test("つじつま: 子ども時代の出来事の見出しは、次の節目の見出しとそろう", () => {
    const s = life(4); s.node = "event"; s.evKey = "kidRace";
    s.evNext = "growthA"; ok(MD.text.screen(s, ctx).label.startsWith("成長期・前半"));
    s.evNext = "growthB"; ok(MD.text.screen(s, ctx).label.startsWith("成長期・後半"));
  });
  test("つじつま: 家族・遠征費・八百長の出来事は、合う人にだけ出る", () => {
    const s = life(5, { birth: 1960 }), E = MD.events.byKey;
    s.a.age = 8; ok(!E.family.cond(s), "競技前の家族");
    s.a.sportKey = "Boxing"; s.a.kindKey = "Boxing"; s.a.age = 13; ok(E.family.cond(s), "13歳の家族");
    s.a.funds = 0; s.a.age = 13; ok(!E.funds.cond(s), "13歳の遠征費"); s.a.age = 16; ok(E.funds.cond(s), "16歳の遠征費");
    s.a.age = 20; s.a.records = [{ result: "belowQ" }]; ok(!E.fixing.cond(s), "出ていないのに八百長");
    s.a.records.push({ result: "none" }); ok(E.fixing.cond(s), "出たあとの八百長");
    s.a.fatigue = 10; s.a.injured = false; ok(!E.injury.cond(s), "疲れていないのにケガ");
  });
  test("つじつま: 大会のあとに選べないときは、理由を書く", () => {
    for (let i = 0; i < 200; i++) {
      const s = life(9000 + i), r = MD.makeRng(i);
      for (let n = 0; n < 400 && !s.done; n++) {
        const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
        if (s.node === "decide") {
          const c = MD.life.choices(s)[0];
          if (c.disabled && s.nextGames) ok(!/目指す/.test(c.note), "選べないのに「目指す」 seed " + i);
        }
        MD.life.choose(s, MD.policies.good(cs, s, r));
      }
    }
  });
})();

// スペシャルスキルとプロ・アマ(2026-12-10 サトシさん)
(function () {
  const life = (seed, opts) => MD.life.start(MD.makeRng(seed), opts);
  const setup = (s, year) => {
    const a = s.a; a.sportKey = "Athletics"; a.kindKey = "athletics_sprint"; a.year = year; a.age = year - a.birth; return a;
  };
  test("プロ: 1987年までは世界大会に出られない", () => {
    const s = life(21, { birth: 1950 }), a = setup(s, 1976);
    const ed = MD_DATA.editions.editions.find(e => e.year === 1976 && e.season === "Summer");
    a.pro = true; eq(MD.judge.gates(a, ed).reason, "pro");
    a.pro = false; ok(MD.judge.gates(a, ed).reason !== "pro");
  });
  test("プロ: 1988年からは出られる", () => {
    const s = life(22, { birth: 1965 }), a = setup(s, 1988);
    const ed = MD_DATA.editions.editions.find(e => e.year === 1988 && e.season === "Summer");
    a.pro = true; ok(MD.judge.gates(a, ed).reason !== "pro");
  });
  test("プロ: 16歳からの練習の選択肢に出て、プロは働くを出さない", () => {
    const s = life(23, { birth: 1980 }), a = setup(s, 1998);
    s.games = MD_DATA.editions.editions.find(e => e.year === 2000 && e.season === "Summer");
    s.node = "train"; s.offer = null;
    MD.life.enterTrain(s, true);
    ok(MD.life.choices(s).some(c => c.id === "pro"), "プロになる");
    a.pro = true; MD.life.enterTrain(s, true);
    const ids = MD.life.choices(s).map(c => c.id);
    ok(ids.includes("amateur") && !ids.includes("work"), ids.join(","));
  });
  test("スペシャルスキル: 環境がよいほど身につきやすい", () => {
    const run = (gdpRich, pro) => {
      let n = 0;
      for (let i = 0; i < 400; i++) {
        const s = life(100 + i, { birth: 1980, countryKey: gdpRich ? "usa" : "ethiopia" }), a = setup(s, 2000);
        a.pro = pro; a.coach = pro; a.funds = pro ? 60 : 0;
        if (MD.special.tryGain(a, s.rng, pro)) n++;
      }
      return n;
    };
    const lo = run(false, false), hi = run(true, true);
    ok(hi > lo * 2, "lo " + lo + " / hi " + hi);
  });
  test("スペシャルスキル: 国際経験は本番の点数を2上げる", () => {
    const s = life(31, { birth: 1980 }), a = setup(s, 2000);
    const S0 = MD.score.total(a); a.specials = ["intl"]; near(MD.score.total(a), S0 + 2, 1e-9);
  });
})();

// 年表に3か月ごとの練習(2026-12-10 サトシさん「年表」)
(function () {
  test("年表: 練習を4回選ぶと、その年の行に4つの練習が並ぶ", () => {
    const s = MD.life.start(MD.makeRng(41), { birth: 1980 }), a = s.a;
    a.sportKey = "Athletics"; a.kindKey = "athletics_sprint"; a.year = 1998; a.age = 18;
    s.games = MD_DATA.editions.editions.find(e => e.year === 2000 && e.season === "Summer");
    MD.life.enterTrain(s, true);
    const n0 = s.timeline.length;
    for (let k = 0; k < 4; k++) { if (s.node !== "train") break; MD.life.choose(s, MD.life.choices(s).find(c => !c.disabled && ["basic", "tech", "rest"].includes(c.id)).id); }
    const e = s.timeline[n0], pk = e && e.notes.find(n => n.t === "picks");
    ok(pk && pk.picks.length === 4, JSON.stringify(pk));
    const line = MD.text.screen(Object.assign(s, { node: "train" }), { name: { first: "太郎", last: "山田", full: "山田太郎" }, rng: MD.makeRng(1) });
    ok(line, "画面が作れる");
  });
})();
