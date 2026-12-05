// 転向ロス(仕様 §10.6)。スキルの重みは ◎=2・○=1・△=0.5。
// C(A→B) = Σ min(wA, wB) / Σ wB。方向で値が違う。
// 仕様の本文と数値例が食い違う2点は、数値例に合わせた(報告に記載):
//  - 水感覚・雪氷感覚のボーナスは、転向先が ○ 以上で求め、転向元が ○ 以上で持つとき +0.1
//  - 複合競技は、行に主タグが1つも無い構成競技の主タグだけを ○ として足す
(function (MD) {
  const W = { 3: 2, 2: 1, 1: 0.5 };
  const ENV_TAGS = ["水感覚", "雪氷感覚"];
  const COMPONENTS = {
    "Modern Pentathlon": ["Fencing", "Swimming", "Equestrianism", "Shooting"],
    Triathlon: ["Swimming", "cycling_road", "athletics_distance"],
    "Nordic Combined": ["Cross Country Skiing", "Ski Jumping"],
    athletics_combined: ["athletics_sprint", "athletics_jump", "athletics_throw", "athletics_hurdles_walk", "athletics_distance"],
  };

  function weights(kindKey) {
    const t = MD.defs.kind(kindKey).t, w = {};
    for (const n in t) w[n] = W[t[n]];
    return w;
  }
  // 転向先として求めるスキル(複合競技の継承を含む)
  function required(kindKey) {
    const w = weights(kindKey);
    for (const comp of COMPONENTS[kindKey] || []) {
      const t = MD.defs.kind(comp).t;
      const mains = Object.keys(t).filter(n => t[n] === 3);
      if (mains.some(n => w[n])) continue;
      mains.forEach(n => { w[n] = Math.max(w[n] || 0, 1); });
    }
    return w;
  }

  function cover(fromKind, toKind) {
    if (fromKind === toKind) return 0.9;
    const a = weights(fromKind), b = required(toKind);
    let num = 0, den = 0;
    for (const n in b) { den += b[n]; num += Math.min(a[n] || 0, b[n]); }
    let c = den ? num / den : 0;
    if (ENV_TAGS.some(n => (b[n] || 0) >= 1 && (a[n] || 0) >= 1)) c += 0.1;
    if ((COMPONENTS[fromKind] || []).includes(toKind)) c += 0.2;
    return Math.min(c, 0.9);
  }

  const lossYears = (C, techLv) => 5 * (1 - C) * (1 - 0.06 * (techLv || 0));

  // 転向する。区分を省くと競技の代表の区分。専門は 0.3·C だけ残り、再訓練の期間がつく
  function apply(a, toSportKey, toKindKey) {
    const to = toKindKey || MD.defs.mainKind(toSportKey);
    const C = a.kindKey ? cover(a.kindKey, to) : 0;
    const L = lossYears(C, a.tags["技術習得力"] || 0);
    if (a.sportKey) (a.pastSports = a.pastSports || []).push(a.sportKey);
    a.spec = a.spec * 0.3 * C;
    a.retrainUntil = a.year + Math.ceil(L);
    a.sportKey = toSportKey;
    a.kindKey = to;
    return { C, L };
  }

  MD.transfer = { cover, lossYears, apply, required };
})(window.MD);
