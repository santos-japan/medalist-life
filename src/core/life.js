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
  // 年を取りすぎた(ピークの終わり + 10 歳を過ぎた)区分。節目の数を収めるための上限(作る人の判断)
  const AGE_LIMIT = 10;
  const MAX_NODES = 34;
  function tooOldFor(a, sportKey) {
    return a.age > MD.growth.peakWindow({ sportKey, sex: a.sex, type: a.type }).W2 + AGE_LIMIT;
  }
  // 転向先: まだやっていない区分で、年齢が上限を超えていないもの
  function switchOptions(a, year) {
    const done = new Set(a.sports || []);
    return sportOptions(year).filter(o => !done.has(o.kindKey) && !tooOldFor(a, o.sportKey));
  }
  function eventsFor(a, ed) {
    const ev = MD_DATA.editions.events, kinds = MD_DATA.sports.eventKinds;
    const mine = ed.events.filter(id => ev[id].sport === a.sportKey && kinds[id] === a.kindKey);
    const want = a.sex === "M" ? ["M", "X"] : ["W", "X"];
    let list = mine.filter(id => want.includes(ev[id].sex));
    if (!list.length) list = mine;   // 女子の先取り出場(§3.4)。種目は男子の種目で代用する
    return list.map(id => ev[id]).sort((x, y) => (x.team === y.team ? x.id - y.id : x.team ? 1 : -1));
  }

  // ---- 時間を進める ----
  function E(s, camp) {
    const a = s.a;
    return MD.data.efficiency({ countryKey: a.countryKey, sportKey: a.sportKey, year: a.year, coach: a.coach, camp });
  }
  function advance(s, years) {
    const a = s.a;
    for (let i = 0; i < years; i++) {
      a.year++; a.age++;
      MD.growth.decline(a, 1);
      let q = MD.mortality.deathProb(a);
      if (a.age < 15) q *= MD.tuning.CHILD_DEATH;
      if (s.rng.next() < q) { die(s); return false; }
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
  function maybeInjury(s, F) {
    const a = s.a, t = a.params[PI("頑丈さ")];
    const p = 0.04 * F * F * (0.5 + a.fatigue / 60) * (1.2 - t.C * t.r / 100) * (1 - MD.growth.lv(a, "自己管理") / 5 * 0.5);
    if (s.rng.next() < p) { a.injured = true; a.spec *= 0.93; return true; }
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
    MD.growth.grow(a, opts, E(s, camp));
  }

  // ---- 節目に入る ----
  function setNode(s, node, offer) { s.node = node; s.offer = offer || null; }

  function enterSport(s, isSwitch) {
    const a = s.a;
    const list = isSwitch ? switchOptions(a, a.year) : sportOptions(a.year);
    setNode(s, "sport", list.map(o => {
      const tier = MD.data.tier(o.sportKey, a.countryKey);
      const wf = MD.data.womenFrom(o.sportKey);
      const notes = [];
      if (TIER_WORD[tier]) notes.push("自国は" + TIER_WORD[tier] + "。");
      if (a.sex !== "M" && (wf == null || wf > a.year + 8)) notes.push("女子種目がまだない時代。");
      return { id: "sport:" + o.sportKey + "|" + o.kindKey, label: kindJa(o.kindKey), note: notes.join("") };
    }));
    s.isSwitch = isSwitch;
    if (!s.offer.length) retire(s, "選べる競技がもうない");
  }

  function setSport(s, sportKey, kindKey) {
    const a = s.a;
    if (s.isSwitch && a.kindKey) {
      MD.transfer.apply(a, sportKey, kindKey);
      s.log.push({ year: a.year, text: "転向: " + kindJa(kindKey) });
    } else {
      a.sportKey = sportKey; a.kindKey = kindKey;
      const w = MD.growth.peakWindow(a);
      a.spec = clamp(0.12 - Math.max(0, a.age - (w.W1 - 8)) * 0.01, 0.03, 0.12);
    }
    a.sports = (a.sports || []).concat(kindKey);
    s.games = nextGames(a, a.year);
    s.trainInCycle = 0;
    enterTrain(s);
  }

  function enterTrain(s, noEvent) {
    const a = s.a;
    if (!s.games) return retire(s, "これより先の世界大会のデータは、まだない");
    const yearsLeft = s.games.year - a.year;
    if (yearsLeft <= 0 || (s.cycle === 0 && yearsLeft <= 1 && s.trainInCycle > 0)) return enterGames(s);
    // 圧縮(§5.5): 1周目は残り年数で詰め、2周目以降は1節目にまとめる
    s.step = s.cycle >= 2 ? yearsLeft
      : yearsLeft >= 4 ? Math.ceil((yearsLeft - 1) / 2) : yearsLeft === 3 ? 2 : 1;
    // 出来事は 1人生 6 回まで。節目が多い人生の後半(24 以降)は挟まない
    if (!noEvent && a.events < 6 && (s.nodes || 0) < 24 && s.rng.next() < 0.3) {
      const ev = pickEvent(s);
      if (ev) return setNode(s, "event", ev);
    }
    setNode(s, "train", trainingChoices(s, yearsLeft <= 2));
  }

  function trainingChoices(s, gamesSoon) {
    const a = s.a, rng = s.rng;
    if (a.injured) return [
      { id: "treat", label: "治療・リハビリに専念する", note: "ケガを治す。資金を少し使う" },
      { id: "pain", label: "痛みをこらえて練習する", note: "伸びるが、ケガが長引くかもしれない" },
      { id: "review", label: "休みながら技術を見直す", note: "専門技術を少し伸ばす" },
    ];
    const pool = [
      { w: gamesSoon ? 3 : 2, c: { id: "hard", label: "ハードトレーニング", note: "体の力が大きく伸びる。疲れとケガに注意" } },
      { w: 3, c: { id: "basic", label: "基礎トレーニング", note: "競技に合った体の力を伸ばす" } },
      { w: 3, c: { id: "tech", label: "技術練習", note: "専門技術とスキルが伸びる" } },
    ];
    if (a.age >= 15) pool.push({ w: gamesSoon ? 3 : 2, c: { id: "match", label: "実戦形式の練習", note: "専門とスキルが大きく伸びる。資金を使う", disabled: a.funds < 10 } });
    pool.push({ w: a.fatigue > 50 ? 5 : 1.5, c: { id: "rest", label: "しっかり休む", note: "疲れが抜け、ケガをしにくくなる" } });
    if (gamesSoon) pool.push({ w: 3, c: { id: "adjust", label: "コンディション調整", note: "大会に向けて調子を整える" } });
    pool.push({ w: a.funds < 20 ? 4 : 1.5, c: { id: "work", label: "働く・学業", note: "資金が増える。練習の時間は減る" } });
    if (a.funds >= 25) pool.push({ w: gamesSoon ? 2.5 : 1.5, c: { id: "camp", label: "合宿・海外遠征", note: "よい環境で集中して伸ばす。資金を多く使う" } });
    const out = [], bag = pool.slice();
    while (out.length < 3 && bag.length) {
      const sum = bag.reduce((x, y) => x + y.w, 0);
      let r = rng.next() * sum, i = 0;
      for (; i < bag.length; i++) { r -= bag[i].w; if (r <= 0) break; }
      out.push(bag.splice(Math.min(i, bag.length - 1), 1)[0].c);
    }
    if (a.kindKey && rng.next() < 0.25) {
      const t = rng.pick(Object.keys(MD.defs.kind(a.kindKey).t));
      out[2] = { id: "tag:" + t, label: "特訓：" + t, note: "このスキルだけを集中して伸ばす" };
    }
    if (out.every(c => c.disabled)) out[0] = pool[1].c;
    return out;
  }

  function doTraining(s, id) {
    const a = s.a, st = s.step, sf = x => sportFocus(a, x);
    let F = 1;
    switch (id) {
      case "hard": F = 1.6; grow(s, { focus: sf(1.2), F, years: st }); a.fatigue += 28; break;
      case "basic": grow(s, { focus: sf(1), F: 1, years: st }); a.fatigue += 15; break;
      case "tech": grow(s, { focus: sf(0.3), F: 1, years: st, tagGain: 1, specGain: 1 }); a.fatigue += 14; break;
      case "match": F = 1.3; grow(s, { focus: sf(0.4), F, years: st, tagGain: 1.4, specGain: 1.4 });
        MD.growth.addTag(a, "本番集中力", 0.2); MD.growth.addTag(a, "勝負勘", 0.15); a.fatigue += 24; a.funds -= 10; break;
      case "rest": F = 0.4; grow(s, { focus: allFocus(0.05), F: 0.6, years: st }); a.fatigue = Math.max(0, a.fatigue - 35);
        MD.growth.addTag(a, "自己管理", 0.3); a.cond = clamp(a.cond + 1, -2, 2); break;
      case "adjust": F = 0.5; a.fatigue = Math.max(0, a.fatigue - 20); a.cond = clamp(a.cond + 2, -2, 2); break;
      case "work": F = 0.6; grow(s, { focus: sf(0.3), F: 0.6, years: st, tagGain: 0.3, specGain: 0.3 }); a.funds += 25; break;
      case "camp": F = 1.2; grow(s, { focus: sf(1), F, years: st, tagGain: 1, specGain: 1 }, true); a.funds -= 25; a.fatigue += 18; break;
      case "treat": F = 0.3; a.injured = false; a.funds -= 5; a.fatigue = Math.max(0, a.fatigue - 30); break;
      case "pain": F = 1.4; grow(s, { focus: sf(0.6), F: 1, years: st, tagGain: 0.6, specGain: 0.6 }); a.fatigue += 20;
        if (s.rng.next() < 0.5) a.injured = false; break;
      case "review": F = 0.5; grow(s, { focus: {}, F: 0.5, years: st, tagGain: 0.6, specGain: 0.6 });
        if (s.rng.next() < 0.7) a.injured = false; break;
      default: {
        const t = id.slice(4);
        grow(s, { focus: {}, F: 1, years: st, tagGain: 1, tagPick: t }); MD.growth.addTag(a, t, 0.5); a.fatigue += 12;
      }
    }
    a.fatigue = clamp(a.fatigue, 0, 100);
    const hurt = maybeInjury(s, F);
    if (!advance(s, st)) return;
    s.trainInCycle++;
    if (hurt) return setNode(s, "injury", [{ id: "next", label: "先へ進む", note: "次の節目は、治療を考えた方がよさそうだ" }]);
    afterTrain(s);
  }
  function afterTrain(s) {
    if (s.games && s.a.year >= s.games.year) return enterGames(s);
    // 2周目以降は1節目にまとめているので、ここで大会へ
    if (s.cycle >= 2) return enterGames(s);
    enterTrain(s);
  }

  // ---- 出来事(試作版の6種) ----
  function pickEvent(s) {
    const a = s.a, evs = [];
    if (!a.coach && a.age < 26) evs.push([{ id: "ev:coach:yes", label: "師事する", note: "成長の効率が上がる。資金を少し使う" },
      { id: "ev:coach:no", label: "今の環境を続ける", note: "何も変わらない" }]);
    if (a.funds < 15) evs.push([{ id: "ev:funds:borrow", label: "借りてでも続ける", note: "資金＋20。気持ちが重くなる" },
      { id: "ev:funds:work", label: "働いて貯める", note: "資金＋30。練習の時間が減る" },
      { id: "ev:funds:skip", label: "今回は見送る", note: "何もしない" }]);
    if (a.age >= 17 && !a.doped) evs.push([{ id: "ev:dope:no", label: "断る", note: "何も起きない" },
      { id: "ev:dope:yes", label: "受け取る", note: "能力が底上げされる。発覚すればメダルは剥奪される" }]);
    if (a.medals.length && (a.popular || 0) < 2) evs.push([{ id: "ev:sponsor:yes", label: "受ける", note: "資金＋40。取材が少し増える" },
      { id: "ev:sponsor:no", label: "断って練習に集中する", note: "何も変わらない" }]);
    if (inWar(a.year + 1)) evs.push([{ id: "ev:war:ok", label: "それでも、できることを続ける", note: "" }]);
    evs.push([{ id: "ev:family:ok", label: "先へ進む", note: "家族の応援で、少し心が軽くなった" }]);
    return s.rng.pick(evs);
  }
  const inWar = y => (y >= 1914 && y <= 1918) || (y >= 1939 && y <= 1945);
  function doEvent(s, id) {
    const a = s.a;
    a.events++;
    switch (id) {
      case "ev:coach:yes": a.coach = true; a.funds -= 10; break;
      case "ev:funds:borrow": a.funds += 20; a.cond = clamp(a.cond - 1, -2, 2); break;
      case "ev:funds:work": a.funds += 30; a.spec *= 0.97; break;
      case "ev:dope:yes": a.doped = true; break;
      case "ev:sponsor:yes": a.funds += 40; a.popular = (a.popular || 0) + 1; a.fatigue += 5; break;
      case "ev:war:ok": a.params.forEach(p => { p.r *= 0.97; }); a.funds -= 10; break;
      case "ev:family:ok": a.cond = clamp(a.cond + 1, -2, 2); break;
    }
    enterTrain(s, true);
  }

  // ---- 世界大会 ----
  function enterGames(s) {
    const a = s.a, g = s.games;
    a.year = g.year; a.age = g.year - a.birth;
    s.cycle++;
    const gate = MD.judge.gates(a, g);
    s.gamesResult = { year: g.year, gate: gate.reason || "ok", S: gate.S, results: [] };
    if (!gate.ok) {
      a.records.push({ year: g.year, sportKey: a.sportKey, kindKey: a.kindKey, result: gate.reason, S: gate.S });
      return afterGames(s);
    }
    const evs = eventsFor(a, g), sp = MD.data.sport(a.sportKey);
    const n = Math.min(evs.length, Math.max(1, sp.maxEventsPerGames || 1));
    s.entryEvents = evs;
    // 圧縮(§5.5): 3周目以降で節目が多い人生は、種目数を前回と同じにして大会と判断を1節目にまとめる
    if (n > 1 && s.cycle >= 3 && (s.nodes || 0) >= 24 && s.lastEntries) return runFinals(s, Math.min(n, s.lastEntries));
    if (n > 1) {
      return setNode(s, "entries", evs.slice(0, n).map((_, i) => ({
        id: "entries:" + (i + 1), label: (i + 1) + "種目に出る", note: evs.slice(0, i + 1).map(e => e.name).join("・") })));
    }
    runFinals(s, 1);
  }
  function runFinals(s, n) {
    const a = s.a, g = s.games, kind = MD.defs.kind(a.kindKey);
    for (let i = 0; i < n; i++) {
      const ev = s.entryEvents[i];
      const team = kind.team === true || !!(ev && ev.team);
      const color = MD.judge.final(a, s.rng, i, team);
      const name = ev ? ev.name : kindJa(a.kindKey);
      if (color) a.medals.push({ year: g.year, sportKey: a.sportKey, kindKey: a.kindKey, event: name, color, team });
      a.records.push({ year: g.year, sportKey: a.sportKey, kindKey: a.kindKey, result: color || "none", event: name, team });
      s.gamesResult.results.push({ event: name, color, team });
    }
    a.fatigue = clamp(a.fatigue + 15 * n, 0, 100);
    a.cond = 0;
    a.lastGamesYear = g.year;
    afterGames(s);
  }
  function afterGames(s) {
    const a = s.a;
    // ドーピングの発覚(その大会のメダルを剥奪)
    if (a.doped && a.medals.some(m => m.year === s.games.year) && s.rng.next() < 0.18) {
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
    // 体が言うことを聞かない。節目が 34 を超えた人生も、ここで区切る(仕様 §5.1 の節目の目安に収める安全弁)
    const tooOld = tooOldFor(a, a.sportKey) || (s.nodes || 0) >= MAX_NODES;
    const canSwitch = (s.nodes || 0) < MAX_NODES && switchOptions(Object.assign({}, a, { age: a.age + 1 }), a.year + 1).length > 0;
    s.nextGames = nxt;
    setNode(s, "decide", [
      { id: "continue", label: "現役を続ける", note: nxt ? "同じ競技で" + nxt.year + "年の大会を目指す" : "これより先の大会はまだない", disabled: !nxt || tooOld },
      { id: "switch", label: "別の競技に転向する", note: "体の力は残る。専門技術はほぼ一から", disabled: !canSwitch || !nxt },
      { id: "retire", label: "引退する", note: "引き際も、選択の一部" },
    ]);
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
    setNode(s, "retired", [{ id: "result", label: "結果を見る", note: "" }]);
  }
  function toResult(s) {
    setNode(s, "result", [{ id: "end", label: "おわり", note: "" }]);
    s.done = true;
  }

  // ---- 公開する関数 ----
  function newLifeAthlete(rng, opts) {
    const cs = MD.data.countries();
    const countryKey = opts.countryKey || rng.pick(cs).key;
    const sex = opts.sex || (rng.next() < 0.5 ? "M" : "F");
    const birth = opts.birth || BIRTH_FROM + rng.int(BIRTH_TO - BIRTH_FROM + 1);
    const a = MD.growth.newAthlete(rng, { countryKey, sex, birth });
    a.events = 0; a.popular = 0;
    return a;
  }
  function start(rng, opts) {
    opts = opts || {};
    const s = { rng, opts, a: newLifeAthlete(rng, opts), node: "birth", rerolls: 3, games: null, log: [], done: false,
      cycle: 0, trainInCycle: 0, offer: null };
    setNode(s, "birth", null);
    return s;
  }

  const FIXED = {
    child: [{ id: "child:play", label: "外で思いきり遊ばせる", note: "体全体がまんべんなく育つ" },
      { id: "child:music", label: "音楽や踊りに親しむ", note: "リズム感覚・美的感覚・柔軟性" },
      { id: "child:school", label: "水泳教室やスケート教室に通う", note: "心肺持久力・平衡感覚。水や氷に慣れる" }],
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
      { id: "reroll", label: "引き直す（あと" + s.rerolls + "回）", note: "国・時代・性別・体格がまとめて変わる", disabled: s.rerolls <= 0 },
    ];
    if (FIXED[s.node]) return FIXED[s.node];
    return (s.offer && s.offer.length) ? s.offer : [{ id: "end", label: "おわり", note: "" }];
  }

  function choose(s, id) {
    const a = s.a;
    if (s.done) return s;
    const c = choices(s).find(x => x.id === id);
    if (!c || c.disabled) throw new Error("選べない選択肢: " + s.node + " / " + id);
    s.nodes = (s.nodes || 0) + 1;
    const g = (focus, F, years) => grow(s, { focus, F, years });
    switch (s.node) {
      case "birth":
        if (id === "reroll") { s.rerolls--; s.a = newLifeAthlete(s.rng, s.opts); return s; }
        if (advance(s, 5)) setNode(s, "child");
        return s;
      case "child":
        if (id === "child:play") g(allFocus(0.6), 1, 2);
        if (id === "child:music") g(focusOf({ リズム感覚: 1, 美的感覚: 1, 柔軟性: 0.8 }), 1, 2);
        if (id === "child:school") { g(focusOf({ 心肺持久力: 1, 平衡感覚: 1, 筋持久力: 0.6 }), 1, 2); MD.growth.addTag(a, "水感覚", 0.6); MD.growth.addTag(a, "雪氷感覚", 0.6); }
        if (advance(s, 5)) {
          if (s.rng.next() < 0.25) a.finalH = Math.round((a.finalH + 3 + s.rng.next() * 4) * 10) / 10;   // 急に背が伸びる
          setNode(s, "growthA");
        }
        return s;
      case "growthA":
        if (id === "ga:run") g(focusOf({ 瞬発力: 1, スピード: 1, 敏捷性: 0.8 }), 1.1, 2);
        if (id === "ga:mat") g(focusOf({ 柔軟性: 1, 体幹: 1, 平衡感覚: 0.8 }), 1.1, 2);
        if (id === "ga:ball") g(focusOf({ 器用さ: 1, 動体視力: 1, 敏捷性: 0.7 }), 1.1, 2);
        if (advance(s, 2)) setNode(s, "growthB");
        return s;
      case "growthB":
        if (id === "gb:fit") g(focusOf({ 心肺持久力: 1, 筋持久力: 1, 筋力: 0.7 }), 1.1, 1);
        if (id === "gb:try") { g(allFocus(0.4), 1, 1); MD.growth.addTag(a, "技術習得力", 0.8); }
        if (id === "gb:rest") { g(allFocus(0.25), 0.6, 1); MD.growth.addTag(a, "自己管理", 0.8); }
        enterSport(s, false);
        return s;
      case "sport": {
        const [sk, kk] = id.slice(6).split("|");
        setSport(s, sk, kk);
        return s;
      }
      case "train": doTraining(s, id); return s;
      case "event": doEvent(s, id); return s;
      case "injury": afterTrain(s); return s;
      case "entries": s.lastEntries = Number(id.split(":")[1]); runFinals(s, s.lastEntries); return s;
      case "decide":
        if (id === "retire") { retire(s); return s; }
        if (!advance(s, 1)) return s;
        if (id === "continue") { s.games = s.nextGames; s.trainInCycle = 0; enterTrain(s); return s; }
        enterSport(s, true);
        return s;
      case "retired": toResult(s); return s;
      default: toResult(s); return s;
    }
  }

  MD.life = { start, choices, choose, nextGames, sportOptions, eventsFor, kindJa, BIRTH_FROM, BIRTH_TO };
})(window.MD);
