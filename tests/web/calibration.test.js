// 難易度目標(決めたときと同じ 1,000 人生 × 種 1〜3)。400 人生だと種によるばらつきが ±2% ほどあり、境目で外れるため
for (const seed of [1, 2, 3]) {
  test("難易度目標 種" + seed + "(1,000 人生)", () => {
    const g = MD.sim.run({ policy: "good", lives: 1000, seed }), r = MD.sim.run({ policy: "random", lives: 1000, seed });
    ok(g.medal1 >= 0.45 && g.medal1 <= 0.55, "上手 " + g.medal1 + " 金 " + g.gold1 + " 2個以上 " + g.multi + " 適当 " + r.medal1 + " 節目 " + g.meanNodes.toFixed(1)); ok(r.medal1 <= 0.15, "適当 " + r.medal1);
    ok(g.gold1 <= 0.25, "金 " + g.gold1); ok(g.multi <= 0.30, "2個以上 " + g.multi);
    console.log("種" + seed, "上手", g.medal1, "金", g.gold1, "2個以上", g.multi, "適当", r.medal1, "節目", g.meanNodes.toFixed(1)); });
}
