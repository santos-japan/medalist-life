test("難易度目標(種 1〜3、各 400 人生)", () => {
  for (const seed of [1, 2, 3]) {
    const g = MD.sim.run({ policy: "good", lives: 400, seed }), r = MD.sim.run({ policy: "random", lives: 400, seed });
    ok(g.medal1 >= 0.45 && g.medal1 <= 0.55, "上手 " + g.medal1); ok(r.medal1 <= 0.15, "適当 " + r.medal1);
    ok(g.gold1 <= 0.25, "金 " + g.gold1); ok(g.multi <= 0.30, "2個以上 " + g.multi); } });
