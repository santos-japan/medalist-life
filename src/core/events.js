// 出来事29種(仕様 §11、段階4)。1行 = { key, at, cond(s), w(s), choices(s), apply(s, id, h) }。
// at は出す節目: child(幼少期・成長期)、train(育成と練習)、after(大会のあと)、retire(引退のとき)。
// 選択肢の id は "ev:<key>:<選んだもの>"。効果の大きさは段階2の6種にそろえた仮の値(2026-12-09)。
(function (MD) {
  // ドーピングの誘いの重み(2026-12-09 サトシさんの指摘で下げた。仮の値): 基本 0.4、国ぐるみの時代は 3 倍、1960 年より前は 0.3 倍
  const DOPE_W = s => 0.4 * (MD.era.stateDoping(s.a.countryKey, s.a.year) ? 3 : 1) * (s.a.year < 1960 ? 0.3 : 1);
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const NEXT = [{ id: "next", label: "先へ進む", note: "" }];
  const one = (key, note) => [{ id: "ev:" + key + ":ok", label: "先へ進む", note: note || "" }];
  const ch = (key, opts) => opts.map(([o, label, note]) => ({ id: "ev:" + key + ":" + o, label, note }));
  const won = s => s.gamesResult && s.gamesResult.results.some(r => r.color);
  const wonGold = s => s.gamesResult && s.gamesResult.results.some(r => r.color === "g");
  const gdpNorm = s => clamp((Math.log10(MD.data.gdp(s.a.countryKey, s.a.year)) - 3.0) / 1.3, 0, 1);
  const tierW = s => ({ S: 2, A: 1.6, B: 1.3, C: 1.1, D: 1 })[s.a.sportKey ? MD.data.tier(s.a.sportKey, s.a.countryKey, s.a.year) : "D"];
  // 世界大会に実際に出たことがあるか(出られなかった大会は数えない)
  const NOT_RAN = ["cancelled", "boycott", "notHeld", "noWomen", "noMen", "tooYoung", "belowQ", "belowR", "banned", "pro"];
  const competed = s => s.a.records.some(r => !NOT_RAN.includes(r.result));
  const BETTING = new Set(["Boxing", "Football", "Tennis", "Wrestling", "Cycling", "Equestrianism"]);
  const boost = (a, k) => { a.effBonus = clamp((a.effBonus || 1) * k, 0.8, 1.3); };

  const list = [
    // ---- 出会い・環境 ----
    { key: "coach", at: ["train"], cond: s => !s.a.coach && s.a.age < 26, w: tierW,
      choices: s => ch("coach", [["yes", "師事する", "成長の効率が上がる。資金を少し使う"], ["no", "今の環境を続ける", "何も変わらない"]]),
      apply: (s, o) => { if (o === "yes") { s.a.coach = true; s.a.funds -= 10; } } },
    { key: "elite", at: ["train"], cond: s => !s.a.elite && s.a.age >= 14 && s.a.age <= 24 && s.a.spec > 0.25, w: () => 0.8,
      choices: () => ch("elite", [["yes", "移る", "環境はよくなる。資金を使い、競争も厳しくなる"], ["no", "今のチームに残る", "何も変わらない"]]),
      apply: (s, o) => { if (o === "yes") { s.a.elite = true; s.a.funds -= 10; boost(s.a, 1.06); } } },
    { key: "abroad", at: ["train"], cond: s => !s.a.abroad && s.a.funds >= 20 && s.a.age >= 16 && s.a.age <= 28, w: () => 0.7,
      choices: () => ch("abroad", [["yes", "海を渡る", "大きく伸びる。資金を多く使う"], ["no", "国内で続ける", "何も変わらない"]]),
      apply: (s, o, h) => {
        if (o !== "yes") return;
        const a = s.a; a.abroad = true; a.funds -= 20;
        h.grow(s, { focus: h.sportFocus(a, 1), F: 1.2, years: 1, tagGain: 1, specGain: 1 }, true);
        if (a.year < 1950) { a.fatigue = clamp(a.fatigue + 15, 0, 100); MD.growth.addTag(a, "適応力", 0.4); }
      } },
    { key: "facility", once: true, at: ["train"], cond: s => gdpNorm(s) >= 0.6 || gdpNorm(s) <= 0.3, w: () => 0.6,
      choices: s => one("facility", gdpNorm(s) >= 0.6 ? "よい環境で練習できる" : "練習の環境に恵まれない"),
      apply: s => { s.a.facility = gdpNorm(s) >= 0.6 ? "good" : "poor"; boost(s.a, s.a.facility === "good" ? 1.05 : 0.95); } },
    // ---- 身体 ----
    { key: "injury", at: ["train"], cond: s => !s.a.injured && s.a.fatigue > 55, w: () => 0.6,   // 疲れがたまったときだけ(2026-12-10 疲れ0でも「疲れがたまっていた」と出ていた)
      choices: () => one("injury", "次の節目は、治療を考えた方がよさそうだ"),
      apply: s => { s.a.injured = true; s.a.spec *= 0.93; } },
    { key: "spurt", once: true, at: ["child"], cond: s => s.a.age <= 12, w: () => 1,
      choices: () => one("spurt", "背がぐんと伸びた"),
      apply: s => { s.a.finalH = Math.round((s.a.finalH + 2 + s.rng.next() * 4) * 10) / 10; } },
    { key: "ill", at: ["train", "child"], cond: () => true, w: s => (s.a.year < 1950 ? 1.2 : 0.6),
      choices: () => one("ill", "しばらく体調がすぐれない"),
      apply: s => { s.a.cond = clamp(s.a.cond - 2, -2, 2); s.a.fatigue = clamp(s.a.fatigue + 10, 0, 100); } },
    { key: "peak", at: ["after"], cond: s => !s.a.peakSeen && s.a.age > MD.growth.peakWindow(s.a).W2, w: () => 3,
      choices: () => one("peak", "これからの道を考える"),
      apply: s => { s.a.peakSeen = true; } },
    // ---- お金・支援 ----
    { key: "sponsor", at: ["after"], cond: s => won(s) && !MD.era.amateur(s.a.year) && (s.a.popular || 0) < 3, w: () => 2,
      choices: () => ch("sponsor", [["yes", "受ける", "資金＋40。取材が少し増える"], ["no", "断って練習に集中する", "何も変わらない"]]),
      apply: (s, o) => { if (o === "yes") { s.a.funds += 40; s.a.popular = (s.a.popular || 0) + 1; s.a.fatigue += 5; } } },
    { key: "state", at: ["train"], cond: s => !s.a.stateSupport && s.a.age >= 12 && s.a.age <= 24 && MD.era.statePrograms(s.a.countryKey, s.a.year), w: () => 1.2,
      choices: () => ch("state", [["yes", "受け入れる", "資金の心配が減り、練習に打ち込める"], ["no", "断る", "何も変わらない"]]),
      apply: (s, o) => { if (o === "yes") { s.a.stateSupport = true; s.a.funds += 30; boost(s.a, 1.08); } } },
    { key: "funds", at: ["train"], cond: s => s.a.funds < 15 && s.a.age >= 15, w: s => 1 + (1 - gdpNorm(s)),
      choices: () => ch("funds", [["borrow", "借りてでも続ける", "資金＋20。気持ちが重くなる"], ["work", "働いて貯める", "資金＋30。練習の時間が減る"], ["skip", "今回は見送る", "何もしない"]]),
      apply: (s, o) => {
        if (o === "borrow") { s.a.funds += 20; s.a.cond = clamp(s.a.cond - 1, -2, 2); }
        if (o === "work") { s.a.funds += 30; s.a.spec *= 0.97; }
      } },
    { key: "amateur", at: ["after"], cond: s => MD.era.amateur(s.a.year) && (won(s) || (s.a.popular || 0) > 0), w: () => 1.5,
      choices: () => ch("amateur", [["no", "断る", "資格は守られる"], ["yes", "受け取る", "資金＋40。発覚すれば次の大会に出られない"]]),
      apply: (s, o, h) => {
        if (o !== "yes") return;
        s.a.funds += 40;
        if (s.rng.next() < 0.3) { s.a.banUntil = h.nextGamesYear(s); s.log.push({ year: s.a.year, text: "資格停止" }); }
      } },
    // 資金の出来事(2026-12-10 サトシさん「資産の影響が弱い。影響を強めるイベントを増やしたい」。値は仮の値)
    { key: "gear", at: ["train"], cond: s => !!s.a.sportKey && s.a.age >= 12 && MD.life.costTier(s.a.sportKey) !== "low", w: () => 0.9,
      choices: () => ch("gear", [["buy", "新しくそろえる", "資金−15。練習はそのまま"], ["mend", "直して使い続ける", "専門技術が少し落ち、調子も下がる"]]),
      apply: (s, o) => {
        if (o === "buy") s.a.funds -= 15;
        if (o === "mend") { s.a.spec *= 0.97; s.a.cond = clamp(s.a.cond - 1, -2, 2); }
      } },
    { key: "patron", at: ["train"], once: true, cond: s => !!s.a.sportKey && s.a.age >= 14 && s.a.funds < 40, w: () => 0.8,
      choices: () => ch("patron", [["yes", "援助を受ける", "資金＋35。顔を出す行事が増え、少し疲れる"], ["no", "自分の力で続ける", "何も変わらない"]]),
      apply: (s, o) => { if (o === "yes") { s.a.funds += 35; s.a.fatigue += 6; } } },
    { key: "household", at: ["train"], cond: s => !!s.a.sportKey && s.a.age >= 15 && s.a.age <= 30, w: s => 0.5 + (1 - gdpNorm(s)),
      choices: () => ch("household", [["keep", "仕送りを断って続ける", "資金−10。気持ちが重くなる"], ["help", "仕事を増やして家を助ける", "資金＋10。練習の時間が減り、疲れる"]]),
      apply: (s, o) => {
        if (o === "keep") { s.a.funds -= 10; s.a.cond = clamp(s.a.cond - 1, -2, 2); }
        if (o === "help") { s.a.funds += 10; s.a.spec *= 0.96; s.a.fatigue += 8; }
      } },
    { key: "prize", at: ["after"], cond: s => won(s) && !MD.era.amateur(s.a.year), w: () => 2.5,
      choices: s => one("prize", wonGold(s) ? "資金＋50" : "資金＋30"),
      apply: s => { s.a.funds += wonGold(s) ? 50 : 30; } },
    // ---- 誘惑 ----
    { key: "dope", at: ["train"], cond: s => s.a.age >= 17 && !s.a.doped, w: s => DOPE_W(s),
      choices: () => ch("dope", [["no", "断る", "何も起きない"], ["yes", "受け取る", "能力が底上げされる。発覚すればメダルは剥奪される"]]),
      apply: (s, o) => { if (o === "yes") s.a.doped = true; } },
    { key: "fixing", at: ["train", "after"], cond: s => s.a.age >= 18 && !s.a.fixed && BETTING.has(s.a.sportKey) && competed(s), w: () => 0.7,   // 世界大会に出た選手だけ(2026-12-10)
      choices: () => ch("fixing", [["no", "断る", "何も起きない"], ["yes", "受け取る", "資金＋30。発覚すれば次の大会に出られない"]]),
      apply: (s, o, h) => {
        if (o !== "yes") return;
        s.a.fixed = true; s.a.funds += 30;
        if (s.rng.next() < 0.25) { s.a.banUntil = h.nextGamesYear(s); s.a.popular = 0; s.log.push({ year: s.a.year, text: "資格停止" }); }
      } },
    { key: "media", at: ["after"], cond: s => (s.a.popular || 0) >= 1, w: () => 1.2,
      choices: () => ch("media", [["no", "断って練習に集中する", "何も変わらない"], ["yes", "出る", "資金＋30。練習の時間が減る"]]),
      apply: (s, o) => { if (o === "yes") { s.a.funds += 30; s.a.popular += 1; s.a.spec *= 0.97; } } },
    // ---- 社会・歴史 ----
    { key: "war", at: ["train", "child"], cond: s => MD.era.inWar(s.a.year), w: () => 4,   // 開戦の前の年には出さない(2026-12-10)
      choices: () => [{ id: "ev:war:ok", label: "それでも、できることを続ける", note: "" }],
      apply: s => { s.a.params.forEach(p => { p.r *= 0.97; }); s.a.funds -= 10; } },
    { key: "regime", at: ["train", "after", "child"], cond: s => MD.era.regimeChange(s.a.countryKey, s.a.year), w: () => 5,
      choices: () => one("regime", "国の形が変わっても、競技は続く"),
      apply: s => { s.a.cond = clamp(s.a.cond - 1, -2, 2); s.a.regimeSeen = true; } },
    { key: "dropped", at: ["train"], cond: s => !s.a.droppedSeen && !!s.games && s.games.year < 2024 && !MD.life.nextGames(s.a, s.games.year), w: () => 3,
      choices: () => one("dropped", "次の大会のあと、この種目は行われないらしい"),
      apply: s => { s.a.droppedSeen = true; } },
    // ---- メディア・人気 ----
    { key: "star", once: true, at: ["after"], cond: s => wonGold(s), w: () => 3,
      choices: () => one("star", "一躍、時の人になった"),
      apply: s => { s.a.popular = (s.a.popular || 0) + 2; } },
    { key: "scandal", at: ["after", "train"], cond: s => (s.a.popular || 0) >= 2, w: s => s.a.popular * 0.4,
      choices: () => one("scandal", "根も葉もない噂が広がった"),
      apply: s => { s.a.cond = clamp(s.a.cond - 1, -2, 2); s.a.funds -= 10; } },
    // ---- 人生 ----
    { key: "work", at: ["train"], cond: s => MD.era.amateur(s.a.year) && s.a.age >= 20 && !s.a.fulltime, w: () => 1,
      choices: () => ch("work", [["quit", "仕事を辞めて専念する", "伸びやすくなる。資金は減る"], ["both", "両立を続ける", "資金＋15"], ["job", "仕事に重心を移す", "資金＋30。伸びにくくなる"]]),
      apply: (s, o) => {
        if (o === "quit") { s.a.fulltime = true; s.a.funds -= 15; boost(s.a, 1.08); }
        if (o === "both") s.a.funds += 15;
        if (o === "job") { s.a.funds += 30; boost(s.a, 0.95); }
      } },
    { key: "family", at: ["train"], once: true, cond: s => !!s.a.sportKey && s.a.age >= 12, w: () => 0.8,   // 競技を始めてから(2026-12-10)
      choices: s => {
        // 3回に1回は反対される(温かい出来事を多めにする)。出す時点で決める
        s.a.familyNo = s.rng.next() < 1 / 3;
        return one("family", s.a.familyNo ? "家族は、競技を続けることに反対している" : "家族の応援で、少し心が軽くなった");
      },
      apply: s => { s.a.cond = clamp(s.a.cond + (s.a.familyNo ? -1 : 1), -2, 2); } },
    // ---- 子ども時代(2026-12-09 サトシさんの「子供の時の出来事を増やして」で6種追加。効果は小さめの仮の値) ----
    { key: "kidHero", at: ["child"], once: true, cond: s => s.a.year >= 1900 && MD.era.participatedBetween(s.a.countryKey, s.a.year - 8, s.a.year), w: () => 1,
      choices: () => ch("kidHero", [["copy", "まねをして体を動かす", "精神力が少し伸び、気持ちが前を向く"], ["keep", "胸にしまっておく", "何も変わらない"]]),
      apply: (s, o, h) => { if (o === "copy") { h.grow(s, { focus: h.focusOf({ 精神力: 1, 瞬発力: 0.5 }), F: 0.4, years: 1 }); s.a.cond = clamp(s.a.cond + 1, -2, 2); } } },
    { key: "kidRace", once: true, at: ["child"], cond: () => true, w: () => 1,
      choices: () => ch("kidRace", [["run", "悔しくて走り込む", "スピード・瞬発力が少し伸びる"], ["laugh", "笑って次を楽しみにする", "気持ちが軽くなる"]]),
      apply: (s, o, h) => {
        if (o === "run") h.grow(s, { focus: h.focusOf({ スピード: 1, 瞬発力: 1 }), F: 0.4, years: 1 });
        if (o === "laugh") s.a.cond = clamp(s.a.cond + 1, -2, 2);
      } },
    { key: "kidMentor", once: true, at: ["child"], cond: () => true, w: () => 0.8,
      choices: () => one("kidMentor", "体の使い方のこつを教わった"),
      apply: s => { MD.growth.addTag(s.a, "技術習得力", 0.5); } },
    { key: "kidMove", once: true, at: ["child"], cond: () => true, w: () => 0.6,
      choices: () => one("kidMove", "知らない土地で、新しい友だちができた"),
      apply: s => { MD.growth.addTag(s.a, "適応力", 0.6); } },
    { key: "kidChores", at: ["child"], cond: s => s.a.year < 1950 || (MD.data.gdp(s.a.countryKey, s.a.year) || 0) < 3000, w: () => 1,
      choices: () => one("kidChores", "遊ぶ時間は減ったが、体は丈夫になった"),
      apply: (s, o, h) => { h.grow(s, { focus: h.focusOf({ 筋持久力: 1, 頑丈さ: 0.8 }), F: 0.4, years: 1 }); s.a.fatigue = clamp(s.a.fatigue + 5, 0, 100); } },
    { key: "kidRival", once: true, at: ["child"], cond: s => s.a.age >= 7, w: () => 1,
      choices: () => ch("kidRival", [["chase", "負けたくないと追いかける", "勝負勘が伸びる"], ["friend", "一緒に遊ぶ仲間になる", "チーム連携が伸びる"]]),
      apply: (s, o) => { MD.growth.addTag(s.a, o === "chase" ? "勝負勘" : "チーム連携", 0.5); } },
    { key: "career", at: ["retire"], cond: () => true, w: () => 1,
      choices: s => ch("career", s.a.medals.length
        ? [["coach", "指導者になる", "後進を育てる"], ["tv", "解説者になる", "競技の魅力を伝える"], ["away", "競技から離れる", "別の道を歩む"]]
        : [["coach", "地元で子どもたちに教える", "競技を伝える"], ["away", "競技から離れる", "別の道を歩む"]]),
      apply: (s, o) => { s.a.afterCareer = o; } },
  ];
  const byKey = Object.fromEntries(list.map(e => [e.key, e]));

  // その節目で出せる出来事から、重みで1つ選ぶ。同じ出来事は1人生に2回まで(once のものは1回。2026-12-10 同じ横断幕が2回出ていた)
  function pick(s, at) {
    const seen = s.evHistory || [];
    const pool = list.filter(e => e.at.includes(at) && seen.filter(k => k === e.key).length < (e.once ? 1 : 2) && e.cond(s));
    if (!pool.length) return null;
    const w = pool.map(e => Math.max(0, e.w(s)));
    let r = s.rng.next() * w.reduce((x, y) => x + y, 0), i = 0;
    for (; i < pool.length - 1; i++) { r -= w[i]; if (r <= 0) break; }
    return pool[i];
  }
  function apply(s, id, h) {
    const [, key, o] = id.split(":");
    const ev = byKey[key];
    if (ev) ev.apply(s, o, h);
  }

  // ---- 時代の報せ(2026-12-10 サトシさん「政治・制度、技術革新、スポーツ史の順で進めて」) ----
  // 他のAIが集めた年表(data/game/history.json。作り方は tools/prep/build_history_events.py)から、
  // その年・その国・その競技に合うものを、練習の年の最初(1〜3月)に報せとして出す。選択は2つ。効果は小さい仮の値
  const H = () => (window.MD_DATA && window.MD_DATA.history) || [];
  const POLITICS_STOP = ["大会中止・戦争", "参加禁止・除外", "ボイコット・不参加"];
  const wTag = (a, name, v) => MD.growth.addTag(a, name, v);
  // 報せの1行: 競技・国・時期が合うものから、合い方の強さで重みを付けて1つ選ぶ。出したものは s.chronSeen に入れ、1人生に1回
  function chronicleRow(s) {
    const a = s.a, h = H();
    if (!a.sportKey || a.age < 12 || !h.length) return null;
    const seen = s.chronSeen || (s.chronSeen = new Set()), c = MD.data.country(a.countryKey), mine = c ? c.nocs : [];
    const cand = [], w = [];
    h.forEach((r, i) => {
      if (seen.has(i) || a.year < r.y || a.year > r.y2 + 1) return;
      const sp = r.sp === "ALL" ? 1 : r.sp.includes(a.sportKey) ? 3 : 0;
      if (!sp) return;
      let cw = 1;
      if (r.n.length) { if (!r.n.some(n => mine.includes(n))) return; cw = 3; }   // 国を挙げた報せは、自分の国が入っているときだけ
      cand.push(i); w.push(sp * cw * (r.cf === "high" ? 1 : 0.6));
    });
    if (!cand.length) return null;
    const total = w.reduce((x, y) => x + y, 0), top = Math.max(...w);
    if (s.rng.next() >= (top >= 3 ? 0.9 : 0.5)) return null;   // 自分に近い報せは、ほぼ必ず届く
    let r = s.rng.next() * total, j = 0;
    for (; j < cand.length - 1; j++) { r -= w[j]; if (r <= 0) break; }
    seen.add(cand[j]);
    return h[cand[j]];
  }
  // 種類ごとの2つの選択(ラベル・予告・効果)
  function chronicleChoices(r, s) {
    if (r.k === "politics" && POLITICS_STOP.includes(r.c))
      return [["a", "それでも次の大会を目指す", "本番集中力が伸びる。疲れがたまる"], ["b", "気持ちを切り替えて体を休める", "疲れが抜ける。自己管理が伸びる"]];
    if (r.k === "politics" && (r.c === "国家育成制度" || r.c.startsWith("資金制度")))
      return [["a", "制度を活用する", "成長の効率が少し上がる。資金が増える"], ["b", "自分のやり方を続ける", "自己管理が伸びる"]];
    if (r.k === "politics" && r.c.startsWith("アマチュア"))
      return [["a", "新しい時代の働き方を調べる", "勝負勘が伸びる"], ["b", "競技に集中する", "本番集中力が伸びる"]];
    if (r.k === "politics") return [["a", "歴史を胸に刻む", "度胸が伸びる"], ["b", "目の前の練習に集中する", "本番集中力が伸びる"]];
    if (r.k === "technology" && r.fx === "規制でリセット")
      return [["a", "新しい規則に合わせてやり直す", "専門技術が少し下がるが、技術習得力が伸びる"], ["b", "今までのやり方を貫く", "何も変わらない"]];
    if (r.k === "technology")
      return [["a", "新しい技術を取り入れる", (r.fx === "先行国優位" ? "豊かな国ほど、成長の効率が大きく上がる" : "成長の効率が少し上がる") + "。資金を使う"], ["b", "今の道具で続ける", "自己管理が伸びる"]];
    return [["a", "競技の歴史を学ぶ", "技術習得力が伸びる"], ["b", "練習に打ち込む", "専門技術が少し伸びる"]];
  }
  function chronicleApply(r, o, s) {
    const a = s.a;
    if (r.k === "politics" && POLITICS_STOP.includes(r.c)) {
      if (o === "a") { wTag(a, "本番集中力", 0.3); a.fatigue += 5; } else { a.fatigue -= 15; wTag(a, "自己管理", 0.3); }
    } else if (r.k === "politics" && (r.c === "国家育成制度" || r.c.startsWith("資金制度"))) {
      if (o === "a") { boost(a, 1.04); a.funds += 10; } else wTag(a, "自己管理", 0.3);
    } else if (r.k === "politics" && r.c.startsWith("アマチュア")) wTag(a, o === "a" ? "勝負勘" : "本番集中力", 0.3);
    else if (r.k === "politics") wTag(a, o === "a" ? "度胸" : "本番集中力", 0.3);
    else if (r.k === "technology" && r.fx === "規制でリセット") { if (o === "a") { a.spec *= 0.97; wTag(a, "技術習得力", 0.4); } }
    else if (r.k === "technology") {
      if (o === "a") { boost(a, r.fx === "先行国優位" ? (gdpNorm(s) >= 0.5 ? 1.05 : 1.01) : 1.03); a.funds -= 10; } else wTag(a, "自己管理", 0.2);
    } else if (o === "a") wTag(a, "技術習得力", 0.3); else a.spec = Math.min(0.995, a.spec + 0.01);
  }
  // 出来事の仕組みに乗せる(ふつうの抽選には入らない: at が空。出すのは life.js の練習の年の最初)
  byKey.chronicle = { key: "chronicle", at: [], cond: () => false, w: () => 0,
    choices: s => ch("chronicle", chronicleChoices(s.evRow, s)),
    apply: (s, o) => chronicleApply(s.evRow, o, s) };

  MD.events = { list, byKey, pick, apply, NEXT, chronicleRow };
})(window.MD);
