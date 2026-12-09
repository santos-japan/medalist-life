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
