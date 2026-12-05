// 種つき乱数(mulberry32)。同じ種なら同じ列になる。
(function (MD) {
  MD.makeRng = function (seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    let spare = null;
    const next = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      // 標準正規分布(Box-Muller、2個目を取っておく)
      gauss() {
        if (spare !== null) { const s = spare; spare = null; return s; }
        let u = 0; while (u === 0) u = next();
        const v = next();
        const r = Math.sqrt(-2 * Math.log(u));
        spare = r * Math.sin(2 * Math.PI * v);
        return r * Math.cos(2 * Math.PI * v);
      },
      int(n) { return Math.floor(next() * n); },
      pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    };
  };
})(window.MD);
