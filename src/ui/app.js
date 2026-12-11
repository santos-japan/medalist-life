// 画面の組み立てと操作。計算は MD.life、文は MD.text、状態は MD.status に任せ、ここは描くことと順番だけを受け持つ。
// 時間の流れ(2026-12-09 OK): 選んだあと、進んだ年を1年ずつ約1秒おきに流し、終わってから次の節目を出す。画面を押すと早送り。
(function (MD) {
  const COLOR = { g: "金メダル", s: "銀メダル", b: "銅メダル" };
  const NOT_RAN_UI = ["cancelled", "boycott", "notHeld", "noWomen", "noMen", "tooYoung", "belowQ", "belowR", "banned", "pro"];   // 出場していない結果
  const GATE_JA = { cancelled: "中止", boycott: "自国が不参加", notHeld: "区分が行われず", noWomen: "女子種目なし", noMen: "男子種目なし",
    tooYoung: "年齢が足りず", belowQ: "出場資格に届かず", belowR: "代表選考で落選", banned: "資格停止", pro: "プロのため出られず", none: "メダルなし" };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // 遊び方(2026-12-09 サトシさんの依頼で、分類して見出しをつけた。最後はシェアの話で締める)
  const HELP = [
    { h: "この一生の目標", items: [
      "1回のプレイで、1人の選手の一生を生きます。目標は、一生のうちにメダルをいくつ取れるかです。"] },
    { h: "生まれと時の流れ", items: [
      "生まれる国・時代・体格・生まれつきの才はランダムです。引き直しは3回までできます。",
      "年は自動で進み、選ぶ場面が来ると止まります。年が流れている間に画面を押すと、早送りできます。",
      "上の「速さ」を押すと、年の流れが2倍・4倍になります。"] },
    { h: "選ぶこと", items: [
      "節目ごとに、選択肢から1つを選びます。頑張るほど伸びますが、疲れとケガが増えます。",
      "大会のあとに、続ける・転向する・引退するを選びます。ピークの遅い競技に転向すると、現役を延ばせます。"] },
    { h: "世界大会", items: [
      "出場資格 → 代表選考 → 決勝の順に進みます。決勝は当日の運も入ります。",
      "大会の記事などには、「実は…」として、その時代に本当にあった出来事が添えられることがあります。",
      "競技を始めると、世界大会に出るまで毎年、子どもの大会に出ます(地区 → 全国 → 18歳以下の国際大会)。3位以内で賞状がもらえ、本番に強くなります。"] },
    { h: "今日の一生", items: [
      "「今日の一生」では、同じ日に遊ぶ人はみんな、同じ国・時代・体で生まれます(日付は日本時間)。引き直しはできません。",
      "同じ生まれから、どこまで行けたかを友だちと比べてみてください。"] },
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
    train: "ひとりで練習する選手", games: "世界大会の観客席", podium: "金・銀・銅のメダル", retire: "大会が終わったあとの競技場" };
  const MISSING = {};   // まだ作れていない画像は、近い場面で代える(2026-12-09 に podium-e2 を作ったので今は無し)
  const eraOf = year => year <= 1968 ? "e1" : year <= 1999 ? "e2" : "e3";
  function sceneOf(s) {
    if (s.done) return "retire";
    switch (s.node) {
      case "birth": return "birth";
      case "parent": case "child": case "lower": return "child";
      case "growthA": case "growthB": return "child";   // 10・12歳は子どもの画像(大人の選手の画像だと文と合わない)
      case "sport": case "train": case "injury": return "train";
      case "entries": return "games";
      case "decide": {   // 出られなかった大会(ボイコット・中止・落選など)は、観客の画像だと文と合わないので出さない
        const g = s.gamesResult;
        if (!g || g.gate !== "ok") return null;
        return g.results.some(r => r.color) ? "podium" : "games";
      }
      case "retired": return "retire";
      default: return null;   // 出来事などは画像なし
    }
  }
  function sceneFile(scene, year, base) { return photoOf(scene, year, base).src; }
  // 画像のファイルと説明。まだ無い画像を代わりの画像にしたときは、説明も代わりの画像のものにする
  function photoOf(scene, year, base) {
    let f = scene === "opening" ? "opening" : scene + "-" + eraOf(year);
    f = MISSING[f] || f;
    const real = f === "opening" ? "opening" : f.replace(/-e\d$/, "");
    return { src: (base || "") + "images/scenes/" + f + ".webp", alt: SCENE_ALT[real], scene: real };
  }
  // 年を漢数字で(縦書きの年の欄)
  const KAN = "〇一二三四五六七八九";
  const kanYear = y => String(y).split("").map(d => KAN[d]).join("") + "年";

  // 大会の進み方の形式。win は決勝(最後の山場)まで、bronze は銅の道、lose は途中で終わる道(最後の行で止まる)
  const STAGE_FORMAT = {
    heats: { win: ["予選を通過", "準決勝を通過", "決勝……"], lose: ["予選を通過", "準決勝……", "準決勝で敗退"] },
    qual: { win: ["予選を通過", "決勝……"], lose: ["予選……", "予選で敗退"] },
    program: { win: ["ショートプログラムを終える", "フリー……"], lose: ["ショートプログラム……", "上位に届かず"] },
    routine: { win: ["テクニカルルーティンを終える", "フリールーティン……"], lose: ["テクニカルルーティン……", "上位に届かず"] },
    runs: { win: ["1本目を終える", "最後の1本……"], lose: ["1本目……", "上位に届かず"] },
    race: { win: ["スタート", "終盤の勝負……"], lose: ["スタート", "終盤で遅れる"] },
    series: { win: ["前半を終える", "最終日……"], lose: ["前半を終える", "上位に届かず"] },
    lift: { win: ["スナッチを終える", "クリーン&ジャーク……"], lose: ["スナッチ……", "上位に届かず"] },
    combined: { win: ["1日目を終える", "最終種目……"], lose: ["1日目を終える", "上位に届かず"] },
    jumpski: { win: ["前半のジャンプを終える", "後半の距離……"], lose: ["前半のジャンプを終える", "上位に届かず"] },
    art: { win: ["作品を出品", "審査……"], lose: ["作品を出品", "入賞に届かず"] },
    bracket: { win: ["1回戦を勝ち上がる", "準々決勝を勝ち上がる", "準決勝を勝ち上がる", "決勝……"],
      bronze: ["1回戦を勝ち上がる", "準々決勝を勝ち上がる", "準決勝で敗れる", "3位決定戦……"],
      lose: ["1回戦を勝ち上がる", "準々決勝……", "準々決勝で敗退"] },
    // ボクシングは準決勝で負けた2人に銅
    boxing: { win: ["1回戦を勝ち上がる", "準々決勝を勝ち上がる", "準決勝を勝ち上がる", "決勝……"],
      bronze: ["1回戦を勝ち上がる", "準々決勝を勝ち上がる", "準決勝……"],
      lose: ["1回戦を勝ち上がる", "準々決勝……", "準々決勝で敗退"] },
    league: { win: ["一次リーグを突破", "準々決勝を突破", "準決勝を突破", "決勝……"],
      bronze: ["一次リーグを突破", "準々決勝を突破", "準決勝で敗れる", "3位決定戦……"],
      lose: ["一次リーグを突破", "準々決勝……", "準々決勝で敗退"] },
  };
  const FORMAT_OF = {
    qual: ["gymnastics_artistic", "gymnastics_rhythmic", "gymnastics_trampoline", "Shooting", "athletics_jump", "athletics_throw",
      "Sport Climbing", "Skateboarding", "Surfing", "Freestyle Skiing", "Snowboarding", "karate_kata"],
    program: ["Figure Skating"], routine: ["Synchronized Swimming"],
    runs: ["Alpine Skiing", "Bobsleigh", "Luge", "Skeleton", "Ski Jumping"],
    race: ["cycling_road", "cycling_bmx_mtb", "Triathlon", "swimming_open_water", "Cross Country Skiing", "Biathlon", "Ski Mountaineering",
      "Military Ski Patrol", "Speed Skating", "Motorboating"],
    series: ["Sailing", "Golf", "Equestrianism", "Modern Pentathlon", "Aeronautics", "Alpinism"],
    lift: ["Weightlifting"], combined: ["athletics_combined"], jumpski: ["Nordic Combined"], art: ["Art Competitions"],
    bracket: ["Judo", "Wrestling", "Fencing", "Taekwondo", "karate_kumite", "Tennis", "Badminton", "Table Tennis", "Archery", "Breaking",
      "Jeu De Paume", "Racquets", "Basque Pelota", "Croquet", "Roque", "Tug-Of-War"],
    boxing: ["Boxing"],
    league: ["Football", "Basketball", "volleyball", "volleyball_beach", "Handball", "Hockey", "Ice Hockey", "Water Polo", "Rugby", "Rugby Sevens",
      "Baseball", "Softball", "Cricket", "Lacrosse", "Polo", "Curling"],
  };
  const FORMAT_BY_KIND = {};
  for (const [f, ks] of Object.entries(FORMAT_OF)) ks.forEach(k => { FORMAT_BY_KIND[k] = f; });
  const formatOf = kindKey => FORMAT_BY_KIND[kindKey] || "heats";
  // 選択肢ごとの効き目の予告。[名前, 向き]。向きは ↑ ↑↑ ↓ ↓↓ ?(運しだい)
  const PREVIEW = {
    hard: [["体の力", "↑↑"], ["疲れ", "↑↑"], ["ケガ", "?"]], basic: [["体の力", "↑"], ["疲れ", "↑"]],
    tech: [["専門技術", "↑"], ["スキル", "↑"], ["疲れ", "↑"]], match: [["専門技術", "↑↑"], ["スキル", "↑↑"], ["疲れ", "↑↑"], ["資金", "↓"]],
    rest: [["疲れ", "↓↓"], ["調子", "↑"], ["自己管理", "↑"]], adjust: [["疲れ", "↓"], ["調子", "↑↑"]],
    // プロ・アマ(2026-12-10)。資金はプロなら人気しだい
    pro: [["伸び", "↑"], ["スキル", "↑"], ["資金", "?"]], amateur: [["伸び", "↓"], ["資金", "↑"]],
    work: [["資金", "↑"], ["伸び", "↓"]], camp: [["体の力", "↑"], ["専門技術", "↑"], ["資金", "↓↓"], ["疲れ", "↑"]],
    mental: [["本番集中力", "↑"], ["度胸", "↑"]], rival: [["戦術眼", "↑"], ["対人の読み", "↑"], ["勝負勘", "↑"]],
    sponsor: [["資金", "?"], ["伸び", "↓"]], teach: [["資金", "↑"], ["技術習得力", "↑"]], cross: [["体全体", "↑"], ["適応力", "↑"], ["疲れ", "↑"]],
    // 1年の方針と大会直前の勝負(2026-12-11)
    "plan:basic": [["体の力", "↑"], ["専門技術", "↑"], ["ケガ", "↓"]], "plan:push": [["体の力", "↑↑"], ["疲れ", "↑↑"], ["ケガ", "?"]],
    "plan:skill": [["専門技術", "↑↑"], ["スキル", "↑↑"], ["資金", "↓"]], "plan:camp": [["体の力", "↑↑"], ["専門技術", "↑↑"], ["資金", "↓↓"]],
    "plan:recover": [["疲れ", "↓↓"], ["ケガ", "↓"], ["伸び", "↓"]], "plan:work": [["資金", "↑↑"], ["伸び", "↓"]],
    "plan:keep": [["伸び", "↑"], ["ケガ", "?"]], "plan:rest": [["疲れ", "↓↓"]], "plan:change": [["方針", "↺"]],
    "peak:push": [["本番の力", "↑↑"], ["疲れ", "↑↑"], ["ケガ", "?"]], "peak:tune": [["調子", "↑↑"], ["疲れ", "↓↓"]], "peak:mind": [["本番集中力", "↑↑"], ["度胸", "↑"]],
    treat: [["ケガ", "↓↓"], ["疲れ", "↓"], ["資金", "↓"]], pain: [["体の力", "↑"], ["疲れ", "↑"], ["ケガ", "?"]], review: [["専門技術", "↑"], ["ケガ", "↓"]],
    "child:play": [["体全体", "↑"]], "child:music": [["リズム感覚", "↑"], ["美的感覚", "↑"], ["柔軟性", "↑"]],
    "child:school": [["心肺持久力", "↑"], ["平衡感覚", "↑"], ["水感覚", "↑"]],
    "lower:play": [["体全体", "↑"]], "lower:club": [["体全体", "↑"], ["技術習得力", "↑"]],
    "ga:run": [["瞬発力", "↑"], ["スピード", "↑"], ["敏捷性", "↑"]], "ga:mat": [["柔軟性", "↑"], ["体幹", "↑"], ["平衡感覚", "↑"]],
    "ga:ball": [["器用さ", "↑"], ["動体視力", "↑"], ["敏捷性", "↑"]],
    "gb:fit": [["心肺持久力", "↑"], ["筋持久力", "↑"], ["筋力", "↑"]], "gb:try": [["体全体", "↑"], ["技術習得力", "↑"]],
    "gb:rest": [["体全体", "↑"], ["自己管理", "↑"]],
  };
  function mount(root, opts) {
    opts = opts || {};
    const instant = !!opts.instant, TICK = instant ? 0 : (opts.tick || 1000), STAGE = instant ? 0 : 650;
    const seed0 = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
    const app = { stamps: { era: new Set(), turn: new Set(), medal: new Set(), country: new Set(), kind: new Set() }, newStamps: [], lives: [], clicks: 0, busy: false, busyHold: false, used: new Set(), state: null, name: null };
    let lifeNo = 0, textRng = null, nameFixed = false, timer = null, skip = null;
    let daily = null, nameSeed = 0;   // daily: 今日の一生のときの日付("YYYY-MM-DD")。ふだんは null

    root.classList.add("md-app");
    root.innerHTML =
      // 題字(紙面その3、2026-12-09 サトシさん採用): 左の耳に「第○号」(このページで何人目の人生か)、右の耳は遊び方のボタン
      '<header class="md-head"><div class="md-ear">第<b class="md-no">1</b>号</div><span class="md-title">メダリストの一生</span>' +
      '<div class="md-head-r"><button type="button" class="md-ear md-speed" aria-label="時間の流れる速さを変える。いまは1倍">速さ<b>1倍</b></button>' +
      '<button type="button" class="md-ear md-zoom" aria-label="字の大きさを変える。いまは標準">字<b>標準</b></button>' +
      '<button type="button" class="md-ear md-help-btn" aria-label="遊び方">遊び<b>方</b></button></div></header>' +
      // 日付・年表の帯・要点の帯は md-top にまとめ、スマホでは上に貼りつける(2026-12-09 サトシさん「年表の帯も常に固定表示に」)
      '<div class="md-main"><div class="md-top"><p class="md-date"></p><div class="md-band" aria-hidden="true"></div>' +
      // パソコンの広い画面では、年の流れ(md-log)・記事(md-story)・選択肢と状態(md-side)を段組みにする(2026-12-09 サトシさんの依頼)。
      // 幅1200px以上は3段で1画面に収め、それぞれの段の中だけを動かす
      // 2026-12-09 組み直し(サトシさん「いつも見たいのは年齢・状態・スキル」): 要点の帯(md-dash)をいつも見せる。
      // 選択肢は記事のすぐ下に置き、自分の状態は別の段(パソコン)か、帯を押して開く(スマホ)
      '<button type="button" class="md-dash" aria-label="自分の状態をくわしく見る"></button></div>' +
      '<div class="md-log"><ol class="flow"></ol><div class="md-stages"></div></div><div class="md-story"><article class="md-screen"></article><div class="md-choices"></div></div>' +
      // 右の段のいちばん上は「いまの自分」(年齢・時期・競技・人生の地図・目標との距離)。いつも見える(2026-12-10 サトシさん)
      '<div class="md-side"><section class="md-now" aria-live="polite"></section>' +
      '<details class="md-status"><summary>自分の状態</summary><div class="md-status-body"></div></details>' +
      '<section class="md-lives"></section></div></div>' +
      '<section class="md-help" hidden><h2>遊び方</h2>' + HELP.map(g => '<h3 class="md-help-h">' + g.h + "</h3><ul>" + g.items.map(x => "<li>" + x + "</li>").join("") + "</ul>").join("") +
      '<button type="button" class="md-help-close">ゲームに戻る</button></section>' +
      '<section class="md-open" hidden><img class="md-photo md-open-photo" src="' + sceneFile("opening", 0, opts.base) + '" alt="' + SCENE_ALT.opening + '">' +
      '<h1 class="md-open-title">メダリストの一生</h1>' +
      OPENING.map((t, i) => '<p class="md-open-line" style="--i:' + i + '">' + t + "</p>").join("") +
      '<p class="md-open-sub" style="--i:' + OPENING.length + '">1896年から2026年までの、本当の世界大会の記録をもとにしたゲームです。1回のプレイで、1人の選手の一生を生きます。</p>' +
      '<div class="md-open-btns" style="--i:' + (OPENING.length + 1) + '"><button type="button" class="md-open-start">はじめる</button>' +
      '<button type="button" class="md-open-daily">今日の一生</button>' +
      '<button type="button" class="md-open-help">遊び方を見る</button></div></section>';
    const $ = sel => root.querySelector(sel);
    const help = $(".md-help"), main = $(".md-main");
    // パソコン(幅960px以上)では、自分の状態と全部の能力をいつも開いておく(閉じるボタンも出さない。2026-12-09 サトシさんの依頼)
    const wideMq = window.matchMedia ? window.matchMedia("(min-width: 960px)") : null;
    const openWide = () => { if (wideMq && wideMq.matches) root.querySelectorAll("details.md-status").forEach(d => { d.open = true; }); };   // ほかの能力は畳む(2026-12-10 1画面に収める)
    if (wideMq && wideMq.addEventListener) wideMq.addEventListener("change", openWide);
    const open = $(".md-open"), head = $(".md-head");
    // 字の大きさ(2026-12-10 サトシさん「自分でテキストサイズを上げるような機能を」)。押すたびに 標準→大→特大→最大。
    // 保存はしない決まりなので、ページを開いているあいだだけ有効。大きさは html の字(rem の基準)にかける倍率 --md-zoom で変える
    const ZOOM = [["標準", 1], ["大", 1.2], ["特大", 1.45], ["最大", 1.75]];
    let zoomI = 0;
    const zoomBtn = $(".md-zoom");
    zoomBtn.addEventListener("click", () => {
      zoomI = (zoomI + 1) % ZOOM.length;
      document.documentElement.style.setProperty("--md-zoom", String(ZOOM[zoomI][1]));
      document.documentElement.classList.toggle("md-zoomed", zoomI > 0);   // 大きいときは題字を2行目に回す(スマホで縦に折れるため)
      zoomBtn.querySelector("b").textContent = ZOOM[zoomI][0];
      zoomBtn.setAttribute("aria-label", "字の大きさを変える。いまは" + ZOOM[zoomI][0]);
    });
    // 時間の流れる速さ(2026-12-12 サトシさん「4で」。ドパガキ観点の点検で、1人生で約38年分を1年約1秒で待っていた)。
    // 押すたびに 1倍→2倍→4倍。年が流れている途中に押しても、次の行から速さが変わる。保存はしない
    const SPEED = [1, 2, 4];
    let speedI = 0;
    const speedBtn = $(".md-speed");
    speedBtn.addEventListener("click", e => {
      e.stopPropagation();   // 押したクリックが、下の「押すと早送り」に届かないようにする
      speedI = (speedI + 1) % SPEED.length;
      speedBtn.querySelector("b").textContent = SPEED[speedI] + "倍";
      speedBtn.setAttribute("aria-label", "時間の流れる速さを変える。いまは" + SPEED[speedI] + "倍");
    });
    app.speed = () => SPEED[speedI];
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
    $(".md-open-daily").addEventListener("click", () => { daily = MD.life.dailyKey(); newLife(); start(); });
    $(".md-open-help").addEventListener("click", toggleHelp);
    $(".md-dash").addEventListener("click", () => { const st = $(".md-status"); st.open = true; st.scrollIntoView({ block: "start" }); });
    if (!started) { open.hidden = false; main.hidden = true; head.hidden = true; }   // 題名はオープニングの大きな文字で見せる
    $(".md-choices").addEventListener("click", e => {
      const b = e.target.closest("button[data-id]");
      if (!b) return;
      e.stopPropagation();   // 選んだクリックが、下の「押すと早送り」に届かないようにする
      if (!b.disabled) app.click(b.dataset.id);
    });
    // 年が流れている間に押すと早送り
    main.addEventListener("click", e => {
      const b = e.target.closest("button[data-share]");
      if (b) { e.stopPropagation(); const k = b.dataset.share;
        if (k === "save") MD.share.save(MD.share.card(app.state, ctx()));
        else if (k === "story") MD.share.save(MD.share.card(app.state, ctx(), true), "medalist-life-story.png");
        else MD.share.share(app.state, ctx());
        return; }
      if (skip) skip();
    });

    const ctx = () => ({ name: app.name || { first: "", last: "", full: "" }, rng: textRng });

    // ---- 名前 ----
    function makeName() {
      const a = app.state.a, key = a.countryKey;
      const set = names => {
        if (app.state.a !== a || nameFixed) return;
        if (app.name) app.used.delete(app.name.full);
        // 今日の一生は、名前も日付だけで決める(毎回あたらしい乱数で引き、前に遊んだ人生の名前に左右されない)
        app.name = daily ? MD.names.make(MD.makeRng(nameSeed + 31337), names, a.sex, a.birth, null) : MD.names.make(textRng, names, a.sex, a.birth, app.used);
        if (!app.busy && app.state.node === "birth") render();
      };
      const have = window.MD_DATA.names && window.MD_DATA.names[key];
      set(have || null);   // 読み込みを待つ間は仮の名前で描く
      if (!have) MD.data.loadNames(key, n => { if (n) set(n); }, opts.base || "");
    }

    function newLife() {
      const seed = daily ? MD.life.dailySeed(daily) : seed0 + lifeNo * 7919;
      nameSeed = seed;
      app.state = MD.life.start(MD.makeRng(seed), daily ? { daily: true, dailyKey: daily } : undefined);
      textRng = MD.makeRng(seed + 104729);
      nameFixed = false; app.name = null; app.lastScene = null; app.sceneNodes = null;
      $(".flow").innerHTML = ""; $(".md-stages").innerHTML = "";
      makeName();
      render();
    }

    // ---- 描く ----
    // 日付の欄: 年(漢数字)・国と競技・年齢の3つ。長い国名や英語でも折り返せるように、真ん中だけ伸び縮みさせる
    function dateHtml(year, age) {
      const a = app.state.a;
      const mid = MD.names.countryName(a.countryKey, year) + (a.kindKey ? "・" + MD.life.kindJa(a.kindKey) : "");
      return "<span>" + kanYear(year) + "</span><span>" + esc(mid) + "</span><span>" + age + "歳</span>";
    }
    // 年表の帯: 生まれた年から(今の年 + 4)まで。出た大会の年に点(メダルは色)、今の年は黒い点
    function bandHtml() {
      const a = app.state.a, y0 = a.birth, y1 = Math.max(a.year + 4, y0 + 20);
      const x = y => (4 + 92 * (y - y0) / (y1 - y0)).toFixed(1) + "%";
      const best = {};
      const RANK = { g: 3, s: 2, b: 1 };
      a.records.forEach(r => { const c = RANK[r.result] ? r.result : ""; if (!(r.year in best) || (RANK[c] || 0) > (RANK[best[r.year]] || 0)) best[r.year] = c; });
      let h = '<div class="md-band-line"></div>';
      // 自国が選手を送らなかった大会の年は×(自分の競技の季節。競技を選ぶ前は夏)。次の大会が不参加なら、それも先に見せる
      const sp = a.sportKey && MD.data.sport(a.sportKey), seasons = sp ? sp.seasons : ["Summer"];
      const absent = new Set();
      app.state.timeline.forEach(e => e.notes.forEach(n => { if (n.t === "games" && n.absent && seasons.includes(n.season)) absent.add(e.year); }));
      const ng = app.state.games;
      if (ng && !ng.cancelled && ng.year <= y1 && !MD.data.participates(a.countryKey, ng)) absent.add(ng.year);
      absent.forEach(y => { if (!(y in best)) h += '<span class="md-x" style="left:' + x(y) + '" title="' + y + '年 不参加">×</span>'; });
      for (const y in best) h += '<span class="md-dot ' + best[y] + '" style="left:' + x(+y) + '"></span>';
      h += '<span class="md-dot now" style="left:' + x(a.year) + '"></span>';
      h += '<em style="left:' + x(y0) + '">' + y0 + "</em>" + (a.year - y0 >= 8 ? '<em style="left:' + x(a.year) + '">' + a.year + "</em>" : "");
      return h;
    }
    // メダルの印(金銀銅の色だけ、3色の決まりの例外。2026-12-09 サトシさん OK)
    const MEDAL_FILL = { g: "#b8902f", s: "#9b9a95", b: "#9c6a3c" };
    const medalSvg = c => '<svg width="44" height="58" viewBox="0 0 56 72" role="img" aria-label="' + COLOR[c] + '"><path d="M14 0h10l6 22H20zM42 0H32l-6 22h10z" fill="#1d1c1a"/>' +
      '<circle cx="28" cy="46" r="24" fill="' + MEDAL_FILL[c] + '"/><circle cx="28" cy="46" r="18" fill="none" stroke="#ebe8e1" stroke-width="1.5"/></svg>';
    // 最初の字を大きくするのは、日本語の字で始まる段落だけ(数字や英字の名前で始まると形が崩れるため)
    const dropOk = t => /^[\u3040-\u30ff\u4e00-\u9fff]/.test(t);
    function articleHtml(t, photo, extra) {
      const s = app.state, won = extra ? s.gamesResult.results.filter(r => r.color) : [];
      const img = !photo ? "" : photo.scene === "train"
        // 練習の写真は小さく右に置き、文を回り込ませる
        ? '<figure class="md-float"><img class="md-photo" src="' + photo.src + '" alt="' + esc(photo.alt) + '"></figure>'
        : '<figure class="md-figure"><img class="md-photo" src="' + photo.src + '" alt="' + esc(photo.alt) + '"></figure>';
      return (extra ? '<div class="md-extra"><strong>号外</strong><small>' + kanYear(s.gamesResult.year) + "の世界大会</small></div>" : '<span class="md-label">' + esc(t.label) + "</span>") +
        "<h2" + (extra ? ' class="md-huge"' : t.article ? ' class="md-article"' : "") + ">" + esc(t.title) + "</h2>" +
        (extra ? '<div class="md-medal">' + won.map(r => medalSvg(r.color)).join("") + "<p>" + esc(won.map(r => COLOR[r.color]).join("・")) + "<br>" +
          esc(MD.names.countryName(s.a.countryKey, s.a.year) + "・" + s.a.age + "歳") + "</p></div>" : "") +
        img +
        t.body.map((b, i) => "<p" + (i === 0 && photo && photo.scene !== "train" && dropOk(b) ? ' class="md-drop"' : "") + ">" + esc(b) + "</p>").join("") +
        (photo && photo.scene === "train" ? '<div class="md-clear"></div>' : "") +
        // 「実は…」は畳んでおき、押すと読める(2026-12-10 1画面に収める)
        (t.tip ? '<details class="md-tip"><summary class="md-tip-label">実は…<span class="md-tip-lead">' + esc(t.tip.slice(0, 24)) + "…</span></summary><p>" + esc(t.tip) + "</p></details>" : "");
    }
    function resultHtml() {
      const a = app.state.a;
      const cnt = (c, team) => a.medals.filter(m => m.color === c && m.team === team).length;
      const evJa = r => { const t = MD.names.eventName(r.eventId); return t ? " " + t : ""; };
      const rows = a.records.map(r => "<tr><td>" + r.year + "</td><td>" + esc(MD.life.kindJa(r.kindKey) + evJa(r)) + "</td><td>" +
        esc(COLOR[r.result] || GATE_JA[r.result] || r.result) + "</td></tr>").join("");
      return '<p class="md-medals">金 ' + a.medals.filter(m => m.color === "g").length + "・銀 " + a.medals.filter(m => m.color === "s").length +
        "・銅 " + a.medals.filter(m => m.color === "b").length + "</p>" +
        '<p class="md-sub">個人 金' + cnt("g", false) + "・銀" + cnt("s", false) + "・銅" + cnt("b", false) +
        "／団体 金" + cnt("g", true) + "・銀" + cnt("s", true) + "・銅" + cnt("b", true) + "</p>" +
        stampsHtml() + chartHtml(a) + rivalHtml() +
        '<span class="md-label">世界大会の記録</span>' +
        (rows ? '<table class="md-records"><tr><th>年</th><th>競技</th><th>結果</th></tr>' + rows + "</table>" : "<p>出場なし</p>") +
        // 一生のまとめの画像とシェア(2026-12-09 サトシさんOK)
        (MD.share ? '<div class="md-share"><span class="md-label">一生のまとめの画像</span><div class="md-share-img"></div>' +
          '<div class="md-share-btns"><button type="button" class="md-share-btn" data-share="share">シェアする</button>' +
          '<button type="button" class="md-share-btn" data-share="save">画像を保存</button>' +
          '<button type="button" class="md-share-btn" data-share="story">縦長で保存</button></div></div>' : "");
    }
    // スタンプ帳(2026-12-12 サトシさん「6で」)。このページを開いているあいだだけ集める(保存はしない)。
    // 決まった数のスタンプは、生まれた年代14・人生の分かれ目10・メダルの色3 の27。国と競技は数だけ数える
    const ERAS = []; for (let y = Math.floor(MD.life.BIRTH_FROM / 10) * 10; y <= MD.life.BIRTH_TO; y += 10) ERAS.push(y);
    const TURN_JA = { dynasty: "連覇", stolen: "幻のメダル", drought: "久々のメダル", switch: "転向してメダル", comeback: "何度目かの正直",
      lateBloom: "遅咲き", young: "若きメダリスト", nearMiss: "あと一歩", proPath: "プロの道", missed: "消えた舞台" };
    const MEDAL_JA = { g: "金", s: "銀", b: "銅" };
    function stampLife(s) {
      const a = s.a, st = app.stamps, got = [];
      const put = (set, key, label) => { if (key != null && !set.has(key)) { set.add(key); got.push(label); } };
      put(st.era, Math.floor(a.birth / 10) * 10, Math.floor(a.birth / 10) * 10 + "年代");
      const tp = MD.text.turning(s, ctx());
      if (tp && TURN_JA[tp.kind]) put(st.turn, tp.kind, TURN_JA[tp.kind]);
      ["g", "s", "b"].forEach(c => { if (a.medals.some(m => m.color === c)) put(st.medal, c, MEDAL_JA[c]); });
      put(st.country, a.countryKey, "国:" + MD.names.countryName(a.countryKey, a.year));
      (a.sports || []).forEach(k => put(st.kind, k, "競技:" + MD.life.kindJa(k)));
      app.newStamps = got;
    }
    function stampsHtml() {
      const st = app.stamps, fresh = new Set(app.newStamps);
      const cell = (on, label) => '<span class="md-stamp' + (on ? " on" : "") + (on && fresh.has(label) ? " new" : "") + '">' + esc(label) + "</span>";
      const group = (name, cells) => '<div class="md-stamp-g"><span class="md-stamp-k">' + name + "</span>" + cells.join("") + "</div>";
      const n = st.era.size + st.turn.size + st.medal.size, total = ERAS.length + Object.keys(TURN_JA).length + 3;
      return '<div class="md-stamps"><span class="md-label">スタンプ帳(このページを開いているあいだ)</span>' +
        '<p class="md-stamps-new">' + (app.newStamps.length ? "新しいスタンプ:" + esc(app.newStamps.join("・")) : "新しいスタンプは、ありませんでした。") + "</p>" +
        group("生まれた年代", ERAS.map(y => cell(st.era.has(y), y + "年代"))) +
        group("人生の分かれ目", Object.keys(TURN_JA).map(k => cell(st.turn.has(k), TURN_JA[k]))) +
        group("メダル", ["g", "s", "b"].map(c => cell(st.medal.has(c), MEDAL_JA[c]))) +
        '<p class="md-sub">スタンプ ' + n + "/" + total + "・生きた国 " + st.country.size + "・やった競技 " + st.kind.size + "</p></div>";
    }
    // 能力の移り変わり(2026-12-09 サトシさん OK)。大事な能力3つを、1つずつ小さなグラフにする(線は墨の1色。色の決まりの3色に収めるため)。
    // 縦の目盛りは3つで共通(比べられるように)。下の点は出た世界大会で、メダルは金・銀・銅の色。数値の表も付ける
    function chartHtml(a) {
      const h = a.hist || [];
      if (h.length < 3) return "";
      const wts = a.kindKey ? MD.defs.kind(a.kindKey).p : null, last = h[h.length - 1].v;
      const idx = MD.PARAMS.map((n, i) => i).sort((x, y) => (wts ? (wts[MD.PARAMS[y]] || 0) - (wts[MD.PARAMS[x]] || 0) : 0) || last[y] - last[x]).slice(0, 3);
      const a0 = h[0].age, a1 = h[h.length - 1].age, top = Math.max(50, ...h.flatMap(e => idx.map(i => e.v[i])));
      const W = 200, H = 96, L = 4, R = 4, T = 8, B = 18;
      const X = age => L + (W - L - R) * (age - a0) / Math.max(1, a1 - a0), Y = v => T + (H - T - B) * (1 - v / top);
      const games = a.records.filter(r => !NOT_RAN_UI.includes(r.result)).map(r => ({ age: r.year - a.birth, c: r.result }));
      const one = i => {
        const pts = h.map(e => X(e.age).toFixed(1) + "," + Y(e.v[i]).toFixed(1)).join(" ");
        const peak = h.reduce((m, e) => (e.v[i] > m.v ? { v: e.v[i], age: e.age } : m), { v: -1, age: 0 });
        const marks = games.map(g => '<circle cx="' + X(g.age).toFixed(1) + '" cy="' + (H - B) + '" r="4" class="md-ch-g ' + (["g", "s", "b"].includes(g.c) ? g.c : "") + '"><title>' + (a.birth + g.age) + "年(" + g.age + "歳)の世界大会 " + esc(COLOR[g.c] || GATE_JA[g.c] || g.c) + "</title></circle>").join("");
        const hits = h.map(e => '<rect x="' + (X(e.age) - 2).toFixed(1) + '" y="0" width="4" height="' + H + '" class="md-ch-hit"><title>' + e.age + "歳 " + MD.PARAMS[i] + " " + e.v[i] + "</title></rect>").join("");
        return '<figure class="md-ch"><figcaption>' + MD.PARAMS[i] + (wts && wts[MD.PARAMS[i]] ? (wts[MD.PARAMS[i]] >= 3 ? " ◎" : " ○") : "") + ' <small>いちばん高いとき ' + peak.v + "(" + peak.age + "歳)</small></figcaption>" +
          '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + MD.PARAMS[i] + "の移り変わり。" + a0 + "歳から" + a1 + "歳まで。いちばん高いのは" + peak.age + "歳の" + peak.v + '">' +
          '<line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '" class="md-ch-axis"/>' +
          '<polyline points="' + pts + '" class="md-ch-line"/>' + marks + hits +
          '<text x="' + L + '" y="' + (H - 1) + '" class="md-ch-t">' + a0 + '歳</text><text x="' + (W - R) + '" y="' + (H - 1) + '" class="md-ch-t" text-anchor="end">' + a1 + "歳</text></svg></figure>";
      };
      const rows = h.filter((e, k) => e.age % 2 === 0 || k === h.length - 1).map(e => "<tr><td>" + e.age + "歳</td>" + idx.map(i => "<td>" + e.v[i] + "</td>").join("") + "</tr>").join("");
      return '<span class="md-label">能力の移り変わり(大事な能力3つ)</span><div class="md-charts">' + idx.map(one).join("") + "</div>" +
        '<details class="md-ch-table"><summary>数値の表で見る</summary><table class="md-records"><tr><th>年齢</th>' + idx.map(i => "<th>" + MD.PARAMS[i] + "</th>").join("") + "</tr>" + rows + "</table></details>";
    }
    // 選んだ結果の見える化(2026-12-09 サトシさんOK)。選ぶ前と後の、表示値・スキルLv・疲れ・資金の差
    const tagShown = v => (v < 0.5 ? 0 : Math.min(5, Math.max(1, Math.round(v))));
    function snapshot(a) {
      // 限界(0.995)に届いた能力は数値でなく null(状態の欄の「限界」と同じ)
      return { p: a.params.map(x => (x.r >= 0.995 ? null : MD.growth.display(x.r))), t: Object.fromEntries(Object.entries(a.tags).map(([k, v]) => [k, tagShown(v)])),
        fatigue: Math.round(a.fatigue), funds: Math.round(a.funds), h: Math.round(MD.growth.height(a) * 10) / 10, sp: (a.specials || []).slice() };
    }
    function deltaOf(x, y) {
      const params = MD.PARAMS.map((name, i) => ({ name, d: y.p[i] == null || x.p[i] == null ? 0 : y.p[i] - x.p[i] })).filter(o => o.d !== 0).sort((m, n) => Math.abs(n.d) - Math.abs(m.d));
      const limit = MD.PARAMS.filter((_, i) => y.p[i] == null && x.p[i] != null);
      const tags = Object.keys(y.t).filter(k => y.t[k] > (x.t[k] || 0)).map(k => ({ name: k, lv: y.t[k], first: !x.t[k] }));
      const sp = y.sp.filter(k => !x.sp.includes(k)).map(k => MD.special.BY[k].name);
      return { params, limit, tags, sp, fatigue: y.fatigue - x.fatigue, funds: y.funds - x.funds, h: Math.round((y.h - x.h) * 10) / 10 };
    }
    function deltaHtml(d) {
      if (!d) return "";
      const sign = v => (v > 0 ? "+" : "−") + Math.abs(v);
      const chip = (text, cls) => '<span class="md-dchip' + (cls ? " " + cls : "") + '">' + esc(text) + "</span>";
      const out = [];
      const MAX = 4;
      d.params.slice(0, MAX).forEach(o => out.push(chip(o.name + " " + sign(o.d), o.d > 0 ? "up" : "down")));
      if (d.params.length > MAX) out.push(chip("ほか" + (d.params.length - MAX) + "項目", "more"));
      d.limit.forEach(n => out.push(chip(n + " 限界に到達", "skill")));
      (d.sp || []).forEach(n => out.push(chip("スペシャル " + n, "skill")));
      // スキルは短くまとめる(2026-12-09 サトシさん「冗長」): 新しく身についたものは2つまで名前を出し、Lvが上がったものは1枚の札にする
      const fresh = d.tags.filter(o => o.first), lvUp = d.tags.filter(o => !o.first);
      if (fresh.length) out.push(chip("新スキル " + fresh.slice(0, 2).map(o => o.name).join("・") + (fresh.length > 2 ? " ほか" + (fresh.length - 2) : ""), "skill"));
      if (lvUp.length) out.push(chip("スキルLv↑ " + lvUp.slice(0, 2).map(o => o.name).join("・") + (lvUp.length > 2 ? " ほか" + (lvUp.length - 2) : ""), "skill"));
      if (d.h >= 0.5) out.push(chip("身長 +" + d.h + "cm", "up"));
      if (Math.abs(d.fatigue) >= 3) out.push(chip("疲れ " + sign(d.fatigue), d.fatigue > 0 ? "down" : "up"));
      if (d.funds) out.push(chip("資金 " + sign(d.funds), d.funds > 0 ? "up" : "down"));
      if (!out.length) return "";
      return '<div class="md-delta"><span class="md-delta-k">前の選択のあと、変わったこと</span>' + out.join("") + "</div>";
    }
    // 目標との距離: 代表・決勝・メダル・金の区切りの帯に、今の自分の位置(朱の三角)
    function goalHtml(a) {
      const L = MD.judge.lines(a);
      const lo = Math.min(L.Q - 6, L.S - 2), hi = Math.max(L.G + 6, L.S + 2);
      const x = v => (100 * (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)).toFixed(1);
      const zones = [[lo, L.R, "z0"], [L.R, L.F, "z1"], [L.F, L.M, "z2"], [L.M, L.G, "z3"], [L.G, hi, "z4"]]
        .filter(([p, q]) => q > p).map(([p, q, c]) => '<i class="' + c + '" style="left:' + x(p) + "%;width:" + (x(q) - x(p)).toFixed(1) + '%"></i>').join("");
      const marks = [[L.R, "代表"], [L.F, "決勝"], [L.M, "メダル"], [L.G, "金"]]
        .map(([v, t]) => '<b style="left:' + x(v) + '%">' + t + "</b>").join("");
      const next = L.S < L.R ? ["代表", L.R] : L.S < L.F ? ["決勝", L.F] : L.S < L.M ? ["メダル圏", L.M] : L.S < L.G ? ["金メダル圏", L.G] : null;
      const word = d => (d <= 2 ? "あと一歩" : d <= 6 ? "あと少し" : "まだ遠い");
      // 次の大会の年に14歳未満なら、力より先に年齢が足りない(世界大会は14歳から)
      const gy = app.state.games ? app.state.games.year : a.year;
      const msg = gy - a.birth < 14 ? "次の大会は年齢が足りない(14歳から)" : next ? next[0] + "まで、" + word(next[1] - L.S) : "金メダルを狙える力";
      return '<div class="md-goal"><span class="md-goal-k">目標との距離</span><strong class="md-goal-msg">' + esc(msg) + "</strong>" +
        '<div class="md-goal-bar" aria-hidden="true">' + zones + marks + '<em style="left:' + x(L.S) + '%"></em></div></div>';
    }
    // ---- いまの自分(右の段のいちばん上。2026-12-10 サトシさん「ずっと見るべき情報は右カラムで動かず常時表示」) ----
    // 名前・年齢・年と国・競技・今の時期・次の大会、人生の地図、目標との距離
    function nowHtml(label) {
      const s = app.state, a = s.a;
      const stage = String(label || "").replace(/\(\d+歳\)$/, "");
      // 大会のあとの判断では、終わった大会ではなく次の大会を出す
      const g = s.done ? null : s.node === "decide" ? s.nextGames : s.games, left = g ? g.year - a.year : null;
      const next = g ? (g.cancelled ? g.year + "年の大会は中止" : "次の大会 " + g.year + "年" + (left > 0 ? "(あと" + left + "年)" : "(今年)")) : "";
      const sport = a.kindKey ? MD.life.kindJa(a.kindKey) : "競技はまだ決めていない";
      return '<div class="md-now-id"><b class="md-now-age">' + a.age + '歳</b><span class="md-now-meta"><span class="md-now-year">' + a.year + "年</span>・" +
        esc(MD.names.countryName(a.countryKey, a.year)) + "</span>" +
        '<span class="md-now-sport">' + esc(sport) + "</span>" +
        '<span class="md-now-stage">' + esc(stage) + (next ? '<span class="md-now-next">' + esc(next) + "</span>" : "") + "</span></div>" +
        lifeMapHtml() +
        (!s.done && a.sportKey && s.games ? goalHtml(a) : "");
    }
    // 人生の地図: 年齢の物差しに、ピークの年齢の幅・自分の競技の大会・今の位置を重ねる。
    // 前の年表の帯(生まれた年から今まで)は、何のための線か分かりにくかった(2026-12-10 サトシさん「意味づけが弱い」)
    let mapEnd = 45;
    const MAP = { L: 8, R: 292 };
    const mapX = age => MAP.L + (MAP.R - MAP.L) * Math.max(0, Math.min(mapEnd, age)) / mapEnd;
    function lifeMapHtml() {
      const s = app.state, a = s.a, w = a.sportKey ? MD.growth.peakWindow(a) : null;
      mapEnd = Math.min(70, Math.max(40, a.age + 5, w ? Math.ceil((w.W2 + 12) / 5) * 5 : 0));
      let h = "";
      // 10歳ごとの目盛り
      for (let t = 0; t <= mapEnd; t += 10) h += '<line x1="' + mapX(t).toFixed(1) + '" y1="34" x2="' + mapX(t).toFixed(1) + '" y2="38" class="md-map-tick"/>' +
        '<text x="' + mapX(t).toFixed(1) + '" y="50" class="md-map-t" text-anchor="middle">' + t + (t === 0 ? "歳" : "") + "</text>";
      // ピークの年齢の幅
      if (w) h += '<rect x="' + mapX(w.W1).toFixed(1) + '" y="20" width="' + (mapX(w.W2) - mapX(w.W1)).toFixed(1) + '" height="14" class="md-map-peak"/>' +
        '<text x="' + ((mapX(w.W1) + mapX(w.W2)) / 2).toFixed(1) + '" y="16" class="md-map-t md-map-pk" text-anchor="middle">ピーク</text>';
      h += '<line x1="' + MAP.L + '" y1="34" x2="' + MAP.R + '" y2="34" class="md-map-axis"/>';
      // 自分の競技の大会: 出た大会(メダルは色)・これからの大会・不参加(×)・中止(斜線)
      let msg = "競技を決めると、大会の年とピークの年齢がここに出ます。";
      if (a.sportKey && a.kindKey) {
        const rec = {}; a.records.forEach(r => { const R = { g: 3, s: 2, b: 1 }; if (!(r.year in rec) || (R[r.result] || 0) > (R[rec[r.year]] || 0)) rec[r.year] = r.result; });
        const RAN = r => r && !NOT_RAN_UI.includes(r);
        let y = a.birth - 1, chances = 0;
        for (let k = 0; k < 40; k++) {
          const e = MD.life.nextGames(a, y); if (!e) break;
          y = e.year; const age = e.year - a.birth; if (age > mapEnd) break;
          if (age < 14 && e.year <= a.year) continue;   // 子どものうちに過ぎた大会は出さない(出られる年ではないため)
          const x = mapX(age).toFixed(1), past = e.year < a.year || (e.year === a.year && s.gamesResult && s.gamesResult.year === e.year);
          const absent = !e.cancelled && !MD.data.participates(a.countryKey, e);
          if (!past && !e.cancelled && !absent && age >= 14 && (!w || age <= w.W2)) chances++;
          const tip = e.year + "年(" + age + "歳)";
          if (e.cancelled) h += '<path d="M' + (x - 4) + ' 38L' + (+x + 4) + ' 30" class="md-map-x"><title>' + tip + " 中止</title></path>";
          else if (absent) h += '<text x="' + x + '" y="38" class="md-map-xt" text-anchor="middle">×<title>' + tip + " 不参加</title></text>";
          else if (past) { const r = rec[e.year], c = ["g", "s", "b"].includes(r) ? r : RAN(r) ? "ran" : "miss";
            h += '<circle cx="' + x + '" cy="34" r="4" class="md-map-g ' + c + '"><title>' + tip + (c === "ran" ? " 出場" : c === "miss" ? " 出られず" : " " + COLOR[c]) + "</title></circle>"; }
          else h += '<circle cx="' + x + '" cy="34" r="3.4" class="md-map-g next' + (g0(e) ? " soon" : "") + '"><title>' + tip + "</title></circle>";
        }
        msg = w && a.age > w.W2 ? "ピークの年齢を過ぎた。ここからは経験で戦う。" : "ピークの年齢までに出られそうな大会は、あと" + chances + "回。";
      }
      function g0(e) { return s.games && e.year === s.games.year; }
      // 今の位置(朱)
      h += '<g class="md-map-now" transform="translate(' + mapX(a.age).toFixed(1) + ',0)"><path d="M-5 4h10L0 12z"/><line x1="0" y1="12" x2="0" y2="38"/></g>';
      return '<div class="md-map"><span class="md-map-k">人生の地図</span><svg viewBox="0 0 300 54" role="img" aria-label="人生の地図。' + esc(msg) + '">' + h + "</svg>" +
        '<p class="md-map-msg">' + esc(msg) + '</p><p class="md-map-key"><i class="md-map-lg ran"></i>出た大会 <i class="md-map-lg next"></i>これからの大会 <b>×</b>不参加 <i class="md-map-lg pk"></i>ピークの年齢</p></div>';
    }
    // このページで集めたメダル(2026-12-09 サトシさんOK)。記録は保存しないので、ページを閉じると消える
    function livesHtml() {
      if (!app.lives.length) return "";
      const all = app.lives.flatMap(l => l.list), cnt = c => all.filter(m => m.color === c).length;
      const countries = new Set(app.lives.map(l => l.country)).size, kinds = new Set(all.map(m => m.kind));
      const dot = c => '<i class="md-mdot ' + c + '" aria-label="' + COLOR[c] + '"></i>';
      const tally = ["g", "s", "b"].map(c => '<span class="md-tally">' + dot(c) + "×" + cnt(c) + "</span>").join("");
      const shelf = all.length ? '<div class="md-shelf">' + all.map(m => '<span class="md-shelf-i" title="' + esc(m.year + "年 " + m.kind + " " + COLOR[m.color]) + '">' + dot(m.color) +
        '<small>' + esc(m.kind) + "</small></span>").join("") + "</div>" : '<p class="md-sub">まだメダルはありません。</p>';
      // 優先度が低いので、ふだんは畳んでおく(2026-12-09 サトシさん)
      return '<details class="md-lives-d"><summary>このページの記録(人生' + app.lives.length + "・メダル" + all.length + ")</summary>" + '<span class="md-label">このページで集めたメダル</span>' +
        '<p class="md-tallies">' + tally + '<span class="md-sub">遊んだ人生 ' + app.lives.length + "・国 " + countries + "・メダルの競技 " + kinds.size + "</span></p>" + shelf +
        "<ul>" + app.lives.map(l => "<li>" + esc(l.name) + "(" + esc(l.country) + (l.kind ? "・" + esc(l.kind) : "") + ")" + (l.list.length ? l.list.map(m => dot(m.color)).join("") : "メダルなし") + "</li>").join("") + "</ul></details>";
    }
    // 選ぶ前の予告(2026-12-09 サトシさんOK)。↑は伸びる・増える、↓は減る。? は運しだい
    function fxHtml(id) {
      let fx = PREVIEW[id];
      if (!fx && id.startsWith("tag:")) fx = [[id.slice(4), "↑"], ["疲れ", "↑"]];
      if (!fx && MD.life.kidEffect) { const k = MD.life.kidEffect(id); if (k) fx = k.params.map(p => [p, "↑"]).concat(k.tag ? [[k.tag, "↑"]] : []); }
      if (!fx) return "";
      return '<span class="md-fx">' + fx.map(([n, d]) => '<i class="' + (d.startsWith("↓") ? "dn" : d === "?" ? "q" : "up") + '">' + esc(n) + d + "</i>").join("") + "</span>";
    }
    function statusHtml() {
      const v = MD.status.view(app.state, MD.makeRng((app.state.nodes || 0) + seed0));
      return vitalsHtml(v) +
        // スキルを能力(パラメータ)より上に出す(2026-12-09 サトシさんの依頼)
        (v.talents.length ? '<p class="md-sub md-talents">素質:' + v.talents.map(t => '<b class="md-talent">' + esc(t.name) + "</b>(" + esc(t.p.join("・")) + "が伸びやすい)").join("・") + "</p>" : "") +
        // 獲得スキルは札で見せる(2026-12-09 サトシさん「獲得スキル表示がほしい」)
        // スペシャルスキルとプロ・アマ(2026-12-10)
        (v.pro ? '<p class="md-sub">' + esc(v.pro) + "</p>" : "") +
        (v.specials.length ? '<span class="md-label">スペシャルスキル</span><p class="md-tags">' + v.specials.map(x => '<i class="md-tag md-special" title="' + esc(x.effect) + '">' + esc(x.name) + "</i>").join("") + "</p>" : "") +
        rivalHtml() +
        '<span class="md-label">獲得スキル</span>' + (v.tags.length ? '<p class="md-tags">' + v.tags.map(t => '<i class="md-tag">' + esc(t.name) + " <b>Lv" + t.lv + "</b></i>").join("") + "</p>"
          : '<p class="md-sub">まだ身についていない</p>') +
        // 能力は横棒(紙面その3)。棒の長さは、自分の能力の一番高い値を 100% にした割合。限界は 100%
        (() => { const num = p => p.shown === "限界" ? null : Number(p.shown);
          const max = Math.max(1, ...v.params.map(num).filter(x => x != null));
          const row = p => { const w = num(p) == null ? 100 : Math.round(100 * num(p) / max);
            return '<span class="md-pn">' + p.name + (p.key ? '<b class="md-key">' + p.key + "</b>" : "") + '</span><span class="md-bar"><i style="width:' + w + '%"></i></span><span class="md-pv">' + p.shown +
              (p.rank ? " " + p.rank : "") + '</span><span class="md-pw">' + p.word + "</span>"; };
          // 競技を選んだあとは、その競技で大事な能力(◎・○)を上に出し、ほかは畳む(2026-12-09 サトシさんOK)
          const a = app.state.a, wts = a.kindKey ? MD.defs.kind(a.kindKey).p : null;
          // 競技を選ぶ前は、高い能力6つを出し、ほかは畳む(2026-12-10 1画面に収める)
          if (!wts) { const srt = v.params.slice().sort((x, y) => (num(y) == null ? 1e9 : num(y)) - (num(x) == null ? 1e9 : num(x)));
            return '<span class="md-label">高い能力</span><div class="md-params">' + srt.slice(0, 6).map(row).join("") + "</div>" +
              '<details class="md-more"><summary>ほかの能力(' + (srt.length - 6) + ')</summary><div class="md-params">' + srt.slice(6).map(row).join("") + "</div></details>"; }
          const key = v.params.filter(p => wts[p.name]).sort((x, y) => wts[y.name] - wts[x.name]).map(p => Object.assign({}, p, { key: wts[p.name] >= 3 ? "◎" : "○" }));
          const rest = v.params.filter(p => !wts[p.name]);
          return '<span class="md-label">この競技で大事な能力</span><div class="md-params">' + key.map(row).join("") + "</div>" +
            '<details class="md-more"><summary>ほかの能力(' + rest.length + ")</summary><div class=\"md-params\">" + rest.map(row).join("") + "</div></details>"; })();
    }
    // 要点の帯: 年齢・疲れ・調子・資金と、大事な能力の上位3つ・スキル。押すと自分の状態をくわしく開く
    function dashHtml() {
      const s = app.state, a = s.a, v = MD.status.view(s, MD.makeRng((s.nodes || 0) + seed0));
      const f = Number(String(v.fatigue).replace(/[^0-9]/g, "")) || 0;
      const wts = a.kindKey ? MD.defs.kind(a.kindKey).p : null;
      const num = p => p.shown === "限界" ? Infinity : Number(p.shown) || 0;
      const top = (wts ? v.params.filter(p => wts[p.name]).sort((x, y) => wts[y.name] - wts[x.name] || num(y) - num(x))
        : v.params.slice().sort((x, y) => num(y) - num(x))).slice(0, 3);
      return '<span class="md-dash-row"><b class="md-dash-age">' + a.age + "歳</b>" +
        '<span class="md-dash-v">' + ico(ICON.fatigue) + "疲れ" + esc(v.fatigue) + '<span class="md-meter" aria-hidden="true"><i style="width:' + Math.min(100, f) + '%"></i></span></span>' +
        '<span class="md-dash-v">' + ico(ICON.cond(v.condN)) + esc(v.cond) + "</span>" +
        '<span class="md-dash-v">' + ico(ICON.funds) + esc(v.funds) + '</span><span class="md-dash-more">くわしく ▾</span></span>' +
        '<span class="md-dash-row md-dash-sk">' + v.talents.map(t => '<i class="md-dash-tl">素質 ' + esc(t.name) + "</i>").join("") + top.map(p => '<i class="md-dash-p">' + esc(p.name) + " " + esc(p.shown) + "</i>").join("") +
        (v.tags.length ? v.tags.slice().sort((x, y) => y.lv - x.lv).slice(0, 3).map(t => '<i class="md-dash-t">' + esc(t.name) + " Lv" + t.lv + "</i>").join("") : '<i class="md-dash-none">スキルはまだない</i>') + (v.tags.length > 3 ? '<i class="md-dash-none">ほか' + (v.tags.length - 3) + "</i>" : "") + "</span>";
    }
    // ライバルの名前: その国の名前のデータを読んでから付ける(読み終わる前は名前を出さない)
    function rivalName() {
      const s = app.state, r = s.rival;
      if (!r || r.name || r.loading) return;
      const set = (n, later) => { r.loading = false; if (r.name) return; r.name = MD.names.make(MD.makeRng(r.seed), n || null, s.a.sex, r.birth, app.used).full; if (later && !app.busy && app.state === s) render(); };
      const have = window.MD_DATA.names && window.MD_DATA.names[r.countryKey];
      if (have) set(have, false); else { r.loading = true; MD.data.loadNames(r.countryKey, n => set(n, true), opts.base || ""); }
    }
    function rivalHtml() {
      const r = app.state.rival;
      if (!r || !r.name) return "";
      const n = c => r.medals.filter(m => m.res === c).length;
      return '<span class="md-label">ライバル</span><p class="md-sub md-rival"><b>' + esc(r.name) + "</b>(" + esc(MD.names.countryName(r.countryKey, app.state.a.year)) + ")" +
        (r.medals.length ? " 金" + n("g") + "・銀" + n("s") + "・銅" + n("b") : " メダルなし") + (r.retired ? "・引退" : "") + "</p>";
    }
    // 最初の人生だけの案内(2026-12-09 サトシさん OK)。場面の種類ごとに1回だけ、記事の上に短く出す
    const GUIDE = {
      birth: "国・時代・体格は、生まれたときに決まります。気になるときは「引き直す」で変えられます(3回まで)。",
      kid: "子どものころの選び方で、伸びる能力とスキルが変わります。合う遊びを選ぶと、隠れた素質が見つかることもあります。",
      sport: "札は答えではなく手がかりです。自国が強い競技ほど代表に選ばれにくく、選ばれればメダルに近づけます。国の強さは時代で変わるので、最近の実績と勢いから先を読んでください。",
      train: "上の「目標との距離」で、代表・決勝・メダルまでの近さが分かります。疲れがたまるほど、ケガをしやすくなります。",
      eve: "世界大会の年です。結果は、次の紙面で分かります。",
      decide: "大会のあとは、続ける・転向する・引退するを選べます。ピークの年齢を過ぎると、能力は少しずつ落ちていきます。",
    };
    const GUIDE_OF = { birth: "birth", parent: "kid", child: "kid", lower: "kid", growthA: "kid", growthB: "kid", sport: "sport", train: "train", eve: "eve", decide: "decide" };
    app.guide = {};
    function guideHtml(s) {
      const key = GUIDE_OF[s.node];
      if (lifeNo !== 0 || s.done || !key) return "";
      if (app.guide[key] == null) app.guide[key] = s.nodes || 0;
      if (app.guide[key] !== (s.nodes || 0)) return "";   // 同じ場面を描き直すときだけ出し続ける
      const t = key === "birth" && daily ? "国・時代・体格は、生まれたときに決まります。今日の一生は、みんな同じ生まれなので引き直せません。" : GUIDE[key];
      return '<aside class="md-guide"><span class="md-guide-k">はじめての人へ</span><p>' + t + "</p></aside>";
    }
    function render() {
      rivalName();
      const s = app.state, c = ctx();
      $(".md-date").innerHTML = dateHtml(s.a.year, s.a.age);
      $(".md-band").innerHTML = bandHtml();
      $(".md-no").textContent = lifeNo + 1;
      // 題字の場所に、いま生きている人の名前を出す(2026-12-09 サトシさん「人の名前にしたほうが良い。スペースがもったいない」)
      $(".md-title").textContent = app.name && app.name.full ? app.name.full : "メダリストの一生";
      let html = "";
      // 画像は場面が変わったときだけ(同じ節目を描き直すときは前と同じにする)
      const scene = sceneOf(s);
      if (app.sceneNodes !== (s.nodes || 0) || app.sceneLife !== lifeNo) {
        // 一生のまとめと誕生(引き直すと国・時代が変わる。前は引き直すと画像が消えていた)には必ず出す
        app.showPhoto = !!scene && (scene !== app.lastScene || s.done || s.node === "birth");
        if (scene) app.lastScene = scene;
        app.sceneNodes = s.nodes || 0; app.sceneLife = lifeNo;
      }
      let photo = app.showPhoto ? photoOf(scene, s.a.year, opts.base) : null;
      html += guideHtml(s);
      if (!s.done) html += deltaHtml(app.delta);
      if (!s.done && s.a.sportKey && s.games && (["train", "eve", "injury", "entries"].includes(s.node) || (s.node === "event" && s.evNext === "train"))) html += goalHtml(s.a);
      if (s.done && s.a.died) { html += articleHtml(MD.text.obituary(s, c), photo); photo = null; }
      // メダルを取った大会のあとは「号外」の紙面にする
      const extra = s.node === "decide" && s.gamesResult && s.gamesResult.results.some(r => r.color);
      const scr = MD.text.screen(s, c);
      html += articleHtml(scr, photo, extra);
      if (s.done) html += resultHtml();
      $(".md-screen").innerHTML = html;
      $(".md-story").scrollTop = 0;
      const lg = $(".md-log"); lg.scrollTop = lg.scrollHeight;
      const box = $(".md-share-img");
      if (box) { const cv = MD.share.card(s, c); cv.className = "md-share-cv"; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "一生のまとめの画像"); box.appendChild(cv); }
      const cs = s.done ? [{ id: "ui:again", label: "もう一度", note: "次の人生へ(記録は保存されません)" },
        daily ? { id: "ui:daily", label: "今日の一生をもう一度", note: "同じ生まれから、別の選び方を試す" }
          : { id: "ui:daily", label: "今日の一生", note: "今日遊ぶ人みんなと、同じ生まれから始める" }] : MD.life.choices(s);
      const btn = (o, light) => '<button type="button" class="md-choice" data-id="' + esc(o.id) + '"' + (o.disabled ? " disabled" : "") + ">" +
        "<b>" + esc(o.label) + (o.rec ? '<span class="md-rec">いまの能力が合う</span>' : o.strong ? '<span class="md-rec">自国が強い</span>' : "") + "</b>" +
        (o.facts ? factsHtml(o.facts, o.note, light) : o.note ? "<small>" + esc(o.note) + "</small>" : "") + fxHtml(o.id) + "</button>";
      // 競技を選ぶ画面(2026-12-12 サトシさん「2で」): 1画面の情報が多すぎた。上の3つだけを開いて見せ、残りの候補は畳む。札も大事なものだけにする
      const sports = s.node === "sport" && !s.done ? cs.filter(o => o.id.startsWith("sport:") && o.id !== "sport:more") : [];
      if (sports.length > 3) {
        const rest = sports.slice(3), others = cs.filter(o => !sports.includes(o));
        $(".md-choices").innerHTML = sports.slice(0, 3).map(o => btn(o, true)).join("") +
          '<details class="md-more"><summary>ほかの候補を見る(' + rest.length + ")</summary>" + rest.map(o => btn(o, true)).join("") + "</details>" +
          others.map(o => btn(o)).join("");
      } else $(".md-choices").innerHTML = cs.map(o => btn(o, s.node === "sport")).join("");
      const st = $(".md-status");
      $(".md-status-body").innerHTML = statusHtml();
      $(".md-dash").innerHTML = dashHtml();
      $(".md-now").innerHTML = nowHtml(scr.label);
      openWide();
      if (s.node === "birth") st.open = true;
      $(".md-lives").innerHTML = livesHtml();
    }

    // 競技の札: 文の代わりに、アイコンと短い言葉と年齢の帯で見せる(2026-12-09 サトシさん「文字が多い」)。
    // 読み上げには元の文(note)を渡す
    const ico = d => '<svg class="md-ico" viewBox="0 0 16 16" aria-hidden="true">' + d + "</svg>";
    // 自国の強さ: 4つの丸のうち、強いほど多くを金で塗る
    const tierDots = tier => { const n = { S: 4, A: 3, B: 2, C: 1 }[tier];
      return '<svg class="md-tier" viewBox="0 0 26 12" aria-hidden="true">' +
        [0, 1, 2, 3].map(i => '<circle cx="' + (3 + i * 6.5) + '" cy="6" r="2.6"' + (i < n ? "" : ' class="off"') + "/>").join("") + "</svg>"; };
    const ICON = {
      absent: '<circle cx="8" cy="8" r="6.5"/><path d="M3.5 3.5l9 9"/>',
      height: '<path d="M8 1.5v13M5.5 4L8 1.5 10.5 4M5.5 12L8 14.5 10.5 12"/>',
      weight: '<path d="M3 6h10l1.5 8.5h-13z"/><circle cx="8" cy="4" r="2"/>',
      fatigue: '<rect x="1.5" y="4.5" width="11.5" height="7"/><path d="M14.5 7v2"/>',
      funds: '<circle cx="8" cy="8" r="6.5"/><path d="M8 4.5v7M6 6.5c0-1 1-1.5 2-1.5s2 .5 2 1.5-1 1.3-2 1.5-2 .5-2 1.5 1 1.5 2 1.5 2-.5 2-1.5"/>',
      cond: n => '<circle cx="8" cy="8" r="6.5"/><circle cx="5.8" cy="6.5" r=".6"/><circle cx="10.2" cy="6.5" r=".6"/>' +
        (n > 0 ? '<path d="M5 9.5c1.5 2 4.5 2 6 0"/>' : n < 0 ? '<path d="M5 11.5c1.5-2 4.5-2 6 0"/>' : '<path d="M5.5 10.5h5"/>'),
    };
    // 自分の状態の1行目: 文の代わりに、アイコン・名前・値の札を並べる(2026-12-09 サトシさんの依頼)
    function vitalsHtml(v) {
      const tile = (icon, label, val, extra) => '<div class="md-vital">' + '<span class="md-vital-k">' + icon + esc(label) + "</span>" +
        '<span class="md-vital-v">' + val + "</span>" + (extra || "") + "</div>";
      const f = Number(String(v.fatigue).replace(/[^0-9]/g, "")) || 0;
      const meter = '<span class="md-meter" aria-hidden="true"><i style="width:' + Math.min(100, f) + '%"></i></span>';
      return '<div class="md-vitals">' +
        tile(ico(ICON.height), "身長", esc(v.height) + "<small>cm</small>") +
        tile(ico(ICON.weight), "体重", esc(v.weight) + "<small>kg</small>") +
        tile(ico(ICON.fatigue), "疲れ", esc(v.fatigue), meter) +
        tile(ico(ICON.cond(v.condN)), "調子", esc(v.cond)) +
        tile(ico(ICON.funds), "資金", esc(v.funds)) +
        (v.tier ? tile(tierDots(v.tier), "自国の強さ", esc(v.country.replace(/^自国は/, ""))) : "") +
        "</div>";
    }
    // light: 大事な札だけ(次の大会・自国の実績と、よい・気をつける・よくない札)。年齢の物差し・出場国の数・毎回ある・お金がかかる(中)は出さない
    function factsHtml(f, note, light) {
      const out = [];
      const chip = (icon, text, cls) => (light && !cls && !/^次の大会|^自国/.test(text) ? "" : '<span class="md-fact' + (cls ? " " + cls : "") + '">' + icon + esc(text) + "</span>");
      if (f.next) out.push(chip(ico('<rect x="2" y="3.5" width="12" height="10.5"/><path d="M2 7h12M5 1.5v3.5M11 1.5v3.5"/>'), "次の大会 " + f.next + "年"));
      if (f.absent) out.push(chip(ico(ICON.absent), "その大会は自国が不参加", "md-fact-bad"));
      if (f.age) {
        // 10〜45歳の物差しに、選手寿命の目安(帯)と平均年齢(点)を置く
        const x = v => Math.max(0, Math.min(80, (v - 10) / 35 * 80)).toFixed(1);
        const bar = '<svg class="md-agebar" viewBox="0 0 80 12" aria-hidden="true"><path d="M0 6h80" class="md-agebar-axis"/>' +
          '<rect x="' + x(f.age.p10) + '" y="3" width="' + (x(f.age.p90) - x(f.age.p10)).toFixed(1) + '" height="6"/>' +
          '<circle cx="' + x(f.age.mean) + '" cy="6" r="3.2"/></svg>';
        out.push(chip(bar, "平均" + f.age.mean + "歳(" + f.age.p10 + "〜" + f.age.p90 + ")"));
      }
      // 自国の強さは「その時点までの実績」。答えではなく手がかり(2026-12-10 サトシさん)
      if (f.unknown) out.push(chip(tierDots("D"), "自国の実績はまだない"));
      else if (f.tier) out.push(chip(tierDots(f.tier), "自国の最近の実績"));
      if (f.trend === 1) out.push(chip(ico('<path d="M2 12l4.5-4.5 3 3L14 4M10 4h4v4"/>'), "自国が伸びている", "md-fact-good"));
      else if (f.trend === -1) out.push(chip(ico('<path d="M2 4l4.5 4.5 3-3L14 12M10 12h4V8"/>'), "自国が落ちている", "md-fact-warn"));
      if (f.field) out.push(chip(ico('<circle cx="8" cy="8" r="6.5"/><path d="M1.5 8h13M8 1.5c-2.5 3-2.5 10 0 13M8 1.5c2.5 3 2.5 10 0 13"/>'), "前の大会 " + f.field + "の国と地域"));
      // 大会での見通しと、お金のかかり方(2026-12-10)
      const ol = f.outlook;
      if (ol && ol.join) out.push(chip(ico('<path d="M8 2v12M2 8h12"/>'), ol.join + "年から大会に加わる", "md-fact-good"));
      if (ol && ol.end) out.push(chip(ico('<path d="M3 8h10"/>'), ol.end + "年を最後に外れる", "md-fact-bad"));
      if (ol && ol.gaps.length) out.push(chip(ico('<path d="M2 8h4M10 8h4"/>'), ol.gaps.join("・") + "年は行われない", "md-fact-warn"));
      if (ol && !ol.join && !ol.end && !ol.gaps.length) out.push(chip(ico('<path d="M2 8h12"/>'), "現役のあいだ毎回ある"));
      if (f.cost === "high") out.push(chip(ico(ICON.funds), "お金が多くかかる", "md-fact-warn"));
      else if (f.cost === "mid") out.push(chip(ico(ICON.funds), "お金がかかる"));
      if (f.start === "early") out.push(chip(ico('<path d="M8 15V7"/><path d="M8 9C8 6 5.5 4.5 2.5 4.5 2.5 7.5 5 9 8 9zM8 8c0-3 2.5-4.5 5.5-4.5 0 3-2.5 4.5-5.5 4.5z"/>'), "早く始めるほど有利", "md-fact-good"));
      if (f.start === "late") out.push(chip(ico('<path d="M4 1.5h8M4 14.5h8M5 1.5c0 4 6 4 6 6.5s-6 2.5-6 6.5M11 1.5c0 4-6 4-6 6.5s6 2.5 6 6.5"/>'), "始めるには少し遅い", "md-fact-warn"));
      const sex = (male, text) => chip(ico(male ? '<circle cx="6.5" cy="9.5" r="4"/><path d="M9.5 6.5l4-4M10 2.5h3.5V6"/>' : '<circle cx="8" cy="6" r="4"/><path d="M8 10v5M5.5 12.5h5"/>'), text, "md-fact-warn");
      if (f.women === "never") out.push(sex(false, "女子種目は未実施"));
      else if (f.women) out.push(sex(false, "女子種目は" + f.women + "年から"));
      if (f.noMen) out.push(sex(true, "男子種目はまだない"));
      return '<span class="md-facts">' + out.join("") + '</span><span class="md-sr">' + esc(note) + "</span>";
    }

    // ---- 順番に見せる ----
    function play(steps, finish) {
      let i = 0;
      const done = () => { skip = null; timer = null; finish(); };
      if (instant) { steps.forEach(f => f.run()); done(); return; }
      skip = () => { clearTimeout(timer); while (i < steps.length) steps[i++].run(); done(); };
      const next = () => { if (i >= steps.length) return done(); const st = steps[i++]; st.run(); timer = setTimeout(next, st.wait / SPEED[speedI]); };
      next();
    }
    // 子どもの大会の行: 大会名 → 決勝(予選)…… → 結果 → (3位以内なら)賞状と次の大会
    function kidLines(k) {
      const end = ["優勝", "準優勝", "3位", "入賞", "予選で敗退"][k.place - 1];
      const out = [MD.text.KID_TIER[k.tier] + "(" + k.age + "歳)", k.place <= 4 ? "決勝……" : "予選……", end];
      if (k.place <= 3) out.push("賞状をもらった。" + (k.up ? "次の年は" + MD.text.KID_TIER[k.tier + 1] + "に出られる。" : ""));
      return out;
    }
    function stageLines(s) {
      const g = s.gamesResult, kind = MD.life.kindJa(s.a.kindKey);
      return g.results.flatMap((r, i) => {
        const ja = MD.names.eventName(r.eventId);
        const name = kind + (ja ? " " + ja : (g.results.length > 1 ? " 第" + (i + 1) + "種目" : "") + (r.team ? "(団体)" : ""));
        // 決勝まで進んだときは「決勝……」を通ってから結果を出す(2026-12-09 サトシさんの指摘)。
        // 進み方は競技の形式で変える(2026-12-09 サトシさん「フィギュアは予選・準決勝・決勝で進まない」)
        const end = r.color ? COLOR[r.color] : "メダルに届かず";
        const f = STAGE_FORMAT[formatOf(s.a.kindKey)] || STAGE_FORMAT.heats;
        // 勝ち上がり・リーグで、決勝圏まで進んでメダルが無いのは「3位決定戦で敗れる」(ボクシングは準決勝で負ければ銅なので、準々決勝で敗退)
        const fmt = formatOf(s.a.kindKey);
        const noMedalTop = r.finalist && !r.color && f.bronze;
        const lines = r.color === "b" && f.bronze ? f.bronze : noMedalTop ? (fmt === "boxing" ? f.lose : f.bronze) : r.finalist || r.color ? f.win : f.lose;
        const showEnd = (r.finalist || r.color) && !(noMedalTop && fmt === "boxing");
        return [name + ":" + lines[0]].concat(lines.slice(1), showEnd ? [end] : []);
      });
    }

    app.click = function (id) {
      if (app.busy) return;
      app.busy = true; app.clicks++;
      root.querySelectorAll("button[data-id]").forEach(b => { b.disabled = true; });
      const finish = () => { render(); app.busy = app.busyHold; };
      if (id === "ui:again" || id === "ui:daily") { daily = id === "ui:daily" ? MD.life.dailyKey() : null; lifeNo++; newLife(); app.busy = app.busyHold; return; }
      const s = app.state, before = s.timeline.length;
      const snap = snapshot(s.a), aBefore = s.a, prevNode = s.node; app.delta = null;
      const prevGames = s.gamesResult, prevN = prevGames ? prevGames.results.length : 0, prevKid = s.kidStage;
      if (s.node === "birth" && id === "live") nameFixed = true;
      MD.life.choose(s, id);
      if (s.node === "birth") { makeName(); finish(); return; }   // 引き直し
      // 誕生の「この人生を生きる」・大会の年の一呼吸は選択ではないので、変化の札を出さない(2026-12-09 サトシさんの指摘)
      if (s.a === aBefore && prevNode !== "birth" && prevNode !== "eve") app.delta = deltaOf(snap, snapshot(s.a));
      if (s.done) stampLife(s);
      if (s.done) app.lives.push({ name: app.name ? app.name.full : "", country: MD.names.countryName(s.a.countryKey, s.a.year), medals: s.a.medals.length,
        list: s.a.medals.map(m => ({ color: m.color, kind: MD.life.kindJa(m.kindKey), year: m.year })),
        kind: s.a.kindKey ? MD.life.kindJa(s.a.kindKey) : "", birth: s.a.birth });
      // 選ぶたびに画面をいちばん上へ(2026-12-09 サトシさんの依頼)。3段のときは右の段も上へ
      if (!instant && typeof window.scrollTo === "function") window.scrollTo(0, 0);
      $(".md-side").scrollTop = 0;
      const steps = [];
      // 前の年の行は消さずに「old」にする(3段のとき左の段に一生の年表として残す。狭い画面では隠す)
      const flow = $(".flow"); flow.querySelectorAll("li:not(.old)").forEach(li => li.classList.add("old"));
      const oldStages = $(".md-stages").querySelectorAll(".md-stage:not(.old)");
      oldStages.forEach(p => { p.classList.add("old"); const li = document.createElement("li"); li.className = "old md-stage-old"; li.innerHTML = p.innerHTML; flow.appendChild(li); });
      $(".md-stages").innerHTML = "";
      if (s.timeline.length > before) {
        $(".md-screen").innerHTML = ""; $(".md-choices").innerHTML = "";
        for (let j = before; j < s.timeline.length; j++) {
          const e = s.timeline[j], prev = s.timeline[j - 1] || null;
          steps.push({ wait: TICK, run: () => {
            const li = document.createElement("li");
            li.innerHTML = '<span class="md-yr">' + e.year + "年(" + e.age + "歳)</span>" + esc(MD.text.yearLine(e, prev, s, ctx()));
            flow.appendChild(li);
            const lg = $(".md-log"); lg.scrollTop = lg.scrollHeight;   // 3段のとき、年の流れの段は新しい年を見せる
            $(".md-date").innerHTML = dateHtml(e.year, e.age);
            const da = $(".md-dash-age"); if (da) da.textContent = e.age + "歳";
            const na = $(".md-now-age"); if (na) na.textContent = e.age + "歳";
            const ny = $(".md-now-year"); if (ny) ny.textContent = e.year + "年";
            const nm = $(".md-map-now"); if (nm) nm.setAttribute("transform", "translate(" + mapX(e.age).toFixed(1) + ",0)");
          } });
        }
      }
      // 子どもの大会(2026-12-12): 年の流れのあとに、世界大会と同じように「決勝……」でためて結果を出す
      const k = s.kidStage;
      if (k && k !== prevKid) {
        const box = $(".md-stages"), lines = kidLines(k);
        lines.forEach((t, i) => {
          const wait = i > 0 && /……$/.test(lines[i - 1]) ? STAGE * 3 : STAGE;
          steps.push({ wait, run: () => {
            const p = document.createElement("p");
            p.className = "md-stage md-stage-kid" + (/……$/.test(t) ? " md-stage-wait" : "") + (i === 2 ? " md-stage-end" : "");
            p.innerHTML = "<span>" + esc(t) + "</span>"; box.appendChild(p);
            const lg = $(".md-log"); lg.scrollTop = lg.scrollHeight;
          } });
        });
      }
      const g = s.gamesResult;
      if (g && g.results.length && (g !== prevGames || g.results.length !== prevN)) {
        const box = $(".md-stages");
        // 大会の山場(2026-12-09 サトシさんOK): 「決勝……」「3位決定戦……」で長めにためて、結果は大きく出す。メダルは印つき
        const lines = stageLines(s), ends = new Set(g.results.map(r => r.color ? COLOR[r.color] : "メダルに届かず"));
        lines.forEach((t, i) => {
          const suspense = /……$/.test(t), prevSus = i > 0 && /……$/.test(lines[i - 1]);
          const isEnd = prevSus && ends.has(t), color = isEnd ? (Object.keys(COLOR).find(k => COLOR[k] === t) || "") : "";
          steps.push({ wait: prevSus ? STAGE * 3 : STAGE, run: () => {
            const p = document.createElement("p");
            p.className = "md-stage" + (suspense ? " md-stage-wait" : "") + (isEnd ? " md-stage-end" + (color ? " md-stage-medal" : "") : "");
            p.innerHTML = (color ? medalSvg(color) : "") + "<span>" + esc(t) + "</span>"; box.appendChild(p);
            const lg = $(".md-log"); lg.scrollTop = lg.scrollHeight;
          } });
        });
      }
      play(steps, finish);
    };

    newLife();
    return app;
  }

  MD.app = { mount, sceneOf, photoOf, formatOf, STAGE_FORMAT, PREVIEW };
})(window.MD);
