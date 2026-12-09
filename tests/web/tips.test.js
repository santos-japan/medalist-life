// 「実は…」の豆知識
(function () {
  const games = (countryKey, gate, year) => ({ node: "decide", a: { countryKey, year }, gamesResult: { gate, year, results: [] } });
  const event = (countryKey, evKey, year) => ({ node: "event", evKey, a: { countryKey, year } });
  const idOf = s => { const t = MD.tips.pick(s); const x = MD.tips.list.find(e => e.text === t); return x ? x.id : null; };

  test("豆知識: 24個あり、番号が重ならない", () => {
    eq(MD.tips.list.length, 24);
    eq(new Set(MD.tips.list.map(t => t.id)).size, 24);
  });
  test("豆知識: 禁止の言葉・感嘆符が無い", () => {
    MD.tips.list.forEach(t => ok(!/オリンピ|Olympic|IOC|[!！]/.test(t.text), t.id + " " + t.text));
  });
  test("豆知識: 場面ごとに合うものが出る", () => {
    const cases = [
      [games("germany", "boycott", 1920), 1], [games("germany", "boycott", 1924), 1], [games("germany", "boycott", 1948), 2],
      [games("japan", "boycott", 1948), 3], [games("france", "cancelled", 1940), 4], [games("usa", "boycott", 1980), 5],
      [games("japan", "boycott", 1980), 5], [games("russia", "boycott", 1984), 6], [games("cuba", "boycott", 1984), 6],
      [games("tanzania", "boycott", 1976), 7], [games("south_africa", "boycott", 1976), 8], [games("south_africa", "boycott", 1980), 8],
      [games("zimbabwe", "boycott", 1972), 9], [games("china", "boycott", 1980), 10], [games("taiwan", "ok", 1988), 11],
      [games("germany", "ok", 1960), 12], [games("germany", "belowQ", 1964), 12], [event("germany", "dope", 1980), 13],
      [event("usa", "dope", 1960), 14], [event("usa", "amateur", 1950), 15], [event("usa", "sponsor", 1996), 16],
      [games("russia", "boycott", 1936), 17], [games("russia", "ok", 1992), 18], [games("serbia", "boycott", 1992), 19],
      [games("iraq", "boycott", 1956), 20], [games("north_korea", "boycott", 1988), 21], [games("ethiopia", "boycott", 1988), 21],
      [games("usa", "noWomen", 1920), 22],
    ];
    cases.forEach(([s, id]) => eq(idOf(s), id));
  });
  test("豆知識: 当てはまらない場面では出ない", () => {
    [games("taiwan", "boycott", 1980), games("germany", "ok", 1972), event("usa", "dope", 1990), event("germany", "dope", 1990),
      { node: "train", a: { countryKey: "germany", year: 1920 }, gamesResult: { gate: "boycott", year: 1920, results: [] } },
      games("usa", "ok", 1980)].forEach(s => eq(MD.tips.pick(s), null));
  });
  test("豆知識: 画面の文に添えられ、画面に「実は…」が出る", () => {
    const s = MD.life.start(MD.makeRng(5));
    Object.assign(s.a, { countryKey: "germany", sportKey: "Boxing", kindKey: "Boxing", age: 22 });
    s.node = "decide"; s.nextGames = null; s.gamesResult = { year: 1948, gate: "boycott", results: [] };
    const t = MD.text.screen(s, { name: { first: "A", last: "B", full: "A B" }, rng: MD.makeRng(1) });
    ok(/1948年/.test(t.tip || ""), String(t.tip));
  });
})();
