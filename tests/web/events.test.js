// 出来事33種(仕様 §11、段階4。子ども時代の6種は 2026-12-09、資金の4種は 2026-12-10 に追加)
(function () {
  let cache = null;
  function lives() {
    if (cache) return cache;
    cache = [];
    for (let i = 0; i < 1000; i++) {
      const s = MD.life.start(MD.makeRng(20000 + i)), prng = MD.makeRng(i);
      let k = 0;
      while (!s.done && k++ < 400) {
        const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
        MD.life.choose(s, i % 2 ? MD.policies.good(cs, s, prng) : prng.pick(cs).id);
      }
      cache.push(s);
    }
    return cache;
  }
  test("出来事: 33種がある", () => {
    eq(MD.events.list.length, 33);
    eq(new Set(MD.events.list.map(e => e.key)).size, 33);
  });
  test("出来事: 1,000人生で33種すべてが出る", () => {
    const seen = new Set();
    lives().forEach(s => s.evHistory.forEach(k => seen.add(k)));
    const miss = MD.events.list.map(e => e.key).filter(k => !seen.has(k));
    eq(miss.join("・"), "");
  });
  test("出来事: 15歳まで生きた人生の平均は5〜9回、最大は上限(EVENTS.max)まで", () => {
    const xs = lives().filter(s => (s.a.deathAge || 99) >= 15).map(s => s.evHistory.length);
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    ok(mean >= 5 && mean <= 9, "平均 " + mean.toFixed(2));
    ok(Math.max(...xs) <= MD.tuning.EVENTS.max, "最大 " + Math.max(...xs));   // 2026-12-10 練習が1年ごとになり上限を 16 に(前は最大12)
  });
  test("出来事: 時代の外では出ない", () => {
    lives().forEach(s => s.evLog.forEach(e => {
      if (e.key === "amateur" || e.key === "work") ok(e.year <= 1987, e.key + " " + e.year);
      if (e.key === "war") ok(MD.era.inWar(e.year) || MD.era.inWar(e.year + 1), "war " + e.year);
    }));
    lives().forEach(s => s.log.filter(l => /剥奪/.test(l.text)).forEach(l => ok(l.year >= 1968, "剥奪 " + l.year)));
  });
  test("出来事: 節目の数は1人生150以下", () => {
    lives().forEach((s, i) => ok((s.nodes || 0) <= 150, "seed " + (20000 + i) + " " + s.nodes));
  });
})();
test("出来事: 大会のあとの出来事は、記事と判断の画面のあとに出る", () => {
  let n = 0;
  for (let i = 0; i < 300; i++) {
    const s = MD.life.start(MD.makeRng(40000 + i)), prng = MD.makeRng(i);
    let k = 0, prev = null;
    while (!s.done && k++ < 400) {
      if (s.node === "event" && s.evNext && s.evNext.startsWith("decide")) { n++; eq(prev, "decide"); }
      prev = s.node;
      const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
      MD.life.choose(s, MD.policies.good(cs, s, prng));
    }
  }
  ok(n > 0, "大会のあとの出来事が出なかった");
});
