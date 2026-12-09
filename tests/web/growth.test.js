const PI = n => MD.PARAMS.indexOf(n);
const newA = (seed, o) => MD.growth.newAthlete(MD.makeRng(seed), Object.assign({ countryKey: "japan", sex: "M", birth: 2000 }, o || {}));
test("表示値は仕様の例どおり", () => { eq(MD.growth.display(0.2), 22); eq(MD.growth.display(0.5), 69); eq(MD.growth.display(0.9), 230); eq(MD.growth.display(0.99), 461); });
test("同じ種なら同じ選手", () => {
  eq(JSON.stringify(newA(5, { sex: "F" })), JSON.stringify(newA(5, { sex: "F" }))); });
test("誕生時の値の範囲", () => {
  for (let s = 1; s <= 200; s++) {
    const a = newA(s, { countryKey: "kenya", birth: 1900 + s % 100 });
    ok(a.params.length === 16 && a.params.every(p => p.C >= 40 && p.C <= 100 && p.r > 0 && p.r < 0.5), "seed " + s);
    ok(a.params[PI("頑丈さ")].r >= 0.04 && a.params[PI("頑丈さ")].r <= 0.22, "頑丈さ " + a.params[PI("頑丈さ")].r);
    ok(a.finalH > 120 && a.finalH < 230 && a.bmi >= 17.5 && a.bmi <= 28, "体格 " + s);
    ok(["早熟", "標準", "晩成"].includes(a.type));
  } });
test("誕生時: 頑丈さがいつも突出しない(ほかのどれよりも高いのは2割以下。2026-12-09 サトシさんの指摘)", () => {
  let top = 0; const N = 400;
  for (let s = 1; s <= N; s++) { const a = newA(5000 + s, { countryKey: "kenya", birth: 1950 });
    const v = a.params.map(p => MD.growth.display(p.r)); const others = v.filter((_, i) => i !== PI("頑丈さ")); if (v[PI("頑丈さ")] > Math.max(...others)) top++; }
  ok(top / N <= 0.2, "頑丈さが最大 " + top + "/" + N);
});
test("成長は (1 − r) で鈍る", () => {
  const a = newA(1); a.age = 15;
  a.params[0].r = 0.2; MD.growth.grow(a, { focus: { 0: 1 }, F: 1, years: 1 }, 1); const d1 = a.params[0].r - 0.2;
  a.params[0].r = 0.8; MD.growth.grow(a, { focus: { 0: 1 }, F: 1, years: 1 }, 1); const d2 = a.params[0].r - 0.8;
  ok(d1 > d2 * 3); ok(a.params[0].r < 1); });
test("スキルと専門が伸びる", () => {
  const a = newA(2); a.age = 16; a.sportKey = "Swimming"; a.kindKey = "Swimming";
  MD.growth.grow(a, { focus: {}, F: 1, years: 2, tagGain: 1, specGain: 1, tagPick: "水感覚" }, 1);
  ok(a.tags["水感覚"] > a.tags["リズム感"]); ok(a.spec > 0 && a.spec < 1); });
test("年齢係数", () => {
  const a = newA(1); a.type = "標準";
  a.age = 10; eq(MD.growth.ageCoef(a, PI("筋力")), 0.5); eq(MD.growth.ageCoef(a, PI("柔軟性")), 0.7); eq(MD.growth.ageCoef(a, PI("平衡感覚")), 0.7);
  a.age = 14; eq(MD.growth.ageCoef(a, PI("筋力")), 1.2); a.type = "早熟"; near(MD.growth.ageCoef(a, PI("筋力")), 1.44, 1e-9); });
test("ピークを過ぎると衰え、頑丈さは衰えない", () => {
  const a = newA(1, { birth: 1960 });
  a.sportKey = "Swimming"; a.kindKey = "Swimming"; a.age = 40; a.tags["水感覚"] = 4; a.spec = 0.5;
  const before = a.params.map(p => p.r); MD.growth.decline(a, 3);
  ok(a.params[PI("スピード")].r < before[PI("スピード")]);
  eq(a.params[PI("頑丈さ")].r, before[PI("頑丈さ")]);
  ok(a.tags["水感覚"] < 4 && a.spec < 0.5);
  ok((4 - a.tags["水感覚"]) / 4 < (before[PI("スピード")] - a.params[PI("スピード")].r) / before[PI("スピード")], "スキルは半分の速さ"); });
test("身長は到達率どおり", () => {
  const a = newA(1); a.finalH = 170;
  a.age = 12; near(MD.growth.height(a), 170 * 0.87, 0.2); a.age = 20; eq(MD.growth.height(a), 170);
  a.sex = "F"; a.age = 11; near(MD.growth.height(a), 170 * 0.87, 0.2); });
test("体重とランク", () => {
  const a = newA(3); a.age = 25; a.finalH = 180; a.bmi = 22; eq(MD.growth.weight(a), 71);
  a.sportKey = "Athletics"; a.kindKey = "athletics_sprint";
  a.params[PI("瞬発力")] = { C: 100, r: 0.9 }; eq(MD.growth.rank(a, PI("瞬発力")), "S");   // 90 − 9 = 81
  a.params[PI("瞬発力")] = { C: 80, r: 0.5 }; eq(MD.growth.rank(a, PI("瞬発力")), "D");    // 40 − 9 = 31
  a.params[PI("瞬発力")] = { C: 80, r: 0.45 }; eq(MD.growth.rank(a, PI("瞬発力")), "E");   // 36 − 9 = 27
});
test("伸びしろの言葉", () => { eq(MD.growth.growthWord(0.3), "伸びしろが多い"); eq(MD.growth.growthWord(0.6), "まだ伸びる"); eq(MD.growth.growthWord(0.85), "伸びしろは少ない"); });
