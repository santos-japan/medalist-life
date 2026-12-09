// 画面側の部品(src/ui)のテスト
(function () {
  const pool = { pools: { "modern:F": { first: ["Aoi", "Rin"], last: ["Ito", "Mori"] } }, exclude: ["Aoi Ito"] };
  test("名前: 実在のフルネームは出さない", () => {
    const r = MD.makeRng(1);
    for (let i = 0; i < 30; i++) ok(MD.names.make(r, pool, "F", 1990, new Set()).full !== "Aoi Ito");
  });
  test("名前: 同じページで同じ名前は二度出さない", () => {
    const r = MD.makeRng(2), used = new Set(), seen = new Set();
    for (let i = 0; i < 3; i++) { const n = MD.names.make(r, pool, "F", 1990, used).full; ok(!seen.has(n), n); seen.add(n); }
  });
  test("名前: プールが無い国でも名前が付く", () => {
    const n = MD.names.make(MD.makeRng(3), null, "M", 1900, new Set());
    ok(n.first && n.last && n.fallback);
    const m = MD.names.make(MD.makeRng(3), pool, "M", 1990, new Set());   // 性別のプールが無い
    ok(m.first && m.fallback);
  });
  test("名前: 時代の区切り", () => {
    eq(MD.names.eraOf(1947), "prewar"); eq(MD.names.eraOf(1948), "postwar");
    eq(MD.names.eraOf(1972), "coldwar"); eq(MD.names.eraOf(1996), "modern");
  });
  test("国名は時代で変わる", () => {
    eq(MD.names.countryName("russia", 1980), "ソ連"); eq(MD.names.countryName("russia", 2000), "ロシア");
    eq(MD.names.countryName("japan", 1900), "日本"); eq(MD.names.countryName("zimbabwe", 1960), "ローデシア");
    eq(MD.names.countryName("nowhere", 1960), "nowhere");
  });
})();

// 状態の表示
(function () {
  function athleteState(lvSelf) {
    const s = MD.life.start(MD.makeRng(5)); s.a.age = 20; s.a.sportKey = "Swimming"; s.a.kindKey = "Swimming";
    s.a.tags["自己管理"] = lvSelf; s.a.fatigue = 42; return s;
  }
  test("状態: 自己管理が低いと疲れは概数", () => {
    for (let i = 0; i < 20; i++) {
      const v = MD.status.view(athleteState(1), MD.makeRng(i));
      ok(/^およそ \d+$/.test(v.fatigue), v.fatigue);
      const n = +v.fatigue.split(" ")[1];
      ok(n % 5 === 0 && Math.abs(n - 42) <= 5, v.fatigue);
    }
  });
  test("状態: 概数のずれ方はばらつく", () => {
    const seen = new Set();
    for (let i = 0; i < 30; i++) seen.add(MD.status.view(athleteState(1), MD.makeRng(i)).fatigue);
    eq(seen.size, 2, [...seen].join("、"));   // 42 なら 40 か 45
  });
  test("状態: 自己管理が高いと正確", () => eq(MD.status.view(athleteState(3), MD.makeRng(1)).fatigue, "42"));
  test("状態: 16能力が出て、上限は出ない", () => {
    const v = MD.status.view(athleteState(3), MD.makeRng(1));
    eq(v.params.length, 16);
    ok(v.params.every(p => "SABCDE".includes(p.rank) && p.rank.length === 1 && Number.isInteger(p.value)));
    ok(v.params.every(p => !("C" in p) && !("r" in p)));
  });
  test("状態: 競技を選ぶ前はランクなし", () => {
    const s = MD.life.start(MD.makeRng(5));
    ok(MD.status.view(s, MD.makeRng(1)).params.every(p => p.rank === null));
  });
  test("状態: 体格と調子の言葉", () => {
    const s = athleteState(3); s.a.cond = 2;
    const v = MD.status.view(s, MD.makeRng(1));
    ok(/^身長 \d+\.\dcm・体重 \d+kg$/.test(v.body), v.body);
    eq(v.cond, "とても良い");
  });
  test("状態: スキルは Lv 0.5 以上だけ、高い順", () => {
    const s = athleteState(3); s.a.tags = { "自己管理": 3, "水感覚": 1.26, "勝負勘": 0.2 };
    const v = MD.status.view(s, MD.makeRng(1));
    eq(v.tags.length, 2); eq(v.tags[0].name, "自己管理"); eq(v.tags[1].lv, 1.3);
  });
})();
