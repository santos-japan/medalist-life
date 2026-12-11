// 一生の進行(画面なし)。状態と選択肢を返すだけの部品。段階3の画面も、自動プレイも、これを動かす。
// 節目の流れは仕様 §5: birth → child → growthA → growthB → sport → train … → games → (entries) → decide → … → retired → result
// 育成の選択肢と効果、出来事は試作版(prototype/index.html)の値をそのまま移した。
(function (MD) {
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const PI = n => MD.PARAMS.indexOf(n);
  const BIRTH_FROM = 1874, BIRTH_TO = 2004;
  const KIND_JA = {
    athletics_sprint: "陸上・短距離", athletics_distance: "陸上・中長距離", athletics_hurdles_walk: "陸上・障害/競歩",
    athletics_jump: "陸上・跳躍", athletics_throw: "陸上・投てき", athletics_combined: "陸上・混成",
    Swimming: "競泳", swimming_open_water: "競泳・オープンウォーター",
    gymnastics_artistic: "体操", gymnastics_rhythmic: "新体操", gymnastics_trampoline: "トランポリン",
    cycling_track: "自転車・トラック", cycling_road: "自転車・ロード", cycling_bmx_mtb: "自転車・BMX/MTB",
    canoe_sprint: "カヌー・スプリント", canoe_slalom: "カヌー・スラローム",
    karate_kata: "空手・形", karate_kumite: "空手・組手", volleyball: "バレーボール", volleyball_beach: "ビーチバレー",
  };
  const TIER_WORD = { S: "世界最強クラス", A: "強豪国", B: "中堅国", C: "たまにメダルが出る国", D: "" };
  const kindJa = k => KIND_JA[k] || (MD.data.sport(k) || {}).ja || k;

  // ---- 大会と区分 ----
  let kindsOfEdition = null;
  function editionKinds(ed) {
    if (!kindsOfEdition) kindsOfEdition = new Map();
    let s = kindsOfEdition.get(ed);
    if (!s) {
      s = new Set(ed.events.map(id => MD_DATA.sports.eventKinds[id]));
      kindsOfEdition.set(ed, s);
    }
    return s;
  }
  function editionsOfSport(sportKey) {
    const sp = MD.data.sport(sportKey);
    return (sp ? sp.seasons : []).flatMap(se => MD.data.editionsFor(sportKey, se)).sort((x, y) => x.year - y.year);
  }
  // after 年より後の、その区分の大会(中止も含む)
  function nextGames(a, after) {
    return editionsOfSport(a.sportKey).find(e => e.year > after && (e.cancelled || editionKinds(e).has(a.kindKey))) || null;
  }
  // 今後の大会で行われる区分(競技選びの候補)。その時代の競技だけにするため、12 年以内に大会がある区分に限る
  const HORIZON = 12;
  const optCache = {};
  function sportOptions(year) {
    if (optCache[year]) return optCache[year];
    const out = [], seen = new Set();
    for (const sp of MD_DATA.sports.sports) {
      for (const e of editionsOfSport(sp.key)) {
        if (e.year <= year || e.year > year + HORIZON || e.cancelled) continue;
        for (const k of editionKinds(e)) {
          if (MD.defs.sportOf(k) !== sp.key || seen.has(k)) continue;
          seen.add(k);
          out.push({ sportKey: sp.key, kindKey: k });
        }
      }
    }
    return (optCache[year] = out);
  }
  // 年を取りすぎた(ピークの終わり + 10 歳を過ぎた)区分(作る人の判断)。節目の上限は MD.tuning.MAX_NODES
  const AGE_LIMIT = 10;
  function tooOldFor(a, sportKey) {
    return a.age > MD.growth.peakWindow({ sportKey, sex: a.sex, type: a.type }).W2 + AGE_LIMIT;
  }
  // 転向先: まだやっていない区分で、年齢が上限を超えていないもの
  function switchOptions(a, year) {
    const done = new Set(a.sports || []);
    return sportOptions(year).filter(o => !done.has(o.kindKey) && !tooOldFor(a, o.sportKey));
  }
  // 今の能力で見た、区分との合い方: その区分で大事な能力(◎=3・○=2)の表示値の重みつき平均。重みが無い区分は null
  const REC = 2;
  function fitOf(a, kindKey) {
    const p = MD.defs.kind(kindKey).p;
    let sw = 0, sv = 0;
    for (const n in p) { const i = MD.PARAMS.indexOf(n); if (i < 0) continue; sw += p[n]; sv += p[n] * MD.growth.display(a.params[i].r); }
    return sw ? sv / sw : null;
  }
  function womenSoon(o, year) { const wf = MD.data.womenFrom(o.sportKey); return wf != null && wf <= year + 8; }
  // 12 年以内の大会に、この区分の男子(または男女混合)の種目があるか
  function menSoon(o, year) {
    const ev = MD_DATA.editions.events, kinds = MD_DATA.sports.eventKinds;
    return editionsOfSport(o.sportKey).some(e => e.year > year && e.year <= year + HORIZON && !e.cancelled &&
      e.events.some(id => ev[id].sport === o.sportKey && kinds[id] === o.kindKey && ev[id].sex !== "W"));
  }
  function eventsFor(a, ed) {
    const ev = MD_DATA.editions.events, kinds = MD_DATA.sports.eventKinds;
    const mine = ed.events.filter(id => ev[id].sport === a.sportKey && kinds[id] === a.kindKey);
    const want = a.sex === "M" ? ["M", "X"] : ["W", "X"];
    let list = mine.filter(id => want.includes(ev[id].sex));
    // 性別による出場の差はなくす(2026-12-09 サトシさん「女性が参加できないのが多すぎて、ゲームの障害になる」)。
    // 自分の性別の種目が無い大会では、もう一方の種目で出る
    if (!list.length) list = mine;
    return list.map(id => ev[id]).sort((x, y) => (x.team === y.team ? x.id - y.id : x.team ? 1 : -1));
  }

  // ---- 資金(2026-12-10 サトシさん「資産の影響が弱い」) ----
  // 競技にかかるお金: 15歳からは毎年かかり、道具や遠征の多い競技ほど高い。国の育成制度に入ると半分
  const COST_HIGH = new Set(["Equestrianism", "Sailing", "Motorboating", "Polo", "Aeronautics", "Bobsleigh", "Luge", "Skeleton",
    "Modern Pentathlon", "Alpine Skiing", "Shooting"]);
  const COST_MID = new Set(["Cycling", "Rowing", "Fencing", "Archery", "Golf", "Freestyle Skiing", "Snowboarding", "Ski Jumping", "Biathlon",
    "Cross Country Skiing", "Nordic Combined", "Figure Skating", "Speed Skating", "Short Track Speed Skating", "Canoeing", "Triathlon",
    "Tennis", "Ice Hockey", "Ski Mountaineering", "Skateboarding", "Surfing"]);
  const costTier = sportKey => (COST_HIGH.has(sportKey) ? "high" : COST_MID.has(sportKey) ? "mid" : "low");
  function yearlyCost(a) {
    if (!a.sportKey || a.age < 15) return 0;   // 子どものうちは家の人が出す
    const c = { high: 8, mid: 5, low: 3 }[costTier(a.sportKey)];
    return a.stateSupport ? c / 2 : c;
  }
  // 資金の多さで伸びが変わる(道具・遠征・練習環境)。値は仮の値
  function fundsMul(a) {
    if (!a.sportKey || a.age < 15) return 1;
    return a.funds <= 0 ? 0.85 : a.funds < 15 ? 0.93 : a.funds >= 80 ? 1.06 : a.funds >= 50 ? 1.03 : 1;
  }

  // ---- 時間を進める ----
  function E(s, camp) {
    const a = s.a;
    // 出来事(強化チーム・国の支援・仕事など)の上乗せ a.effBonus と、資金の多さを掛ける
    return MD.data.efficiency({ countryKey: a.countryKey, sportKey: a.sportKey, year: a.year, coach: a.coach, camp }) * (a.effBonus || 1) * fundsMul(a);
  }
  // 1年ごとの流れ(2026-12-09)。画面が1年ずつ流すための記録で、計算には使わない
  let gamesByYear = null;
  function gamesIn(year) {
    if (!gamesByYear) {
      gamesByYear = {};
      for (const e of MD_DATA.editions.editions) if (e.year !== 1906) (gamesByYear[e.year] = gamesByYear[e.year] || []).push(e);
    }
    return gamesByYear[year] || [];
  }
  function yearNotes(s) {
    const a = s.a, notes = [];
    if (a.year === 1914 || a.year === 1939) notes.push({ t: "war" });
    for (const e of gamesIn(a.year)) {
      notes.push({ t: "games", season: e.season, cancelled: !!e.cancelled,
        absent: !e.cancelled && !MD.data.participates(a.countryKey, e),
        mine: !e.cancelled && !!a.kindKey && editionKinds(e).has(a.kindKey),
        // その大会で自分の競技が行われたか(フィギュアのように夏と冬の両方で行われた競技の季節を、年ごとに正しく出すため)
        held: !!a.sportKey && [...editionKinds(e)].some(k => MD.defs.sportOf(k) === a.sportKey) });
    }
    return notes;
  }
  // 画面に出すスキルの Lv(status.js と同じ決まり。0.5 未満は出さない)
  const tagLv = v => (v < 0.5 ? 0 : Math.min(5, Math.max(1, Math.round(v))));
  const tagLevels = a => Object.fromEntries(Object.entries(a.tags).map(([k, v]) => [k, tagLv(v)]));
  // 前の年表の行から、身についた・上がったスキル(2026-12-09 サトシさんの依頼で年表に書く)
  function skillNotes(s) {
    const now = tagLevels(s.a), was = s.tagSeen || {}, out = [];
    for (const [name, lv] of Object.entries(now)) if (lv > (was[name] || 0)) out.push({ t: "skill", name, lv, first: !was[name] });
    s.tagSeen = now;
    return out;
  }
  function advance(s, years) {
    const a = s.a;
    for (let i = 0; i < years; i++) {
      a.year++; a.age++;
      a.funds = Math.max(0, a.funds - yearlyCost(a));   // 競技にかかる1年分のお金
      if (a.pro) a.funds += MD.tuning.PRO.base + MD.tuning.PRO.pop * Math.min(4, a.popular || 0);   // プロの収入(人気しだい。2026-12-10)
      const entry = { year: a.year, age: a.age, h: MD.growth.height(a), notes: yearNotes(s).concat(i === 0 ? skillNotes(s) : []) };
      // 3か月ごとの練習の選び方を、年表の1行に畳む(2026-12-10 サトシさん「年表」)
      if (i === 0 && s.qPicks && s.qPicks.length) { entry.notes.push({ t: "picks", picks: s.qPicks }); s.qPicks = []; }
      s.timeline.push(entry);
      MD.growth.decline(a, 1);
      record(a);
      let q = MD.mortality.deathProb(a);
      if (a.age < 15) q *= MD.tuning.CHILD_DEATH;
      if (s.rng.next() < q) { entry.notes.push({ t: "death" }); die(s); return false; }
    }
    const rec = a.params[PI("回復力")];
    a.fatigue = clamp(a.fatigue - 6 * years * (1 + rec.C * rec.r / 150), 0, 100);
    return true;
  }
  function die(s) {
    s.a.deathAge = s.a.age; s.a.died = true;
    s.log.push({ year: s.a.year, text: "死去" });
    toResult(s);
  }
  function maybeInjury(s, F, frac = 1) {
    const a = s.a, t = a.params[PI("頑丈さ")];
    // 疲れの効き方: 疲れが少ないときはほとんど起きず、たまるほど急に増える(2026-12-09 サトシさん「疲れていないのに故障が多い」。
    // 前は 0.5 + 疲れ/60 で、ケガの9割が疲れ30未満から起きていた)。0→0.1、30→0.4、60→1.1、90→2.1
    const tired = 0.1 + Math.pow(a.fatigue / 60, 1.7);
    const p = 0.04 * F * F * tired * (1.2 - t.C * t.r / 100) * (1 - MD.growth.lv(a, "自己管理") / 5 * 0.5) * (MD.special.has(a, "trainer") ? 0.6 : 1);
    if (s.rng.next() < p * frac) { a.injured = true; a.spec *= 0.93; a.injuries = (a.injuries || 0) + 1; return true; }
    return false;
  }
  const allFocus = v => Object.fromEntries(MD.PARAMS.map((_, i) => [i, v]));
  const focusOf = (n, v) => Object.fromEntries(Object.entries(n).map(([k, w]) => [PI(k), w * (v || 1)]));
  function sportFocus(a, extra) {
    const f = {};
    if (a.kindKey) for (const [n, w] of Object.entries(MD.defs.kind(a.kindKey).p)) f[PI(n)] = w / 3 * extra;
    return f;
  }
  function grow(s, opts, camp) {
    const a = s.a;
    // 転向の再訓練期間は専門の伸びが半分(§10.6)
    if (opts.specGain && a.retrainUntil && a.year < a.retrainUntil) opts = Object.assign({}, opts, { specGain: opts.specGain / 2 });
    // プロは練習に向き合う時間が増え(能力の伸び)、経験の質も上がる(スキルと専門の伸び)。名伯楽の教えは専門とスキル(2026-12-10)
    const P = MD.tuning.PRO, q = (a.pro ? P.quality : 1) * (MD.special.has(a, "mentor") ? 1.2 : 1);
    if (q !== 1) opts = Object.assign({}, opts, { tagGain: (opts.tagGain || 0) * q, specGain: (opts.specGain || 0) * q });
    MD.growth.grow(a, opts, E(s, camp) * (a.pro ? P.time : 1));
  }

  // ---- 節目に入る ----
  function setNode(s, node, offer) {
    s.node = node; s.offer = offer || null;
    if (KID_X_BY[node]) s.kidExtra = pickKidExtra(s, node);
  }

  // 競技を始める目安の年齢(仕様 §5.3)。ピークの窓の始まり − 8 歳を 4〜18 に収める
  function startAge(sportKey, sex) {
    return clamp(Math.round(MD.growth.peakWindow({ sportKey, sex, type: "標準" }).W1 - 8), 4, 18);
  }
  // 大会での見通し(2026-12-10 サトシさん「いつ採用されるか、されないかの見通しが分かるように」)。
  // 今から 40 歳になるまでの大会で、その区分が新しく加わる年・最後に行われる年・途中で行われない年
  function outlook(a, o) {
    const eds = editionsOfSport(o.sportKey).filter(e => !e.cancelled), has = e => editionKinds(e).has(o.kindKey);
    const held = eds.filter(e => e.year > a.year && e.year <= a.birth + 40 && has(e));
    if (!held.length) return null;
    const seasons = new Set(held.map(e => e.season)), same = eds.filter(e => seasons.has(e.season));
    const first = held[0].year, last = held[held.length - 1].year;
    const later = same.filter(e => e.year > last);   // データにある、その後の大会(40歳より先も見る)
    return {
      join: eds.some(e => e.year <= a.year && has(e)) ? null : first,
      end: later.length && !later.some(has) ? last : null,
      gaps: same.filter(e => e.year > first && e.year < last && !has(e)).map(e => e.year).slice(0, 3),
    };
  }
  const PICKS = 8, STRONG = 3;   // 候補の数と、そのうち自国が強い競技の数(2026-12-09、仮の値)
  // opts: { all: 全部を出す, maxStart: 始める目安がこの年齢以下の区分だけ }
  function enterSport(s, isSwitch, opts) {
    const a = s.a;
    opts = opts || {};
    let list = isSwitch ? switchOptions(a, a.year) : sportOptions(a.year);
    if (opts.maxStart != null) list = list.filter(o => startAge(o.sportKey, a.sex) <= opts.maxStart);
    // 選手として出られる年のあいだに、自国が一度も選手を送らない競技(例: 冬の大会に出ない国の冬の競技)は出さない
    // (2026-12-09 サトシさん「コロンビアで全く出られないのはおかしい」)
    list = list.filter(o => sends(a, o.sportKey, isSwitch));
    const full = list.length;
    // 能力に合う競技(今の能力で見たおすすめ)を上から REC 個。自分の性別の種目が無い区分は除く(2026-12-09 サトシさんの依頼)
    const sexOk = () => true;   // 性別の差はなし(2026-12-09)
    // 12歳までの競技選びでは、コーチがまだ見つかっていない素質を見抜くことがある(隠れた素質、2026-12-09)
    s.coachSaw = null;
    if (!isSwitch && !opts.all && a.age <= 12 && MD.talent.hidden(a).length && s.rng.next() < MD.talent.T.coachP) {
      const t = MD.talent.hidden(a)[0]; MD.talent.reveal(a, t.key, "coach"); s.coachSaw = t.key;
    }
    const fitT = o => fitOf(a, o.kindKey) * MD.talent.fitMul(a, o.kindKey);   // 見つかった素質に合う区分を上げる
    const rec = list.filter(o => sexOk(o) && fitOf(a, o.kindKey) != null)
      .sort((x, y) => fitT(y) - fitT(x)).slice(0, REC);
    if (!opts.all && list.length > PICKS) {
      // 候補に入れる「自国が強い競技」は、その時点で分かっている実績で選ぶ(未来に強くなる競技を明かさない。2026-12-10)
      const share = o => MD.data.knownShare(o.sportKey, a.countryKey, a.year) || 0;
      const strong = list.filter(o => !rec.includes(o) && "SAB".includes(MD.data.knownTier(o.sportKey, a.countryKey, a.year) || "D"))
        .sort((x, y) => share(y) - share(x)).slice(0, STRONG);
      const rest = list.filter(o => !strong.includes(o) && !rec.includes(o)), pick = [];
      while (rec.length + strong.length + pick.length < PICKS && rest.length) pick.push(rest.splice(s.rng.int(rest.length), 1)[0]);
      list = rec.concat(strong, pick);
    }
    const offer = list.map(o => {
      const tier = MD.data.knownTier(o.sportKey, a.countryKey, a.year) || "D";
      const trend = MD.data.trend(o.sportKey, a.countryKey, a.year);
      const wf = MD.data.womenFrom(o.sportKey);
      const notes = [];
      const ng = nextGames({ sportKey: o.sportKey, kindKey: o.kindKey }, a.year);
      if (ng) notes.push("次の大会は" + ng.year + "年。");
      if (ng && !ng.cancelled && !MD.data.participates(a.countryKey, ng)) notes.push("その大会に自国は選手を送らない。");
      // 世界大会に出た選手の年齢(1960年以降。data/game/sport_ages.json)。2026-12-09 サトシさんの依頼
      const ag = ((MD_DATA.sportAges || {})[o.sportKey] || {})[a.sex === "M" ? "M" : "W"];
      if (ag) notes.push("選手の平均年齢" + Math.round(ag.mean) + "歳・選手寿命の目安" + ag.p10 + "〜" + ag.p90 + "歳。");
      // ここに出すのは「その時点で分かること」だけ。答え(未来の強さ)は出さず、読み解くヒントにする(2026-12-10 サトシさん)
      const known = MD.data.knownShare(o.sportKey, a.countryKey, a.year), fieldNow = MD.data.field(o.sportKey, a.year, true);
      if (known == null) notes.push("自国はこの競技で、まだ世界大会の実績がない。");
      else if (TIER_WORD[tier]) notes.push("最近の大会では、自国は" + TIER_WORD[tier] + "。");
      if (trend === 1) notes.push("自国はこの競技で、ここ10年ほど力を伸ばしている。");
      else if (trend === -1) notes.push("自国はこの競技で、ここ10年ほど力を落としている。");
      if (fieldNow) notes.push("前の大会には" + fieldNow + "の国と地域が選手を送った。");
      const ol = outlook(a, o);
      if (ol && ol.join) notes.push(ol.join + "年から大会に加わる。");
      if (ol && ol.end) notes.push(ol.end + "年を最後に大会から外れる。");
      if (ol && ol.gaps.length) notes.push("途中、" + ol.gaps.join("・") + "年は行われない。");
      if (!isSwitch && a.age > startAge(o.sportKey, a.sex) + 3) notes.push("始めるには少し遅い。");
      else if (!isSwitch && a.age < 12 && startAge(o.sportKey, a.sex) <= 9) notes.push("早く始めるほど有利。");

      // 画面で札(アイコンと短い言葉)にするための中身。文の note と同じことを、形を分けて持つ(2026-12-09 サトシさんの依頼)
      const facts = {
        next: ng ? ng.year : null,
        age: ag ? { mean: Math.round(ag.mean), p10: ag.p10, p90: ag.p90 } : null,
        tier: TIER_WORD[tier] ? tier : null,
        unknown: known == null,       // 自国にまだ実績がない(2026-12-10)
        trend,                        // 自国の勢い 1/0/-1(その時点で分かる範囲。2026-12-10)
        field: fieldNow,              // 前の大会の出場国の数(2026-12-10)
        start: isSwitch ? null : a.age > startAge(o.sportKey, a.sex) + 3 ? "late" : a.age < 12 && startAge(o.sportKey, a.sex) <= 9 ? "early" : null,
        women: null, noMen: false,   // 性別の差はなし(2026-12-09)
        // 次の大会に自国が選手を送らない(ボイコットなど)。2026-12-09 サトシさん「不参加の年を分かりやすく」
        absent: !!ng && !ng.cancelled && !MD.data.participates(a.countryKey, ng),
        cost: costTier(o.sportKey),   // お金のかかる競技か(2026-12-10)
        outlook: ol,                  // 大会での見通し(2026-12-10)
      };
      return { id: "sport:" + o.sportKey + "|" + o.kindKey, label: kindJa(o.kindKey), note: notes.join(""), rec: rec.includes(o),
        strong: !rec.includes(o) && "SA".includes(tier), facts };
    });
    if (list.length < full) offer.push({ id: "sport:more", label: "ほかの競技を見る", note: "この時代の競技を全部見る(全部で" + full + ")" });
    if (s.backStack && s.backStack.length) offer.push({ id: "back", label: "戻る", note: "ひとつ前の選択肢に戻る" });
    setNode(s, "sport", offer);
    s.isSwitch = isSwitch; s.sportOpts = opts;
    if (!full) retire(s, "選べる競技がもうない");
  }
  // 幼少期・成長期の「競技を始める」で選べる区分(始める目安が今の年齢 + 3 以下)
  const earlyMax = a => a.age + 3;
  function earlyList(a) { return sportOptions(a.year).filter(o => startAge(o.sportKey, a.sex) <= earlyMax(a) && sends(a, o.sportKey, false)); }
  // 選手として出られる年(14歳〜)のあいだに、自国がその競技の大会に選手を送るか。
  // データの先(まだ無い大会)しか残っていないときは、送るものとして扱う
  function sends(a, sportKey, isSwitch) {
    // 終わりは、生まれる国の選び方(14〜40歳のあいだに大会に出ている国)とそろえて40歳まで。転向は12年先まで
    const from = a.year + Math.max(1, 14 - a.age), to = isSwitch ? a.year + 12 : a.birth + 40;
    const eds = editionsOfSport(sportKey).filter(e => e.year >= from && e.year <= to && !e.cancelled);
    return !eds.length || eds.some(e => MD.data.participates(a.countryKey, e));
  }

  // 親が競技をすすめる出来事(2026-12-09、仮の値は MD.tuning.PARENT)
  const TIER_W = { S: 4, A: 3, B: 2, C: 1.5, D: 1 };
  function parentPick(s) {
    const a = s.a;
    // 男子は、男子の種目が近く行われる区分だけ(2026-12-09 男の子にソフトボールを勧めていたため)
    // 子どもが14歳を過ぎても大会がある競技だけ(芸術競技のように、育つ前に大会が終わる競技は勧めない)
    const later = o => editionsOfSport(o.sportKey).some(e => e.year >= a.year + 10 && !e.cancelled && editionKinds(e).has(o.kindKey));
    const okSex = o => later(o);   // 性別の差はなし(2026-12-09)
    const all = sportOptions(a.year).filter(okSex);
    // 始める目安が 9 歳以下の区分。その時代に無ければ 12 歳以下まで広げる
    let pool = all.filter(o => startAge(o.sportKey, a.sex) <= 9);
    if (!pool.length) pool = all.filter(o => startAge(o.sportKey, a.sex) <= 12);
    if (!pool.length) return null;
    const w = pool.map(o => TIER_W[MD.data.knownTier(o.sportKey, a.countryKey, a.year) || "D"]);
    let r = s.rng.next() * w.reduce((x, y) => x + y, 0), i = 0;
    for (; i < pool.length - 1; i++) { r -= w[i]; if (r <= 0) break; }
    return pool[i];
  }

  // 「戻る」で帰る先を積む。nodes は戻ったときの節目の数(押した選択の分を数えない)
  function pushBack(s, nodes) {
    (s.backStack = s.backStack || []).push({ node: s.node, offer: s.offer, isSwitch: s.isSwitch, sportOpts: s.sportOpts,
      nodes: nodes != null ? nodes : s.nodes - 1 });
  }
  function setSport(s, sportKey, kindKey) {
    const a = s.a;
    s.backStack = [];
    if (s.isSwitch && a.kindKey) {
      MD.transfer.apply(a, sportKey, kindKey);
      s.log.push({ year: a.year, text: "転向: " + kindJa(kindKey) });
    } else {
      a.sportKey = sportKey; a.kindKey = kindKey;
      const w = MD.growth.peakWindow(a);
      a.spec = clamp(0.12 - Math.max(0, a.age - (w.W1 - 8)) * 0.01, 0.03, 0.12);
    }
    a.sports = (a.sports || []).concat(kindKey);
    if (s.startedAt == null) s.startedAt = a.age;
    s.games = nextGames(a, a.year);
    s.trainInCycle = 0; s.plan = null;   // 練習の方針は、次の世界大会が決まるたびに選び直す(2026-12-12)
    makeRival(s);
    enterTrain(s);
  }

  // ---- ライバル(2026-12-09 サトシさん OK「同じ時代のライバルを物語の軸に」) ----
  // 競技を決めたとき、その区分が強い外国に、同じ年ごろ(±2歳)の架空の選手を1人置く。名前は画面の側で、その国の名前から付ける。
  // 大会ごとの結果は、ライバルの力(base)・ピーク年齢からのずれ・その年の運で決める。数値は仮の値
  function makeRival(s) {
    const a = s.a, others = MD.data.countries().filter(c => c.key !== a.countryKey);
    const strong = others.filter(c => "SA".includes(MD.data.tier(a.sportKey, c.key, a.year + 4)));
    const pool = strong.length ? strong : others;
    const c = pool[s.rng.int(pool.length)];
    s.rival = { countryKey: c.key, birth: a.birth + s.rng.int(5) - 2, sportKey: a.sportKey, kindKey: a.kindKey,
      seed: Math.floor(s.rng.next() * 1e9), base: 2.4 + 1.0 * s.rng.gauss(), medals: [], retired: false, name: null };
    s.rivalNew = true;
  }
  const RIVAL_RANK = ["g", "s", "b", "final", "out"];
  function rivalGames(s, ed, skipped) {
    const r = s.rival, a = s.a;
    if (!r || r.retired || r.kindKey !== a.kindKey || ed.cancelled) return null;
    const age = ed.year - r.birth, w = MD.growth.peakWindow({ sportKey: r.sportKey, sex: a.sex, type: "標準" });
    if (age > w.W2 + 4) { r.retired = true; r.retiredYear = ed.year; return null; }
    if (age < 16 || !MD.data.participates(r.countryKey, ed)) return null;
    const rng = MD.makeRng(r.seed + ed.year);
    const z = r.base - 0.12 * Math.pow(age - w.P, 2) + 1.2 * rng.gauss();
    let i = z > 3 ? 0 : z > 1.8 ? 1 : z > 0.8 ? 2 : z > -1.5 ? 3 : 4;
    // 自分が取った色とは重ならない(同じ種目に金が2人いないように)
    const mine = new Set(((s.gamesResult && s.gamesResult.year === ed.year && s.gamesResult.results) || []).map(x => x.color).filter(Boolean));
    while (i < 3 && mine.has(RIVAL_RANK[i])) i++;
    const res = { year: ed.year, age, res: RIVAL_RANK[i] };
    // 自分が出た大会では、どちらが上だったかも決めておく(2026-12-10「ついに越えた」が何度も出ていた)
    const gr = s.gamesResult;
    if (!skipped && gr && gr.year === ed.year && gr.gate === "ok" && gr.results.length) {
      const RK = { g: 0, s: 1, b: 2 };
      const me = Math.min(...gr.results.map(x => (x.color in RK ? RK[x.color] : x.finalist ? 3 : 4)));
      res.cmp = me < i ? 1 : me > i ? -1 : 0;
      res.first = res.cmp === 1 && !r.beaten;
      if (res.cmp === 1) r.beaten = true;
    }
    if (i < 3) r.medals.push(res);
    // 自分が大会に出ない年(子どものうちに通り過ぎるなど)は、年の流れの行に書く
    if (skipped && i < 3) { const e = s.timeline[s.timeline.length - 1]; if (e) e.notes.push({ t: "rival", res: res.res }); }
    return res;
  }

  function enterTrain(s, noEvent) {
    const a = s.a;
    if (!s.games) return retire(s, "これより先の世界大会のデータは、まだない");
    const yearsLeft = s.games.year - a.year;
    if (yearsLeft <= 0 || (s.cycle === 0 && yearsLeft <= 1 && s.trainInCycle > 0)) return enterGames(s);
    // 圧縮(§5.5): 1周目は残り年数で詰め、2周目以降は1節目にまとめる
    // 2周目以降は「オフの年」と「大会前年」の2節目(2026-12-09 サトシさん OK)。節目が多い人生は1節目にまとめる
    // 大会までの練習は1年ごとに選ぶ(2026-12-10 サトシさん「大会前の成長タームをもっと細かく育成できるように。50上限は一旦無視」)。
    // 前は25歳まで2年刻み、それより上と節目の多い人生は1〜2回にまとめていた
    s.step = 1;
    // 時代の報せ(2026-12-10): 練習の年の最初(1〜3月)に、その年・国・競技に合う年表の出来事を届ける
    if (!noEvent && !(s.q || 0) && !a.injured && MD.events && MD.events.chronicleRow) {
      const row = MD.events.chronicleRow(s);
      if (row) { s.evKey = "chronicle"; s.evRow = row; s.evNext = "train"; setNode(s, "event", MD.events.byKey.chronicle.choices(s)); return; }
    }
    if (!noEvent && tryEvent(s, "train", "train")) return;
    // 1年の方針(2026-12-11 サトシさん「育成が大変」「選んでも育たない」→案を採用)。
    // 方針を年の初めに1回選ぶと、3か月ごとの練習4回分を自動で進める。止まるのは、ケガ・疲れ・出来事・大会直前の勝負のときだけ
    if (!a.injured && isPeak(s, yearsLeft)) return setNode(s, "train", peakChoices(s));
    if (!a.injured && s.plan) {
      if (a.fatigue > MD.tuning.PLAN_STOP && !s.planWarned) { s.planWarned = true; return setNode(s, "train", tiredChoices(s)); }
      return doTraining(s, planQuarter(s));
    }
    setNode(s, "train", trainingChoices(s, yearsLeft <= 2));
  }

  // ---- 1年の方針 ----
  // q は3か月ごとの練習の型。使えないとき(資金・年齢)は sub に置きかえる
  const PLANS = {
    basic: { label: "基礎を固める", note: "基礎→技術→基礎→休む。伸びは中くらい、ケガの危険は低い", q: ["basic", "tech", "basic", "rest"] },
    push: { label: "限界に挑む", note: "ハード→ハード→実戦→休む。体の力が大きく伸びる。疲れがたまり、ケガの危険は高い", q: ["hard", "hard", "match", "rest"] },
    skill: { label: "技を磨く", note: "技術→実戦→技術→相手の研究。専門技術とスキルが伸びる。資金を少し使う", q: ["tech", "match", "tech", "rival"] },
    camp: { label: "合宿・遠征の年", note: "合宿→技術→合宿→休む。いちばん伸び、特別なスキルも得やすい。資金を多く使う", q: ["camp", "tech", "camp", "rest"] },
    recover: { label: "休んで立て直す", note: "休む→別の競技→基礎→心を鍛える。伸びは小さい。疲れが抜ける", q: ["rest", "cross", "basic", "mental"] },
    work: { label: "働きながら続ける", note: "働く→基礎→働く→技術。資金が増える。伸びは小さい", q: ["work", "basic", "work", "tech"] },
  };
  function planQuarter(s) {
    const a = s.a, id = PLANS[s.plan].q[quarterOf(s)];
    if (id === "match" && (a.age < 15 || a.funds < 10)) return "tech";
    if (id === "rival" && a.age < 15) return "mental";
    if (id === "camp" && a.funds < 25) return "basic";
    return id;
  }
  // 大会の前の年の最後の3か月は、勝負の選択(案5)
  const isPeak = (s, yearsLeft) => yearsLeft === 1 && quarterOf(s) === MD.tuning.QUARTERS - 1 && !!s.a.sportKey;
  function peakChoices() {
    return [
      { id: "peak:push", label: "追い込む", note: "本番の力が上がる。疲れがたまり、ケガの危険も上がる" },
      { id: "peak:tune", label: "整える", note: "疲れを抜いて調子を上げ、安全に本番を迎える" },
      { id: "peak:mind", label: "心を鍛える", note: "本番集中力と度胸が伸びる" },
    ];
  }
  function tiredChoices(s) {
    return [
      { id: "plan:keep", label: "このまま続ける", note: PLANS[s.plan].label + "を続ける。ケガをしやすい" },
      { id: "plan:rest", label: "休みに切り替える", note: "この3か月は休み、疲れを抜く" },
      { id: "plan:change", label: "方針を変える", note: "次の世界大会までの方針を選び直す" },
    ];
  }
  function planChoices(s) {
    const a = s.a, out = [];
    for (const k of ["basic", "push", "skill", "camp", "recover", "work"]) {
      const p = PLANS[k];
      if (k === "work" && a.pro) continue;   // プロは競技が仕事なので働かない(2026-12-10)
      const c = { id: "plan:" + k, label: p.label, note: p.note };
      if (k === "work" && a.age < 15) { c.label = "学業と両立する"; c.note = "学業→基礎→学業→技術。家の人が遠征費を出してくれる。伸びは小さい"; }
      if (k === "camp" && a.funds < 25) { c.disabled = true; c.note += "(資金が足りない)"; }
      out.push(c);
    }
    return out;
  }
  // コーチの一言(答えではなく手がかり): 疲れ・資金・体の力とスキルと専門技術のつり合いを見る
  function coach(a) {
    if (!a.sportKey) return null;
    if (a.fatigue > 50) return "コーチ:「疲れがたまっている。無理をすると、ケガをしやすいぞ」";
    if (a.age >= 15 && fundsMul(a) < 1) return "コーチ:「資金が心もとない。稼ぐ年をはさむのも手だ」";
    const kind = MD.defs.kind(a.kindKey), pk = Object.keys(kind.p), tk = Object.keys(kind.t);
    const P = pk.length ? pk.reduce((x, n) => x + a.params[PI(n)].r, 0) / pk.length : 1;
    const T = tk.length ? tk.reduce((x, t) => x + (a.tags[t] || 0) / 5, 0) / tk.length : 1;
    const parts = [["体の力", P], ["スキル", T], ["専門技術", a.spec]].sort((x, y) => x[1] - y[1]);
    return "コーチ:「" + parts[2][0] + "に比べて、" + parts[0][0] + "に伸びしろがある」";
  }

  function trainingChoices(s, gamesSoon) {
    const a = s.a, rng = s.rng;
    if (a.injured) return [
      { id: "treat", label: "治療・リハビリに専念する", note: "ケガを治す。資金を少し使う" },
      { id: "pain", label: "痛みをこらえて練習する", note: "伸びるが、ケガが長引くかもしれない" },
      { id: "review", label: "休みながら技術を見直す", note: "専門技術を少し伸ばす" },
    ];
    // 1年の方針から選ぶ(2026-12-11)。前は練習の種類を毎回4つ抽選で見せていた
    const out = planChoices(s);
    // プロかアマか(2026-12-10 サトシさん)。16歳から、方針の下にいつも出す。選んだ年は「基礎を固める」で進む(2026-12-11)
    const P = MD.tuning.PRO;
    if (a.sportKey && a.age >= P.age) {
      const am = MD.era.amateur(a.year);
      if (!a.pro) out.push({ id: "pro", label: "プロになる", note: am
        ? "競技に向き合う時間が増え、能力もスキルも伸びやすい。ただし、この時代はプロだと世界大会に出られない"
        : "競技に向き合う時間が増え、能力もスキルも伸びやすい。収入は人気しだいで、働く時間はなくなる" });
      else out.push({ id: "amateur", label: "アマチュアに戻る", note: am ? "世界大会に出られるようになる。練習の時間は減る" : "働きながら続ける。伸び方は元に戻る" });
    }
    return out;
  }

  // 練習は3か月ごと(1年に4回。2026-12-10 サトシさん「1歳4イベントくらいないと、より運ゲーになってしまう」)。
  // 1回の練習は、1年分の練習をした結果の 1/4 だけ反映する(能力・スキル・専門・疲れ・資金)。ケガとスペシャルスキルの起きやすさも 1/4
  const quarterOf = s => s.q || 0;
  function doTraining(s, id) {
    // 「追い込む」は、3か月に半年分の練習を詰めこむ(伸びも疲れもケガの起きやすさも2倍。2026-12-11)
    const a = s.a, st = s.step, sf = x => sportFocus(a, x), frac = (id === "peak:push" ? 2 : 1) / MD.tuning.QUARTERS;
    (s.qPicks = s.qPicks || []).push(id.startsWith("tag:") ? "tag" : id);
    const before = { r: a.params.map(p => p.r), tags: Object.assign({}, a.tags), spec: a.spec, fatigue: a.fatigue, funds: a.funds };
    let F = 1;
    switch (id) {
      case "hard": F = 1.6; grow(s, { focus: sf(1.2), F, years: st }); a.fatigue += 28; break;
      // 大会直前の勝負(2026-12-11)
      case "peak:push": F = 1.6; grow(s, { focus: sf(1.2), F, years: st, tagGain: 0.6, specGain: 0.6 }); a.fatigue += 28; a.cond = clamp(a.cond + 2, -2, 2); break;
      case "peak:tune": F = 0.5; a.fatigue = Math.max(0, a.fatigue - 30); a.cond = clamp(a.cond + 2, -2, 2); break;
      case "peak:mind": F = 0.5; grow(s, { focus: sf(0.2), F: 0.6, years: st }); MD.growth.addTag(a, "本番集中力", 0.8); MD.growth.addTag(a, "度胸", 0.5);
        a.cond = clamp(a.cond + 1, -2, 2); a.fatigue += 4; break;
      case "pro": case "amateur": a.pro = id === "pro"; s.log.push({ year: a.year, text: a.pro ? "プロ転向" : "アマチュアに戻る" });   // fallthrough: その年は基礎トレーニング
      case "basic": grow(s, { focus: sf(1), F: 1, years: st }); a.fatigue += 15; break;
      case "tech": grow(s, { focus: sf(0.3), F: 1, years: st, tagGain: 1, specGain: 1 }); a.fatigue += 14; break;
      case "match": F = 1.3; grow(s, { focus: sf(0.4), F, years: st, tagGain: 1.4, specGain: 1.4 });
        MD.growth.addTag(a, "本番集中力", 0.2); MD.growth.addTag(a, "勝負勘", 0.15); a.fatigue += 24; a.funds -= 10; break;
      case "rest": F = 0.4; grow(s, { focus: allFocus(0.05), F: 0.6, years: st }); a.fatigue = Math.max(0, a.fatigue - 35);
        MD.growth.addTag(a, "自己管理", 0.3); a.cond = clamp(a.cond + 1, -2, 2); break;
      case "adjust": F = 0.5; a.fatigue = Math.max(0, a.fatigue - 20); a.cond = clamp(a.cond + 2, -2, 2); break;
      case "work": F = 0.6; grow(s, { focus: sf(0.3), F: 0.6, years: st, tagGain: 0.3, specGain: 0.3 }); a.funds += 25; break;
      case "camp": F = 1.2; grow(s, { focus: sf(1), F, years: st, tagGain: 1, specGain: 1 }, true); a.funds -= 25; a.fatigue += 18; break;
      case "mental": F = 0.5; grow(s, { focus: sf(0.2), F: 0.6, years: st }); MD.growth.addTag(a, "本番集中力", 0.5); MD.growth.addTag(a, "度胸", 0.3);
        a.fatigue += 6; break;
      case "rival": F = 0.6; grow(s, { focus: sf(0.3), F: 0.7, years: st, specGain: 0.6 });
        MD.growth.addTag(a, "戦術眼", 0.35); MD.growth.addTag(a, "対人の読み", 0.3); MD.growth.addTag(a, "勝負勘", 0.25); a.fatigue += 8; break;
      case "sponsor": F = 0.4; grow(s, { focus: sf(0.3), F: 0.5, years: st, tagGain: 0.3, specGain: 0.3 });
        a.funds += s.rng.next() < 0.5 + 0.1 * (a.popular || 0) ? 35 : 5; break;
      case "teach": F = 0.4; grow(s, { focus: sf(0.3), F: 0.6, years: st, tagGain: 0.3, specGain: 0.3 });
        a.funds += 15; MD.growth.addTag(a, "技術習得力", 0.4); break;
      case "cross": F = 0.8; grow(s, { focus: allFocus(0.6), F: 0.9, years: st }); MD.growth.addTag(a, "適応力", 0.5); a.fatigue += 12; break;
      case "treat": F = 0.3; a.injured = false; a.funds -= 5; a.fatigue = Math.max(0, a.fatigue - 30); break;
      case "pain": F = 1.4; grow(s, { focus: sf(0.6), F: 1, years: st, tagGain: 0.6, specGain: 0.6 }); a.fatigue += 20;
        if (s.rng.next() < 0.5) a.injured = false; break;
      case "review": F = 0.5; grow(s, { focus: {}, F: 0.5, years: st, tagGain: 0.6, specGain: 0.6 });
        if (s.rng.next() < 0.7) a.injured = false; break;
      default: {
        const t = id.slice(4);
        // 「このスキルだけ」: ほかのスキルは伸ばさない(2026-12-09 サトシさんの指摘)
        grow(s, { focus: {}, F: 1, years: st, tagGain: 1, tagPick: t, only: true }); MD.growth.addTag(a, t, 0.5); a.fatigue += 12;
      }
    }
    // 1年分の変化の 1/4 だけ残す
    const mix = (x0, x1) => x0 + (x1 - x0) * frac;
    a.params.forEach((p, i) => { p.r = mix(before.r[i], p.r); });
    for (const t in a.tags) a.tags[t] = mix(before.tags[t] || 0, a.tags[t]);
    a.spec = mix(before.spec, a.spec); a.fatigue = mix(before.fatigue, a.fatigue); a.funds = mix(before.funds, a.funds);
    a.fatigue = clamp(a.fatigue, 0, 100);
    a.funds = Math.max(0, a.funds);
    const hurt = maybeInjury(s, F, frac);
    // スペシャルスキル(環境がよいほど身につきやすい。2026-12-10)
    s.newSpecial = MD.special.tryGain(a, s.rng, id === "camp", frac);
    if (s.newSpecial) s.log.push({ year: a.year, text: "スペシャルスキル " + s.newSpecial.name });
    s.q = quarterOf(s) + 1;
    if (s.q < MD.tuning.QUARTERS) {   // 同じ年の次の3か月へ
      if (hurt) return setNode(s, "injury", [{ id: "next", label: "先へ進む", note: "次の節目は、治療を考えた方がよさそうだ" }]);
      return enterTrain(s);
    }
    // 方針は次の世界大会まで続ける(2026-12-12 サトシさん「3で」。前は毎年選び直していて、練習の画面が1人生の約半分を占めた)
    s.q = 0; s.planWarned = false;
    if (!advance(s, st)) return;
    kidMeet(s);
    s.trainInCycle++;
    if (hurt) return setNode(s, "injury", [{ id: "next", label: "先へ進む", note: "次の節目は、治療を考えた方がよさそうだ" }]);
    afterTrain(s);
  }
  // ---- 子どもの大会(2026-12-12 サトシさん「その案で」) ----
  // 競技を選んだ次の年から、初めて世界大会に出るまで(18歳まで)、毎年1回。年の流れの中で自動で開く(選ぶことは増やさない)。
  // 同じ年齢の子の力(KID_REF)とくらべた位置と、当日の運で決める。運は s.rng を使わない(ほかの出来事の運を変えないように)
  const KID_NOT_RAN = ["cancelled", "boycott", "notHeld", "noWomen", "noMen", "tooYoung", "belowQ", "belowR", "banned", "pro"];
  function kidLuck(a) {
    let h = 2166136261;
    for (const ch of [a.birth, a.countryKey, a.sex, a.year, a.sportKey].join("|")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const u = [0, 1, 2].map(i => ((Math.imul(h ^ (i * 0x9e3779b9), 2246822519) >>> 0) % 10000) / 10000);
    return (u[0] + u[1] + u[2] - 1.5) * 2;   // だいたい -3〜3、真ん中に寄る
  }
  function kidMeet(s) {
    const a = s.a, T = MD.tuning;
    if (!a.sportKey || a.injured || a.age < 6 || a.age > 18 || a.died) return;
    if (a.records.some(r => !KID_NOT_RAN.includes(r.result))) return;
    const ref = T.KID_REF[Math.min(18, Math.max(6, a.age))];
    const tier = Math.min(s.kidTier || 0, a.age < 12 ? 1 : 2);
    const perf = (MD.score.total(a) - ref[0]) / ref[1] - T.KID_TIER[tier] + kidLuck(a) * T.KID_LUCK;
    const i = T.KID_PLACE.findIndex(v => perf >= v), place = i < 0 ? 5 : i + 1;
    if (place <= 3) { MD.growth.addTag(a, "度胸", T.KID_GAIN[place - 1]); MD.growth.addTag(a, "本番集中力", T.KID_GAIN[place - 1]); }
    const up = place <= 3 && tier < 2 && a.age < 18 && !(tier === 1 && a.age + 1 < 12);   // 18歳が最後なので、その年は上がらない   // 3位以内なら、次の年は1つ上の大会へ
    if (up) s.kidTier = tier + 1;
    const r = { year: a.year, age: a.age, tier, place, up };
    (a.kids = a.kids || []).push(r);
    s.kidStage = r;
  }
  // 練習の画面で選んだもの: 方針・疲れたときの続けるか休むか・大会直前の勝負・プロとアマ・ケガのときの練習
  function trainPick(s, id) {
    if (id === "plan:keep") return doTraining(s, planQuarter(s));
    if (id === "plan:rest") return doTraining(s, "rest");
    if (id === "plan:change") { s.plan = null; return enterTrain(s, true); }
    if (id.startsWith("plan:")) { s.plan = id.slice(5); s.planWarned = false; return doTraining(s, planQuarter(s)); }
    if (id === "pro" || id === "amateur") s.plan = "basic";
    doTraining(s, id);
  }
  function afterTrain(s) {
    if (quarterOf(s) > 0) return enterTrain(s);   // 年の途中(3か月ごとの練習の途中)
    if (s.games && s.a.year >= s.games.year) return enterGames(s);
    enterTrain(s);
  }

  // ---- 出来事(29種は src/core/events.js、出す確率は MD.tuning.EVENTS) ----
  // at の節目で出来事を出せたら true。next は出来事のあとに戻る先
  function tryEvent(s, at, next) {
    const a = s.a, T = MD.tuning.EVENTS;
    if (!MD.events || a.events >= T.max) return false;
    if (at !== "retire" && (s.nodes || 0) >= T.nodeCap) return false;
    if (s.rng.next() >= T.p[at]) return false;
    const ev = MD.events.pick(s, at);
    if (!ev) return false;
    s.evKey = ev.key; s.evNext = next;
    setNode(s, "event", ev.choices(s));
    return true;
  }
  const evHelpers = { grow, sportFocus, focusOf, nextGamesYear: s => (nextGames(s.a, s.a.year) || {}).year || null };
  function doEvent(s, id) {
    const a = s.a, key = s.evKey;
    MD.events.apply(s, id, evHelpers);
    a.funds = Math.max(0, a.funds); a.fatigue = clamp(a.fatigue, 0, 100);
    // 時代の報せは、ふつうの出来事の数(上限・同じ出来事の回数)に数えない
    if (key !== "chronicle") { a.events++; s.evHistory.push(key); }
    s.evLog.push({ key, year: a.year });
    const next = s.evNext;
    s.evKey = null; s.evNext = null;
    if (next === "train") return enterTrain(s, true);
    if (next.startsWith("decide:")) return afterDecide(s, next.slice(7));
    if (next === "retired") return setNode(s, "retired", [{ id: "result", label: "結果を見る", note: "" }]);
    setNode(s, next);   // growthA / growthB
  }

  // ---- 世界大会 ----
  // 中止・不参加・プロ・出場停止で出られなかった大会は、そのときの力でのメダルと金の見込みを残す(結果の見出し用。2026-12-11)
  const MISSED = ["cancelled", "boycott", "pro", "banned"];
  function missed(a, gate) {
    if (!MISSED.includes(gate.reason) || a.age < 14) return null;
    const p = MD.judge.chance(a);
    return { pm: p.medal, pg: p.gold };
  }
  function enterGames(s) {
    const a = s.a, g = s.games;
    if (g.year > a.year && !advance(s, g.year - a.year)) return;   // 1年ごとの流れを途切れさせない
    a.year = g.year; a.age = g.year - a.birth;
    // 資格停止中(出来事のアマチュア規定・八百長)は出られない
    const gate = a.banUntil && g.year <= a.banUntil ? { ok: false, reason: "banned", S: null } : MD.judge.gates(a, g);
    // 子どものうち(14歳未満。中止・不参加なども含めて出られない大会)は止まらず、年の流れの中で通り過ぎる(2026-12-09 サトシさんの依頼)。
    // 次の大会があれば、そのまま次の大会に向けた練習へ進む
    if (!gate.ok && a.age < 14) {
      const nxt = nextGames(a, g.year);
      if (nxt) {
        s.cycle++; s.eveFor = g.year; rivalGames(s, g, true);
        a.records.push(Object.assign({ year: g.year, sportKey: a.sportKey, kindKey: a.kindKey, result: gate.reason, S: gate.S }, missed(a, gate)));
        if (!advance(s, 1)) return;
        s.games = nxt; s.trainInCycle = 0; s.plan = null;
        return enterTrain(s);
      }
    }
    // 大会の年に着いたら、いったん止まる。年の流れのまま結果まで進まないように(2026-12-09 サトシさんの依頼)。
    // 種目数を選ぶ画面で止まるときは、そこが一呼吸になるので出さない
    if (s.eveFor !== g.year) {
      const nEv = gate.ok ? Math.min(eventsFor(a, g).length, Math.max(1, MD.data.sport(a.sportKey).maxEventsPerGames || 1)) : 0;
      const willAsk = nEv > 1 && !(s.cycle + 1 >= 3 && (s.nodes || 0) >= MD.tuning.ENTRY_SOFT && s.lastEntries);
      if (!willAsk) {
        s.eveFor = g.year; s.eveGate = gate.reason || "ok";
        // 出られない大会(年齢・代表に届かない・不参加など)は「臨む」と書かない(2026-12-09 サトシさんの指摘)
        return setNode(s, "eve", [gate.ok ? { id: "eve:go", label: "世界大会に臨む", note: "結果は、このあとの紙面で" }
          : { id: "eve:go", label: "大会の行方を見守る", note: "今回は出場できない" }]);
      }
    }
    s.cycle++;
    s.gamesResult = { year: g.year, gate: gate.reason || "ok", S: gate.S, results: [] };
    if (!gate.ok) {
      a.records.push(Object.assign({ year: g.year, sportKey: a.sportKey, kindKey: a.kindKey, result: gate.reason, S: gate.S }, missed(a, gate)));
      return afterGames(s);
    }
    const evs = eventsFor(a, g), sp = MD.data.sport(a.sportKey);
    const n = Math.min(evs.length, Math.max(1, sp.maxEventsPerGames || 1));
    s.entryEvents = evs;
    // 圧縮(§5.5): 3周目以降で節目が多い人生は、種目数を前回と同じにして大会と判断を1節目にまとめる
    if (n > 1 && s.cycle >= 3 && (s.nodes || 0) >= MD.tuning.ENTRY_SOFT && s.lastEntries) return runFinals(s, Math.min(n, s.lastEntries));
    if (n > 1) {
      return setNode(s, "entries", evs.slice(0, n).map((_, i) => ({
        id: "entries:" + (i + 1), label: (i + 1) + "種目に出る", note: entryNote(evs.slice(0, i + 1)) })));
    }
    runFinals(s, 1);
  }
  // 種目名の日本語化は段階4。ここでは個人と団体の数で示す
  // 種目の日本語の名前(data/game/js/eventJa.js が無いときは個人と団体の数で示す)
  function entryNote(evs) {
    const ja = window.MD_DATA.eventJa;
    if (ja) return evs.map(e => ja[e.id]).join("・");
    const team = evs.filter(e => e.team).length, ind = evs.length - team;
    return [ind ? "個人" + ind : "", team ? "団体" + team : ""].filter(Boolean).join("・");
  }
  function runFinals(s, n) {
    const a = s.a, g = s.games, kind = MD.defs.kind(a.kindKey);
    for (let i = 0; i < n; i++) {
      const ev = s.entryEvents[i];
      const team = kind.team === true || !!(ev && ev.team);
      const { color, finalist } = MD.judge.finalResult(a, s.rng, i, team);
      const name = ev ? ev.name : kindJa(a.kindKey);
      const eventId = ev ? ev.id : null;
      if (color) a.medals.push({ year: g.year, sportKey: a.sportKey, kindKey: a.kindKey, event: name, eventId, color, team });
      a.records.push({ year: g.year, sportKey: a.sportKey, kindKey: a.kindKey, result: color || "none", event: name, eventId, team, finalist });
      s.gamesResult.results.push({ event: name, eventId, color, team, finalist });
    }
    a.fatigue = clamp(a.fatigue + 15 * n, 0, 100);
    a.cond = 0;
    a.lastGamesYear = g.year;
    afterGames(s);
  }
  function afterGames(s) {
    const a = s.a;
    s.newSpecial = null;
    if (s.gamesResult) s.gamesResult.rival = rivalGames(s, s.games, false);
    // ドーピングの発覚(その大会のメダルを剥奪)
    if (a.doped && a.medals.some(m => m.year === s.games.year) && s.rng.next() < MD.era.detectProb(s.games.year)) {
      const lost = a.medals.filter(m => m.year === s.games.year);
      a.medals = a.medals.filter(m => m.year !== s.games.year);
      a.stripped = (a.stripped || []).concat(lost);
      s.log.push({ year: s.games.year, text: "メダル剥奪 " + lost.length });
    }
    enterDecide(s);
  }

  // ---- 判断 ----
  function enterDecide(s) {
    const a = s.a;
    const nxt = nextGames(a, s.games.year);
    // 体が言うことを聞かない(年齢)か、1人生の節目の上限(仕様 §5.1 の安全弁)に届いた。
    // 上限は 1人生50回に合わせて 44(2026-12-10。前は 40回のころの 34 のままで、メダルの直後でも続けられなかった)
    const old = tooOldFor(a, a.sportKey), full = (s.nodes || 0) >= MD.tuning.MAX_NODES;
    const tooOld = old || full;
    const canSwitch = !full && switchOptions(Object.assign({}, a, { age: a.age + 1 }), a.year + 1).length > 0;
    // ピークを過ぎた自覚は、最初の1回だけ書く(2026-12-10 大会のたびに同じ文が出ていた)
    s.peakNote = a.age > MD.growth.peakWindow(a).W2 && !a.peakFelt;
    if (s.peakNote) a.peakFelt = true;
    // 選べないときは、その理由を書く(2026-12-10 理由なしで「目指す」と書いたまま選べなかった)
    const why = full ? "この一生で選べる回数の上限に届いた" : old ? "体が、もう世界の舞台の戦いについていけない" : null;
    s.nextGames = nxt;
    // この区分の大会が終わった(データの先にはまだ大会がある)か。例: 芸術競技は1948年が最後(2026-12-09 12歳で「データがない」と出ていた)
    const sp = MD.data.sport(a.sportKey), season = sp && sp.seasons[0];
    s.kindEnded = !nxt && MD_DATA.editions.editions.some(e => e.year > s.games.year && (!season || e.season === season));
    setNode(s, "decide", [
      { id: "continue", label: "現役を続ける", note: nxt && why ? why : nxt ? "同じ競技で" + nxt.year + "年の大会を目指す" : s.kindEnded ? "この種目の世界大会は、もう行われない" : "これより先の大会はまだない", disabled: !nxt || tooOld },
      // 今の競技の大会が終わっても、ほかの競技へは移れる(前は今の競技の次の大会が無いと選べなかった)
      // データの終わり(この先の大会がまだ無い)のときは、転向しても出る大会が無いので選ばせない
      { id: "switch", label: "別の競技に転向する", note: full ? why : "体の力は残る。専門技術はほぼ一から", disabled: !canSwitch || (!nxt && !s.kindEnded) },
      { id: "retire", label: "引退する", note: "引き際も、選択の一部" },
    ]);
  }

  function afterDecide(s, id) {
    if (!advance(s, 1)) return;
    if (id === "continue") { s.games = s.nextGames; s.trainInCycle = 0; s.plan = null; return enterTrain(s); }
    s.backStack = [];   // 転向は大会のあとの出来事をはさむので、戻れない
    enterSport(s, true);
  }

  // ---- 引退と結果 ----
  function retire(s, reason) {
    const a = s.a;
    a.retireAge = a.age; a.retireReason = reason || null;
    // 余生: 1年ずつ死亡を判定して、何歳まで生きたかを決める
    const save = { year: a.year, age: a.age };
    while (a.age < 110) {
      a.year++; a.age++;
      if (s.rng.next() < MD.mortality.deathProb(a)) break;
    }
    a.deathAge = a.age; a.deathYear = a.year;
    a.year = save.year; a.age = save.age;
    if (tryEvent(s, "retire", "retired")) return;
    setNode(s, "retired", [{ id: "result", label: "結果を見る", note: "" }]);
  }
  function toResult(s) {
    setNode(s, "result", [{ id: "end", label: "おわり", note: "" }]);
    s.done = true;
  }

  // ---- 公開する関数 ----
  function newLifeAthlete(rng, opts) {
    const birth = opts.birth || BIRTH_FROM + rng.int(BIRTH_TO - BIRTH_FROM + 1);
    // 生まれる国は、14〜40 歳のあいだに一度でも大会に参加している国から均等に選ぶ(2026-12-09 サトシさん OK)
    const all = MD.data.countries();
    const live = all.filter(c => MD.era.participatedBetween(c.key, birth + 14, birth + 40));
    const countryKey = opts.countryKey || rng.pick(live.length ? live : all).key;
    const sex = opts.sex || (rng.next() < 0.5 ? "M" : "F");
    const a = MD.growth.newAthlete(rng, { countryKey, sex, birth });
    a.events = 0; a.popular = 0;
    MD.talent.roll(rng, a);   // 隠れた素質(生まれた時点では見えない)
    record(a);
    return a;
  }
  // 能力の移り変わり(一生のまとめのグラフ用、2026-12-09)。1年ごとの表示値
  function record(a) {
    (a.hist || (a.hist = [])).push({ age: a.age, v: a.params.map(p => Math.round(MD.growth.display(p.r))) });
  }
  function start(rng, opts) {
    opts = opts || {};
    const s = { rng, opts, a: newLifeAthlete(rng, opts), node: "birth", rerolls: opts.daily ? 0 : 3, games: null, log: [], done: false,
      cycle: 0, trainInCycle: 0, offer: null, timeline: [], startedAt: null, evHistory: [], evLog: [] };
    setNode(s, "birth", null);
    s.tagSeen = tagLevels(s.a);
    return s;
  }

  const EARLY = { id: "early", label: "競技を始める", note: "早く始めるほど有利な競技を、いま選ぶ" };
  const SWIM_ONLY = { id: "child:school", label: "水泳教室に通う", note: "心肺持久力・平衡感覚。水に慣れる" };
  // 子ども時代の4つめの選択肢(2026-12-09 サトシさんの「子供の時の選択肢が少ない」で追加)。
  // 国(雪・豊かさ)と時代で出せるものから、節目に入ったときに1つ引く。伸び方は同じ節目のほかの選択肢と同じ強さ
  const poorOrOld = a => a.year < 1950 || (MD.data.gdp(a.countryKey, a.year) || 0) < 3000;
  const snowyA = a => MD.data.snowy(a.countryKey);
  const KID_X_BY = {
    child: [
      { id: "child:snow", label: "雪の中で、そりや雪遊びをする", note: "平衡感覚・筋持久力。雪に慣れる", cond: snowyA, f: { 平衡感覚: 1, 筋持久力: 0.8, 心肺持久力: 0.6 }, tag: ["雪氷感覚", 0.5] },
      { id: "child:field", label: "畑や家畜の世話を手伝う", note: "筋持久力・頑丈さ・体幹", cond: poorOrOld, f: { 筋持久力: 1, 頑丈さ: 1, 体幹: 0.6 } },
      { id: "child:hills", label: "山や野原を歩き回る", note: "心肺持久力・頑丈さ。風や地形を感じる", f: { 心肺持久力: 1, 頑丈さ: 0.8, 平衡感覚: 0.6 }, tag: ["風・環境読み", 0.3] },
      { id: "child:catch", label: "家の人とキャッチボールをする", note: "器用さ・動体視力。距離をつかむ", f: { 器用さ: 1, 動体視力: 1 }, tag: ["距離感", 0.4] },
      { id: "child:book", label: "絵本や図鑑に夢中になる", note: "精神力・美的感覚。考える力がつく", f: { 精神力: 1, 美的感覚: 0.6 }, tag: ["戦術眼", 0.3] }],
    lower: [
      { id: "lower:dojo", label: "近所の道場に通う", note: "精神力・体幹・筋力。相手の動きを読む", f: { 精神力: 1, 体幹: 0.8, 筋力: 0.5 }, tag: ["対人の読み", 0.5] },
      { id: "lower:race", label: "かけっこで一番を目指す", note: "スピード・瞬発力。スタートが速くなる", f: { スピード: 1, 瞬発力: 1 }, tag: ["スタート反応", 0.5] },
      { id: "lower:rope", label: "なわとびに夢中になる", note: "リズム感覚・敏捷性・筋持久力", f: { リズム感覚: 1, 敏捷性: 1, 筋持久力: 0.5 }, tag: ["リズム感", 0.5] },
      { id: "lower:chores", label: "水くみや薪運びを手伝う", note: "筋力・筋持久力・頑丈さ", cond: poorOrOld, f: { 筋力: 1, 筋持久力: 1, 頑丈さ: 0.6 } },
      { id: "lower:ice", label: "凍った池や湖ですべる", note: "平衡感覚・敏捷性。氷に慣れる", cond: snowyA, f: { 平衡感覚: 1, 敏捷性: 0.6 }, tag: ["雪氷感覚", 0.5] }],
    growthA: [
      { id: "ga:swim", label: "泳ぎを本格的に習う", note: "心肺持久力・筋持久力・柔軟性。水に慣れる", f: { 心肺持久力: 1, 筋持久力: 0.8, 柔軟性: 0.5 }, tag: ["水感覚", 0.6] },
      { id: "ga:ski", label: "スキーやそりで斜面を滑る", note: "平衡感覚・体幹。雪に慣れる", cond: snowyA, f: { 平衡感覚: 1, 体幹: 0.8 }, tag: ["雪氷感覚", 0.6] },
      { id: "ga:wrestle", label: "取っ組み合いや相撲で遊ぶ", note: "筋力・体幹・頑丈さ。当たりに強くなる", f: { 筋力: 1, 体幹: 0.8, 頑丈さ: 0.6 }, tag: ["当たりの強さ", 0.5] },
      { id: "ga:team", label: "チームの球技に入る", note: "敏捷性・心肺持久力。仲間と動く", f: { 敏捷性: 1, 心肺持久力: 0.8 }, tag: ["チーム連携", 0.5] },
      { id: "ga:bike", label: "自転車で遠くまで走り回る", note: "心肺持久力・筋持久力。ペースをつかむ", cond: a => a.year >= 1900, f: { 心肺持久力: 1, 筋持久力: 1 }, tag: ["ペース配分", 0.4] }],
    growthB: [
      { id: "gb:stage", label: "発表会で舞台に立つ", note: "美的感覚・リズム感覚。見せる力がつく", f: { 美的感覚: 1, リズム感覚: 0.6 }, tag: ["表現力", 0.5] },
      { id: "gb:watch", label: "強い選手の試合を見に行く", note: "精神力。試合の流れが分かるようになる", f: { 精神力: 0.8 }, tag: ["戦術眼", 0.6] },
      { id: "gb:climb", label: "木登りや岩登りに挑む", note: "筋力・器用さ・平衡感覚", f: { 筋力: 1, 器用さ: 0.8, 平衡感覚: 0.6 }, tag: ["空中感覚", 0.3] },
      { id: "gb:board", label: "盤の上の遊びに打ち込む", note: "精神力。本番で集中できるようになる", f: { 精神力: 1 }, tag: ["本番集中力", 0.5] },
      { id: "gb:target", label: "的当てで遊ぶ", note: "器用さ・動体視力。狙いが正確になる", f: { 器用さ: 1, 動体視力: 0.8 }, tag: ["精密照準", 0.5] }],
  };
  const KID_X = Object.fromEntries(Object.values(KID_X_BY).flat().map(x => [x.id, x]));
  // 節目ごとの伸び方(F と年数)。固定の選択肢と同じ値
  const KID_STAGE = { child: [1, 2], lower: [1, 1], growthA: [1.1, 2], growthB: [1.1, 1] };
  function pickKidExtra(s, node) {
    const xs = KID_X_BY[node].filter(x => !x.cond || x.cond(s.a));
    const x = xs[s.rng.int(xs.length)];
    return { node, opt: { id: x.id, label: x.label, note: x.note } };
  }
  const kidExtra = s => (s.kidExtra && s.kidExtra.node === s.node ? [s.kidExtra.opt] : []);

  const FIXED = {
    child: [{ id: "child:play", label: "外で思いきり遊ばせる", note: "体全体がまんべんなく育つ" },
      { id: "child:music", label: "音楽や踊りに親しむ", note: "リズム感覚・美的感覚・柔軟性" },
      { id: "child:school", label: "水泳教室やスケート教室に通う", note: "心肺持久力・平衡感覚。水や氷に慣れる" }],
    lower: [{ id: "lower:start", label: "競技を始める", note: "この時代の競技から1つ選ぶ。早く始めるほど有利な競技には印がつく" },
      { id: "lower:play", label: "友だちと外で遊ぶ", note: "体全体がまんべんなく育つ" },
      { id: "lower:club", label: "地域のクラブで、いろいろな競技を試す", note: "技術習得力が伸びる" }],
    growthA: [{ id: "ga:run", label: "走る・跳ぶを中心に鍛える", note: "瞬発力・スピード・敏捷性" },
      { id: "ga:mat", label: "マット運動や器械で遊ぶ", note: "柔軟性・体幹・平衡感覚" },
      { id: "ga:ball", label: "ボールや的あてで遊ぶ", note: "器用さ・動体視力・敏捷性" }],
    growthB: [{ id: "gb:fit", label: "体力づくり", note: "心肺持久力・筋持久力・筋力" },
      { id: "gb:try", label: "いろいろな競技を体験する", note: "技術習得力が伸びる" },
      { id: "gb:rest", label: "ゆっくり休んで成長に任せる", note: "自己管理が少し伸びる" }],
  };

  function choices(s) {
    if (s.node === "birth") return [
      { id: "live", label: "この人生を生きる", note: "幼少期へ進む" },
    ].concat(s.opts.daily ? [] : [   // 今日の一生は、みんな同じ生まれから始めるので引き直せない
      { id: "reroll", label: "引き直す（あと" + s.rerolls + "回）", note: "国・時代・体格・生まれつきの才がまとめて変わる", disabled: s.rerolls <= 0 },
    ]);
    if (s.node === "lower" && !sportOptions(s.a.year).length) return FIXED.lower.slice(1).concat(kidExtra(s));   // 始められる競技が無い時代
    if (FIXED[s.node]) {
      // 5歳の教室は、生まれた国に雪があるかで中身が変わる(2026-12-09 サトシさん OK)
      if (s.node === "child" && !MD.data.snowy(s.a.countryKey)) {
        const fixed = FIXED.child.map(c => c.id === "child:school" ? SWIM_ONLY : c);
        return earlyList(s.a).length ? fixed.concat(kidExtra(s), EARLY) : fixed.concat(kidExtra(s));
      }
      if ((s.node === "child" || s.node === "growthA") && earlyList(s.a).length)
        return FIXED[s.node].concat(kidExtra(s), EARLY);
      return FIXED[s.node].concat(kidExtra(s));
    }
    return (s.offer && s.offer.length) ? s.offer : [{ id: "end", label: "おわり", note: "" }];
  }

  // 選ぶ: 子ども時代に合う遊びを選ぶと、隠れた素質が見つかることがある。見つかったら、次の場面の前に「素質の発見」をはさむ
  const KID_NODES = new Set(["child", "lower", "growthA", "growthB"]);
  // 幼少期の場面ごとの選択の回数(3か月ごと = 1年に4回。child 5〜7歳・lower 7〜10歳・growthA 10〜12歳。growthB は年が進まないので1回)
  const KQ = { child: 8, lower: 12, growthA: 8 };
  // 1回の選択で伸びた分を frac 倍にして残す(能力・スキル)
  function qgrow(s, fn, frac) {
    const a = s.a, r0 = a.params.map(p => p.r), t0 = Object.assign({}, a.tags);
    fn();
    a.params.forEach((p, i) => { p.r = r0[i] + (p.r - r0[i]) * frac; });
    for (const t in a.tags) a.tags[t] = (t0[t] || 0) + (a.tags[t] - (t0[t] || 0)) * frac;
  }
  // 3か月ごとの選択のあと: 4回ごとに1年が進み、場面の回数に届いたら次の場面へ(出来事・背が急に伸びる処理は場面の終わりに)
  function kidStep(s, next, onEnd) {
    const node = s.node, total = KQ[node];
    s.kq = (s.kq || 0) + 1;
    if (s.kq % 4 === 0 && !advance(s, 1)) return;   // 1年が終わる(死去ならここで終わり)
    if (s.kq < total) { setNode(s, node); return; }
    s.kq = 0;
    if (onEnd) onEnd();
    if (!tryEvent(s, "child", next)) setNode(s, next);
  }
  function choose(s, id) {
    if (s.node === "talent") {   // 発見の画面から、はさむ前の場面に戻る
      if (id !== "talent:ok") throw new Error("選べない選択肢: talent / " + id);
      s.nodes = (s.nodes || 0) + 1;
      const r = s.talentResume; s.node = r.node; s.offer = r.offer; s.talentResume = null;
      return s;
    }
    const t = KID_NODES.has(s.node) && !s.done ? MD.talent.byKid(s.a, id) : null;
    // 幼少期の選択は3か月ごと(KQ 回)なので、1回あたりの確率を割り戻し、その場面全体で見つかる確率が前と同じになるようにする(2026-12-10)
    const kq = KQ[s.node], hit = t && s.rng.next() < (kq ? 1 - Math.pow(1 - MD.talent.T.kidP, 1 / kq) : MD.talent.T.kidP);
    chooseMain(s, id);
    if (hit && !s.done) {
      MD.talent.reveal(s.a, t.key, "kid");
      s.talentShown = { key: t.key, via: id };
      s.timeline.length && s.timeline[s.timeline.length - 1].notes.push({ t: "talent", key: t.key });
      s.talentResume = { node: s.node, offer: s.offer };
      s.node = "talent"; s.offer = [{ id: "talent:ok", label: "この素質を伸ばしていく", note: "見つかった素質は、関係する能力が伸びやすくなる" }];
    }
    return s;
  }
  function chooseMain(s, id) {
    if (s.node === "train" && s.a.age >= 13) s.rivalNew = false;   // ライバルの紹介は、13歳からの最初の練習の画面だけ(2026-12-10)
    const a = s.a;
    if (s.done) return s;
    const c = choices(s).find(x => x.id === id);
    if (!c || c.disabled) throw new Error("選べない選択肢: " + s.node + " / " + id);
    s.nodes = (s.nodes || 0) + 1;
    // 幼少期(5〜12歳)は3か月ごとの選択(2026-12-10 サトシさん「幼少期のタイムラインが細かくなっていない」)。
    // 1回の選択は、その場面で前に1回で伸ばしていた分(years 年ぶん)の 1/KQ だけ伸ばす。スキルの身につきも 1/KQ
    const kq = KQ[s.node];
    const g = (focus, F, years) => kq ? qgrow(s, () => grow(s, { focus, F, years: 1 }), years / kq) : grow(s, { focus, F, years });
    const tg = (name, v) => MD.growth.addTag(a, name, kq ? v / kq : v);
    const kx = KID_X[id];
    if (kx) { g(focusOf(kx.f), KID_STAGE[s.node][0], KID_STAGE[s.node][1]); if (kx.tag) tg(kx.tag[0], kx.tag[1]); }
    switch (s.node) {
      case "birth":
        if (id === "reroll") { s.rerolls--; s.a = newLifeAthlete(s.rng, s.opts); s.tagSeen = tagLevels(s.a); return s; }
        {
          const P = MD.tuning.PARENT;
          if (s.rng.next() < P.p) {
            const age = P.ageFrom + s.rng.int(P.ageTo - P.ageFrom + 1);
            if (!advance(s, age)) return s;
            const o = parentPick(s);
            if (o) {
              s.parentKind = o;
              setNode(s, "parent", [{ id: "parent:yes", label: "習う", note: kindJa(o.kindKey) + "を始める" },
                { id: "parent:no", label: "断る", note: "競技は、あとで自分で選ぶ" }]);
              return s;
            }
          }
          if (advance(s, 5 - s.a.age)) setNode(s, "child");
        }
        return s;
      case "parent":
        if (id === "parent:yes") { s.isSwitch = false; setSport(s, s.parentKind.sportKey, s.parentKind.kindKey); return s; }
        if (advance(s, 5 - a.age)) setNode(s, "child");
        return s;
      case "child":
        if (id === "early") { pushBack(s); enterSport(s, false, { maxStart: earlyMax(a) }); return s; }
        if (id === "child:play") g(allFocus(0.6), 1, 2);
        if (id === "child:music") g(focusOf({ リズム感覚: 1, 美的感覚: 1, 柔軟性: 0.8 }), 1, 2);
        if (id === "child:school") {
          g(focusOf({ 心肺持久力: 1, 平衡感覚: 1, 筋持久力: 0.6 }), 1, 2); tg("水感覚", 0.6);
          if (MD.data.snowy(a.countryKey)) tg("雪氷感覚", 0.6);
        }
        kidStep(s, "lower");
        return s;
      case "lower":   // 小学校低学年(7歳)。その時代の全競技から始められる(2026-12-09 サトシさん OK)
        if (id === "lower:start") { pushBack(s); enterSport(s, false); return s; }
        if (id === "lower:play") g(allFocus(0.5), 1, 1);
        if (id === "lower:club") { g(allFocus(0.3), 1, 1); tg("技術習得力", 0.6); }
        kidStep(s, "growthA", () => {
          if (s.rng.next() < 0.25) {   // 急に背が伸びる
            a.finalH = Math.round((a.finalH + 3 + s.rng.next() * 4) * 10) / 10;
            s.timeline[s.timeline.length - 1].notes.push({ t: "spurt" });
          }
        });
        return s;
      case "growthA":
        if (id === "early") { pushBack(s); enterSport(s, false, { maxStart: earlyMax(a) }); return s; }
        if (id === "ga:run") g(focusOf({ 瞬発力: 1, スピード: 1, 敏捷性: 0.8 }), 1.1, 2);
        if (id === "ga:mat") g(focusOf({ 柔軟性: 1, 体幹: 1, 平衡感覚: 0.8 }), 1.1, 2);
        if (id === "ga:ball") g(focusOf({ 器用さ: 1, 動体視力: 1, 敏捷性: 0.7 }), 1.1, 2);
        kidStep(s, "growthB");
        return s;
      case "growthB":
        if (id === "gb:fit") g(focusOf({ 心肺持久力: 1, 筋持久力: 1, 筋力: 0.7 }), 1.1, 1);
        if (id === "gb:try") { g(allFocus(0.4), 1, 1); MD.growth.addTag(a, "技術習得力", 0.8); }
        if (id === "gb:rest") { g(allFocus(0.25), 0.6, 1); MD.growth.addTag(a, "自己管理", 0.8); }
        s.backStack = [];   // 12歳では必ず選ぶ(育ち方の選択はもう済んでいる)
        enterSport(s, false);
        return s;
      case "sport": {
        // 「ほかの競技を見る」は節目に数えない
        if (id === "sport:more") { s.nodes--; pushBack(s, s.nodes); enterSport(s, s.isSwitch, Object.assign({}, s.sportOpts, { all: true })); return s; }
        if (id === "back") {   // 戻る: 節目の数も、戻った先の時点に戻す(時間は進んでいない)
          const e = s.backStack.pop();
          s.node = e.node; s.offer = e.offer; s.isSwitch = e.isSwitch; s.sportOpts = e.sportOpts; s.nodes = e.nodes;
          return s;
        }
        const [sk, kk] = id.slice(6).split("|");
        setSport(s, sk, kk);
        return s;
      }
      case "train": trainPick(s, id); return s;
      case "event": doEvent(s, id); return s;
      case "injury": afterTrain(s); return s;
      case "eve": s.nodes--; enterGames(s); return s;   // 大会の前の一呼吸は、節目に数えない
      case "entries": s.lastEntries = Number(id.split(":")[1]); runFinals(s, s.lastEntries); return s;
      case "decide":
        if (id === "retire") { retire(s); return s; }
        // 大会のあとの出来事は、記事と判断を見たあと(続ける・転向を選んだとき)に出す
        if (tryEvent(s, "after", "decide:" + id)) return s;
        afterDecide(s, id);
        return s;
      case "retired": toResult(s); return s;
      default: toResult(s); return s;
    }
  }

  // 子ども時代の4つめの選択肢の効き目(画面の予告用): 強く伸びる能力(重み1の上位2つ)とスキル
  function kidEffect(id) {
    const x = KID_X[id]; if (!x) return null;
    return { params: Object.entries(x.f).sort((p, q) => q[1] - p[1]).slice(0, 2).map(e => e[0]), tag: x.tag ? x.tag[0] : null };
  }
  // 今日の一生(2026-12-11 サトシさん採用): 日付(日本時間の "YYYY-MM-DD")から乱数の種を作る。同じ日なら、だれが遊んでも同じ種
  function dailySeed(key) {
    let h = 2166136261;
    for (const ch of "medalist-life:" + key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return h % 1000000000;
  }
  function dailyKey(now) {   // 日本時間の日付。端末の時刻の設定(時差)によらない
    return new Date((now != null ? now : Date.now()) + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  MD.life = { dailySeed, dailyKey, enterTrain, coach, PLANS, costTier, yearlyCost, fundsMul, sends, kidEffect, fitOf, start, choices, choose, nextGames, sportOptions, eventsFor, kindJa, startAge, earlyList, BIRTH_FROM, BIRTH_TO };
})(window.MD);
