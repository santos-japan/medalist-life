// 死亡率。国連の生命表が届くまで、平均寿命と5歳未満死亡率から計算で作る(差し替えられる形)。
// 0〜4 歳: 5歳未満死亡率(100人あたり)を 0 歳に 6 割、1〜4 歳に 4 割。
// 5 歳以上: μ(x) = a·e^{0.085x}(ゴンペルツ)。a は平均寿命が実データに合うように二分法で決める。
(function (MD) {
  const B = 0.085, MAX_AGE = 110;
  const cache = {};

  function build(U, a) {
    const q = new Array(MAX_AGE + 1);
    q[0] = U * 0.6;
    const q14 = 1 - Math.pow((1 - U) / (1 - 0.6 * U), 1 / 4);
    for (let x = 1; x <= 4; x++) q[x] = q14;
    const k = (Math.exp(B) - 1) / B;
    for (let x = 5; x < MAX_AGE; x++) q[x] = 1 - Math.exp(-a * Math.exp(B * x) * k);
    q[MAX_AGE] = 1;
    return q;
  }

  function lifeExpectancy(q) {
    let S = 1, e = 0;
    for (let x = 0; x <= MAX_AGE; x++) {
      const next = S * (1 - q[x]);
      e += (S + next) / 2;
      S = next;
    }
    return e;
  }

  function table(countryKey, year) {
    const y = Math.round(year), key = countryKey + ":" + y;
    if (cache[key]) return cache[key];
    const U = Math.min(0.6, Math.max(0, MD.data.u5(countryKey, y) / 100));
    const target = MD.data.life(countryKey, y);
    let lo = Math.log(1e-9), hi = Math.log(1);   // log a の範囲。a が大きいほど平均寿命は短い
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (lifeExpectancy(build(U, Math.exp(mid))) > target) lo = mid; else hi = mid;
    }
    return (cache[key] = build(U, Math.exp((lo + hi) / 2)));
  }

  const WARS = [[1914, 1918], [1939, 1945]];
  // その年・その年齢の死亡確率。15 歳以上は選手の健康補正 ×0.7、戦争の時代は 18〜45 歳で ×3
  function deathProb(a) {
    let q = table(a.countryKey, a.year)[Math.min(a.age, MAX_AGE)];
    if (a.age >= 15) q *= 0.7;
    if (a.age >= 18 && a.age <= 45 && WARS.some(([s, e]) => a.year >= s && a.year <= e)) q *= 3;
    return Math.min(1, q);
  }

  MD.mortality = { table, lifeExpectancy, deathProb };
})(window.MD);
