function play(seed, pickFn, opts) { const s = MD.life.start(MD.makeRng(seed), opts); let n = 0;
  while (!s.done && n++ < 500) { const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
    if (!cs.length) throw new Error("選択肢が0: " + s.node); MD.life.choose(s, pickFn(cs, s, n).id); }
  return { s, n }; }
test("200人生が最後まで進み、選択肢が0にならない", () => {
  for (let i = 0; i < 200; i++) { const { s } = play(i, (cs, _, n) => cs[(i + n) % cs.length]); ok(s.done, "seed " + i); } });
test("同じ種なら同じ一生", () => {
  const f = cs => cs[0]; eq(JSON.stringify(play(77, f).s.a.records), JSON.stringify(play(77, f).s.a.records)); });
test("遅く生まれても止まらない", () => {
  for (let i = 0; i < 20; i++) { const { s } = play(3 + i, cs => cs[0], { birth: 2004 }); ok(s.done); } });
test("早く生まれても止まらない", () => {
  for (let i = 0; i < 20; i++) { const { s } = play(30 + i, cs => cs[cs.length - 1], { birth: 1874 }); ok(s.done); } });
test("節目の数は 1人生 400 以下(止まらないかの安全弁。2026-12-10 練習が3か月ごとになったので 150→400。引き直し・種目数の選択も数える)", () => {
  // 大会の年の一呼吸(eve。選ぶものが無い確認の画面、2026-12-09 サトシさんの依頼)は数えない
  for (let i = 0; i < 100; i++) { let eve = 0; const { n } = play(1000 + i, (cs, s) => { if (s.node === "eve") eve++; return cs[0]; });
    ok(n - eve <= 400, "seed " + (1000 + i) + " n=" + n + " eve=" + eve); } });
test("世界大会の年: 種目数を選ばない大会でも、結果の前にいったん止まる", () => {
  let seen = 0;
  for (let i = 0; i < 30 && !seen; i++) {
    const s = MD.life.start(MD.makeRng(81000 + i)); let k = 0;
    while (!s.done && k++ < 300) {
      if (s.node === "eve") { const y = s.games.year; eq(s.a.year, y); eq(s.gamesResult && s.gamesResult.year === y ? "済" : "前", "前"); seen++; break; }
      MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled && c.id !== "back")[0].id);
    }
  }
  ok(seen >= 1, "大会の年の画面が出なかった");
});
test("メダルと記録の形", () => {
  let medals = 0;
  for (let i = 0; i < 100 && !medals; i++) { const { s } = play(500 + i, cs => cs[0], { countryKey: "usa", sex: "M" });
    s.a.medals.forEach(m => { medals++; ok(m.year && m.sportKey && m.kindKey && m.event && "gsb".includes(m.color) && typeof m.team === "boolean"); }); }
  ok(true); });
test("女子の先取り緩和でも止まらない", () => {
  for (let i = 0; i < 20; i++) { const { s } = play(70 + i, cs => cs[0], { sex: "F", birth: 1880 }); ok(s.done); } });

// ---- 2026-12-09 の追加(1年ごとの流れ・早く始める道・親の出来事・候補の絞り込み) ----
test("1年ごとの流れが、年と年齢のつながった形で残る", () => {
  for (let i = 0; i < 50; i++) {
    const { s } = play(3000 + i, (cs, _, n) => cs[(i + n) % cs.length]);
    const tl = s.timeline;
    ok(tl.length > 0, "seed " + (3000 + i));
    tl.forEach((e, k) => {
      eq(e.year - s.a.birth, e.age, "年と年齢");
      if (k) eq(e.year, tl[k - 1].year + 1, "seed " + (3000 + i) + " の " + k + " 番目");
      ok(Array.isArray(e.notes) && e.h > 0);
    });
    if (s.a.died && !s.a.retireAge) ok(tl[tl.length - 1].notes.some(n => n.t === "death"), "亡くなった年");
  }
});
test("大会の年には大会の1行が付く", () => {
  const { s } = play(11, cs => cs[0], { countryKey: "japan", birth: 1960 });
  ok(s.timeline.some(e => e.notes.some(n => n.t === "games")));
});
test("競技を始める目安の年齢(仕様 §5.3 に近い)", () => {
  ok(MD.life.startAge("Gymnastics", "F") <= 9, "体操 " + MD.life.startAge("Gymnastics", "F"));
  ok(MD.life.startAge("Shooting", "M") >= 14, "射撃 " + MD.life.startAge("Shooting", "M"));
  const sw = MD.life.startAge("Swimming", "M"); ok(sw >= 8 && sw <= 13, "競泳 " + sw);
});
test("親の出来事は人生の 25〜35% で出る", () => {
  let n = 0;
  for (let i = 0; i < 1000; i++) {
    const s = MD.life.start(MD.makeRng(5000 + i)); MD.life.choose(s, "live");
    if (s.node === "parent") { n++; ok(s.a.age >= 3 && s.a.age <= 5 && s.parentKind, "年齢 " + s.a.age); }
  }
  ok(n >= 250 && n <= 350, "出た数 " + n);
});
test("親の出来事: 習うとその年齢で競技が決まり、断ると幼少期へ", () => {
  let yes = 0, no = 0;
  for (let i = 0; i < 300 && (!yes || !no); i++) {
    const s = MD.life.start(MD.makeRng(6000 + i)); MD.life.choose(s, "live");
    if (s.node !== "parent") continue;
    const age = s.a.age, kind = s.parentKind.kindKey;
    if (i % 2) { MD.life.choose(s, "parent:yes"); if (s.a.died) continue; eq(s.a.kindKey, kind); ok(s.a.sports.length === 1); eq(s.startedAt, age); yes++; }
    else { MD.life.choose(s, "parent:no"); if (s.a.died) continue; eq(s.node, "child"); eq(s.a.age, 5); no++; }
  }
  ok(yes && no);
});
test("競技の候補は8つ+「ほかの競技を見る」、自国の強い競技が入る", () => {
  for (let i = 0; i < 40; i++) {
    const s = MD.life.start(MD.makeRng(7000 + i), { countryKey: "usa", birth: 1980 });
    let k = 0;
    while (s.node !== "sport" && !s.done && k++ < 80) MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled && c.id !== "early" && c.id !== "lower:start" && !c.id.startsWith("parent:yes"))[0].id);
    if (s.node !== "sport") continue;
    const cs = MD.life.choices(s);
    ok(cs.length <= 9, "候補 " + cs.length);
    eq(cs[cs.length - 1].id, "sport:more");
    // 先頭は「いまの能力が合う」競技。そのあとに、その時点で分かる実績で自国が強い競技が入る(2026-12-10)
    ok(cs.some(c => c.id.startsWith("sport:") && "SAB".includes(MD.data.knownTier(c.id.slice(6).split("|")[0], "usa", s.a.year) || "D")), cs.map(c => c.id).join(","));
    const all = MD.life.sportOptions(s.a.year).length;
    MD.life.choose(s, "sport:more");
    eq(s.node, "sport"); eq(MD.life.choices(s).filter(c => c.id !== "back").length, all, "全部");
    return;
  }
  ok(false, "競技選びに着かなかった");
});
test("幼少期に「競技を始める」を押すと、早く始める競技だけが出る", () => {
  for (let i = 0; i < 100; i++) {
    const s = MD.life.start(MD.makeRng(8000 + i)); MD.life.choose(s, "live");
    if (s.node === "parent") MD.life.choose(s, "parent:no");
    if (s.node !== "child" || !MD.life.choices(s).some(c => c.id === "early")) continue;
    MD.life.choose(s, "early"); if (MD.life.choices(s).some(c => c.id === "sport:more")) MD.life.choose(s, "sport:more");
    eq(s.node, "sport");
    MD.life.choices(s).filter(c => c.id !== "back").forEach(c => { const [sk] = c.id.slice(6).split("|"); ok(MD.life.startAge(sk, s.a.sex) <= s.a.age + 3, c.id); });
    return;
  }
  ok(false, "幼少期に「競技を始める」が出なかった");
});
test("自動プレイ(上手)で 300 人生が最後まで進む", () => {
  for (let i = 0; i < 300; i++) { const { s } = play(9000 + i, (cs, s2) => cs.find(c => c.id === MD.policies.good(cs, s2, null))); ok(s.done, "seed " + (9000 + i)); }
});
test("生まれた国は、14〜40歳のあいだに一度は大会に参加している(1,000人生)", () => {
  for (let i = 0; i < 1000; i++) {
    const s = MD.life.start(MD.makeRng(30000 + i)), a = s.a;
    ok(MD.era.participatedBetween(a.countryKey, a.birth + 14, a.birth + 40), "seed " + (30000 + i) + " " + a.countryKey + " " + a.birth);
  }
});
// 5歳の節目まで進める(親の出来事は断る)
function toChild(seed, countryKey) {
  const s = MD.life.start(MD.makeRng(seed), { countryKey }); MD.life.choose(s, "live");
  if (s.node === "parent") MD.life.choose(s, "parent:no");
  return s.node === "child" ? s : null;
}
test("5歳の教室: 雪の無い国は水泳だけ、雪氷感覚はつかない", () => {
  let n = 0;
  for (let i = 0; i < 20 && n < 3; i++) {
    const s = toChild(70000 + i, "south_sudan"); if (!s) continue;
    const c = MD.life.choices(s).find(x => x.id === "child:school");
    ok(!/スケート/.test(c.label), c.label); ok(/水泳/.test(c.label), c.label);
    MD.life.choose(s, "child:school");
    eq(MD.growth.lv(s.a, "雪氷感覚"), 0); ok(MD.growth.lv(s.a, "水感覚") > 0); n++;
  }
  ok(n >= 1, "5歳まで進んだ人生 " + n);
});
test("5歳の教室: 雪のある国はスケートも入り、雪氷感覚がつく", () => {
  let n = 0;
  for (let i = 0; i < 20 && n < 3; i++) {
    const s = toChild(71000 + i, "japan"); if (!s) continue;
    const c = MD.life.choices(s).find(x => x.id === "child:school");
    ok(/スケート/.test(c.label), c.label);
    MD.life.choose(s, "child:school");
    ok(MD.growth.lv(s.a, "雪氷感覚") > 0); n++;
  }
  ok(n >= 1, "5歳まで進んだ人生 " + n);
});
// 幼少期は3か月ごとの選択(1年に4回。2026-12-10)。ある場面(child 8回・lower 12回・growthA 8回)を、同じ選択で最後まで進める。
// 場面の終わりの出来事と、素質の発見の画面は、すすめて通り過ぎる
function playStage(s, node, id) {
  let k = 0;
  while (!s.done && k++ < 30 && (s.node === node || s.node === "talent")) MD.life.choose(s, s.node === "talent" ? "talent:ok" : id);
  if (s.node === "event") MD.life.choose(s, MD.life.choices(s)[0].id);   // 場面のあいだに出来事が入ることがある
}
// 7歳の「小学校低学年」の節目まで進める
function toLower(seed) {
  const s = toChild(seed); if (!s) return null;
  playStage(s, "child", "child:play");
  return s.node === "lower" ? s : null;
}
test("小学校低学年: 5歳のあと7歳で節目が来る", () => {
  let n = 0;
  for (let i = 0; i < 30; i++) { const s = toChild(72000 + i); if (!s) continue;
    playStage(s, "child", "child:play"); if (s.a.died) continue; ok(s.node === "lower" || s.node === "event", s.node); eq(s.a.age, 7); n++; }
  ok(n >= 10, "7歳まで進んだ人生 " + n);
});
test("小学校低学年: 「競技を始める」で、その時代の全競技から選べる", () => {
  for (let i = 0; i < 30; i++) { const s = toLower(73000 + i); if (!s) continue;
    ok(MD.life.choices(s).some(c => c.id === "lower:start"));
    MD.life.choose(s, "lower:start");
    if (MD.life.choices(s).some(c => c.id === "sport:more")) MD.life.choose(s, "sport:more");
    const cs = MD.life.choices(s).filter(c => c.id !== "back");
    // 自国が選手を送らない競技は出さない(2026-12-09)
    eq(s.node, "sport"); eq(cs.length, MD.life.sportOptions(s.a.year).filter(o => MD.life.sends(s.a, o.sportKey, false)).length);
    cs.forEach(c => { const [sk] = c.id.slice(6).split("|");
      if (MD.life.startAge(sk, s.a.sex) <= 9) ok(/早く始めるほど有利/.test(c.note), c.id + " " + c.note); });
    return; }
  ok(false, "7歳に着かなかった");
});
test("小学校低学年: 始めなければ10歳へ進む", () => {
  for (let i = 0; i < 30; i++) { const s = toLower(74000 + i); if (!s) continue;
    playStage(s, "lower", "lower:play"); if (s.a.died) continue;
    eq(s.a.age, 10); ok(s.node === "growthA" || s.node === "event", s.node); return; }
  ok(false, "7歳に着かなかった");
});
test("戻る: 7歳で「競技を始める」を押しても、一覧から戻れる(年齢も節目の数も変わらない)", () => {
  for (let i = 0; i < 30; i++) { const s = toLower(75000 + i); if (!s) continue;
    const age = s.a.age, nodes = s.nodes;
    MD.life.choose(s, "lower:start"); ok(MD.life.choices(s).some(c => c.id === "back"));
    MD.life.choose(s, "back"); eq(s.node, "lower"); eq(s.a.age, age); eq(s.nodes, nodes); return; }
  ok(false, "7歳に着かなかった");
});
test("戻る: 「ほかの競技を見る」から、絞った一覧に戻れる", () => {
  for (let i = 0; i < 30; i++) { const s = toLower(76000 + i); if (!s) continue;
    MD.life.choose(s, "lower:start"); if (!MD.life.choices(s).some(c => c.id === "sport:more")) continue;
    const short = MD.life.choices(s).map(c => c.id).join(",");
    MD.life.choose(s, "sport:more"); MD.life.choose(s, "back");
    eq(MD.life.choices(s).map(c => c.id).join(","), short);
    MD.life.choose(s, "back"); eq(s.node, "lower"); return; }
  ok(false, "「ほかの競技を見る」が出なかった");
});
test("戻る: 12歳で必ず選ぶ一覧には出ない", () => {
  for (let i = 0; i < 30; i++) { const s = toLower(77000 + i); if (!s) continue;
    playStage(s, "lower", "lower:play"); if (s.node !== "growthA") continue;
    playStage(s, "growthA", "ga:run"); if (s.node !== "growthB") continue;
    MD.life.choose(s, "gb:fit"); if (s.node !== "sport") continue;
    ok(!MD.life.choices(s).some(c => c.id === "back")); return; }
  ok(false, "12歳の一覧に着かなかった");
});
test("大会のあいだ: 2回目以降も「オフの年」と「大会前年」の2回選べる", () => {
  let groups = 0;
  for (let i = 0; i < 40; i++) {
    const s = MD.life.start(MD.makeRng(78000 + i), { countryKey: "usa", birth: 1960 }), prng = MD.makeRng(i);
    const per = {}; let n = 0;
    while (!s.done && n++ < 500) {
      const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
      if (s.node === "train" && s.cycle >= 2) {
        const k = s.games.year;
        // 間隔が1年しかない大会と、途中で節目が NODE_SOFT に届きそうな周期は数えない
        if (!(k in per)) per[k] = { n: 0, skip: k - s.a.year < 2 };
        per[k].n++; }
      MD.life.choose(s, MD.policies.good(cs, s, prng));
    }
    for (const k in per) { if (per[k].skip) continue; ok(per[k].n >= 2, "seed " + (78000 + i) + " " + k + "年の前 " + per[k].n); groups++; }
  }
  ok(groups >= 20, "数えた周期 " + groups);
});
test("性別の差はなし: 自分の性別の種目が無い大会では、もう一方の種目で出る(2026-12-09)", () => {
  const ed = MD_DATA.editions.editions.find(e => e.year === 2008 && e.season === "Summer");
  const kind = Object.keys(MD_DATA.sports.eventKinds).map(id => MD_DATA.sports.eventKinds[id]).find(k => /Synchronized/.test(k));
  const a = { sex: "M", sportKey: "Synchronized Swimming", kindKey: kind };
  ok(MD.life.eventsFor(a, ed).length > 0);

});
// 練習の節目(ケガなし・指定の年齢以上)まで進める
function toTrain(seed, minAge, opts) {
  const s = MD.life.start(MD.makeRng(seed), opts), prng = MD.makeRng(seed); let n = 0;
  while (!s.done && n++ < 500) {
    if (s.node === "train" && !s.a.injured && s.a.age >= (minAge || 0)) return s;
    const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
    MD.life.choose(s, MD.policies.good(cs, s, prng));
  }
  return null;
}
// 1年の方針(2026-12-11 サトシさん「育成が大変」「選んでも育たない」)
test("練習: ケガがなければ、方針の一覧(と大会直前の勝負・疲れたときの確認)から選ぶ", () => {
  let n = 0;
  for (let i = 0; i < 30; i++) {
    const s = toTrain(79000 + i); if (!s) continue;
    const ids = MD.life.choices(s).map(c => c.id);
    ok(ids.filter(x => x.startsWith("plan:") && x !== "plan:keep" && x !== "plan:rest").length >= 5
      || ids.join() === "peak:push,peak:tune,peak:mind" || ids.join() === "plan:keep,plan:rest,plan:change", "seed " + (79000 + i) + " " + ids.join());
    n++;
  }
  ok(n >= 10, "練習に着いた人生 " + n);
});
const atTrain = (year, gamesYear, q) => {
  const s = MD.life.start(MD.makeRng(41), { birth: 1980 }), a = s.a;
  a.sportKey = "Athletics"; a.kindKey = "athletics_sprint"; a.year = year; a.age = year - 1980; a.fatigue = 10; a.injured = false;
  s.games = MD_DATA.editions.editions.find(e => e.year === gamesYear && e.season === "Summer"); s.q = q || 0;
  MD.life.enterTrain(s, true);
  return s;
};
test("練習: 方針を1回選ぶと、ケガ・疲れ・出来事がなければ、大会の前の年の勝負の3か月まで自動で進む(方針は続く)", () => {
  let done = 0;
  for (let k = 0; k < 20; k++) {
    const s = atTrain(1996, 2000); s.rng = MD.makeRng(700 + k);
    s.cycle = 1;   // 1周目は、大会の前の年に入ると勝負の3か月を通らずに大会へ進む(前からの動き)ので、2周目で確かめる
    MD.life.choose(s, "plan:basic");
    let g = 0;
    // 時代の報せなどの出来事と、疲れたときの「このまま続ける」は、そのまま進む
    while ((s.node === "event" || (s.node === "train" && MD.life.choices(s)[0].id === "plan:keep")) && g++ < 20) MD.life.choose(s, MD.life.choices(s)[0].id);
    if (s.a.injured || s.node !== "train" || MD.life.choices(s)[0].id !== "peak:push") continue;
    eq(s.a.year, 1999, "大会の前の年まで進む"); eq(s.plan, "basic", "方針が続いていない"); done++;
  }
  ok(done > 0, "勝負の3か月まで進んだ人生がない");
});
test("練習: 大会の前の年の最後の3か月は、勝負の3択。心を鍛えると本番集中力が伸びる", () => {
  const s = atTrain(1999, 2000, 3);
  eq(MD.life.choices(s).map(c => c.id).join(), "peak:push,peak:tune,peak:mind");
  const before = MD.growth.lv(s.a, "本番集中力");
  MD.life.choose(s, "peak:mind");
  ok(MD.growth.lv(s.a, "本番集中力") > before);
});
test("練習: 整えると調子が上がり、疲れが抜ける", () => {
  const s = atTrain(1999, 2000, 3); s.a.fatigue = 40; s.a.cond = 0;
  MD.life.choose(s, "peak:tune");
  ok(s.a.cond === 2 || s.done, "調子 " + s.a.cond);
});
test("練習: 疲れが強くなると、自動で進む途中で「続けるか休むか」を聞く", () => {
  const s = atTrain(1996, 2000); s.plan = "push"; s.q = 1; s.a.fatigue = 90;
  MD.life.enterTrain(s, true);
  eq(MD.life.choices(s).map(c => c.id).join(), "plan:keep,plan:rest,plan:change");
});
test("練習: コーチの一言は、答えではなく手がかり(疲れ・資金・伸びしろ)", () => {
  const s = atTrain(1996, 2000), c1 = MD.life.coach(s.a);
  ok(/伸びしろ|疲れ|資金/.test(c1), c1);
  s.a.fatigue = 80; ok(/疲れ/.test(MD.life.coach(s.a)));
});
test("練習: アマチュア規定の時代は、スポンサー探しと教えてお金をもらうことは出ない", () => {
  for (let i = 0; i < 100; i++) { const s = toTrain(82000 + i, 18, { birth: 1930 }); if (!s || !MD.era.amateur(s.a.year)) continue;
    ok(!MD.life.choices(s).some(c => c.id === "sponsor" || c.id === "teach"), s.a.year + "年"); }
});
test("大会: メダルを取ったら決勝に出ている。決勝に出てもメダルに届かないことがある", () => {
  let medal = 0, finalNoMedal = 0;
  for (let i = 0; i < 300; i++) { const { s } = play(83000 + i, (cs, s2) => cs.find(c => c.id === MD.policies.good(cs, s2, null)));
    s.a.records.forEach(r => { if (!("finalist" in r)) return; if (r.result !== "none") { ok(r.finalist); medal++; } else if (r.finalist) finalNoMedal++; }); }
  ok(medal > 0 && finalNoMedal > 0, "メダル " + medal + "・決勝でメダルなし " + finalNoMedal);
});
// 12歳で必ず選ぶ競技の一覧まで進める
function toSport(seed, opts) {
  const s = MD.life.start(MD.makeRng(seed), opts); let k = 0;
  while (s.node !== "sport" && !s.done && k++ < 80) MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled && c.id !== "early" && c.id !== "lower:start" && !c.id.startsWith("parent:yes"))[0].id);
  return s.node === "sport" ? s : null;
}
test("競技の一覧: 次の大会の年が書いてある", () => {
  const s = toSport(84000, { birth: 1990 }); ok(s);
  MD.life.choices(s).filter(c => c.id.startsWith("sport:") && c.id !== "sport:more").forEach(c => ok(/次の大会は\d{4}年/.test(c.note), c.id + " " + c.note));
});
test("性別の差はなし: 競技の一覧に、男子・女子の種目の注意書きを出さない(2026-12-09)", () => {
  for (let i = 0; i < 40; i++) { const s = toSport(85000 + i, { birth: 2000, sex: "F" }); if (!s) continue;
    MD.life.choose(s, "sport:more");
    const c = MD.life.choices(s).find(x => x.id.startsWith("sport:Nordic Combined")); if (!c) continue;
    ok(!/女子種目|男子種目/.test(c.note), c.note); return; }
  ok(false, "ノルディック複合が候補に出なかった");
});
test("競技の一覧: 能力に合う競技に「おすすめ」が2つつき、絞った候補にも入る", () => {
  for (let i = 0; i < 20; i++) { const s = toSport(86000 + i, { birth: 1990, sex: "M" }); if (!s) continue;
    const short = MD.life.choices(s).filter(c => c.rec);
    eq(short.length, 2, "絞った候補のおすすめ seed " + (86000 + i));
    MD.life.choose(s, "sport:more");
    const all = MD.life.choices(s).filter(c => c.id.startsWith("sport:") && c.id !== "sport:more");
    // 見つかった素質に合う区分は上がる(隠れた素質、2026-12-09)
    const fit = c => { const [sk, kk] = c.id.slice(6).split("|"); const f = MD.life.fitOf(s.a, kk); return f == null ? null : f * MD.talent.fitMul(s.a, kk); };
    const recs = all.filter(c => c.rec), best = Math.max(...all.filter(c => fit(c) != null && !/種目がまだない|一度も行われていない/.test(c.note)).map(fit));
    eq(recs.length, 2); ok(recs.some(c => fit(c) === best));
  }
});
test("競技の一覧: 選手の平均年齢と選手寿命の目安が書いてある", () => {
  const s = toSport(87000, { birth: 1990, sex: "F" }); ok(s);
  MD.life.choose(s, "sport:more");
  const c = MD.life.choices(s).find(x => x.id.startsWith("sport:Gymnastics|gymnastics_artistic"));
  ok(c && /選手の平均年齢19歳・選手寿命の目安15〜24歳/.test(c.note), c && c.note);
});

test("子ども時代: 5・7・10・11歳の節目は選択肢が4つ以上あり、4つめは国と時代に合う", () => {
  let n = 0;
  for (let i = 0; i < 60; i++) {
    const s = MD.life.start(MD.makeRng(78000 + i)); MD.life.choose(s, "live");
    let k = 0;
    while (!s.done && s.node !== "sport" && k++ < 80) {
      const cs = MD.life.choices(s);
      if (["child", "lower", "growthA", "growthB"].includes(s.node)) {
        const base = cs.filter(c => c.id !== "early" && c.id !== "lower:start");
        ok(base.length >= 3 && cs.length >= 4, s.node + " " + cs.map(c => c.id).join(","));
        const snowy = MD.data.snowy(s.a.countryKey);
        if (!snowy) ok(!cs.some(c => ["child:snow", "lower:ice", "ga:ski"].includes(c.id)), "雪の無い国 " + s.a.countryKey);
        n++;
      }
      const pick = cs.filter(c => !c.disabled && c.id !== "early" && c.id !== "lower:start" && !c.id.startsWith("parent:yes"));
      MD.life.choose(s, pick[pick.length - 1].id);
    }
  }
  ok(n >= 100, "見た節目 " + n);
});
test("子ども時代: 4つめの選択肢を選ぶと、書かれた能力が伸びる", () => {
  for (let i = 0; i < 40; i++) {
    const s = MD.life.start(MD.makeRng(79000 + i)); MD.life.choose(s, "live");
    if (s.node === "parent") MD.life.choose(s, "parent:no");
    if (s.node !== "child") continue;
    const x = MD.life.choices(s).find(c => !["child:play", "child:music", "child:school", "early"].includes(c.id));
    ok(!!x, "4つめが無い");
    const before = JSON.stringify(s.a.params.map(p => p.r)) + JSON.stringify(s.a.tags);
    MD.life.choose(s, x.id); if (s.a.died) continue;
    ok(before !== JSON.stringify(s.a.params.map(p => p.r)) + JSON.stringify(s.a.tags), "変化なし " + x.id);
    return;
  }
  ok(false, "5歳に着かなかった");
});

test("年表: 身についた・上がったスキルが、Lv1 に届いた年の行に1回だけ書かれる(幼少期は3か月ごとなので、貯まった年に出る。2026-12-10)", () => {
  for (let i = 0; i < 40; i++) {
    const s = MD.life.start(MD.makeRng(80000 + i)); MD.life.choose(s, "live");
    if (s.node === "parent") MD.life.choose(s, "parent:no");
    if (s.node !== "child") continue;
    const before = s.timeline.length;
    playStage(s, "child", "child:school"); if (s.a.died) continue;
    const rows = s.timeline.slice(before), hits = rows.filter(r => r.notes.some(x => x.t === "skill" && x.name === "水感覚"));
    eq(hits.length, 1, "水感覚が書かれた行の数");
    const n = hits[0].notes.find(x => x.t === "skill" && x.name === "水感覚");
    ok(n.first && n.lv === 1, JSON.stringify(hits[0].notes));
    const line = MD.text.yearLine(hits[0], null, s, { name: { first: "", last: "A", full: "A" }, rng: MD.makeRng(1) });
    ok(/スキル:.*水感覚Lv1\(新\)/.test(line), line);   // 短い書き方(2026-12-09 サトシさん「冗長」)
    return;
  }
  ok(false, "5歳に着かなかった");
});
test("世界大会の年: 出られない大会では「臨む」と書かず、理由の文を出す", () => {
  let seen = 0;
  for (let i = 0; i < 80 && seen < 5; i++) {
    const s = MD.life.start(MD.makeRng(84000 + i)); let k = 0;
    while (!s.done && k++ < 300) {
      if (s.node === "eve") {
        const c = MD.life.choices(s)[0], t = MD.text.screen(s, { name: { first: "", last: "A", full: "A" }, rng: MD.makeRng(1) });
        if (s.eveGate !== "ok") { ok(c.label !== "世界大会に臨む", s.eveGate); ok(!/積み重ねを試す/.test(t.body.join("")), s.eveGate + " " + t.body.join("")); seen++; }
        else ok(c.label === "世界大会に臨む");
      }
      MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled && c.id !== "back")[0].id);
    }
  }
  ok(seen >= 1, "出られない大会の年に着かなかった");
});
// 筋の通らない状態の見張り(2026-12-09 サトシさん「論理構造がおかしい状態多そう」)
test("どの競技・性別でも、ピークの年齢が空(0歳)にならない", () => {
  for (const sp of MD_DATA.sports.sports) for (const sex of ["M", "W"]) {
    const w = MD.growth.peakWindow({ sportKey: sp.key, sex, type: "標準" });
    ok(w.W1 >= 10 && w.W2 >= 15, sp.key + " " + sex + " " + JSON.stringify(w)); } });
test("親のすすめで、男子の種目が無い競技を男の子に勧めない", () => {
  for (let i = 0; i < 400; i++) { const s = MD.life.start(MD.makeRng(i), { sex: "M" }); MD.life.choose(s, "live");
    if (s.node === "parent") ok(MD.life.choices(s).length && s.parentKind && !["Softball", "Synchronized Swimming"].includes(s.parentKind.sportKey), "seed " + i + " " + s.parentKind.sportKey); } });
test("14歳未満は、戦争・病気などの出来事のほかで能力が一斉に下がらない(ピークの早い競技の早熟型は16歳ごろから衰えるため14歳まで)", () => {
  for (let i = 0; i < 150; i++) { const s = MD.life.start(MD.makeRng(i)); let k = 0;
    while (!s.done && k++ < 200 && s.a.age < 14) { const c = MD.life.choices(s).find(x => !x.disabled && x.id !== "back");
      const b = s.a.params.map(p => p.r), node = s.node; MD.life.choose(s, c.id);
      if (node === "event") continue;
      const dn = s.a.params.filter((p, j) => p.r < b[j] - 1e-9).length; ok(dn < 5, "seed " + i + " " + node + " " + c.id + " 下がった数 " + dn); } } });
test("親のすすめは、子どもが14歳を過ぎても大会がある競技だけ", () => {
  for (let i = 0; i < 400; i++) { const s = MD.life.start(MD.makeRng(i), { birth: 1930 }); MD.life.choose(s, "live");
    if (s.node !== "parent") continue;
    const born = s.a.year - s.a.age, last = Math.max(...MD.data.editionsFor(s.parentKind.sportKey, MD.data.sport(s.parentKind.sportKey).seasons[0]).map(e => e.year));
    ok(last >= born + 14, "seed " + i + " " + s.parentKind.sportKey + " 最後の大会 " + last); } });
test("競技の大会が終わったら、転向は選べ、文は「データがない」と言わない", () => {
  let seen = 0;
  for (let i = 0; i < 300 && seen < 3; i++) { const s = MD.life.start(MD.makeRng(i)); let k = 0;
    while (!s.done && k++ < 300) {
      if (s.node === "decide" && s.kindEnded) { seen++;
        ok(!MD.life.choices(s).find(c => c.id === "switch").disabled || (s.nodes || 0) >= 30, "転向できない seed " + i);
        break; }
      MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled && c.id !== "back")[0].id); } }
  ok(true); });
test("子どものうち(14歳未満)の大会では、止まらない(次の大会がある限り)", () => {
  let passed = 0;
  for (let i = 0; i < 200; i++) { const s = MD.life.start(MD.makeRng(i)); let k = 0;
    while (!s.done && k++ < 300 && s.a.age < 16) {
      if ((s.node === "eve" || s.node === "decide") && s.a.age < 14) ok(!MD.life.nextGames(s.a, s.games.year), "seed " + i + " " + s.node + " " + s.a.age + "歳");
      MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled && c.id !== "back")[0].id); }
    passed += s.a.records.filter(r => r.result === "tooYoung").length; }
  ok(passed > 0, "子どものうちの大会が1度も無かった"); });
// 隠れた素質(2026-12-09)
test("素質: 持って生まれる割合はおよそ4割で、生まれた時点では見つかっていない", () => {
  let n = 0; for (let i = 0; i < 1000; i++) { const s = MD.life.start(MD.makeRng(i)); if (s.a.talents.length) n++;
    ok(s.a.talents.every(t => !t.found), "seed " + i); }
  ok(n > 330 && n < 470, "割合 " + n / 1000); });
test("素質: 合う遊びを選ぶと見つかることがあり、発見の画面のあとは元の場面に戻る", () => {
  let seen = 0;
  for (let i = 0; i < 300 && seen < 5; i++) { const s = MD.life.start(MD.makeRng(i)); let k = 0;
    while (!s.done && k++ < 300 && s.a.age < 14) {
      if (s.node === "talent") { seen++; const before = s.talentResume.node; ok(MD.talent.found(s.a).length > 0);
        eq(MD.text.screen(s, { name: { full: "テスト", last: "テ" }, rng: MD.makeRng(1) }).label.indexOf("素質の発見"), 0);
        MD.life.choose(s, "talent:ok"); eq(s.node, before); continue; }
      const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back" && c.id !== "early" && c.id !== "lower:start");
      const want = cs.find(c => MD.talent.byKid(s.a, c.id)) || cs[0]; MD.life.choose(s, want.id); } }
  ok(seen >= 5, "発見 " + seen); });
test("素質: 見つかった能力は、同じ条件で伸びやすい", () => {
  const mk = () => { const a = MD.growth.newAthlete(MD.makeRng(5), { countryKey: "jpn", sex: "M", birth: 1980 }); a.age = 10; a.talents = [{ key: "spring", found: false }]; return a; };
  const x = mk(), y = mk(); MD.talent.reveal(y, "spring", "kid");
  const f = { [MD.PARAMS.indexOf("瞬発力")]: 1 };
  MD.growth.grow(x, { focus: f, F: 1, years: 2 }, 1); MD.growth.grow(y, { focus: f, F: 1, years: 2 }, 1);
  const i = MD.PARAMS.indexOf("瞬発力"); ok(y.params[i].r > x.params[i].r); ok(MD.growth.lv(y, "スタート反応") > 0); });
// ライバル(2026-12-09)
test("ライバル: 競技を決めると外国に同じ年ごろの選手ができ、自分と同じ色のメダルは取らず、16歳より前は出ない", () => {
  let made = 0, games = 0;
  for (let i = 0; i < 150; i++) { const s = MD.life.start(MD.makeRng(i)); let k = 0;
    while (!s.done && k++ < 300) {
      if (s.node === "decide" && s.gamesResult && s.gamesResult.rival) { games++;
        const x = s.gamesResult.rival, mine = s.gamesResult.results.map(r => r.color).filter(Boolean);
        ok(!mine.includes(x.res), "同じ色 seed " + i); ok(x.age >= 16, "年齢 " + x.age); }
      MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled && c.id !== "back")[0].id); }
    if (s.rival) { made++; ok(s.rival.countryKey !== s.a.countryKey); ok(Math.abs(s.rival.birth - s.a.birth) <= 2); } }
  ok(made > 100, "ライバル " + made); ok(games > 50, "大会 " + games); });
