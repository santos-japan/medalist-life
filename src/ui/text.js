// 節目の文章と記事(仕様 §15)。育成は「あなた」の普通の文、大会・引退・訃報は新聞記事の文体。
// 文の趣旨は試作版(prototype/index.html)と同じ。能力の数値は文に出さない。
(function (MD) {
  const COLOR = { g: "金メダル", s: "銀メダル", b: "銅メダル" };
  const TIER_WORD = { S: "世界最強クラス", A: "強豪国", B: "中堅国", C: "たまにメダルが出る国", D: "" };
  const kindJa = k => MD.life.kindJa(k);
  const cname = (a, year) => MD.names.countryName(a.countryKey, year);
  const sexWord = a => (a.sex === "M" ? "男の子" : "女の子");
  const NOT_RAN = ["cancelled", "boycott", "notHeld", "noWomen", "noMen", "tooYoung", "belowQ", "belowR", "banned", "pro"];
  const out = (label, title, body, article) => ({ label, title, body: body.filter(Boolean).slice(0, 6), article: !!article });

  // ---- 1年ずつ流れる文(2026-12-09) ----
  const FILL = {
    baby: ["よく食べ、よく眠った。", "家の中を走り回るようになった。", "近所の子どもたちと遊ぶのが好きだ。", "言葉をたくさん覚えた。", "外の景色に、目を輝かせていた。"],
    kid: ["外で日が暮れるまで遊んだ。", "かけっこで、前より速く走れるようになった。", "友だちと新しい遊びを覚えた。", "高いところに登るのが得意になった。", "泥だらけになって帰る日が続いた。"],
    teen: ["体つきが、少しずつ大人に近づいてきた。", "放課後は、いつも体を動かしていた。", "将来のことを、ときどき考える。"],
    train: ["練習を重ねる日々が続いた。", "地元の大会で、少しずつ結果が出始めた。", "朝から晩まで、競技のことを考えていた。", "思うように伸びない時期もあった。", "仲間と競い合いながら、力をつけた。"],
    adult: ["静かな一年だった。", "日々の暮らしに追われた一年だった。"],
  };
  function yearLine(entry, prev, state, ctx) {
    const a = state.a, lines = [];
    for (const n of entry.notes) {
      if (n.t === "death") return "この年、あなたは帰らぬ人となった。";
    }
    if (prev) {
      const was = cname(a, prev.year), now = cname(a, entry.year);
      if (was !== now) lines.push("国の名前が「" + was + "」から「" + now + "」に変わった。");
    }
    // 大会は自分の競技の季節だけ(競技を選ぶ前は夏)を書く。自分の大会の年は節目の記事が受け持つ
    const sp = a.sportKey && MD.data.sport(a.sportKey);
    const seasons = sp ? sp.seasons : ["Summer"];
    for (const n of entry.notes) {
      if (n.t === "war") lines.push("戦争が始まった。");
      if (n.t === "spurt") lines.push("背がぐんと伸びた。服がすぐに小さくなる。");
      if (n.t === "rival" && state.rival && state.rival.name) lines.push("ライバルの" + state.rival.name + "が、世界大会で" + RIVAL_JA[n.res] + "を取った。");
      if (n.t === "talent") lines.push("素質「" + MD.talent.BY[n.key].name + "」が見つかった。");
      // 競技を選んだあとは、その大会で自分の競技が行われたとき(中止の大会は競技の季節)だけ書く
      const mySeason = !a.sportKey ? seasons.includes(n.season) : n.cancelled ? seasons.includes(n.season) : n.held;
      if (n.t === "games" && mySeason && !n.mine) {
        const season = n.season === "Winter" ? "冬の" : "夏の";
        if (n.cancelled) lines.push(season + "世界大会は、戦争で中止になった。");
        else if (n.absent) lines.push(cname(a, entry.year) + "は、" + season + "世界大会に選手を送らなかった。");
        else lines.push(season + "世界大会が開かれた。");
      }
    }
    // 身についた・上がったスキル(2026-12-09 サトシさんの依頼)。ほかの出来事の行とは別に、最後に1文で添える
    const got = entry.notes.filter(n => n.t === "skill");
    // 短くまとめる(2026-12-09 サトシさん「冗長」): 「スキル:度胸Lv3・空中感覚Lv4・表現力Lv4 ほか4つ。」
    const gotS = got.slice().sort((x, y) => (y.first ? 1 : 0) - (x.first ? 1 : 0));
    // 3か月ごとの練習(2026-12-10)。1年分の選び方を並べる
    const SHORT = { hard: "強化", basic: "基礎", tech: "技術", match: "実戦", rest: "休養", adjust: "調整", work: "仕事", camp: "合宿", mental: "心", rival: "研究",
      sponsor: "営業", teach: "指導", cross: "別競技", treat: "治療", pain: "我慢", review: "見直し", pro: "基礎", amateur: "基礎", tag: "特訓",
      "peak:push": "追い込み", "peak:tune": "調整", "peak:mind": "心" };
    const pk = entry.notes.find(n => n.t === "picks");
    const picks = pk ? "練習:" + pk.picks.map(id => SHORT[id] || "練習").join("・") + "。" : "";
    const skill = !got.length ? "" : "スキル:" + gotS.slice(0, 3).map(n => n.name + "Lv" + n.lv + (n.first ? "(新)" : "")).join("・") + (got.length > 3 ? " ほか" + (got.length - 3) + "つ" : "") + "。";
    if (!lines.length && (skill || picks)) return picks + skill;
    if (!lines.length) {
      const pool = entry.age < 6 ? FILL.baby : entry.age < 13 ? FILL.kid : a.sportKey ? FILL.train : entry.age < 18 ? FILL.teen : FILL.adult;
      // 続く年で同じ文にならないよう、年齢で順に回す(2026-12-09 サトシさんの画面で同じ文が4年続いていた)
      if (entry.age === 6) lines.push("学校に通い始めた。");
      else lines.push(pool[(entry.age + a.birth % 7) % pool.length]);
    }
    return lines.slice(0, 2).join("") + picks + skill;
  }

  // ---- 世界大会の記事 ----
  function gateArticle(a, g, ctx) {
    const y = g.year, c = cname(a, y), sp = kindJa(a.kindKey), age = y - a.birth;
    switch (g.gate) {
      case "cancelled": return [y + "年の世界大会、戦争で中止", [sp + "の舞台は、戦火の中に消えた。", ctx.name.last + "は" + age + "歳。次の大会を待つしかない。"]];
      case "boycott": return [c + "、" + y + "年の世界大会に不参加", [c + "はこの大会に選手を送らなかった。", "個人の例外は認められない。", age + "歳の" + ctx.name.last + "は、次の大会を待つことになった。"]];
      case "notHeld": return [sp + "、" + y + "年は行われず", ["この大会では、" + sp + "の種目が行われなかった。", "次の大会で行われるかどうかは、まだ分からない。"]];
      case "noMen": return ["男子の" + sp + "は、まだ行われていない", ["この時代、男子の" + sp + "は世界大会で行われていない。", "別の道を考えるか、時代が追いつくのを待つことになる。"]];
      case "noWomen": return ["女子の" + sp + "は、まだ行われていない", ["この時代、女子の" + sp + "は世界大会で行われていない。", "別の道を考えるか、時代が追いつくのを待つことになる。"]];
      case "tooYoung": return ["まだ出場できる年齢ではなかった", [age + "歳。世界大会は、もう少し先の目標だ。"]];
      case "pro": return [ctx.name.last + "、プロのため出場できず", [y + "年の世界大会。この時代、世界大会はアマチュアの選手だけのものだった。", "プロとして生きる道を選んだ" + ctx.name.last + "に、出場の資格はない。"]];
      case "banned": return [ctx.name.last + "、資格停止で出場できず", [y + "年の世界大会。" + ctx.name.last + "は資格停止の処分中で、出場が認められなかった。", "仲間たちの戦いを、外から見届けるしかない。"]];
      case "belowQ": {
        const gap = g.S == null ? 0 : MD.judge.Q - g.S;
        return ["出場資格に届かず", gap <= 4
          ? [y + "年の世界大会。" + ctx.name.last + "の記録は、出場資格の基準にあと一歩届かなかった。", "まだ力が足りない。けれど、届かない距離ではない。"]
          : gap <= 12 ? [y + "年の世界大会。" + ctx.name.last + "の記録は、出場資格の基準に届かなかった。", "世界との差は、まだはっきりある。"]
          : [y + "年の世界大会。" + ctx.name.last + "は、出場資格の基準に遠く及ばなかった。", "世界の舞台は、まだずっと先にある。"]];
      }
      case "belowR": {
        // 落ちて初めて分かる、その時代の本当の層の厚さ(判定と同じ値。2026-12-10)
        const w = TIER_WORD[MD.data.tier(a.sportKey, a.countryKey, y)];
        const R = g.R != null ? g.R : MD.judge.lines(a).R, near = g.S != null && R - g.S <= 4;
        return ["代表選考で落選", ["出場資格は満たした。", "けれど" + c + "の代表争いは厳しかった。" + (w ? w + "の層は厚い。" : ""),
          near ? "代表の座まで、あと少しだった。" : "代表の座までは、まだ距離がある。"]];
      }
      default: return ["世界大会", [y + "年の世界大会が終わった。"]];
    }
  }
  function gamesArticle(state, ctx) {
    const a = state.a, g = state.gamesResult, last = ctx.name.last, sp = kindJa(a.kindKey);
    if (!g) return null;
    if (g.gate !== "ok") return gateArticle(a, g, ctx);
    const age = g.year - a.birth, c = cname(a, g.year);
    const rs = g.results;
    const best = rs.find(r => r.color === "g") || rs.find(r => r.color === "s") || rs.find(r => r.color === "b") || rs[0];
    const times = new Set(a.records.filter(r => !NOT_RAN.includes(r.result)).map(r => r.year)).size;
    const won = rs.filter(r => r.color).length;
    const stripped = (a.stripped || []).some(m => m.year === g.year);
    const evName = r => (r ? MD.names.eventName(r.eventId) : "");
    if (best && best.color) {
      const head = last + "、" + (best.color === "g" ? "金メダル" : COLOR[best.color] + "獲得") + " ―― " + sp + (evName(best) ? " " + evName(best) : "");
      const body = [g.year + "年の世界大会、" + sp + (evName(best) ? " " + evName(best) : "") + "。" + c + "の" + last + "(" + age + ")が" + COLOR[best.color] + "を手にした。",
        times > 1 ? times + "度目の世界大会だった。" : "初めての世界大会だった。",
        rs.length > 1 ? "この大会では" + rs.length + "種目に出場し、メダルは" + won + "個。" : "",
        "「" + (best.color === "g" ? "やっと、ここまで来られました" : "まだ上がある。それが分かったことがうれしい") + "」"];
      if (stripped) body.push("その後、禁止薬物の陽性反応が出て、この大会のメダルは取り消された。");
      return [head, body];
    }
    return [last + "、表彰台に届かず ―― " + sp,
      [g.year + "年の世界大会、" + sp + "。" + c + "の" + last + "(" + age + ")は、メダルに届かなかった。",
        "表彰台は遠かった。けれど、この舞台に立てた者は多くない。"]];
  }

  // ---- 節目ごとの文 ----
  const TRAIN_B = ["基礎を固める日々が始まった。", "初めての国内大会が近づいてきた。", "代表候補の名前に、あなたが入るかもしれない。"];
  const TRAIN_OFF = ["大会が終わり、次の大会に向けた日々が始まった。", "国内の大会で経験を積む年だ。"];
  const TRAIN_PRE = ["世界大会まで、あと少し。", "代表選考の足音が聞こえてくる。"];
  // 大会まで2年の年(練習が1年ごとになったので分けた。2026-12-10)
  const TRAIN_MID = ["力を積み上げる年だ。", "国内の大会で、経験を重ねる。"];
  // 出来事29種の文(段階4)。[見出し, 本文, 記事か]。記事風は見出し + 3文、ほかは「あなた」の文
  const old = s => s.a.year < 1950;
  const EVENTS = {
    // 時代の報せ(2026-12-10): 年表の説明文を文ごとに出す(3文まで)
    chronicle: s => [s.evRow.t, s.evRow.x.split("。").filter(Boolean).slice(0, 3).map(t => t + "。")],
    coach: () => ["評判の指導者が、あなたの練習を見に来た。", ["「うちに来ないか」", "教わる相手が変われば、伸び方も変わる。"]],
    elite: () => ["強化チームから声がかかった。", ["国内の有望な選手が集まるチームだ。", "環境はよくなる。そのぶん、競争も厳しい。"]],
    abroad: s => ["海外の名門クラブから、誘いの手紙が届いた。", [old(s) ? "船で何週間もかかる、長い旅になる。" : "言葉も食べ物も違う土地での暮らしになる。", "世界の一流と、毎日練習できる場所だ。"]],
    facility: s => (/よい/.test(s.offer[0].note)
      ? ["新しい練習場ができた。", ["設備のそろった環境で、練習の質が上がりそうだ。"]]
      : ["練習の環境に恵まれない。", ["道具も練習場も足りない。", "工夫しながら続けるしかない。"]]),
    injury: () => ["練習中に、体が嫌な音を立てた。", ["疲れがたまっていたのかもしれない。", "次の節目は、治療を考えた方がよさそうだ。"]],
    spurt: () => ["背がぐんと伸びた。", ["服がすぐに小さくなる。", "体の大きさは、競技の向き不向きにも関わってくる。"]],
    ill: s => ["しばらく体調がすぐれない。", [old(s) ? "この時代、病は今よりずっと怖いものだった。" : "熱が下がるまで、練習は休むしかない。", "焦っても、体はすぐには戻らない。"]],
    peak: () => ["コーチから、これからの話を切り出された。", ["「若い選手の勢いは、本物だ」", "次の大会が終わったら、引き際も考えておこう。"]],
    sponsor: () => ["企業から、支援の申し出が届いた。", ["メダルを見た企業が、あなたを応援したいという。", "資金の心配は減る。取材も少し増えるだろう。"]],
    state: () => ["国の育成制度に選ばれた。", ["国が選手を育て、暮らしを支える仕組みだ。", "練習に打ち込める。そのかわり、国の期待も背負う。"]],
    funds: () => ["遠征費が足りない。", ["このままでは、大会に出る回数を減らすしかない。", "どうやって続けよう。"]],
    amateur: () => ["謝礼の申し出が届いた。", ["この時代の世界大会は、お金を受け取らない選手だけが出られる。", "受け取ったことが知られれば、次の大会には出られない。"]],
    gear: () => ["大事な道具が壊れた。", ["この競技は、道具がなければ始まらない。", "新しくそろえるには、まとまったお金がいる。"]],
    patron: () => ["地元の名士が、援助を申し出た。", ["「町の誇りだ。遠慮はいらない」", "そのかわり、行事に顔を出してほしいという。"]],
    household: () => ["家計が苦しくなった。", ["家の人が、仕送りを減らしたいと言う。", "競技を続けるお金を、どこから出そう。"]],
    prize: s => ["国から報奨金が届いた。", ["メダルへの報奨金だ。", "道具や遠征に、思いきってお金を使える。"]],
    dope: s => ["知らない男が近づいてきた。", [MD.era.stateDoping(s.a.countryKey, s.a.year) ? "「国のためだ。みんな使っている」" : "「これを使えば、誰にも負けない体になれる」", "手のひらに、小さな薬の包みがある。"]],
    fixing: () => ["試合でわざと負けてほしい、という話が来た。", ["賭けを仕切る男らしい。", "受け取れば大金が手に入る。知られれば、次の大会には出られない。"]],
    media: s => [old(s) ? "新聞社から、連載の依頼が来た。" : "テレビ番組から、出演の依頼が来た。", ["名前が知られるほど、こうした依頼は増える。", "練習の時間を、どこまで削るか。"]],
    // 国ごとの参戦は分からないので、中立の国でも合う文にする。競技を始める前の子どもには子どもの文(2026-12-10)
    war: s => (s.a.sportKey
      ? ["世界が戦争の時代に入った。", ["物も人も足りない日々が続く。練習場を使えない日も多い。", "それでも、できることはある。"]]
      : ["世界が戦争の時代に入った。", ["大人たちの顔から、笑顔が減った。", "それでも、子どもたちは遊ぶ場所を見つける。"]]),
    regime: (s, ctx) => [cname(s.a, s.a.year) + "、新しい国の形へ", [s.a.year + "年、" + cname(s.a, s.a.year) + "の体制が大きく変わった。",
      "代表の仕組みも、選手を支える制度も、これから作り直される。", ctx.name.last + "(" + s.a.age + ")は「競技は続けます」と話した。"], true],
    dropped: () => ["次の大会のあと、この種目は行われないらしい。", ["発表は突然だった。", "次の大会が、最後の舞台になるかもしれない。"]],
    star: (s, ctx) => [ctx.name.last + "、一躍時の人に", [s.gamesResult.year + "年の世界大会で金メダルを手にした" + ctx.name.last + "(" + s.a.age + ")のもとに、取材が殺到している。",
      "故郷では、祝いの行列ができた。", "「まだ実感がありません」と、本人は戸惑いを隠さない。"], true],
    scandal: (s, ctx) => [ctx.name.last + "に噂、真偽は不明", ["人気選手の" + ctx.name.last + "(" + s.a.age + ")をめぐり、根拠のない噂が広がっている。",
      "本人は取材に応じていない。", "関係者は「練習には真剣に取り組んでいる」と話す。"], true],
    work: () => ["仕事と競技の両立に、限界を感じ始めた。", ["朝は職場へ、夜は練習へ。", "この時代、競技だけで暮らすことは認められていない。"]],
    family: s => (s.a.familyNo
      ? ["家族は、競技を続けることに反対している。", ["「いつまで続けるつもりだ」", "その言葉が、胸に残った。"]]
      : ["家族が、手作りの横断幕を作ってくれた。", ["少しだけ、心が軽くなった。"]]),
    kidHero: s => [s.a.year < 1955 ? "新聞の写真で、世界大会の選手を見た。" : "テレビで、世界大会の選手を見た。", ["自分と同じ国の選手が、世界の舞台で戦っていた。", "いつか、あそこに立ってみたい。"]],
    kidRace: () => ["運動会のかけっこで、あと少しのところで負けた。", ["胸の差だった。", "悔しさは、どこへ向けよう。"]],
    kidMentor: () => ["近所に住む元選手が、遊び方を見てくれた。", ["「体の使い方がうまいな」", "ちょっとしたこつを教わった。"]],
    kidMove: () => ["家族の都合で、遠くの町へ引っ越した。", ["言葉づかいも遊びも、前の町とは少し違う。", "新しい友だちが、すぐにできた。"]],
    kidChores: () => ["家の仕事を手伝う日が増えた。", ["朝早くから、重い物を運ぶ。", "遊ぶ時間は減ったが、体は丈夫になった。"]],
    kidRival: () => ["同じくらい速い同級生があらわれた。", ["何をしても、いい勝負になる。", "この相手と、どう付き合おう。"]],
    career: (s, ctx) => (s.a.medals.length
      ? [ctx.name.last + "に引退後の誘い", ["現役を退く" + ctx.name.last + "(" + s.a.age + ")のもとに、指導者や解説者としての誘いが届いている。",
        "長年の経験を次の世代に生かしてほしい、という声は多い。", "本人は「少し考えます」とだけ話した。"], true]
      : [ctx.name.last + "、競技に区切り", [ctx.name.last + "(" + s.a.age + ")が、現役を退く。",
        "地元のクラブから「子どもたちに教えてほしい」と声がかかった。", "これからの道を、選ぶときだ。"], true]),
  };
  // 出来事の画面の見出しのラベル(どの時期に起きたか)
  function eventLabel(state) {
    const a = state.a;
    if (state.evNext === "lower") return "小学校低学年(" + a.age + "歳)";
    if (state.evNext === "growthA") return "成長期・前半(" + a.age + "歳)";
    if (state.evNext === "growthB") return "成長期・後半(" + a.age + "歳)";
    if (state.evNext && state.evNext.startsWith("decide")) return state.gamesResult.year + "年の世界大会のあと";
    if (state.evNext === "retired") return "引退(" + a.age + "歳)";
    return null;
  }

  // ライバル(2026-12-09)
  const RIVAL_JA = { g: "金メダル", s: "銀メダル", b: "銅メダル", final: "決勝まで進んだ", out: "早い段階で敗れた" };
  const RANK = { g: 0, s: 1, b: 2 };
  function rivalLine(state) {
    const r = state.rival, g = state.gamesResult;
    if (!r || !r.name || !g) return "";
    if (r.retired && r.retiredYear === g.year) return "ライバルの" + r.name + "は、この大会を前に現役を退いた。";
    const x = g.rival;
    if (!x) return "";
    const res = RIVAL_JA[x.res], who = "ライバルの" + r.name + "(" + MD.names.countryName(r.countryKey, g.year) + ")は、" + (x.res === "final" || x.res === "out" ? res + "。" : res + "。");
    if (g.gate !== "ok") return who;
    const mine = Math.min(...g.results.map(y => (y.color in RANK ? RANK[y.color] : y.finalist ? 3 : 4)));
    const theirs = x.res in RANK ? RANK[x.res] : x.res === "final" ? 3 : 4;
    if (x.cmp != null) return who + (x.first ? "ついに、その背中を越えた。" : x.cmp > 0 ? "今回も、その前を行った。" : x.cmp < 0 ? "その背中は、まだ遠い。" : "互角の勝負だった。");
    return who + (mine < theirs ? "その前を行った。" : mine > theirs ? "その背中は、まだ遠い。" : "互角の勝負だった。");
  }
  // 幼少期の何月か(3か月ごとの選択の何回目か)
  const kidMonths = state => ["1〜3月", "4〜6月", "7〜9月", "10〜12月"][(state.kq || 0) % 4];
  function trainLabel(state) {
    const left = state.games ? state.games.year - state.a.year : 0;
    // 練習が1年ごとになったので、大会まで2年の年は「強化の年」(2026-12-10)
    // 3か月ごとの練習(2026-12-10)。何月の練習かを見出しに出す
    const q = state.q || 0, months = ["1〜3月", "4〜6月", "7〜9月", "10〜12月"][q] || "";
    return (state.cycle === 0 ? "育成期" : left >= 3 ? "オフの年" : left === 2 ? "強化の年" : "大会前年") + "(" + state.a.age + "歳・" + months + ")";
  }
  // 画面の文に「実は…」の豆知識(src/ui/tips.js)を添える
  function screen(state, ctx) {
    const t = baseScreen(state, ctx);
    t.tip = MD.tips ? MD.tips.pick(state) : null;
    return t;
  }
  function baseScreen(state, ctx) {
    const a = state.a, g = MD.growth;
    switch (state.node) {
      case "birth": {
        const avg = MD.data.heightMean(a.countryKey, a.sex, a.birth);
        return out("誕生", a.birth + "年、" + cname(a, a.birth) + "に新しい命が生まれた。", [
          "名前は " + ctx.name.full + "。メダルを目指す運命の星のもとに生まれた、あなたの新しい一生です。",
          "この国・この時代の大人の平均身長は、" + avg.toFixed(1) + "cmくらいです。あなたがどこまで伸びるかは、まだ分かりません。",
          // 生まれつきのスキル(遺伝。2026-12-10)
          (a.innate || []).length ? "生まれつき、" + a.innate.map(t => "「" + t + "」").join("と") + "の才を持っています。" : "",
          state.opts && state.opts.daily ? "今日の一生です。今日遊ぶ人はみんな、この同じ生まれから始まります。この先は、あなたの選び方しだいです。"
            : "引き直しは、あと" + state.rerolls + "回できます。前の候補には戻れません。"]);
      }
      case "parent":
        return out("幼少期(" + a.age + "歳)", "親が、あなたに" + kindJa(state.parentKind.kindKey) + "を習わせようとしている。", [
          "近所に教室ができたらしい。親はすっかり乗り気だ。",
          "早く始めた子ほど伸びる競技だと、よく言われる。",
          "習うか、断ってほかの道を残すか。"]);
      // 幼少期は3か月ごとの選択。見出しに何月かを出し、2回目以降は「3か月がたった」で始める(2026-12-10)
      case "child":
        return out("幼少期(" + a.age + "歳・" + kidMonths(state) + ")", state.kq ? "3か月がたった。" : "外で遊ぶのが好きな子に育った。", [
          "身長は" + g.height(a).toFixed(1) + "cm。",
          state.kq ? "この3か月、何をして過ごそう。" : "家の人は、あなたに何をさせてみるだろう。"]);
      case "lower":
        return out("小学校低学年(" + a.age + "歳・" + kidMonths(state) + ")", state.kq ? "3か月がたった。" : "小学校に上がり、友だちと体を動かす時間が増えた。", [
          "身長は" + g.height(a).toFixed(1) + "cm。",
          "このまま競技を始めるか、もう少しいろいろ試すか。"]);
      case "growthA":
        return out("成長期・前半(" + a.age + "歳・" + kidMonths(state) + ")", state.kq ? "3か月がたった。" : "地元の大会で、少しずつ名前を呼ばれるようになった。", [
          "身長は" + g.height(a).toFixed(1) + "cm。", "放課後の時間を、何に使おう。"]);
      case "growthB":
        return out("成長期・後半(" + a.age + "歳)", "体つきが大人に近づいてきた。", [
          "身長は" + g.height(a).toFixed(1) + "cm。最後にはどこまで伸びるだろう。",
          "そろそろ、打ち込む競技を決める時期だ。その前に、もう少しだけ準備をしておこう。"]);
      case "sport": {
        const sw = state.isSwitch;
        const saw = state.coachSaw && MD.talent.BY[state.coachSaw];
        return out(sw ? "転向(" + a.age + "歳)" : "競技選択(" + a.age + "歳)", sw ? "新しい競技に挑む。" : "打ち込む競技を、1つ選ぶ。", [
          // 12歳までの競技選びで、コーチが素質を見抜いたとき(隠れた素質、2026-12-09)
          saw ? "コーチの目:体力測定のあと、コーチが言った。「この子には、" + saw.name + "がある」。" + saw.p.join("・") + "が伸びやすい。競技を選ぶときの手がかりになる。" : "",
          "いま選べるのは、この時代に世界大会で行われている競技です。",
          sw ? "体の力はそのまま残りますが、競技の専門技術はほぼ一からです。" : "どの競技が合うかは、自分の体と能力から考えてください。"]);
      }
      case "talent": {   // 素質の発見(隠れた素質、2026-12-09)
        const t = MD.talent.BY[state.talentShown.key];
        return out("素質の発見(" + a.age + "歳)", t.see, [
          t.who + "が、あなたの素質に気づいた。",
          "素質「" + t.name + "」:" + t.p.join("・") + "が、これから伸びやすくなる。",
          "スキル「" + t.tag + "」も、少し身についた。"]);
      }
      case "event": {
        const [title, body, article] = (EVENTS[state.evKey] || EVENTS.family)(state, ctx);
        const label = eventLabel(state);
        // 時代の報せ(年表の出来事)は、見出しで区別する(2026-12-10)
        if (state.evKey === "chronicle") return out("時代の報せ(" + a.age + "歳・" + kidMonths(state) + ")", title, [state.games ? "次の世界大会は" + state.games.year + "年。あと" + (state.games.year - a.year) + "年です。" : ""].concat(body));
        if (label) return out(label, title, body, article);
        if (article) return out(trainLabel(state), title, body, true);
        const left = state.games ? state.games.year - a.year : 0;
        return out(trainLabel(state), title, [state.games ? "次の世界大会は" + state.games.year + "年。あと" + left + "年です。" : ""].concat(body));
      }
      case "train": {
        const left = state.games ? state.games.year - a.year : 0;
        let title;
        // 代表を思わせる文は、代表の線に近いときだけ(2026-12-09 「代表まで遠い」のに「代表選考の足音」と出ていた)
        const L = a.sportKey ? MD.judge.lines(a) : null, near = !!L && L.S >= L.R - 3;
        if (state.cycle === 0) { const i = Math.min(state.trainInCycle || 0, TRAIN_B.length - 1); title = TRAIN_B[i === 2 && !near ? 1 : i]; }
        else title = left >= 3 ? ctx.rng.pick(TRAIN_OFF) : left === 2 ? ctx.rng.pick(TRAIN_MID) : near ? ctx.rng.pick(TRAIN_PRE) : TRAIN_PRE[0];
        const body = [state.games ? "次の世界大会は" + state.games.year + "年。あと" + left + "年です。" : ""];
        // 戦争で中止の報せは、戦争が始まってから(1916年は1914年、1940・1944年は1939年から。2026-12-10)
        if (state.games && state.games.cancelled && a.year >= (state.games.year < 1930 ? 1914 : 1939)) body.push("報せ:" + state.games.year + "年の世界大会は、戦争のため中止になるらしい。");
        else if (state.games && !state.games.cancelled && !MD.data.participates(a.countryKey, state.games)) body.push("報せ:" + cname(a, state.games.year) + "は、" + state.games.year + "年の世界大会に選手を送らない見込みだ。");
        const rv0 = state.rival;
        if (state.rivalNew && a.age >= 13 && rv0 && rv0.name) body.push("同じ年ごろの" + rv0.name + "(" + MD.names.countryName(rv0.countryKey, a.year) + ")が、" + kindJa(a.kindKey) + "で頭角を現しているらしい。いつか、同じ舞台で戦う相手だ。");
        // 資金の状態(伸びに効く。2026-12-10)
        if (a.sportKey && a.age >= 15) {
          const fm = MD.life.fundsMul(a);
          if (fm < 0.9) body.push("資金が尽きた。道具も遠征も削るしかなく、伸びが鈍っている。");
          else if (fm < 1) body.push("資金が心もとない。練習の質を少し削っている。");
          else if (fm > 1.04) body.push("資金に余裕があり、よい道具と環境で練習できている。");
        }
        // 身についたスペシャルスキル(2026-12-10)
        if (state.newSpecial) body.push("スペシャルスキル「" + state.newSpecial.name + "」を身につけた。" + state.newSpecial.effect + "。");
        // 1年の方針(2026-12-11): 何を選ぶ画面かで、最後の問いかけを変える
        const ids = (state.offer || []).map(c => c.id);
        if (ids.includes("peak:push")) body.push("大会まで、あと3か月。最後の仕上げをどうする。");
        else if (ids.includes("plan:keep")) body.push("疲れが、体の芯まで残っている。" + MD.life.PLANS[state.plan].label + "を、このまま続けるか。");
        else if (a.injured) body.push("この3か月、どう過ごそう。");
        else { const cl = MD.life.coach(a); if (cl) body.push(cl); body.push(state.games ? "次の世界大会(" + state.games.year + "年)まで、どんな方針で練習しよう。" : "これから、どんな方針で練習しよう。"); }
        return out(trainLabel(state), title, body);
      }
      case "injury":
        return out("ケガ(" + a.age + "歳)", "練習中に、体が嫌な音を立てた。", ["しばらくは思うように動けない。", "次の節目は、治療を考えた方がよさそうだ。"]);
      case "eve": {
        const y = state.games.year;
        // 出られない理由ごとの文(代表に届かないのに「積み重ねを試すとき」と書いていた。2026-12-09 サトシさんの指摘)
        const why = state.eveGate || "ok", sp = kindJa(a.kindKey);
        const NOT = {
          tooYoung: [a.age + "歳。世界大会に出るには、まだ若すぎる。", "今回は、" + (y < 1925 ? "新聞" : y < 1955 ? "新聞やラジオ" : "テレビや新聞") + "で大会を追いかけることになる。"],
          belowQ: [a.age + "歳。" + sp + "の出場資格には、まだ届いていない。", "今回は、遠くから大会を見守ることになる。"],
          belowR: [a.age + "歳。" + cname(a, y) + "の代表の座には、あと一歩届かなかった。", "選ばれた仲間たちを、見送ることになる。"],
          notHeld: ["この大会では、" + sp + "の種目が行われない。", "次の大会を待つしかない。"],
          noWomen: ["この時代、女子の" + sp + "は世界大会で行われていない。", "時代が追いつくのを待つことになる。"],
          noMen: ["この時代、男子の" + sp + "は世界大会で行われていない。", "時代が追いつくのを待つことになる。"],
          banned: ["資格停止の処分が、まだ解けていない。", "今回の大会には出られない。"],
          pro: ["この時代、世界大会に出られるのはアマチュアの選手だけだ。", "プロの" + ctx.name.last + "は、今回の大会には出られない。"],
          cancelled: ["この年の大会は、戦争のため中止になった。", "目指してきた舞台が、消えてしまった。"],
        };
        if (NOT[why]) return out(y + "年の世界大会", y + "年、世界大会の年が来た。", NOT[why]);
        if (!state.games.cancelled && !MD.data.participates(a.countryKey, state.games))
          return out(y + "年の世界大会", cname(a, y) + "は、この大会に選手を送らない。", [
            y + "年、世界大会の年が来た。けれど、" + cname(a, y) + "の選手は出られない。",
            "個人として出る道もない。" + a.age + "歳の夏(冬)は、遠くの大会を見守ることになる。"].map(t => t.replace("夏(冬)", state.games.season === "Winter" ? "冬" : "夏")));
        return out(y + "年の世界大会", y + "年、世界大会の年が来た。", [
          a.age + "歳。" + kindJa(a.kindKey) + "で、これまでの積み重ねを試すときだ。",
          // ケガと強い疲れは本番の点を下げるので、ここで知らせる(2026-12-10)
          a.injured ? "ケガを抱えたまま、本番を迎えることになる。" : a.fatigue > 70 ? "疲れが抜けきらないまま、本番を迎えることになる。" : "",
          "世界じゅうから、選手たちが集まってくる。"]);
      }
      case "entries":
        return out(state.games.year + "年の世界大会", "代表に選ばれた。いくつの種目に出よう。", [
          "種目を増やすほどメダルの機会は増えます。", "そのぶん疲れがたまり、後の種目ほど不利になります。"]);
      case "decide": {
        const art = gamesArticle(state, ctx);
        const nxt = state.nextGames;
        const body = art ? art[1].slice(0, 3) : [];
        const rv = rivalLine(state);
        if (rv) body.push(rv);
        if (state.peakNote) body.push("ピークの自覚:体の切れが、少しずつ落ちてきた気がする。");
        body.push(nxt ? "次の" + kindJa(a.kindKey) + "の世界大会は" + nxt.year + "年。これから、どうする。"
          : state.kindEnded ? kindJa(a.kindKey) + "は、" + state.gamesResult.year + "年を最後に世界大会から外れた。続けるなら、別の競技に移るしかない。"
          : "これより先の世界大会のデータは、まだありません。これから、どうする。");
        return out(state.gamesResult.year + "年の世界大会", art ? art[0] : "これから、どうする。", body, !!art);
      }
      case "retired": {
        const last = ctx.name.last, total = a.medals.length, gold = a.medals.filter(m => m.color === "g").length;
        const nGames = new Set(a.records.filter(r => !NOT_RAN.includes(r.result)).map(r => r.year)).size;
        const CAREER = { coach: total ? "指導者として後進を育てた" : "地元で子どもたちに競技を教えた", tv: "解説者として長く親しまれた", away: "静かに別の仕事に就いた" };
        const after = CAREER[a.afterCareer] || ctx.rng.pick(total ? ["指導者として後進を育てた", "解説者として長く親しまれた", "故郷に小さなクラブを開いた"]
          : ["地元で子どもたちに競技を教えた", "静かに別の仕事に就いた", "家族と穏やかに暮らした"]);
        const head = total ? last + "、現役引退 ―― メダル" + total + "個" + (gold ? "(金" + gold + ")" : "") + "の競技人生"
          : nGames ? "メダルなき挑戦に幕 ―― " + last + "、" + nGames + "度の世界大会を駆け抜けた" : last + "、静かに競技を去る";
        return out("引退(" + a.age + "歳)", head, [
          a.retireReason ? a.retireReason + "。" : "",
          ctx.name.full + "(" + a.age + ")が現役引退を表明した。" + (nGames ? "世界大会には" + nGames + "度出場した。" : "世界大会の舞台には、ついに届かなかった。"),
          "その後は" + after + "。" + a.deathAge + "歳で生涯を閉じた。",
          total ? "その名前は、記録の上に確かに残っている。" : "記録の上では小さなキャリアかもしれない。けれど、その背中を見て走り始めた子どもたちが、確かにいる。"], true);
      }
      case "result":
      default: {
        const last = ctx.name.last, best = a.medals.find(m => m.color === "g") || a.medals.find(m => m.color === "s") || a.medals[0];
        const year = a.lastGamesYear || Math.min(a.birth + 20, a.birth + (a.deathAge || 20));
        const sports = (a.sports || []).map(kindJa).join(" → ") || "競技なし";
        const tp = turning(state, ctx);
        const head = tp ? tp.head : best ? last + "、" + best.year + "年に" + COLOR[best.color] : a.records.length ? "挑戦、終わる ―― " + last + "の" + a.deathAge + "年" : last + "の" + a.deathAge + "年";
        return out("特別記録面", head, [
          ctx.name.full + "。" + cname(a, year) + "・" + a.birth + "年生まれ(" + a.deathAge + "歳没)。",
          tp ? tp.line : "",
          "競技:" + sports + "。", "メダル " + a.medals.length + "個。" + kidLine(a), metLine(state), nextTip(state)], true);
      }
    }
  }

  // 次はこうするとよい(2026-12-12 サトシさん「5で」)。一生の記録から、いちばん効きそうな一手を1行だけ。
  // 書くのは、ゲームの中にある選択肢の名前と決まりだけ(当たる保証のある数字は書かない)
  function nextTip(state) {
    const a = state.a, recs = a.records || [], has = r => recs.some(x => x.result === r);
    const ran = recs.filter(r => !NOT_RAN.includes(r.result));
    const gold = a.medals.some(m => m.color === "g"), tp = turning(state, { name: { last: "" } });
    let t = "";
    if (!a.sportKey || !recs.length) return "";   // 競技を始める前・大会の年を迎える前に一生が終わった
    if (gold) t = tp && tp.kind === "dynasty" ? "次は、ちがう国・時代に生まれて、この記録を超えてみよう。" : "次は連覇を。金を取ったあとも続ければ、次の大会でも狙える。";
    else if (a.medals.length) t = "金まであと一歩。大会の前の年の最後は「追い込む」か「心を鍛える」で仕上げよう。";
    else if ((a.injuries || 0) >= 3) t = "ケガが" + a.injuries + "回あった。疲れがたまったら「休んで立て直す」を選ぼう。";
    else if (ran.some(r => r.finalist)) t = "決勝までは行けた。大会の前の年の最後は「追い込む」か「心を鍛える」で、もう一段上へ。";
    else if (ran.length) t = "大会には出られた。大会までの年に「限界に挑む」や「合宿・遠征の年」で、もう一段強くなろう。";
    else if (has("belowR")) t = "力は出場資格に届いたのに、代表選考で落ちた。自国が強い競技は代表になりにくい。自国の実績が中くらいの競技も手だ。";
    else if (has("belowQ")) t = "出場資格に届かなかった。競技は早めに選び、「限界に挑む」や「合宿・遠征の年」で体の力を上げよう。";
    else if (recs.some(r => ["boycott", "cancelled"].includes(r.result))) t = "国の不参加や大会の中止は、時代しだい。" + (state.opts && state.opts.daily ? "ふつうの人生で、別の時代に生まれてみよう。" : "生まれたときの「引き直す」で、別の時代を選ぶのも手だ。");
    else if (has("pro")) t = "プロは出られない時代だった。アマチュアのまま続ければ、世界大会に出られる。";
    return t ? "次は:" + t.replace(/^次は、?/, "") : "";
  }
  // 子どもの大会(2026-12-12)。いちばんよかった結果と、賞状の数
  const KID_TIER = ["地区大会", "全国大会", "18歳以下の国際大会"];
  function kidLine(a) {
    const ks = a.kids || [];
    if (!ks.length) return "";
    const best = ks.slice().sort((x, y) => (x.place > 4) - (y.place > 4) || y.tier - x.tier || x.place - y.place)[0];   // 予選敗退より入賞以上を先に
    const n = ks.filter(k => k.place <= 3).length;
    return "子どもの大会では" + KID_TIER[best.tier] + "で" + ["優勝", "準優勝", "3位", "入賞", "予選敗退"][best.place - 1] + (n ? "(賞状" + n + "枚)" : "") + "。";
  }
  // 人生で出会った時代の出来事を1つ(結果の画面の最後の行)。年が文の頭に無ければ足す
  function metLine(state) {
    const m = MD.share && MD.share.metHistory ? MD.share.metHistory(state) : null;
    return m ? "出会った歴史:" + (/^\d{4}年/.test(m.t) ? "" : m.y + "年 ") + m.t + "。" : "";
  }

  // 人生の分かれ目(2026-12-11 サトシさん採用)。記録から一番ドラマのある出来事を1つ選び、結果の見出しにする。
  // 乱数を使わない(結果の画面と、シェアの画像で同じ見出しになるように)。数字は記録と、ゲームの計算式から出したものだけを書く
  const MISSED_JA = { boycott: "国の不参加", cancelled: "大会の中止", pro: "プロの出場禁止", banned: "出場停止" };
  const FIRST_TRY = ["tooYoung", "notHeld", "noWomen", "noMen"];
  const C1 = { g: "金", s: "銀", b: "銅" };   // シェアの画像の特大の見出し(short)用。5文字まで(2026-12-11)   // 挑戦の回数に数えない大会
  function turning(state, ctx) {
    const a = state.a, last = ctx.name.last, medals = a.medals, recs = a.records;
    const yearsOf = rs => [...new Set(rs.map(r => r.year))];
    const ran = recs.filter(r => !NOT_RAN.includes(r.result));
    // 1. 連覇: 出場した大会で、続けて金
    const best = {};
    ran.forEach(r => { const k = { g: 3, s: 2, b: 1 }[r.result] || 0; best[r.year] = Math.max(best[r.year] || 0, k); });
    let run = 0, top = 0, topEnd = 0;
    Object.keys(best).map(Number).sort((x, y) => x - y).forEach(y => { run = best[y] === 3 ? run + 1 : 0; if (run > top) { top = run; topEnd = y; } });
    if (top >= 2) return { kind: "dynasty", short: top + "連覇", head: last + "、世界大会" + top + "連覇", line: topEnd + "年まで、" + top + "大会続けて金メダルを手にした。" };
    // 2. 幻のメダル: 出られなかった大会で、力はメダル圏(見込み5割以上)だった
    // メダルを取った人生では、金の見込みが5割以上だった大会だけ(取ったメダルより「幻」を見出しにしないように)
    const lost = recs.filter(r => (medals.length ? r.pg >= 0.5 : r.pm >= 0.5)).sort((x, y) => y.pm - x.pm)[0];
    if (lost) {
      const gold = lost.pg >= 0.5;
      return { kind: "stolen", short: gold ? "幻の金" : "幻のメダル", head: (gold ? "金メダル" : "メダル") + "候補のまま ―― " + lost.year + "年、" + MISSED_JA[lost.result] + "で舞台が消えた",
        line: "そのときの力なら、" + (gold ? "金メダル" : "メダル") + "の見込みは約" + Math.round((gold ? lost.pg : lost.pm) * 10) + "割あった(ゲームの計算式による)。" };
    }
    // 最初にメダルを取った大会の、いちばんよい色(同じ年に銅と銀なら銀で書く)
    const RANK = { g: 3, s: 2, b: 1 }, y0 = Math.min(...medals.map(m => m.year));
    const first = medals.filter(m => m.year === y0).sort((x, y) => RANK[y.color] - RANK[x.color])[0];
    if (first) {
      const age = first.year - a.birth, col = COLOR[first.color];
      // 3. 久々のメダル: 直前の大会まで、自分の国はこの競技でメダルが無かった
      const ks = MD.data.knownShare(first.sportKey, a.countryKey, first.year);
      if (ks === 0) return { kind: "drought", short: "久々の" + C1[first.color], head: cname(a, first.year) + "に" + kindJa(first.kindKey) + "の" + col + " ―― " + last + "、" + first.year + "年",
        line: "それまでの大会で、" + cname(a, first.year) + "はこの競技のメダルから遠ざかっていた。" };
      // 4. 転向の成功: 最初の競技ではない競技でメダル
      const late = medals.find(m => (a.sports || [])[0] && m.kindKey !== a.sports[0]);
      if (late) return { kind: "switch", short: "転向して" + C1[late.color], head: "転向が実を結ぶ ―― " + last + "、" + kindJa(late.kindKey) + "で" + COLOR[late.color],
        line: kindJa(a.sports[0]) + "から" + kindJa(late.kindKey) + "に移り、" + late.year + "年に表彰台に立った。" };
      // 5. 何度目かの挑戦: 最初のメダルの前に、2度以上の大会を越えてきた
      const tries = yearsOf(recs.filter(r => r.year < first.year && !FIRST_TRY.includes(r.result))).length;
      if (tries >= 2) return { kind: "comeback", short: (tries + 1) + "度目の" + C1[first.color], head: (tries + 1) + "度目の挑戦で、ついに" + col + " ―― " + last,
        line: "それまで" + tries + "度、世界大会の年を迎えながら、メダルには届かなかった。" + first.year + "年、ついに表彰台に立った。" };
      // 6. 遅咲き・7. 若き表彰台
      if (age >= 30) return { kind: "lateBloom", short: age + "歳の" + C1[first.color], head: age + "歳の遅咲き ―― " + last + "、" + first.year + "年に" + col, line: age + "歳で、初めて世界大会のメダルを手にした。" };
      if (age <= 18) return { kind: "young", short: age + "歳の" + C1[first.color], head: age + "歳、世界の表彰台へ ―― " + last + "、" + first.year + "年に" + col, line: age + "歳で、世界大会のメダルを手にした。" };
      return null;
    }
    // 8. あと一歩: メダルは無いが、決勝まで進んだ
    const fin = ran.filter(r => r.finalist).pop();
    if (fin) return { kind: "nearMiss", short: "あと一歩", head: "表彰台にあと一歩 ―― " + last + "、" + fin.year + "年の決勝で", line: fin.year + "年の世界大会で決勝まで進み、表彰台にはわずかに届かなかった。" };
    // 9. 消えた舞台: 中止・不参加などで出られなかった
    const gone = recs.filter(r => MISSED_JA[r.result] && r.pm != null).pop();
    if (gone && gone.result === "pro") return { kind: "proPath", short: "プロの道", head: "プロの道を選んだ ―― " + last + "、" + gone.year + "年の世界大会には出られず",
      line: "プロの選手は世界大会に出られない時代だった。" + gone.year + "年の大会を、外から見つめた。" };
    if (gone) return { kind: "missed", short: "消えた舞台", head: gone.year + "年、" + MISSED_JA[gone.result] + "で舞台が消えた ―― " + last, line: gone.year + "年の世界大会は、" + MISSED_JA[gone.result] + "で出場がかなわなかった。" };
    return null;
  }

  // 訃報(競技の途中や子どものうちに亡くなったとき、結果の前に出す)
  function obituary(state, ctx) {
    const a = state.a, y = a.birth + a.deathAge;
    const war = (y >= 1914 && y <= 1918) || (y >= 1939 && y <= 1945);
    const t = out("訃報", ctx.name.full + "、" + a.deathAge + "歳で死去", [
      war ? y + "年、戦争の時代のことだった。" : y + "年、突然の病だった。",
      a.sportKey ? kindJa(a.kindKey) + "の道の途中だった。" : "",
      "運命の星は、ここで光を閉じた。"], true);
    // 突然の死には、その国・時代の死亡の多さを「実は…」で添える(2026-12-09 サトシさんの依頼)。
    // 値はゲームの死亡率の計算に使っている表(平均寿命・5歳未満の死亡率。Our World in Data の系列)
    const life = MD.data.life(a.countryKey, y), u5 = MD.data.u5(a.countryKey, y);
    if (life) t.tip = y + "年ごろの" + cname(a, y) + "の平均寿命は、約" + Math.round(life) + "歳でした。" +
      (a.deathAge < 5 && u5 ? "5歳になる前に亡くなる子どもが、100人に約" + Math.round(u5) + "人いた時代です。" : "") +
      (war && a.deathAge >= 18 ? "世界大戦の時代は、戦争に行く年代の人がとくに多く亡くなりました。" : "") + "(Our World in Data の統計より)";
    return t;
  }

  MD.text = { KID_TIER, screen, yearLine, obituary, turning, EVENTS };
})(window.MD);
