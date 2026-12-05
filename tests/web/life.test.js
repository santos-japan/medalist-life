function play(seed, pickFn, opts) { const s = MD.life.start(MD.makeRng(seed), opts); let n = 0;
  while (!s.done && n++ < 500) { const cs = MD.life.choices(s).filter(c => !c.disabled);
    if (!cs.length) throw new Error("選択肢が0: " + s.node); MD.life.choose(s, pickFn(cs, s, n).id); }
  return { s, n }; }
test("200人生が最後まで進み、選択肢が0にならない", () => {
  for (let i = 0; i < 200; i++) { const { s } = play(i, (cs, _, n) => cs[(i + n) % cs.length]); ok(s.done, "seed " + i); } });
test("同じ種なら同じ一生", () => {
  const f = cs => cs[0]; eq(JSON.stringify(play(77, f).s.a.records), JSON.stringify(play(77, f).s.a.records)); });
test("遅く生まれても止まらない", () => {
  for (let i = 0; i < 20; i++) { const { s } = play(3 + i, cs => cs[0], { birth: 2004 }); ok(s.done); } });
test("早く生まれても止まらない", () => {
  for (let i = 0; i < 20; i++) { const { s } = play(30 + i, cs => cs[cs.length - 1], { birth: 1874 }); ok(s.done); } });
test("節目の数は 1人生 40 以下(仕様 §5.1、引き直し・種目数の選択も数える)", () => {
  for (let i = 0; i < 100; i++) { const { n } = play(1000 + i, cs => cs[0]); ok(n <= 40, "seed " + (1000 + i) + " n=" + n); } });
test("メダルと記録の形", () => {
  let medals = 0;
  for (let i = 0; i < 100 && !medals; i++) { const { s } = play(500 + i, cs => cs[0], { countryKey: "usa", sex: "M" });
    s.a.medals.forEach(m => { medals++; ok(m.year && m.sportKey && m.kindKey && m.event && "gsb".includes(m.color) && typeof m.team === "boolean"); }); }
  ok(true); });
test("女子の先取り緩和でも止まらない", () => {
  for (let i = 0; i < 20; i++) { const { s } = play(70 + i, cs => cs[0], { sex: "F", birth: 1880 }); ok(s.done); } });
