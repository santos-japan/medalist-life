// 節目の文章と記事(仕様 §15)。育成は「あなた」の普通の文、大会・引退・訃報は新聞記事の文体。
// 文の趣旨は試作版(prototype/index.html)と同じ。能力の数値は文に出さない。
(function (MD) {
  const COLOR = { g: "金メダル", s: "銀メダル", b: "銅メダル" };
  const TIER_WORD = { S: "世界最強クラス", A: "強豪国", B: "中堅国", C: "たまにメダルが出る国", D: "" };
  const kindJa = k => MD.life.kindJa(k);
  const cname = (a, year) => MD.names.countryName(a.countryKey, year);
  const sexWord = a => (a.sex === "M" ? "男の子" : "女の子");
  const out = (label, title, body, article) => ({ label, title, body: body.filter(Boolean).slice(0, 6), article: !!article });

  // ---- 1年ずつ流れる文(2026-12-09) ----
  const FILL = {
    baby: ["よく食べ、よく眠った。", "家の中を走り回るようになった。", "近所の子どもたちと遊ぶのが好きだ。"],
    kid: ["外で日が暮れるまで遊んだ。", "学校に通い始めた。", "かけっこで、前より速く走れるようになった。", "友だちと新しい遊びを覚えた。"],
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
      if (n.t === "games" && seasons.includes(n.season) && !n.mine) {
        const season = n.season === "Winter" ? "冬の" : "夏の";
        if (n.cancelled) lines.push(season + "世界大会は、戦争で中止になった。");
        else if (n.absent) lines.push(cname(a, entry.year) + "は、" + season + "世界大会に選手を送らなかった。");
        else lines.push(season + "世界大会が開かれた。");
      }
    }
    if (!lines.length) {
      const pool = entry.age < 6 ? FILL.baby : entry.age < 13 ? FILL.kid : a.sportKey ? FILL.train : entry.age < 18 ? FILL.teen : FILL.adult;
      lines.push(ctx.rng.pick(pool));
    }
    return lines.slice(0, 2).join("");
  }

  // ---- 世界大会の記事 ----
  function gateArticle(a, g, ctx) {
    const y = g.year, c = cname(a, y), sp = kindJa(a.kindKey), age = y - a.birth;
    switch (g.gate) {
      case "cancelled": return [y + "年の世界大会、戦争で中止", [sp + "の舞台は、戦火の中に消えた。", ctx.name.last + "は" + age + "歳。次の大会を待つしかない。"]];
      case "boycott": return [c + "、" + y + "年の世界大会に不参加", [c + "はこの大会に選手を送らなかった。", "個人の例外は認められない。", age + "歳の" + ctx.name.last + "は、次の大会を待つことになった。"]];
      case "notHeld": return [sp + "、" + y + "年は行われず", ["この大会では、" + sp + "の種目が行われなかった。", "次の大会で行われるかどうかは、まだ分からない。"]];
      case "noWomen": return ["女子の" + sp + "は、まだ行われていない", ["この時代、女子の" + sp + "は世界大会で行われていない。", "別の道を考えるか、時代が追いつくのを待つことになる。"]];
      case "tooYoung": return ["まだ出場できる年齢ではなかった", [age + "歳。世界大会は、もう少し先の目標だ。"]];
      case "belowQ": return ["出場資格に届かず", [y + "年の世界大会。" + ctx.name.last + "の記録は、出場資格の基準にあと一歩届かなかった。", "まだ力が足りない。けれど、届かない距離ではない。"]];
      case "belowR": {
        const w = TIER_WORD[MD.data.tier(a.sportKey, a.countryKey)];
        return ["代表選考で落選", ["出場資格は満たした。", "けれど" + c + "の代表争いは厳しかった。" + (w ? w + "の層は厚い。" : "")]];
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
    const times = new Set(a.records.filter(r => !["cancelled", "boycott", "notHeld", "noWomen", "tooYoung", "belowQ", "belowR"].includes(r.result)).map(r => r.year)).size;
    const won = rs.filter(r => r.color).length;
    const stripped = (a.stripped || []).some(m => m.year === g.year);
    const evName = r => (window.MD_DATA.eventJa && r && r.eventId != null ? window.MD_DATA.eventJa[r.eventId] : "");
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
  const EVENT = {
    coach: ["出会い", "評判の指導者が、あなたの練習を見に来た。", "「うちに来ないか」"],
    funds: ["資金難", "遠征費が足りない。", "このままでは、大会に出る回数を減らすしかない。"],
    dope: ["誘惑", "知らない男が近づいてきた。", "「これを使えば、誰にも負けない体になれる」"],
    sponsor: ["スポンサー", "メダルを見た企業から、支援の申し出が届いた。", ""],
    war: ["戦争の影", "国じゅうが戦時の空気に包まれた。", "練習場は閉ざされ、仲間の何人かは戦地へ向かった。"],
    family: ["家族の応援", "家族が、手作りの横断幕を作ってくれた。", "少しだけ、心が軽くなった。"],
  };

  function screen(state, ctx) {
    const a = state.a, g = MD.growth;
    switch (state.node) {
      case "birth": {
        const avg = MD.data.heightMean(a.countryKey, a.sex, a.birth);
        return out("誕生", a.birth + "年、" + cname(a, a.birth) + "に" + sexWord(a) + "が生まれた。", [
          "名前は " + ctx.name.full + "。メダルを目指す運命の星のもとに生まれた、あなたの新しい一生です。",
          "この国・この時代の大人の平均身長は、" + avg.toFixed(1) + "cmくらいです。あなたがどこまで伸びるかは、まだ分かりません。",
          "引き直しは、あと" + state.rerolls + "回できます。前の候補には戻れません。"]);
      }
      case "parent":
        return out("幼少期(" + a.age + "歳)", "親が、あなたに" + kindJa(state.parentKind.kindKey) + "を習わせようとしている。", [
          "近所に教室ができたらしい。親はすっかり乗り気だ。",
          "早く始めた子ほど伸びる競技だと、よく言われる。",
          "習うか、断ってほかの道を残すか。"]);
      case "child":
        return out("幼少期(" + a.age + "歳)", "外で遊ぶのが好きな子に育った。", [
          "身長は" + g.height(a).toFixed(1) + "cm。",
          "家の人は、あなたに何をさせてみるだろう。"]);
      case "growthA":
        return out("成長期・前半(" + a.age + "歳)", "地元の大会で、少しずつ名前を呼ばれるようになった。", [
          "身長は" + g.height(a).toFixed(1) + "cm。", "放課後の時間を、何に使おう。"]);
      case "growthB":
        return out("成長期・後半(" + a.age + "歳)", "体つきが大人に近づいてきた。", [
          "身長は" + g.height(a).toFixed(1) + "cm。最後にはどこまで伸びるだろう。",
          "そろそろ、打ち込む競技を決める時期だ。その前に、もう少しだけ準備をしておこう。"]);
      case "sport": {
        const sw = state.isSwitch;
        return out(sw ? "転向(" + a.age + "歳)" : "競技選択(" + a.age + "歳)", sw ? "新しい競技に挑む。" : "打ち込む競技を、1つ選ぶ。", [
          "いま選べるのは、この時代に世界大会で行われている競技です。",
          sw ? "体の力はそのまま残りますが、競技の専門技術はほぼ一からです。" : "どの競技が合うかは、自分の体と能力から考えてください。"]);
      }
      case "train":
      case "event": {
        const left = state.games ? state.games.year - a.year : 0;
        const label = state.cycle === 0 ? "育成期" : left >= 2 ? "オフの年" : "大会前年";
        let title;
        if (state.cycle === 0) title = TRAIN_B[Math.min(state.trainInCycle || 0, TRAIN_B.length - 1)];
        else title = ctx.rng.pick(left >= 2 ? TRAIN_OFF : TRAIN_PRE);
        const body = [state.games ? "次の世界大会は" + state.games.year + "年。あと" + left + "年です。" : ""];
        if (state.games && state.games.cancelled) body.push("報せ:" + state.games.year + "年の世界大会は、戦争のため中止になるらしい。");
        if (state.node === "event") {
          const key = (state.offer[0].id.split(":")[1]) || "family";
          const e = EVENT[key] || EVENT.family;
          body.push(e[0] + ":" + e[1], e[2]);
        } else {
          body.push("この" + (state.step === 1 ? "1年" : state.step + "年間") + "、何に力を入れよう。");
        }
        return out(label + "(" + a.age + "歳)", title, body);
      }
      case "injury":
        return out("ケガ(" + a.age + "歳)", "練習中に、体が嫌な音を立てた。", ["しばらくは思うように動けない。", "次の節目は、治療を考えた方がよさそうだ。"]);
      case "entries":
        return out(state.games.year + "年の世界大会", "代表に選ばれた。いくつの種目に出よう。", [
          "種目を増やすほどメダルの機会は増えます。", "そのぶん疲れがたまり、後の種目ほど不利になります。"]);
      case "decide": {
        const art = gamesArticle(state, ctx);
        const w = g.peakWindow(a), nxt = state.nextGames;
        const body = art ? art[1].slice(0, 4) : [];
        if (a.age > w.W2) body.push("ピークの自覚:体の切れが、少しずつ落ちてきた気がする。");
        body.push(nxt ? "次の" + kindJa(a.kindKey) + "の世界大会は" + nxt.year + "年。これから、どうする。" : "これより先の世界大会のデータは、まだありません。これから、どうする。");
        return out(state.gamesResult.year + "年の世界大会", art ? art[0] : "これから、どうする。", body, !!art);
      }
      case "retired": {
        const last = ctx.name.last, total = a.medals.length, gold = a.medals.filter(m => m.color === "g").length;
        const nGames = new Set(a.records.filter(r => !["cancelled", "boycott", "notHeld", "noWomen", "tooYoung", "belowQ", "belowR"].includes(r.result)).map(r => r.year)).size;
        const after = ctx.rng.pick(total ? ["指導者として後進を育てた", "解説者として長く親しまれた", "故郷に小さなクラブを開いた"]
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
        const last = ctx.name.last, best = a.medals.find(m => m.color === "g") || a.medals[0];
        const year = a.lastGamesYear || Math.min(a.birth + 20, a.birth + (a.deathAge || 20));
        const sports = (a.sports || []).map(kindJa).join(" → ") || "競技なし";
        const head = best ? last + "、" + best.year + "年に" + COLOR[best.color] : a.records.length ? "挑戦、終わる ―― " + last + "の" + a.deathAge + "年" : last + "の" + a.deathAge + "年";
        return out("特別記録面", head, [
          ctx.name.full + "。" + cname(a, year) + "・" + (a.sex === "M" ? "男子" : "女子") + "・" + a.birth + "年生まれ(" + a.deathAge + "歳没)。",
          "競技:" + sports + "。", "メダル " + a.medals.length + "個。"], true);
      }
    }
  }

  // 訃報(競技の途中や子どものうちに亡くなったとき、結果の前に出す)
  function obituary(state, ctx) {
    const a = state.a, y = a.birth + a.deathAge;
    const war = (y >= 1914 && y <= 1918) || (y >= 1939 && y <= 1945);
    return out("訃報", ctx.name.full + "、" + a.deathAge + "歳で死去", [
      war ? y + "年、戦争の時代のことだった。" : y + "年、突然の病だった。",
      a.sportKey ? kindJa(a.kindKey) + "の道の途中だった。" : "",
      "運命の星は、ここで光を閉じた。"], true);
  }

  MD.text = { screen, yearLine, obituary };
})(window.MD);
