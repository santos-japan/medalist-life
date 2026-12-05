for (const [c, y] of [["japan", 1950], ["japan", 2020], ["usa", 1900], ["kenya", 1960]]) {
  test(`平均寿命が実データと1歳以内 ${c} ${y}`, () => near(MD.mortality.lifeExpectancy(MD.mortality.table(c, y)), MD.data.life(c, y), 1.0));
}
test("全部の国・年で表が作れる", () => {
  for (const c of MD.data.countries()) for (const y of [1880, 1950, 2030]) {
    const q = MD.mortality.table(c.key, y); ok(q.length === 111 && q.every(v => v >= 0 && v <= 1), c.key + y); eq(q[110], 1); } });
test("年齢とともに上がる", () => { const q = MD.mortality.table("japan", 2000); ok(q[80] > q[40] && q[40] > q[20]); });
test("5歳未満は 0歳に6割", () => { const q = MD.mortality.table("kenya", 1960), U = MD.data.u5("kenya", 1960) / 100;
  near(q[0], U * 0.6, 1e-9); near(1 - (1 - q[0]) * Math.pow(1 - q[1], 4), U, 1e-9); });
test("選手は一般より低い", () => {
  const a = MD.growth.newAthlete(MD.makeRng(1), { countryKey: "japan", sex: "M", birth: 1960 }); a.age = 30; a.year = 1990;
  near(MD.mortality.deathProb(a), MD.mortality.table("japan", 1990)[30] * 0.7, 1e-12); });
test("戦争の時代は 18〜45 歳で ×3", () => {
  const a = MD.growth.newAthlete(MD.makeRng(1), { countryKey: "japan", sex: "M", birth: 1915 }); a.age = 25; a.year = 1940;
  near(MD.mortality.deathProb(a), MD.mortality.table("japan", 1940)[25] * 0.7 * 3, 1e-12); });
