// 時代と国の条件(段階4、2026-12-09 OK)
test("時代: アマチュア規定は 1987 年まで", () => { ok(MD.era.amateur(1984)); ok(MD.era.amateur(1987)); ok(!MD.era.amateur(1988)); });
test("時代: 検査の段階", () => { eq(MD.era.testing(1964), 0); eq(MD.era.testing(1968), 1); eq(MD.era.testing(1999), 1); eq(MD.era.testing(2000), 2); });
test("時代: 発覚の確率", () => { eq(MD.era.detectProb(1960), 0); eq(MD.era.detectProb(1980), 0.18); eq(MD.era.detectProb(2008), 0.35); });
test("時代: 国が指示するドーピング", () => {
  ok(MD.era.stateDoping("germany", 1976)); ok(!MD.era.stateDoping("germany", 1992)); ok(!MD.era.stateDoping("japan", 1976)); });
test("時代: 国の支援制度", () => { ok(MD.era.statePrograms("russia", 1960)); ok(!MD.era.statePrograms("russia", 1930)); });
test("時代: 国の体制の変わり目", () => { ok(MD.era.regimeChange("russia", 1991)); ok(!MD.era.regimeChange("japan", 1991)); });
test("時代: 参加した国かどうか(14〜40歳)", () => {
  ok(MD.era.participatedBetween("usa", 1920, 1950)); ok(!MD.era.participatedBetween("turkmenistan", 1917, 1943)); });
