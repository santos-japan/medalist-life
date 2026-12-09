// 選手の誕生・成長・衰え・表示値・ランク・体格(仕様 §7.6)。
(function (MD) {
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const PI = n => MD.PARAMS.indexOf(n);
  // 能力ごとの年齢のずれ(P からのずれ、§7.6)
  const SHIFT = { 筋力: 1, 瞬発力: -1, スピード: -2, 心肺持久力: 1, 筋持久力: 1, 柔軟性: -4, 敏捷性: -1, 体幹: 0,
    回復力: -2, 器用さ: 3, 頑丈さ: 0, 動体視力: 0, 美的感覚: 5, 平衡感覚: -2, リズム感覚: 0, 精神力: 6 };
  // 12 歳までも伸びやすい能力(柔軟性と感覚系)
  const EARLY = new Set(["柔軟性", "美的感覚", "平衡感覚", "リズム感覚"]);
  // 最終身長への到達率(男子。女子は1年早い)
  const REACH = [[0, .29], [2, .49], [4, .60], [6, .68], [8, .75], [10, .81], [12, .87], [14, .94], [16, .985], [18, 1]];
  const DEFAULT_PEAK = { p25: 22, med: 25, p75: 28 };
  // 生まれつきのスキル(2026-12-10): 能力 → 結びつくスキル
  const INNATE = { 瞬発力: "スタート反応", 心肺持久力: "ペース配分", 筋力: "当たりの強さ", 柔軟性: "空中感覚", 動体視力: "精密照準",
    リズム感覚: "表現力", 精神力: "度胸", 平衡感覚: "バランス感覚", 器用さ: "フォーム再現性", 回復力: "連戦耐性" };

  function newAthlete(rng, { countryKey, sex, birth }) {
    const T = MD.tuning;
    const hMean = MD.data.heightMean(countryKey, sex, birth);
    const finalH = Math.round((hMean + rng.gauss() * (sex === "M" ? 7 : 6)) * 10) / 10;
    // 体型(BMI)は選手らしい 21.5 を中心に、国・時代の平均で少しずらす(作る人の判断)
    const bmiNat = MD.data.bmiMean(countryKey, sex, birth + 20);
    const bmi = Math.round(clamp(21.5 + 0.3 * (bmiNat - 22) + rng.gauss() * 1.6, 17.5, 28) * 10) / 10;
    const u = rng.next();
    const type = u < 0.25 ? "早熟" : u < 0.75 ? "標準" : "晩成";
    // 遺伝は「伸びる速さ」に効く(2026-12-10 サトシさん「遺伝は成長スピードや先天的獲得スキルに影響させたい。時間がたてば、パラメータが一緒になるのはほとんど」)。
    // 前は遺伝で上限 C(40〜100)が決まり、生まれの運が天井を決めていた。いまは上限は全員 C_CEIL で、
    // 遺伝の値 z(平均0・ばらつき1、前の上限と同じ形で −3.9〜+2)から、伸びる速さの倍率 g を決める
    const G = T.GENE;
    const params = MD.PARAMS.map(() => {
      const z = (clamp(T.C_MEAN + rng.gauss() * T.C_SD, 40, 100) - T.C_MEAN) / T.C_SD;
      return { C: T.C_CEIL, r: 0.04 + rng.next() * 0.06, z: Math.round(z * 100) / 100, g: Math.round(clamp(1 + G.sd * z, G.lo, G.hi) * 100) / 100 };
    });
    // 頑丈さは素質寄り(仕様 §7)。遺伝に恵まれた人だけ、始まりに最大 +0.05 を足す(仮の値)
    { const p = params[PI("頑丈さ")]; p.r += 0.05 * clamp(p.z / 2, 0, 1); }
    // 生まれつきのスキル: 特に恵まれた能力(z が innateZ 以上)に結びつくスキルを、少し持って生まれる
    const tags = {}, innate = [];
    params.forEach((p, i) => { const t = INNATE[MD.PARAMS[i]]; if (t && p.z >= G.innateZ && !tags[t]) { tags[t] = G.innateLv; innate.push(t); } });
    return { countryKey, sex, birth, finalH, bmi, type, params, tags, innate, spec: 0,
      sportKey: null, kindKey: null, age: 0, year: birth, fatigue: 10, cond: 0, funds: 30,
      injured: false, doped: false, coach: false, medals: [], records: [] };
  }

  function peakWindow(a) {
    const s = a.sportKey && MD.data.sport(a.sportKey);
    // データの無い性別(例: 男子のソフトボール)は年齢が空になるので、もう一方の性別、なければ既定の年齢を使う(2026-12-09 0歳がピーク扱いになっていた)
    const ok = x => x && x.med != null && x.p25 != null && x.p75 != null;
    const own = s && s.peak && s.peak[a.sex === "M" ? "M" : "W"], other = s && s.peak && s.peak[a.sex === "M" ? "W" : "M"];
    const pk = ok(own) ? own : ok(other) ? other : DEFAULT_PEAK;
    const sh = a.type === "早熟" ? -3 : a.type === "晩成" ? 3 : 0;
    return { W1: pk.p25 + sh, P: pk.med + sh, W2: pk.p75 + sh };
  }

  function ageCoef(a, i, age) {
    if (age === undefined) age = a.age;
    const name = MD.PARAMS[i];
    // 12 歳まで: 柔軟性と感覚系は少しだけ速く伸びる。仕様 §7.6 の下案 1.0 では 12 歳でほかの能力の2倍以上になったため 0.7 にした(2026-12-09 サトシさんの指摘、仮の値)
    if (age <= 12) return EARLY.has(name) ? MD.tuning.EARLY_COEF : 0.5;
    const w = peakWindow(a), s = SHIFT[name];
    const W1 = w.W1 + s, W2 = w.W2 + s;
    if (age < W1) return 1.2 * (a.type === "早熟" ? 1.2 : a.type === "晩成" ? 0.85 : 1);
    if (age <= W2) return 0.7;
    if (age <= W2 + 6) return 0.3;
    return 0.1;
  }

  const lv = (a, t) => a.tags[t] || 0;
  function addTag(a, t, v) { a.tags[t] = clamp(lv(a, t) + v * (1 - lv(a, t) / 5.5), 0, 5); }

  // 1回の育成。years 年ぶん、1年ごとに伸ばす(年齢は a.age から1年ずつ進めて計算し、a.age は変えない)
  function grow(a, { focus, F, years, tagGain = 0, specGain = 0, tagPick = null, only = false }, E) {
    const K = MD.tuning.K;
    const kind = a.kindKey ? MD.defs.kind(a.kindKey) : null;
    for (let y = 0; y < years; y++) {
      const age = a.age + y;
      a.params.forEach((p, i) => {
        const w = (focus && focus[i]) || 0.15;
        // 1年で残りの伸びしろの何割が埋まるか。大きいときは上限 PARAM_CAP に向けてゆるやかに頭打ち
        // (前は 1 を超えることがあり、ハードトレーニングで16歳までに限界に届いていた。2026-12-09 サトシさんOK)
        // 見つかった素質の能力は伸びやすい(src/core/talent.js)
        // 遺伝の倍率 g(伸びる速さ。2026-12-10)
        const rate = K.param * w * ageCoef(a, i, age) * E * F * (p.g || 1) * (MD.talent ? MD.talent.growMul(a, i) : 1), cap = MD.tuning.PARAM_CAP;
        p.r = Math.min(p.r + cap * (1 - Math.exp(-rate / cap)) * (1 - p.r), 0.995);
      });
      const learn = 1 + 0.06 * lv(a, "技術習得力");
      if (kind && tagGain) {
        // only: 選んだスキル(tagPick)だけを伸ばす
        for (const [t, w] of Object.entries(kind.t)) if (!only || t === tagPick) addTag(a, t, K.tag * (w / 3) * F * learn * tagGain * (tagPick === t ? 3 : 1));
      }
      if (tagPick && tagGain && !(kind && kind.t[tagPick])) addTag(a, tagPick, K.tag * F * learn * tagGain);
      if (kind && specGain) a.spec = Math.min(a.spec + K.spec * E * F * learn * specGain * (1 - a.spec), 0.995);
    }
    if (!only) addTag(a, "技術習得力", 0.05 * years);   // 練習を続けると少しずつ覚えが早くなる(「このスキルだけ」の特訓では伸ばさない)
  }

  // 衰え: W2+ずれ を過ぎた能力は1年ごとに r ×= 1 − d。頑丈さは衰えない。スキルと専門は d の半分。
  // 早熟はやや速く(×1.15)、晩成は緩やか(×0.85)(§7.6)
  function decline(a, years) {
    if (!a.sportKey) return;
    const w = peakWindow(a);
    const typeK = a.type === "早熟" ? 1.15 : a.type === "晩成" ? 0.85 : 1;
    const dOf = over => (0.005 + 0.015 * Math.min(over, 8) / 8) * typeK;
    a.params.forEach((p, i) => {
      const name = MD.PARAMS[i];
      const over = a.age - (w.W2 + SHIFT[name]);
      if (over > 0 && name !== "頑丈さ") p.r *= Math.pow(1 - dOf(over), years);
    });
    const over = a.age - w.W2;
    if (over > 0) {
      const k = Math.pow(1 - dOf(over) / 2, years);
      for (const t in a.tags) a.tags[t] *= k;
      a.spec *= k;
    }
  }

  const display = r => Math.round(-100 * Math.log(1 - r));
  const growthWord = r => (r < 0.5 ? "伸びしろが多い" : r < 0.8 ? "まだ伸びる" : "伸びしろは少ない");
  function rank(a, i) {
    const kind = a.kindKey ? MD.defs.kind(a.kindKey) : null;
    const need = kind ? (kind.p[MD.PARAMS[i]] || 0) : 0;
    const e = a.params[i].C * a.params[i].r - need * 3;
    return e >= 78 ? "S" : e >= 66 ? "A" : e >= 54 ? "B" : e >= 42 ? "C" : e >= 30 ? "D" : "E";
  }

  function reach(a) {
    const age = a.sex === "M" ? a.age : a.age + 1;
    for (let k = 1; k < REACH.length; k++) {
      if (age <= REACH[k][0]) {
        const [a0, v0] = REACH[k - 1], [a1, v1] = REACH[k];
        return v0 + (v1 - v0) * (age - a0) / (a1 - a0);
      }
    }
    return 1;
  }
  const height = a => (reach(a) >= 1 ? a.finalH : Math.round(a.finalH * reach(a) * 10) / 10);
  const weight = a => Math.round(a.bmi * Math.pow(height(a) / 100, 2));

  MD.growth = { newAthlete, peakWindow, ageCoef, grow, decline, display, growthWord, rank, height, weight, addTag, lv };
})(window.MD);
