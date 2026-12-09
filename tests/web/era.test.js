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

// 時代ごとの国の強さ(2026-12-10 サトシさん「国の強さを時代によって変更して」)
(function () {
  test("時代の強さ: 中国の体操は1960年代は弱く、2010年代は強い", () => {
    eq(MD.data.tier("Gymnastics", "china", 1964), "D");
    ok("SA".includes(MD.data.tier("Gymnastics", "china", 2016)), MD.data.tier("Gymnastics", "china", 2016));
  });
  test("時代の強さ: 日本の体操は1964年のほうが2016年より強い", () => {
    ok(MD.data.share("Gymnastics", "japan", 1964) > MD.data.share("Gymnastics", "japan", 2016));
  });
  test("時代の強さ: 1975年の画面のヒントは未来を含まない(中国の体操は実績なし)", () => {
    eq(MD.data.knownShare("Gymnastics", "china", 1975), null);
    ok("SA".includes(MD.data.tier("Gymnastics", "china", 1988)), "本当の強さは1988年に高い");
  });
  test("時代の強さ: 年を渡さなければ全時代の値のまま", () => {
    eq(MD.data.tier("Swimming", "australia"), "A");
  });
  test("時代の難しさ: 出場国が少ない昔の大会ほどメダルのラインが低い", () => {
    ok(MD.judge.borderFor("Athletics", false, 1908) < MD.judge.borderFor("Athletics", false, 2016));
    ok(MD.data.fieldShift("Athletics", 1908) >= MD.tuning.ERA.lo);
  });
  test("時代の強さ: 目標との距離の代表の線は、大会の判定と同じ", () => {
    const s = MD.life.start(MD.makeRng(11), { birth: 1960, countryKey: "china" });
    const a = s.a; a.sportKey = "Gymnastics";
    const ed = MD_DATA.editions.editions.find(e => e.year === 1988 && e.season === "Summer");
    a.kindKey = MD_DATA.sports.eventKinds[ed.events.find(id => MD_DATA.editions.events[id].sport === "Gymnastics")];
    a.year = 1988; a.age = 28;
    eq(MD.judge.lines(a).R, MD.judge.gates(a, ed).R);
  });
})();
