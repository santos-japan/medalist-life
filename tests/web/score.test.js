test("仕様の確率の例(金の差 6 のとき)", () => {
  const keep = MD.tuning.GOLD_GAP; MD.tuning.GOLD_GAP = 6;
  try {
    const p = MD.judge.medalProbs(78, 84); near(p.medal, 0.182, 0.005); near(p.gold, 0.047, 0.003);
    near(MD.judge.medalProbs(65, 84).medal, 0.0086, 0.001);
    near(p.silver + p.bronze + p.gold, p.medal, 1e-9); near(p.silver / (p.silver + p.bronze), 0.45, 1e-9);
  } finally { MD.tuning.GOLD_GAP = keep; } });
test("金のラインは M + 金の差", () => near(MD.judge.medalProbs(84 + MD.tuning.GOLD_GAP, 84).gold, 0.5, 1e-9));
function grown(seed, cMul) {
  const a = MD.growth.newAthlete(MD.makeRng(seed), { countryKey: "japan", sex: "M", birth: 1990 });
  a.sportKey = "Swimming"; a.kindKey = "Swimming"; a.age = 22; a.finalH = 186;
  a.params.forEach(p => { p.C = 80 * cMul; p.r = 0.85; }); MD.TAGS.forEach(t => a.tags[t] = 4); a.spec = 0.8; a.fatigue = 20; return a; }
test("上限が高いほど点が高い(決定2)", () => ok(MD.score.total(grown(1, 1.15)) - MD.score.total(grown(1, 0.85)) > 8));
test("ドーピングは +6", () => { const a = grown(1, 1), s = MD.score.total(a); a.doped = true; near(MD.score.total(a) - s, 6, 1e-9); });
test("ケガは −10", () => { const a = grown(1, 1), s = MD.score.total(a); a.injured = true; near(s - MD.score.total(a), 10, 1e-9); });
test("複数種目の疲れ", () => { const a = grown(1, 1);
  near(MD.score.total(a, { eventIndex: 0 }) - MD.score.total(a, { eventIndex: 2 }), 4 - 0.4 * 4 * 2, 1e-9);
  a.tags["連戦耐性"] = 5; near(MD.score.total(a, { eventIndex: 2 }), MD.score.total(a), 1e-9); });
test("体格の補正は −10〜+5", () => { const a = grown(1, 1);
  for (const h of [140, 170, 186, 200, 230]) { a.finalH = h; const b = MD.score.body(a); ok(b >= -10 && b <= 5, String(h)); }
  a.sportKey = "Aeronautics"; a.kindKey = "Aeronautics"; eq(MD.score.body(a), 0); });
test("能力の重みが無い区分は全能力の平均", () => { const a = grown(1, 1); a.sportKey = "Polo"; a.kindKey = "Polo";
  ok(isFinite(MD.score.base(a)) && MD.score.base(a) > 0); });
test("関門の順番", () => {
  const a = grown(1, 1); const ed = y => MD.data.editionsFor("Swimming", "Summer").find(e => e.year === y);
  eq(MD.judge.gates(a, ed(1940)).reason, "cancelled");
  a.countryKey = "usa"; eq(MD.judge.gates(a, ed(1980)).reason, "boycott");
  a.countryKey = "japan"; a.age = 12; eq(MD.judge.gates(a, ed(2000)).reason, "tooYoung");
  a.age = 22; a.params.forEach(p => p.r = 0.3); eq(MD.judge.gates(a, ed(2000)).reason, "belowQ"); });
test("性別の差はなし: 女子の種目が始まる前の年でも出られる(2026-12-09)", () => {
  const a = grown(2, 1); a.sex = "F"; a.sportKey = "Judo"; a.kindKey = "Judo";
  const ed = y => MD.data.editionsFor("Judo", "Summer").find(e => e.year === y);
  ok(MD.judge.gates(a, ed(1984)).reason !== "noWomen"); ok(MD.judge.gates(a, ed(1988)).reason !== "noWomen"); });
test("強い国は代表のラインが高い", () => { const a = grown(1, 1); a.countryKey = "usa";
  const e = MD.data.editionsFor("Swimming", "Summer").find(x => x.year === 2000); eq(MD.judge.gates(a, e).R, 80); });
test("決勝は種で決まり、強いほど取りやすい", () => {
  const a = grown(1, 1.15), b = grown(1, 0.85);
  const count = x => { const r = MD.makeRng(9); let n = 0; for (let i = 0; i < 2000; i++) if (MD.judge.final(x, r, 0)) n++; return n; };
  eq(count(a), count(a)); ok(count(a) > count(b)); });
test("団体は国の点数が効く", () => {
  const a = grown(1, 1); a.sportKey = "Basketball"; a.kindKey = "Basketball";
  const S = MD.score.total(a);
  a.countryKey = "usa"; near(MD.judge.teamScore(a, S), 0.35 * S + 0.65 * 88, 1e-9);
  eq(MD.judge.borderFor("Basketball", true), MD.tuning.M_TEAM); eq(MD.judge.borderFor("Swimming", false), MD.tuning.M_DEFAULT);
  eq(MD.judge.borderFor("Shooting", false), MD.tuning.M.Shooting); });
