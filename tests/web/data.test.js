const C = k => MD.data.countries().find(c => c.key === k);
test("国はまとめてある", () => { ok(C("russia").nocs.includes("URS")); ok(C("germany").nocs.includes("GDR")); ok(!C("unknown")); ok(!C("refugee_team"));
  for (const c of MD.data.countries()) ok(!c.nocs.some(n => ["", "EOR", "ROT", "IOA", "UNK"].includes(n)), "除く NOC: " + c.key); });
test("香港は中国と別", () => { ok(C("hong_kong").nocs.includes("HKG")); ok(!C("china").nocs.includes("HKG")); });
test("ボイコットが見える", () => {
  const e80 = MD.data.editionsFor("Athletics", "Summer").find(e => e.year === 1980);
  ok(!MD.data.participates("usa", e80)); ok(MD.data.participates("russia", e80)); });
test("中止大会も入り、1906は入らない", () => {
  const ys = MD.data.editionsFor("Athletics", "Summer").map(e => e.year);
  ok(ys.includes(1940)); ok(!ys.includes(1906)); });
test("女子の開始年", () => { eq(MD.data.womenFrom("Judo"), 1992); eq(MD.data.womenFrom("Athletics"), 1928); eq(MD.data.womenFrom("Baseball"), null); });
test("強さの段階", () => { eq(MD.data.tier("Swimming", "usa"), "S"); eq(MD.data.tier("Judo", "japan"), "A"); eq(MD.data.tier("Judo", "iceland"), "D"); });
test("実データの値", () => { near(MD.data.life("japan", 1950), 59.2, 0.1); near(MD.data.heightMean("japan", "M", 1896), 156.2, 0.05); });
test("欠けた国でも数が返る", () => {
  for (const c of MD.data.countries()) {
    ok(isFinite(MD.data.gdp(c.key, 1930)), c.key); ok(isFinite(MD.data.heightMean(c.key, "F", 2000)), c.key);
    ok(isFinite(MD.data.life(c.key, 1900)), c.key); ok(isFinite(MD.data.u5(c.key, 2030)), c.key);
  } });
test("E は 0.7〜1.3", () => {
  for (const c of MD.data.countries()) for (const y of [1900, 1960, 2020]) {
    const e = MD.data.efficiency({ countryKey: c.key, sportKey: "Swimming", year: y });
    ok(e >= 0.7 && e <= 1.3, c.key + y); } });
test("雪のある国: 寒い月の気温か、冬の競技のメダル記録で決まる", () => {
  eq(MD.data.snowy("south_sudan"), false); eq(MD.data.snowy("jamaica"), false); eq(MD.data.snowy("brazil"), false);
  eq(MD.data.snowy("japan"), true); eq(MD.data.snowy("kosovo"), true);
  ok(MD.data.coldestC("australia") > 8, "オーストラリアは気温では雪なし"); eq(MD.data.snowy("australia"), true);
});
