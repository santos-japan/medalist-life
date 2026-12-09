// 隠れた素質(2026-12-09 サトシさん OK「生まれていきなり分かるのはおかしいので、後で分かるようにする」)。
// 生まれたときに 1〜2 個持つ人がいる。持っているだけで、関係する能力の上限 C が少し高い(本人には見えない)。
// 子ども時代に合う遊びを選んだときや、12歳までの競技選びでコーチが見抜いたときに見つかる。
// 見つかると、関係する能力が伸びやすくなり、スキルが少し身につき、競技のおすすめにも効く。数値は仮の値
(function (MD) {
  "use strict";
  const LIST = [
    { key: "spring", name: "天性のバネ", p: ["瞬発力", "スピード"], tag: "スタート反応", kids: ["lower:race", "ga:run", "child:play"],
      who: "かけっこを見ていた先生", see: "「この子の脚には、バネが入っている」" },
    { key: "lungs", name: "尽きない心肺", p: ["心肺持久力", "回復力"], tag: "ペース配分", kids: ["child:hills", "ga:bike", "gb:fit", "lower:play"],
      who: "一緒に走った大人", see: "どれだけ走っても、息が上がらない。" },
    { key: "power", name: "生まれつきの怪力", p: ["筋力", "体幹"], tag: "当たりの強さ", kids: ["ga:wrestle", "lower:chores", "child:field", "lower:dojo"],
      who: "近所の力自慢", see: "「その年で、その力か」" },
    { key: "supple", name: "しなやかな体", p: ["柔軟性", "平衡感覚"], tag: "空中感覚", kids: ["ga:mat", "gb:climb", "child:music"],
      who: "体操の先生", see: "体が、どこまでも柔らかく曲がる。" },
    { key: "eye", name: "鷹の目", p: ["動体視力", "器用さ"], tag: "精密照準", kids: ["child:catch", "ga:ball", "gb:target"],
      who: "ボールを投げていた大人", see: "速い球を、目で最後まで追えている。" },
    { key: "rhythm", name: "天性のリズム", p: ["リズム感覚", "美的感覚"], tag: "表現力", kids: ["child:music", "lower:rope", "gb:stage"],
      who: "音楽の先生", see: "音に合わせて、体が勝手に動く。" },
    { key: "nerve", name: "動じない心", p: ["精神力"], tag: "度胸", kids: ["lower:dojo", "gb:board", "gb:watch", "child:book"],
      who: "道場の師範", see: "大人に囲まれても、まったく物おじしない。" },
    { key: "water", name: "水に愛された体", p: ["心肺持久力", "柔軟性"], tag: "水感覚", kids: ["child:school", "ga:swim"],
      who: "水泳教室の先生", see: "水に入ると、すいすいと前へ進む。" },
    { key: "agile", name: "身のこなし", p: ["敏捷性", "平衡感覚"], tag: "バランス感覚", kids: ["ga:team", "lower:ice", "ga:ski", "child:snow", "lower:club", "gb:try"],
      who: "クラブのコーチ", see: "転びそうになっても、ひらりと立て直す。" },
  ];
  const BY = Object.fromEntries(LIST.map(t => [t.key, t]));
  // any: 素質を持って生まれる割合 / two: そのうち2個の割合 / C: 上限の上乗せ / grow: 見つかったあとの伸びやすさ
  // tag: 見つかったときのスキル / kidP: 合う遊びで見つかる確率 / coachP: 競技選びでコーチが見抜く確率
  const T = { any: 0.4, two: 0.25, C: 8, grow: 1.3, tag: 0.8, kidP: 0.5, coachP: 0.6 };
  const PI = n => MD.PARAMS.indexOf(n);

  function roll(rng, a) {
    a.talents = [];
    if (rng.next() >= T.any) return;
    const pool = LIST.slice(), n = rng.next() < T.two ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const t = pool.splice(rng.int(pool.length), 1)[0];
      for (const name of t.p) { const p = a.params[PI(name)]; p.C = Math.min(100, Math.round((p.C + T.C) * 10) / 10); }
      a.talents.push({ key: t.key, found: false });
    }
  }
  const hidden = a => (a.talents || []).filter(t => !t.found);
  const found = a => (a.talents || []).filter(t => t.found);
  function reveal(a, key, how) {
    const t = (a.talents || []).find(x => x.key === key);
    if (!t || t.found) return null;
    t.found = true; t.how = how; t.age = a.age;
    MD.growth.addTag(a, BY[key].tag, T.tag);
    return BY[key];
  }
  // 見つかった素質の能力は伸びやすい(能力の番号 i ごとの倍率)
  function growMul(a, i) {
    const name = MD.PARAMS[i];
    return found(a).some(t => BY[t.key].p.includes(name)) ? T.grow : 1;
  }
  // 子ども時代の選択肢 id に合う、まだ見つかっていない素質
  const byKid = (a, id) => hidden(a).find(t => BY[t.key].kids.includes(id)) || null;
  // 競技のおすすめの順位づけ: 見つかった素質の能力を大事にする区分ほど上げる(重み◎3・○2 を 3 で割った和 × 0.1)
  function fitMul(a, kindKey) {
    const p = MD.defs.kind(kindKey).p;
    let w = 0;
    for (const t of found(a)) for (const n of BY[t.key].p) w += (p[n] || 0) / 3;
    return 1 + 0.1 * w;
  }
  MD.talent = { LIST, BY, T, roll, reveal, growMul, byKid, fitMul, hidden, found };
})(window.MD);
