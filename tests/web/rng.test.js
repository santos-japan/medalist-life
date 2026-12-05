test("同じ種なら同じ列", () => { const a = MD.makeRng(42), b = MD.makeRng(42);
  for (let i = 0; i < 100; i++) eq(a.next(), b.next()); });
test("違う種なら違う列", () => ok(MD.makeRng(1).next() !== MD.makeRng(2).next()));
test("gauss の平均と分散", () => { const r = MD.makeRng(7); let s = 0, s2 = 0;
  for (let i = 0; i < 20000; i++) { const g = r.gauss(); s += g; s2 += g * g; }
  near(s / 20000, 0, 0.03); near(s2 / 20000, 1, 0.05); });
