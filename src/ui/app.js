// 画面の組み立てと操作。計算は MD.life、文は MD.text、状態は MD.status に任せ、ここは描くことと順番だけを受け持つ。
// 時間の流れ(2026-12-09 OK): 選んだあと、進んだ年を1年ずつ約1秒おきに流し、終わってから次の節目を出す。画面を押すと早送り。
(function (MD) {
  const COLOR = { g: "金メダル", s: "銀メダル", b: "銅メダル" };
  const GATE_JA = { cancelled: "中止", boycott: "自国が不参加", notHeld: "区分が行われず", noWomen: "女子種目なし", noMen: "男子種目なし",
    tooYoung: "年齢が足りず", belowQ: "出場資格に届かず", belowR: "代表選考で落選", banned: "資格停止", none: "メダルなし" };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // 遊び方(2026-12-09 サトシさんの依頼で、分類して見出しをつけた。最後はシェアの話で締める)
  const HELP = [
    { h: "この一生の目標", items: [
      "1回のプレイで、1人の選手の一生を生きます。目標は、一生のうちにメダルをいくつ取れるかです。"] },
    { h: "生まれと時の流れ", items: [
      "生まれる国・時代・性別・体格はランダムです。引き直しは3回までできます。",
      "年は自動で進み、選ぶ場面が来ると止まります。年が流れている間に画面を押すと、早送りできます。"] },
    { h: "選ぶこと", items: [
      "節目ごとに、選択肢から1つを選びます。頑張るほど伸びますが、疲れとケガが増えます。",
      "大会のあとに、続ける・転向する・引退するを選びます。ピークの遅い競技に転向すると、現役を延ばせます。"] },
    { h: "世界大会", items: [
      "出場資格 → 代表選考 → 決勝の順に進みます。決勝は当日の運も入ります。",
      "大会の記事などには、「実は…」として、その時代に本当にあった出来事が添えられることがあります。"] },
    { h: "一生が終わったら", items: [
      "記録は保存されません。ページを閉じると、遊んだ人生の一覧も消えます。",
      "一生が終わると、その人生をまとめた画像ができます。SNSでシェアして、あなたの一生を見せてください。"] },
  ];
  // オープニング(2026-12-09 サトシさんの依頼)。1行ずつ出す
  const OPENING = [
    "あなたは、メダル獲得を目指す運命の星のもとに生まれた。",
    "どの国の、どの時代に、どんな体で生まれるかは選べない。",
    "選べるのは、その一生をどう生きるかだけ。",
  ];

  // 場面の画像(2026-12-09 サトシさん採用: 紙面はA一本、時代の違いは画像の画風で出す)。
  // 画風は年で3つ: 〜1968 白黒、1969〜1999 色あせたカラー、2000〜 あざやか。同じ場面が続くときは画像を出さない
  const SCENE_ALT = { opening: "夜空に光る星と、誰もいない競技場", birth: "生まれた町の通り", child: "広場で走りまわる子どもたち",
    train: "ひとりで練習する選手", games: "世界大会の観客席", podium: "表彰台に立つ選手たち", retire: "大会が終わったあとの競技場" };
  const MISSING = { "podium-e2": "games-e2" };   // まだ作れていない画像は、近い場面で代える
  const eraOf = year => year <= 1968 ? "e1" : year <= 1999 ? "e2" : "e3";
  function sceneOf(s) {
    if (s.done) return "retire";
    switch (s.node) {
      case "birth": return "birth";
      case "parent": case "child": case "lower": return "child";
      case "growthA": case "growthB": case "sport": case "train": case "injury": return "train";
      case "entries": return "games";
      case "decide": return s.gamesResult && s.gamesResult.results.some(r => r.color) ? "podium" : "games";
      case "retired": return "retire";
      default: return null;   // 出来事などは画像なし
    }
  }
  function sceneFile(scene, year, base) {
    let f = scene === "opening" ? "opening" : scene + "-" + eraOf(year);
    f = MISSING[f] || f;
    return (base || "") + "images/scenes/" + f + ".webp";
  }
  // 年を漢数字で(縦書きの年の欄)
  const KAN = "〇一二三四五六七八九";
  const kanYear = y => String(y).split("").map(d => KAN[d]).join("") + "年";

  function mount(root, opts) {
    opts = opts || {};
    const instant = !!opts.instant, TICK = instant ? 0 : (opts.tick || 1000), STAGE = instant ? 0 : 650;
    const seed0 = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
    const app = { lives: [], clicks: 0, busy: false, busyHold: false, used: new Set(), state: null, name: null };
    let lifeNo = 0, textRng = null, nameFixed = false, timer = null, skip = null;

    root.classList.add("md-app");
    root.innerHTML =
      '<header class="md-head"><span class="md-title">メダリストの一生</span><small class="md-head-sub">特別記録面</small>' +
      '<button type="button" class="md-help-btn" aria-label="遊び方">?</button></header>' +
      '<div class="md-main"><p class="md-now"></p><ol class="flow"></ol><div class="md-stages"></div>' +
      '<article class="md-screen"></article><div class="md-choices"></div>' +
      '<details class="md-status"><summary>自分の状態</summary><div class="md-status-body"></div></details>' +
      '<section class="md-lives"></section></div>' +
      '<section class="md-help" hidden><h2>遊び方</h2>' + HELP.map(g => '<h3 class="md-help-h">' + g.h + "</h3><ul>" + g.items.map(x => "<li>" + x + "</li>").join("") + "</ul>").join("") +
      '<button type="button" class="md-help-close">ゲームに戻る</button></section>' +
      '<section class="md-open" hidden><img class="md-photo md-open-photo" src="' + sceneFile("opening", 0, opts.base) + '" alt="' + SCENE_ALT.opening + '">' +
      '<h1 class="md-open-title">メダリストの一生</h1>' +
      OPENING.map((t, i) => '<p class="md-open-line" style="--i:' + i + '">' + t + "</p>").join("") +
      '<p class="md-open-sub" style="--i:' + OPENING.length + '">1896年から2026年までの、本当の世界大会の記録をもとにしたゲームです。1回のプレイで、1人の選手の一生を生きます。</p>' +
      '<div class="md-open-btns" style="--i:' + (OPENING.length + 1) + '"><button type="button" class="md-open-start">はじめる</button>' +
      '<button type="button" class="md-open-help">遊び方を見る</button></div></section>';
    const $ = sel => root.querySelector(sel);
    const help = $(".md-help"), main = $(".md-main");
    const open = $(".md-open"), head = $(".md-head");
    let started = !opts.opening;
    // 遊び方を閉じたら、始まる前ならゲームを始める
    const toggleHelp = () => {
      if (!help.hidden && !started) return start();
      help.hidden = !help.hidden; main.hidden = !help.hidden; open.hidden = true; head.hidden = false;
      $(".md-help-close").textContent = started ? "ゲームに戻る" : "はじめる";
    };
    function start() { started = true; head.hidden = false; open.hidden = true; help.hidden = true; main.hidden = false; $(".md-help-close").textContent = "ゲームに戻る"; }
    $(".md-help-btn").addEventListener("click", toggleHelp);
    $(".md-help-close").addEventListener("click", toggleHelp);
    $(".md-open-start").addEventListener("click", start);
    $(".md-open-help").addEventListener("click", toggleHelp);
    if (!started) { open.hidden = false; main.hidden = true; head.hidden = true; }   // 題名はオープニングの大きな文字で見せる
    $(".md-choices").addEventListener("click", e => {
      const b = e.target.closest("button[data-id]");
      if (!b) return;
      e.stopPropagation();   // 選んだクリックが、下の「押すと早送り」に届かないようにする
      if (!b.disabled) app.click(b.dataset.id);
    });
    // 年が流れている間に押すと早送り
    main.addEventListener("click", () => { if (skip) skip(); });

    const ctx = () => ({ name: app.name || { first: "", last: "", full: "" }, rng: textRng });

    // ---- 名前 ----
    function makeName() {
      const a = app.state.a, key = a.countryKey;
      const set = names => {
        if (app.state.a !== a || nameFixed) return;
        if (app.name) app.used.delete(app.name.full);
        app.name = MD.names.make(textRng, names, a.sex, a.birth, app.used);
        if (!app.busy && app.state.node === "birth") render();
      };
      const have = window.MD_DATA.names && window.MD_DATA.names[key];
      set(have || null);   // 読み込みを待つ間は仮の名前で描く
      if (!have) MD.data.loadNames(key, n => { if (n) set(n); }, opts.base || "");
    }

    function newLife() {
      const seed = seed0 + lifeNo * 7919;
      app.state = MD.life.start(MD.makeRng(seed));
      textRng = MD.makeRng(seed + 104729);
      nameFixed = false; app.name = null; app.lastScene = null; app.sceneNodes = null;
      $(".flow").innerHTML = ""; $(".md-stages").innerHTML = "";
      makeName();
      render();
    }

    // ---- 描く ----
    function nowLine() {
      const a = app.state.a;
      const parts = [a.year + "年", a.age + "歳", MD.names.countryName(a.countryKey, a.year)];
      if (a.kindKey) parts.push(MD.life.kindJa(a.kindKey));
      return parts.join("・");
    }
    function articleHtml(t, photo) {
      return '<span class="md-label">' + esc(t.label) + "</span>" +
        '<div class="md-lead"><h2' + (t.article ? ' class="md-article"' : "") + ">" + esc(t.title) + "</h2>" +
        '<span class="md-tate">' + kanYear(app.state.a.year) + "</span></div>" +
        (photo ? '<img class="md-photo" src="' + photo.src + '" alt="' + esc(photo.alt) + '">' : "") +
        t.body.map(b => "<p>" + esc(b) + "</p>").join("") +
        (t.tip ? '<aside class="md-tip"><span class="md-tip-label">実は…</span><p>' + esc(t.tip) + "</p></aside>" : "");
    }
    function resultHtml() {
      const a = app.state.a;
      const cnt = (c, team) => a.medals.filter(m => m.color === c && m.team === team).length;
      const evJa = r => (window.MD_DATA.eventJa && r.eventId != null ? " " + window.MD_DATA.eventJa[r.eventId] : "");
      const rows = a.records.map(r => "<tr><td>" + r.year + "</td><td>" + esc(MD.life.kindJa(r.kindKey) + evJa(r)) + "</td><td>" +
        esc(COLOR[r.result] || GATE_JA[r.result] || r.result) + "</td></tr>").join("");
      return '<p class="md-medals">金 ' + a.medals.filter(m => m.color === "g").length + "・銀 " + a.medals.filter(m => m.color === "s").length +
        "・銅 " + a.medals.filter(m => m.color === "b").length + "</p>" +
        '<p class="md-sub">個人 金' + cnt("g", false) + "・銀" + cnt("s", false) + "・銅" + cnt("b", false) +
        "／団体 金" + cnt("g", true) + "・銀" + cnt("s", true) + "・銅" + cnt("b", true) + "</p>" +
        '<span class="md-label">世界大会の記録</span>' +
        (rows ? '<table class="md-records"><tr><th>年</th><th>競技</th><th>結果</th></tr>' + rows + "</table>" : "<p>出場なし</p>");
    }
    function statusHtml() {
      const v = MD.status.view(app.state, MD.makeRng((app.state.nodes || 0) + seed0));
      return '<p class="md-sub">' + esc(v.body) + "・疲れ " + esc(v.fatigue) + "・調子 " + esc(v.cond) + "・資金 " + esc(v.funds) +
        (v.country ? "・" + esc(v.country) : "") + "</p>" +
        // スキルを能力(パラメータ)より上に出す(2026-12-09 サトシさんの依頼)
        (v.tags.length ? '<p class="md-sub md-tags">スキル:' + v.tags.map(t => esc(t.name) + " Lv" + t.lv).join("・") + "</p>" : "") +
        '<table class="md-params">' + v.params.map(p => "<tr><td>" + p.name + "</td><td>" + p.shown + "</td><td>" + (p.rank || "") +
          '</td><td class="md-sub">' + p.word + "</td></tr>").join("") + "</table>";
    }
    function render() {
      const s = app.state, c = ctx();
      $(".md-now").textContent = nowLine();
      let html = "";
      // 画像は場面が変わったときだけ(同じ節目を描き直すときは前と同じにする)
      const scene = sceneOf(s);
      if (app.sceneNodes !== (s.nodes || 0) || app.sceneLife !== lifeNo) {
        app.showPhoto = !!scene && (scene !== app.lastScene || s.done);   // 一生のまとめには必ず出す
        if (scene) app.lastScene = scene;
        app.sceneNodes = s.nodes || 0; app.sceneLife = lifeNo;
      }
      let photo = app.showPhoto ? { src: sceneFile(scene, s.a.year, opts.base), alt: SCENE_ALT[scene], scene } : null;
      if (s.done && s.a.died) { html += articleHtml(MD.text.obituary(s, c), photo); photo = null; }
      html += articleHtml(MD.text.screen(s, c), photo);
      if (s.done) html += resultHtml();
      $(".md-screen").innerHTML = html;
      const cs = s.done ? [{ id: "ui:again", label: "もう一度", note: "次の人生へ(記録は保存されません)" }] : MD.life.choices(s);
      $(".md-choices").innerHTML = cs.map(o => '<button type="button" class="md-choice" data-id="' + esc(o.id) + '"' + (o.disabled ? " disabled" : "") + ">" +
        "<b>" + esc(o.label) + (o.rec ? '<span class="md-rec">おすすめ</span>' : "") + "</b>" + (o.note ? "<small>" + esc(o.note) + "</small>" : "") + "</button>").join("");
      const st = $(".md-status");
      $(".md-status-body").innerHTML = statusHtml();
      if (s.node === "birth") st.open = true;
      $(".md-lives").innerHTML = app.lives.length ? '<span class="md-label">このページで遊んだ人生</span><ul>' +
        app.lives.map(l => "<li>" + esc(l.name) + "(" + esc(l.country) + ")メダル " + l.medals + "個</li>").join("") + "</ul>" : "";
    }

    // ---- 順番に見せる ----
    function play(steps, finish) {
      let i = 0;
      const done = () => { skip = null; timer = null; finish(); };
      if (instant) { steps.forEach(f => f.run()); done(); return; }
      skip = () => { clearTimeout(timer); while (i < steps.length) steps[i++].run(); done(); };
      const next = () => { if (i >= steps.length) return done(); const st = steps[i++]; st.run(); timer = setTimeout(next, st.wait); };
      next();
    }
    function stageLines(s) {
      const g = s.gamesResult, kind = MD.life.kindJa(s.a.kindKey);
      return g.results.flatMap((r, i) => {
        const ja = window.MD_DATA.eventJa && r.eventId != null ? window.MD_DATA.eventJa[r.eventId] : "";
        const name = kind + (ja ? " " + ja : (g.results.length > 1 ? " 第" + (i + 1) + "種目" : "") + (r.team ? "(団体)" : ""));
        // 決勝まで進んだときは「決勝……」を通ってから結果を出す(2026-12-09 サトシさんの指摘)
        const end = r.color ? COLOR[r.color] : "メダルに届かず";
        if (r.team && r.color === "b") return [name + ":一次リーグを突破", "準々決勝を突破", "準決勝で敗れる", "3位決定戦……", end];
        if (r.team) return r.finalist ? [name + ":一次リーグを突破", "準々決勝を突破", "準決勝を突破", "決勝……", end]
          : [name + ":一次リーグを突破", "準々決勝……", "準々決勝で敗退"];
        return r.finalist ? [name + ":予選を通過", "準決勝を通過", "決勝……", end] : [name + ":予選を通過", "準決勝……", "準決勝で敗退"];
      });
    }

    app.click = function (id) {
      if (app.busy) return;
      app.busy = true; app.clicks++;
      root.querySelectorAll("button[data-id]").forEach(b => { b.disabled = true; });
      const finish = () => { render(); app.busy = app.busyHold; };
      if (id === "ui:again") { lifeNo++; newLife(); app.busy = app.busyHold; return; }
      const s = app.state, before = s.timeline.length;
      const prevGames = s.gamesResult, prevN = prevGames ? prevGames.results.length : 0;
      if (s.node === "birth" && id === "live") nameFixed = true;
      MD.life.choose(s, id);
      if (s.node === "birth") { makeName(); finish(); return; }   // 引き直し
      if (s.done) app.lives.push({ name: app.name ? app.name.full : "", country: MD.names.countryName(s.a.countryKey, s.a.year), medals: s.a.medals.length });
      const steps = [];
      const flow = $(".flow"); flow.innerHTML = ""; $(".md-stages").innerHTML = "";
      if (s.timeline.length > before) {
        $(".md-screen").innerHTML = ""; $(".md-choices").innerHTML = "";
        for (let j = before; j < s.timeline.length; j++) {
          const e = s.timeline[j], prev = s.timeline[j - 1] || null;
          steps.push({ wait: TICK, run: () => {
            const li = document.createElement("li");
            li.innerHTML = '<span class="md-yr">' + e.year + "年(" + e.age + "歳)</span>" + esc(MD.text.yearLine(e, prev, s, ctx()));
            flow.appendChild(li);
            $(".md-now").textContent = e.year + "年・" + e.age + "歳";
          } });
        }
      }
      const g = s.gamesResult;
      if (g && g.results.length && (g !== prevGames || g.results.length !== prevN)) {
        const box = $(".md-stages");
        stageLines(s).forEach(t => steps.push({ wait: STAGE, run: () => {
          const p = document.createElement("p"); p.className = "md-stage"; p.textContent = t; box.appendChild(p);
        } }));
      }
      play(steps, finish);
    };

    newLife();
    return app;
  }

  MD.app = { mount };
})(window.MD);
