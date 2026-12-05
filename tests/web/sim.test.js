test("同じ種なら同じ集計", () => eq(JSON.stringify(MD.sim.run({ policy: "good", lives: 50, seed: 9 })), JSON.stringify(MD.sim.run({ policy: "good", lives: 50, seed: 9 }))));
test("上手は適当よりメダルが多い", () => {
  const g = MD.sim.run({ policy: "good", lives: 300, seed: 1 }), r = MD.sim.run({ policy: "random", lives: 300, seed: 1 });
  ok(g.medal1 > r.medal1 + 0.1, `${g.medal1} vs ${r.medal1}`); });
