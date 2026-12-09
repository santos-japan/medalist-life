// 本番の点数 S(仕様 §10.1)。能力部分は「上限 C × 実現率 r」(決定 2)。
(function (MD) {
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const ENV = { S: 4, A: 3, B: 2, C: 1, D: 0 };
  const norm = w => { const s = Object.values(w).reduce((x, y) => x + y, 0); return s ? s : 1; };

  function base(a) {
    const kind = MD.defs.kind(a.kindKey);
    const pKeys = Object.keys(kind.p);
    const [wP, wT, wS] = kind.tagHeavy || !pKeys.length ? [0.25, 0.5, 0.25] : [0.45, 0.30, 0.25];
    let P = 0;
    if (pKeys.length) {
      const sum = norm(kind.p);
      for (const n of pKeys) { const p = a.params[MD.PARAMS.indexOf(n)]; P += kind.p[n] / sum * p.C * p.r / 100; }
    } else {
      P = a.params.reduce((s, p) => s + p.C * p.r / 100, 0) / a.params.length;
    }
    let T = 0;
    const tsum = norm(kind.t);
    for (const t in kind.t) T += kind.t[t] / tsum * (a.tags[t] || 0) / 5;
    return 100 * (wP * P + wT * T + wS * a.spec);
  }

  // 身長がメダリストの四分位の中なら 0〜+5、外なら最大 −10。データが無い競技は 0
  function body(a) {
    const s = MD.data.sport(a.sportKey);
    const b = s && s.body && s.body[a.sex === "M" ? "M" : "W"];
    if (!b || b.hMed == null || b.hP25 == null || b.hP75 == null) return 0;
    const h = MD.growth.height(a), width = Math.max(4, b.hP75 - b.hP25);
    if (h >= b.hP25 && h <= b.hP75) return clamp(5 * (1 - Math.abs(h - b.hMed) / (width / 2)), 0, 5);
    const out = h < b.hP25 ? b.hP25 - h : h - b.hP75;
    return -Math.min(10, out / width * 6);
  }

  function env(a) { return ENV[MD.data.tier(a.sportKey, a.countryKey, a.year)]; }
  function condition(a) { return clamp(a.cond * 2 - Math.max(0, a.fatigue - 40) / 4, -15, 5); }

  function total(a, { eventIndex = 0 } = {}) {
    const multi = eventIndex * Math.max(0, 2 - 0.4 * (a.tags["連戦耐性"] || 0));
    // スペシャルスキルの上乗せ(国際経験・最新の道具。2026-12-10)
    const sp = MD.special ? MD.special.scoreBonus(a) : 0;
    return base(a) + body(a) + env(a) + condition(a) - (a.injured ? 10 : 0) + (a.doped ? 6 : 0) - multi + sp;
  }

  MD.score = { base, body, env, condition, total };
})(window.MD);
