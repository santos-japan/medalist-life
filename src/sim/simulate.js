// 人生を回して集計する(種つき。同じ設定なら同じ結果)。
(function (MD) {
  const ERAS = [["〜1900年生まれ", 1900], ["1901〜1940年", 1940], ["1941〜1970年", 1970], ["1971年〜", 9999]];

  function playOne(seed, policy) {
    const rng = MD.makeRng(seed), prng = MD.makeRng(seed ^ 0x5bd1e995);
    const s = MD.life.start(rng);
    let n = 0;
    while (!s.done && n++ < 500) {
      const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
      MD.life.choose(s, MD.policies[policy](cs, s, prng));
    }
    return { s, n };
  }

  function newAcc() {
    return { lives: 0, medal1: 0, multi: 0, gold1: 0, medals: 0, childDeath: 0, entered: 0, nodes: 0, bySport: {}, byEra: {} };
  }
  function add(acc, { s, n }) {
    const a = s.a, m = a.medals.length, g = a.medals.filter(x => x.color === "g").length;
    acc.lives++; acc.medals += m; acc.nodes += n;
    if (m >= 1) acc.medal1++;
    if (m >= 2) acc.multi++;
    if (g >= 1) acc.gold1++;
    if (a.died && a.deathAge < 15) acc.childDeath++;
    if (a.records.some(r => !["cancelled", "boycott", "notHeld", "noWomen", "noMen", "tooYoung", "belowQ", "belowR", "banned", "pro"].includes(r.result))) acc.entered++;
    const k = (a.sports && a.sports[0]) || "(競技前)";
    const sp = acc.bySport[k] = acc.bySport[k] || { n: 0, medal1: 0, multi: 0, gold1: 0, medals: 0 };
    sp.n++; sp.medals += m; if (m >= 1) sp.medal1++; if (m >= 2) sp.multi++; if (g >= 1) sp.gold1++;
    const era = ERAS.find(e => a.birth <= e[1])[0];
    const er = acc.byEra[era] = acc.byEra[era] || { n: 0, medal1: 0 };
    er.n++; if (m >= 1) er.medal1++;
  }
  function finish(acc) {
    const L = acc.lives || 1;
    return { lives: acc.lives, medal1: acc.medal1 / L, multi: acc.multi / L, gold1: acc.gold1 / L,
      meanMedals: acc.medals / L, childDeath: acc.childDeath / L, entered: acc.entered / L, meanNodes: acc.nodes / L,
      bySport: acc.bySport, byEra: acc.byEra };
  }
  const lifeSeeds = (seed, lives) => { const r = MD.makeRng(seed); return Array.from({ length: lives }, () => Math.floor(r.next() * 4294967296)); };

  function run({ policy = "good", lives = 1000, seed = 1 }) {
    const acc = newAcc();
    for (const ls of lifeSeeds(seed, lives)) add(acc, playOne(ls, policy));
    return finish(acc);
  }
  // 200 人生ずつ回し、そのたびに onProgress(終わった数, 全体) を呼ぶ。終わったら Promise で結果を返す
  function runAsync({ policy = "good", lives = 1000, seed = 1 }, onProgress) {
    const seeds = lifeSeeds(seed, lives), acc = newAcc();
    let i = 0;
    return new Promise(resolve => {
      const step = () => {
        const end = Math.min(i + 200, seeds.length);
        for (; i < end; i++) add(acc, playOne(seeds[i], policy));
        if (onProgress) onProgress(i, seeds.length);
        if (i < seeds.length) setTimeout(step, 0); else resolve(finish(acc));
      };
      step();
    });
  }

  MD.sim = { run, runAsync, playOne };
})(window.MD);
