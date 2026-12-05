test("バイアスロン→クロカン", () => { const c = MD.transfer.cover("Biathlon", "Cross Country Skiing"); near(c, 0.64, 0.03); near(MD.transfer.lossYears(c, 0), 1.8, 0.15); });
test("クロカン→ノルディック複合", () => near(MD.transfer.cover("Cross Country Skiing", "Nordic Combined"), 0.60, 0.05));
test("競泳→水球", () => near(MD.transfer.cover("Swimming", "Water Polo"), 0.41, 0.05));
test("ノルディック複合→ジャンプ(複合→構成)", () => near(MD.transfer.cover("Nordic Combined", "Ski Jumping"), 0.51, 0.03));
test("フェンシング→近代五種(継承)", () => near(MD.transfer.cover("Fencing", "Modern Pentathlon"), 0.25, 0.04));
test("体操→射撃は低い", () => near(MD.transfer.cover("gymnastics_artistic", "Shooting"), 0.18, 0.05));
test("向きで値が違う", () => ok(Math.abs(MD.transfer.cover("Swimming", "Water Polo") - MD.transfer.cover("Water Polo", "Swimming")) > 0.01));
test("上限は 0.9 、同じ区分は 0.9", () => { eq(MD.transfer.cover("Swimming", "Swimming"), 0.9);
  for (const a of ["Swimming", "Biathlon", "Judo"]) for (const b of ["Water Polo", "Cross Country Skiing", "Wrestling"]) { const c = MD.transfer.cover(a, b); ok(c >= 0 && c <= 0.9, a + b); } });
test("技術習得力Lv5で3割減", () => near(MD.transfer.lossYears(0.5, 5), 5 * 0.5 * 0.7, 1e-9));
test("転向すると専門が減り、再訓練の期間がつく", () => {
  const a = MD.growth.newAthlete(MD.makeRng(3), { countryKey: "japan", sex: "M", birth: 1980 });
  a.sportKey = "Biathlon"; a.kindKey = "Biathlon"; a.spec = 0.8; a.year = 2005;
  MD.transfer.apply(a, "Cross Country Skiing");
  eq(a.sportKey, "Cross Country Skiing"); eq(a.kindKey, "Cross Country Skiing");
  near(a.spec, 0.8 * 0.3 * MD.transfer.cover("Biathlon", "Cross Country Skiing"), 1e-9); eq(a.retrainUntil, 2007);
  eq(a.pastSports.join(), "Biathlon"); });
