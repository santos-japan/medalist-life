// 隠れた素質(2026-12-09 サトシさん OK「生まれていきなり分かるのはおかしいので、後で分かるようにする」)。
// 生まれたときに 1〜2 個持つ人がいる。持っているだけで、関係する能力の伸びる速さが少し高い(本人には見えない。2026-12-10 前は上限 C)。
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
  // any: 素質を持って生まれる割合 / two: そのうち2個の割合 / g: 伸びる速さの上乗せ / grow: 見つかったあとの伸びやすさ
  // tag: 見つかったときのスキル / kidP: 合う遊びで見つかる確率 / coachP: 競技選びでコーチが見抜く確率
  const T = { any: 0.4, two: 0.25, g: 0.3, grow: 1.3, tag: 0.8, kidP: 0.5, coachP: 0.6 };
  const PI = n => MD.PARAMS.indexOf(n);

  function roll(rng, a) {
    a.talents = [];
    if (rng.next() >= T.any) return;
    const pool = LIST.slice(), n = rng.next() < T.two ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const t = pool.splice(rng.int(pool.length), 1)[0];
      // 素質のある能力は、伸びる速さが上がる(2026-12-10。前は上限 C を +8)
      for (const name of t.p) { const p = a.params[PI(name)]; p.g = Math.round(Math.min(MD.tuning.GENE.hi + T.g, (p.g || 1) + T.g) * 100) / 100; }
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

// スペシャルスキル(2026-12-10 サトシさん「国の豊かさ・コーチ・資金はスペシャルスキルの獲得に寄与するように」)。
// 練習の1年ごとに、環境がよいほど身につきやすい。身につくと、能力の上限や本番の点数など、伸びる速さ以外にも効く。
// 環境の点 = 0.4 + 国の豊かさ(0〜1) + コーチ 0.5 + 資金50以上 0.4 + プロ 0.7 + 合宿の年 0.6。確率 = base × 環境の点。数値は仮の値
(function (MD) {
  "use strict";
  const PI = n => MD.PARAMS.indexOf(n);
  const gdpNorm = a => Math.max(0, Math.min(1, (Math.log10(MD.data.gdp(a.countryKey, a.year) || 1000) - 3.0) / 1.3));
  const LIST = [
    { key: "sci", name: "科学的トレーニング", effect: "競技で使う能力の上限が上がる",
      cond: a => a.year >= 1970 && gdpNorm(a) >= 0.5, w: a => 1 + gdpNorm(a) + (a.pro ? 0.5 : 0),
      on: a => { for (const n of Object.keys(MD.defs.kind(a.kindKey).p)) { const p = a.params[PI(n)]; p.C = Math.min(100, p.C + 3); } } },
    { key: "mentor", name: "名伯楽の教え", effect: "専門技術とスキルが伸びやすい", cond: a => !!a.coach, w: () => 2 },
    { key: "intl", name: "国際経験", effect: "本番の点数 +2", cond: (a, camp) => camp || a.pro || a.funds >= 40, w: (a, camp) => (camp ? 2 : 1) },
    { key: "trainer", name: "専属トレーナー", effect: "ケガをしにくい", cond: a => a.pro || a.funds >= 50, w: () => 1 },
    { key: "nutrition", name: "栄養管理", effect: "回復力と頑丈さの上限が上がる", cond: a => a.year >= 1960 && gdpNorm(a) >= 0.4, w: a => 0.5 + gdpNorm(a),
      on: a => { const r = a.params[PI("回復力")], t = a.params[PI("頑丈さ")]; r.C = Math.min(100, r.C + 5); t.C = Math.min(100, t.C + 3); } },
    { key: "gear", name: "最新の道具", effect: "本番の点数 +2(道具の差が出る競技)", cond: a => !!MD.life.costTier(a.sportKey) && a.funds >= 40, w: () => 1.5 },
  ];
  const BY = Object.fromEntries(LIST.map(x => [x.key, x]));
  const T = { base: 0.05 };
  const has = (a, k) => (a.specials || []).includes(k);
  const envPoint = (a, camp) => 0.4 + gdpNorm(a) + (a.coach ? 0.5 : 0) + (a.funds >= 50 ? 0.4 : 0) + (a.pro ? 0.7 : 0) + (camp ? 0.6 : 0);
  // 練習の1年のあとに呼ぶ。身についたスキルを返す(無ければ null)
  // frac: 1回の練習が1年の何割か(3か月ごとなら 1/4)
  function tryGain(a, rng, camp, frac = 1) {
    if (!a.sportKey || !a.kindKey || a.age < 12) return null;
    const cand = LIST.filter(x => !has(a, x.key) && x.cond(a, camp));
    if (!cand.length || rng.next() >= T.base * envPoint(a, camp) * frac) return null;
    const ws = cand.map(x => x.w(a, camp));
    let r = rng.next() * ws.reduce((x, y) => x + y, 0), i = 0;
    for (; i < cand.length - 1; i++) { r -= ws[i]; if (r <= 0) break; }
    const x = cand[i];
    (a.specials = a.specials || []).push(x.key);
    if (x.on) x.on(a);
    return x;
  }
  // 本番の点数への上乗せ
  const scoreBonus = a => (has(a, "intl") ? 2 : 0) + (has(a, "gear") && MD.life.costTier(a.sportKey) ? 2 : 0);
  MD.special = { LIST, BY, T, has, envPoint, tryGain, scoreBonus };
})(window.MD);
