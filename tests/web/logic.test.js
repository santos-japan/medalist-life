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
  test("年表: 方針を選んで1年進むと、その年の行に4つの練習が並ぶ", () => {
    const s = MD.life.start(MD.makeRng(41), { birth: 1980 }), a = s.a;
    a.sportKey = "Athletics"; a.kindKey = "athletics_sprint"; a.year = 1998; a.age = 18;
    s.games = MD_DATA.editions.editions.find(e => e.year === 2000 && e.season === "Summer");
    MD.life.enterTrain(s, true);
    const n0 = s.timeline.length;
    // 1年の方針(2026-12-11): 1回選べば4回分が進む。途中で出来事などが出たら、先頭の選択肢で進める
    MD.life.choose(s, "plan:basic");
    for (let k = 0; k < 8 && s.a.year === 1998 && !s.done; k++) MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled)[0].id);
    const e = s.timeline[n0], pk = e && e.notes.find(n => n.t === "picks");
    ok(pk && pk.picks.length === 4, JSON.stringify(pk));
    const line = MD.text.screen(Object.assign(s, { node: "train" }), { name: { first: "太郎", last: "山田", full: "山田太郎" }, rng: MD.makeRng(1) });
    ok(line, "画面が作れる");
  });
})();

// 時代の報せ(年表の出来事。2026-12-10 サトシさん「政治・制度、技術革新、スポーツ史の順で」)
(function () {
  const ctx = { name: { first: "太郎", last: "山田", full: "山田太郎" }, rng: MD.makeRng(1) };
  const start = (seed, country, birth, sport, kind, year) => {
    const s = MD.life.start(MD.makeRng(seed), { birth, countryKey: country }), a = s.a;
    a.sportKey = sport; a.kindKey = kind; a.year = year; a.age = year - birth;
    s.games = MD_DATA.editions.editions.find(e => e.year > year && e.season === "Summer");
    return s;
  };
  test("時代の報せ: データが入っている(262行・競技は ALL か実在の競技・禁止の言葉なし)", () => {
    const h = MD_DATA.history, keys = new Set(MD_DATA.sports.sports.map(x => x.key));
    eq(h.length, 262);
    h.forEach(r => ok(r.sp === "ALL" || r.sp.every(k => keys.has(k)), r.t));
    h.forEach(r => ok(!/オリンピ|五輪/.test(r.t + r.x), "禁止の言葉 " + r.t));
  });
  test("時代の報せ: 1人生に同じものは1回だけ", () => {
    const s = start(51, "usa", 1962, "Athletics", "athletics_sprint", 1980);
    const got = [];
    for (let i = 0; i < 200; i++) { const r = MD.events.chronicleRow(s); if (r) got.push(r.t); s.a.year = 1976 + (i % 8); }
    ok(got.length > 0 && new Set(got).size === got.length, got.length + " / " + new Set(got).size);
  });
  test("時代の報せ: 国を挙げた報せは、その国の人にだけ届く(1980年のボイコットは米国の人に届き、ガーナの人には届かない)", () => {
    const titles = country => { const out = new Set(); for (let i = 0; i < 60; i++) { const s = start(300 + i, country, 1962, "Athletics", "athletics_sprint", 1980); const r = MD.events.chronicleRow(s); if (r) out.add(r.t); } return [...out]; };
    ok(titles("usa").some(t => /ボイコット|不参加/.test(t)), "米国で届かなかった: " + titles("usa").join("/"));
    ok(!titles("ghana").some(t => /ボイコット|不参加/.test(t)), "ガーナに届いた");
  });
  test("時代の報せ: 練習の画面に出て、選ぶと進み、出来事の数には数えない", () => {
    for (let i = 0; i < 80; i++) {
      const s = start(500 + i, "usa", 1962, "Athletics", "athletics_sprint", 1980); s.q = 0; s.trainInCycle = 1; s.cycle = 1;
      MD.life.enterTrain(s);
      if (s.evKey !== "chronicle") continue;
      const scr = MD.text.screen(s, ctx), ev0 = s.a.events;
      ok(scr.title && scr.body.length > 0 && !/オリンピ|五輪/.test(scr.title + scr.body.join("")), scr.title);
      const cs = MD.life.choices(s); ok(cs.length === 2 && cs.every(c => /^ev:chronicle:[ab]$/.test(c.id) && c.note), JSON.stringify(cs));
      MD.life.choose(s, cs[0].id);
      eq(s.a.events, ev0); eq(s.node, "train"); return;
    }
    ok(false, "時代の報せが出なかった");
  });
  // ---- 人生の分かれ目(2026-12-11) ----
  const fake = (records, medals) => ({ a: { birth: 1950, deathAge: 70, countryKey: "usa", sports: ["athletics_sprint"], records, medals } });
  test("分かれ目: 出られなかった大会でメダルの見込みが5割以上なら「候補のまま」と出し、見込みを割で書く", () => {
    const t = MD.text.turning(fake([{ year: 1980, kindKey: "athletics_sprint", result: "boycott", pm: 0.8, pg: 0.2 }], []), ctx);
    eq(t.kind, "stolen"); ok(/メダル候補のまま/.test(t.head) && /国の不参加/.test(t.head), t.head); ok(/約8割/.test(t.line), t.line);
  });
  test("分かれ目: メダルを取った人生では、金の見込みが5割に届かない「幻」は見出しにしない", () => {
    const m = { year: 1996, kindKey: "athletics_sprint", sportKey: "Athletics", result: "g", color: "g" };
    const t = MD.text.turning(fake([{ year: 1992, kindKey: "athletics_sprint", result: "boycott", pm: 0.8, pg: 0.3 }, m], [m]), ctx);
    ok(!t || t.kind !== "stolen", t && t.head);
  });
  test("分かれ目: 金が続けて2大会以上なら連覇", () => {
    const r = y => ({ year: y, kindKey: "athletics_sprint", sportKey: "Athletics", result: "g" });
    const t = MD.text.turning(fake([r(1972), r(1976)], [r(1972), r(1976)].map(x => Object.assign({ color: "g" }, x))), ctx);
    eq(t.kind, "dynasty"); ok(/2連覇/.test(t.head), t.head);
  });
  test("分かれ目: 乱数を使わず、同じ人生なら何度でも同じ見出し。禁止の言葉なし", () => {
    let seen = 0;
    for (let i = 0; i < 40; i++) {
      const { s } = MD.sim.playOne(2000 + i, i % 2 ? "good" : "random");
      const t1 = MD.text.turning(s, ctx), t2 = MD.text.turning(s, ctx);
      eq(JSON.stringify(t1), JSON.stringify(t2));
      if (!t1) continue;
      seen++;
      ok(!/オリンピ|五輪|Olympic/.test(t1.head + t1.line), t1.head);
      const scr = MD.text.screen(Object.assign({}, s, { node: "result" }), ctx);
      eq(scr.title, t1.head); ok(scr.body.includes(t1.line), "本文に分かれ目の一文がない");
    }
    ok(seen > 0, "分かれ目が1つも出なかった");
  });
  test("シェアの画像: 写真5枚(金・銀・銅・メダルなし・大会に届かず)が data: の文字で入っていて、画像は1200x630", () => {
    const ph = MD_DATA.sharePhotos;
    ["g", "s", "b", "none", "never"].forEach(k => ok(ph && /^data:image\/jpeg;base64,/.test(ph[k]), k));
    const { s } = MD.sim.playOne(2100, "good"), cv = MD.share.card(s, ctx);
    eq(cv.width, 1200); eq(cv.height, 630);
    const tall = MD.share.card(s, ctx, true);
    eq(tall.width, 1080); eq(tall.height, 1350);
  });
  test("子どもの大会: 競技を選んだあと毎年開き、世界大会に出たあとは開かない。同じ種なら同じ結果", () => {
    const NR = ["cancelled", "boycott", "notHeld", "noWomen", "noMen", "tooYoung", "belowQ", "belowR", "banned", "pro"];
    let lives = 0;
    for (let i = 0; i < 30; i++) {
      const { s } = MD.sim.playOne(3000 + i, "good"), ks = s.a.kids || [];
      if (!ks.length) continue;
      lives++;
      const firstRan = s.a.records.filter(r => !NR.includes(r.result)).map(r => r.year)[0];
      ks.forEach(k => { ok(k.age >= 6 && k.age <= 18, "年齢 " + k.age); ok(k.place >= 1 && k.place <= 5 && k.tier >= 0 && k.tier <= 2, "結果"); if (k.up) ok(k.age < 18 && k.place <= 3, "18歳で次の大会へ"); if (firstRan) ok(k.year <= firstRan, "世界大会のあと"); });
      ks.forEach((k, j) => { if (j) ok(k.year > ks[j - 1].year, "同じ年に2回"); });
      eq(JSON.stringify(MD.sim.playOne(3000 + i, "good").s.a.kids), JSON.stringify(ks));
      const body = MD.text.screen(Object.assign({}, s, { node: "result" }), ctx).body.join("");
      ok(/子どもの大会では/.test(body), "結果の画面に子どもの大会が無い");
    }
    ok(lives >= 20, "子どもの大会に出た人生が少ない: " + lives);
  });
  test("結果の画面: 「次は:」の一手を1行。大会の年を迎えた人生には必ずあり、6行に収まる", () => {
    const kinds = new Set();
    for (let i = 0; i < 60; i++) {
      const { s } = MD.sim.playOne(4000 + i, i % 3 ? "good" : "random");
      const body = MD.text.screen(Object.assign({}, s, { node: "result" }), ctx).body, tip = body.find(l => l.indexOf("次は:") === 0);
      ok(body.length <= 6, "行が多い " + body.length);
      if (s.a.sportKey && s.a.records.length && !s.a.records.every(r => ["tooYoung", "notHeld", "noWomen", "noMen", "banned"].includes(r.result))) ok(tip, "次の一手が無い: " + JSON.stringify(s.a.records.map(r => r.result)));
      if (tip) { ok(!/undefined|NaN|次は:次は/.test(tip), tip); kinds.add(tip.slice(0, 8)); }
    }
    ok(kinds.size >= 4, "一手の種類が少ない: " + [...kinds].join(" / "));
  });
  test("結果の画面: 人生で出会った歴史を1行、年つきで書く", () => {
    const { s } = MD.sim.playOne(2100, "good");
    const m = MD.share.metHistory(s), body = MD.text.screen(Object.assign({}, s, { node: "result" }), ctx).body;
    if (!m) return;
    const line = body.find(l => l.indexOf("出会った歴史:") === 0);
    ok(line && /\d{4}年/.test(line), "出会った歴史の行が無い: " + body.join(" / "));
  });
})();
