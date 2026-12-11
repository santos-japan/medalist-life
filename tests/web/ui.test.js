// 画面側の部品(src/ui)のテスト
(function () {
  const pool = { pools: { "modern:F": { first: ["Aoi", "Rin"], last: ["Ito", "Mori"] } }, exclude: ["Aoi Ito"] };
  test("名前: 実在のフルネームは出さない", () => {
    const r = MD.makeRng(1);
    for (let i = 0; i < 30; i++) ok(MD.names.make(r, pool, "F", 1990, new Set()).full !== "Aoi Ito");
  });
  test("名前: 同じページで同じ名前は二度出さない", () => {
    const r = MD.makeRng(2), used = new Set(), seen = new Set();
    for (let i = 0; i < 3; i++) { const n = MD.names.make(r, pool, "F", 1990, used).full; ok(!seen.has(n), n); seen.add(n); }
  });
  test("名前: プールが無い国でも名前が付く", () => {
    const n = MD.names.make(MD.makeRng(3), null, "M", 1900, new Set());
    ok(n.first && n.last && n.fallback);
    const m = MD.names.make(MD.makeRng(3), pool, "M", 1990, new Set());   // 性別のプールが無い
    ok(m.first && m.fallback);
  });
  test("名前: 時代の区切り", () => {
    eq(MD.names.eraOf(1947), "prewar"); eq(MD.names.eraOf(1948), "postwar");
    eq(MD.names.eraOf(1972), "coldwar"); eq(MD.names.eraOf(1996), "modern");
  });
  test("国名は時代で変わる", () => {
    eq(MD.names.countryName("russia", 1980), "ソ連"); eq(MD.names.countryName("russia", 2000), "ロシア");
    eq(MD.names.countryName("japan", 1900), "日本"); eq(MD.names.countryName("zimbabwe", 1960), "ローデシア");
    eq(MD.names.countryName("nowhere", 1960), "nowhere");
  });
})();

// 状態の表示
(function () {
  function athleteState(lvSelf) {
    const s = MD.life.start(MD.makeRng(5)); s.a.age = 20; s.a.sportKey = "Swimming"; s.a.kindKey = "Swimming";
    s.a.tags["自己管理"] = lvSelf; s.a.fatigue = 42; return s;
  }
  test("状態: 自己管理が低いと疲れは概数", () => {
    for (let i = 0; i < 20; i++) {
      const v = MD.status.view(athleteState(1), MD.makeRng(i));
      ok(/^およそ \d+$/.test(v.fatigue), v.fatigue);
      const n = +v.fatigue.split(" ")[1];
      ok(n % 5 === 0 && Math.abs(n - 42) <= 5, v.fatigue);
    }
  });
  test("状態: 概数のずれ方はばらつく", () => {
    const seen = new Set();
    for (let i = 0; i < 30; i++) seen.add(MD.status.view(athleteState(1), MD.makeRng(i)).fatigue);
    eq(seen.size, 2, [...seen].join("、"));   // 42 なら 40 か 45
  });
  test("状態: 自己管理が高いと正確", () => eq(MD.status.view(athleteState(3), MD.makeRng(1)).fatigue, "42"));
  test("状態: 16能力が出て、上限は出ない", () => {
    const v = MD.status.view(athleteState(3), MD.makeRng(1));
    eq(v.params.length, 16);
    ok(v.params.every(p => "SABCDE".includes(p.rank) && p.rank.length === 1 && Number.isInteger(p.value)));
    ok(v.params.every(p => !("C" in p) && !("r" in p)));
  });
  test("状態: 競技を選ぶ前はランクなし", () => {
    const s = MD.life.start(MD.makeRng(5));
    ok(MD.status.view(s, MD.makeRng(1)).params.every(p => p.rank === null));
  });
  test("状態: 体格と調子の言葉", () => {
    const s = athleteState(3); s.a.cond = 2;
    const v = MD.status.view(s, MD.makeRng(1));
    ok(/^身長 \d+\.\dcm・体重 \d+kg$/.test(v.body), v.body);
    eq(v.cond, "とても良い");
  });
  test("状態: スキルは Lv 0.5 以上だけ、高い順、Lv は 1〜5 の整数", () => {
    const s = athleteState(3); s.a.tags = { "自己管理": 4.6, "水感覚": 1.26, "雪氷感覚": 0.5, "勝負勘": 0.2 };
    const v = MD.status.view(s, MD.makeRng(1));
    eq(v.tags.length, 3); eq(v.tags[0].name, "自己管理");
    eq(v.tags.map(t => t.lv).join(","), "5,1,1");
  });
})();

// 節目の文章と記事
(function () {
  const NAME = { first: "Aoi", last: "Ito", full: "Aoi Ito" };
  function lives(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const s = MD.life.start(MD.makeRng(300 + i)), ctx = { name: NAME, rng: MD.makeRng(i) };
      let k = 0;
      while (!s.done && k++ < 200) {
        out.push(MD.text.screen(s, ctx));
        const before = s.timeline.length;
        const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
        MD.life.choose(s, cs[(i + k) % cs.length].id);
        for (let j = before; j < s.timeline.length; j++) out.push({ label: "年", title: MD.text.yearLine(s.timeline[j], s.timeline[j - 1] || null, s, ctx), body: ["-"] });
      }
      out.push(MD.text.screen(s, ctx));
      if (s.a.died) out.push(MD.text.obituary(s, ctx));
    }
    return out;
  }
  let cache = null;
  const allTexts = () => cache || (cache = lives(60));
  test("文章: 全部の節目に文がある", () => {
    for (const t of allTexts()) { ok(t.label && t.title, JSON.stringify(t)); ok(t.body.length >= 1 && t.body.length <= 6, t.label + " " + t.body.length); }
  });
  test("文章: 禁止の言葉・感嘆符・undefined・NaN が無い", () => {
    for (const t of allTexts()) {
      const all = [t.label, t.title, ...t.body].join("");
      ok(!/オリンピ|Olympic|undefined|NaN|null/.test(all), all);
      if (t.article) ok(!/[!！]/.test(t.title), t.title);
    }
  });
  test("文章: 出来事33種すべてに専用の文がある", () => {
    MD.events.list.forEach(e => ok(typeof MD.text.EVENTS[e.key] === "function", e.key));
    const seen = {};
    for (let i = 0; i < 1500 && Object.keys(seen).length < MD.events.list.length; i++) {
      const s = MD.life.start(MD.makeRng(20000 + i)), prng = MD.makeRng(i), ctx = { name: NAME, rng: MD.makeRng(i) };
      let k = 0;
      while (!s.done && k++ < 400) {
        if (s.node === "event" && s.evKey !== "chronicle" && !seen[s.evKey]) seen[s.evKey] = MD.text.screen(s, ctx);   // 時代の報せ(chronicle)は別のテストで見る
        const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
        MD.life.choose(s, i % 2 ? MD.policies.good(cs, s, prng) : prng.pick(cs).id);
      }
    }
    eq(MD.events.list.map(e => e.key).filter(k => !seen[k]).join("・"), "");
    for (const [k, t] of Object.entries(seen)) {
      const all = [t.label, t.title, ...t.body].join("");
      ok(t.title && t.body.length >= 1 && t.body.length <= 6, k);
      ok(!/オリンピ|Olympic|undefined|NaN|null|[!！]/.test(all), k + " " + all);
    }
    ok(seen.star.article && seen.regime.article && seen.scandal.article && seen.career.article, "記事風の4種");
  });
  test("文章: 資格停止の大会の記事がある", () => {
    const s = MD.life.start(MD.makeRng(5));
    Object.assign(s.a, { age: 22, sportKey: "Boxing", kindKey: "Boxing" });
    s.node = "decide"; s.nextGames = null;
    s.gamesResult = { year: s.a.birth + 22, gate: "banned", results: [] };
    const t = MD.text.screen(s, { name: NAME, rng: MD.makeRng(1) });
    ok(/資格停止/.test(t.title), t.title);
  });
  test("文章: 親の出来事に競技名が入る", () => {
    for (let i = 0; i < 200; i++) {
      const s = MD.life.start(MD.makeRng(6000 + i)); MD.life.choose(s, "live");
      if (s.node !== "parent") continue;
      const t = MD.text.screen(s, { name: NAME, rng: MD.makeRng(1) });
      ok(t.title.includes(MD.life.kindJa(s.parentKind.kindKey)), t.title);
      return;
    }
    ok(false, "親の出来事が出なかった");
  });
  test("文章: 1年の文に国名の変わり目が出る", () => {
    const s = { a: { countryKey: "russia", sportKey: null, age: 5, birth: 1917 } };
    const line = MD.text.yearLine({ year: 1922, age: 5, h: 110, notes: [] }, { year: 1921, age: 4, h: 104, notes: [] }, s, { name: NAME, rng: MD.makeRng(1) });
    ok(line.includes("ソ連"), line);
  });
  test("文章: 大会データの先が無いときの引退文", () => {
    for (let i = 0; i < 30; i++) {
      const s = MD.life.start(MD.makeRng(3 + i), { birth: 2004 });
      let k = 0;
      while (!s.done && s.node !== "retired" && k++ < 200) MD.life.choose(s, MD.life.choices(s).find(c => !c.disabled).id);
      if (s.node === "retired" && s.a.retireReason) {
        ok(MD.text.screen(s, { name: NAME, rng: MD.makeRng(1) }).body.join("").includes("まだ"), "理由の文");
        return;
      }
    }
  });
})();

// 画面の組み立て
(function () {
  function mount(seed) {
    const root = document.createElement("div"); root.style.width = "360px"; document.body.appendChild(root);
    return { root, app: MD.app.mount(root, { seed, instant: true, base: "../../" }) };
  }
  // 最初の人生だけの案内(2026-12-09)
  test("画面: 最初の人生だけ、場面ごとに1回「はじめての人へ」が出る", () => {
    const { root, app } = mount(4242); let shown = 0, k = 0;
    ok(/はじめての人へ/.test(root.querySelector(".md-screen").textContent), "誕生で出ない");
    while (!app.state.done && k++ < 300) {
      if (root.querySelector(".md-guide")) shown++;
      const bs = [...root.querySelectorAll("button[data-id]:not(:disabled)")]; app.click(bs[0].dataset.id); }
    ok(shown >= 3 && shown <= 7, "出た回数 " + shown);
    app.click("ui:again"); ok(!root.querySelector(".md-guide"), "2人目でも出た"); root.remove(); });
  function playUI(seed, pick) {
    const { root, app } = mount(seed); let k = 0;
    while (!app.state.done && k++ < 300) {
      const bs = [...root.querySelectorAll("button[data-id]:not(:disabled)")];
      app.click(pick(bs, k).dataset.id);
    }
    return { app, root };
  }
  test("画面: 30人生が最後まで遊べる", () => {
    for (let i = 0; i < 30; i++) {
      const { app, root } = playUI(i, (bs, k) => bs[k % bs.length]);
      ok(app.state.done, "seed " + i); ok(root.textContent.includes("もう一度"), "もう一度 " + i); root.remove();
    }
  });
  test("競技を選ぶ画面: 開いて見せる競技は3つまで。残りは「ほかの候補を見る」に畳み、そこからも選べる", () => {
    let seen = 0;
    for (let i = 0; i < 5; i++) {
      const { root, app } = mount(4242 + i); let k = 0;
      while (app.state.node !== "sport" && !app.state.done && k++ < 100) app.click([...root.querySelectorAll("button[data-id]:not(:disabled)")][0].dataset.id);
      if (app.state.node !== "sport") { root.remove(); continue; }
      const open = [...root.querySelectorAll('.md-choices > button[data-id^="sport:"]')].filter(b => b.dataset.id !== "sport:more");
      const folded = root.querySelectorAll('.md-more button[data-id^="sport:"]');
      ok(open.length <= 3, "開いている競技 " + open.length);
      if (folded.length) { seen++; ok(!root.querySelector(".md-more").open, "最初から開いている"); app.click(folded[0].dataset.id); ok(app.state.a.sportKey, "畳んだ競技を選べない"); }
      root.remove();
    }
    ok(seen > 0, "畳んだ候補が一度も出なかった");
  });
  test("スタンプ帳: 一生が終わるとスタンプが押され、次の人生にも残る。最初の一生は年代と国が必ず新しい", () => {
    const { root, app } = mount(321); let k = 0;
    const toEnd = () => { while (!app.state.done && k++ < 600) app.click([...root.querySelectorAll("button[data-id]:not(:disabled)")][0].dataset.id); };
    toEnd();
    const box = root.querySelector(".md-stamps");
    ok(box, "スタンプ帳が無い"); ok(/新しいスタンプ:\d{4}年代/.test(box.textContent), box.textContent.slice(0, 80));
    ok(/国:/.test(box.textContent), "国のスタンプ"); ok(box.querySelectorAll(".md-stamp.new").length >= 1, "朱のスタンプ");
    eq(box.querySelectorAll(".md-stamp").length, 27);
    const n1 = app.stamps.era.size + app.stamps.country.size;
    app.click("ui:again"); toEnd();
    ok(app.stamps.era.size + app.stamps.country.size >= n1, "前の人生のスタンプが消えた");
    ok(!/undefined|NaN/.test(root.querySelector(".md-stamps").textContent), "undefined");
    root.remove();
  });
  test("画面: 禁止の言葉・undefined・NaN が出ない", () => {
    for (let i = 0; i < 10; i++) {
      const { root } = playUI(100 + i, bs => bs[0]);
      ok(!/オリンピ|Olympic|undefined|NaN/.test(root.textContent), root.textContent.slice(0, 80)); root.remove();
    }
  });
  test("画面: 2回押しても1回分しか進まない", () => {
    const { root, app } = mount(7);
    const b = root.querySelector('button[data-id="live"]');
    app.busyHold = true;             // 描き直しの前の、押せない時間を作る
    b.click(); b.click();
    eq(app.clicks, 1); root.remove();
  });
  test("画面: ボタンを押すと、年は1年ずつ流れる(押したクリックで早送りしない)", () => {
    const root = document.createElement("div"); root.style.width = "360px"; document.body.appendChild(root);
    const app = MD.app.mount(root, { seed: 12, instant: false, tick: 50, base: "../../" });
    const before = app.state.timeline.length;
    root.querySelector('button[data-id="live"]').click();
    ok(app.state.timeline.length - before > 1, "進んだ年 " + (app.state.timeline.length - before));
    eq(root.querySelectorAll(".flow li").length, 1, "押した直後に出ている年");
    root.querySelector(".md-main").click();   // 画面を押すと早送り
    eq(root.querySelectorAll(".flow li").length, app.state.timeline.length - before, "早送りのあと");
    ok(!app.busy); root.remove();
  });
  test("画面: 選んだあと、進んだ年の数だけ1年の文が並ぶ", () => {
    const { root, app } = mount(12);
    const before = app.state.timeline.length;
    app.click("live");
    eq(root.querySelectorAll(".flow li").length, app.state.timeline.length - before);
    ok(root.querySelector(".flow li").textContent.includes("歳")); root.remove();
  });
  test("画面: 競技前に亡くなっても結果画面が出る", () => {
    for (let i = 0; i < 600; i++) {
      const { app, root } = playUI(2000 + i, bs => bs[0]);
      if (app.state.a.died && !app.state.a.sportKey) { ok(root.textContent.includes("競技なし")); ok(root.textContent.includes("訃報")); root.remove(); return; }
      root.remove();
    }
    ok(false, "競技前に亡くなる人生が見つからなかった");
  });
  test("画面: 幅360pxで文字がはみ出さない", () => {
    for (let i = 0; i < 10; i++) {
      const { root, app } = mount(500 + i); let k = 0;
      while (!app.state.done && k++ < 300) {
        root.querySelectorAll("details").forEach(d => { d.open = true; });
        for (const el of root.querySelectorAll("*")) ok(el.scrollWidth <= el.clientWidth + 1 || el.clientWidth === 0 || getComputedStyle(el).overflowX !== "visible", (el.className || el.tagName) + " " + el.textContent.slice(0, 30));
        const bs = [...root.querySelectorAll("button[data-id]:not(:disabled)")];
        app.click(bs[bs.length - 1].dataset.id);
      }
      root.remove();
    }
  });
})();

test("状態: 上限まで伸びた能力は「限界」と出す(2026-12-09 OK)", () => {
  const s = MD.life.start(MD.makeRng(5)); s.a.params[0].r = 0.995; s.a.params[1].r = 0.5;
  const v = MD.status.view(s, MD.makeRng(1));
  eq(v.params[0].shown, "限界"); eq(v.params[1].shown, String(v.params[1].value));
});

// オープニングと遊び方
(function () {
  const mk = () => { const root = document.createElement("div"); document.body.appendChild(root); return { root, app: MD.app.mount(root, { seed: 1, instant: true, opening: true }) }; };
  // 属性だけでなく、実際に見えているか(見た目の設定で上書きされていないか)で確かめる
  const shown = (root, sel) => getComputedStyle(root.querySelector(sel)).display !== "none";
  test("オープニング: 最初はオープニングだけが出る", () => {
    const { root } = mk();
    ok(shown(root, ".md-open"), "オープニング"); ok(!shown(root, ".md-main"), "ゲーム"); ok(!shown(root, ".md-head"), "上の帯");
    ok(/運命の星/.test(root.querySelector(".md-open").textContent), "前置きの文");
    ok(!/オリンピ|Olympic/.test(root.textContent), "禁止の言葉"); root.remove();
  });
  test("今日の一生: 同じ日なら、2回開いても同じ生まれと名前。引き直しは出ない", () => {
    const one = () => { const { root, app } = mk(); root.querySelector(".md-open-daily").click(); const r = { a: JSON.stringify(app.state.a), name: app.name && app.name.full, ids: MD.life.choices(app.state).map(c => c.id).join(","), text: root.textContent, daily: app.state.opts.daily }; root.remove(); return r; };
    const x = one(), y = one();
    ok(x.daily, "今日の一生になっていない"); eq(x.a, y.a); eq(x.name, y.name); eq(x.ids, "live");
    ok(/今日の一生です/.test(x.text), "誕生の文"); ok(!/引き直す/.test(x.text), "引き直しの案内が残っている");
  });
  test("今日の一生: 日付は日本時間で切り替わり、日付ごとに種が変わる", () => {
    eq(MD.life.dailyKey(Date.UTC(2026, 11, 10, 15, 0)), "2026-12-11");
    eq(MD.life.dailyKey(Date.UTC(2026, 11, 10, 14, 59)), "2026-12-10");
    eq(MD.life.dailySeed("2026-12-11"), MD.life.dailySeed("2026-12-11"));
    ok(MD.life.dailySeed("2026-12-11") !== MD.life.dailySeed("2026-12-12"), "日付で種が変わらない");
    const { s } = MD.sim.playOne(2100, "good");
    s.opts = { daily: true, dailyKey: "2026-12-11" };
    ok(/^今日の一生 12月11日。/.test(MD.share.text(s, { name: { first: "太郎", last: "山田", full: "山田太郎" }, rng: MD.makeRng(1) })), "シェアの文に日付");
  });
  test("オープニング: 「はじめる」でゲームが出る", () => {
    const { root } = mk();
    root.querySelector(".md-open-start").click();
    ok(!shown(root, ".md-open") && shown(root, ".md-main") && shown(root, ".md-head"), "切り替わり"); root.remove();
  });
  test("オープニング: 遊び方を見てから「はじめる」でゲームが出る", () => {
    const { root } = mk();
    root.querySelector(".md-open-help").click();
    ok(shown(root, ".md-help") && !shown(root, ".md-open"), "遊び方");
    eq(root.querySelector(".md-help-close").textContent, "はじめる");
    root.querySelector(".md-help-close").click();
    ok(shown(root, ".md-main") && !shown(root, ".md-help"), "ゲーム");
    root.querySelector(".md-help-btn").click(); eq(root.querySelector(".md-help-close").textContent, "ゲームに戻る"); root.remove();
  });
  test("オープニング: 指定しなければ出ない(テストや確かめ用)", () => {
    const root = document.createElement("div"); document.body.appendChild(root);
    MD.app.mount(root, { seed: 1, instant: true });
    ok(!shown(root, ".md-open") && shown(root, ".md-main"), "すぐゲーム"); root.remove();
  });
})();

test("状態の欄: スキルは能力の表より上に出る", () => {
  const root = document.createElement("div"); document.body.appendChild(root);
  const app = MD.app.mount(root, { seed: 3, instant: true });
  app.state.a.tags = { "自己管理": 2 }; app.click("live");
  const body = root.querySelector(".md-status-body"), tags = body.querySelector(".md-tags"), table = body.querySelector(".md-params");
  ok(tags && table, "両方ある");
  ok(tags.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING, "スキルが先"); root.remove();
});

test("遊び方: 見出しで分かれ、最後はシェアの話", () => {
  const root = document.createElement("div"); document.body.appendChild(root);
  MD.app.mount(root, { seed: 3, instant: true });
  const hs = [...root.querySelectorAll(".md-help-h")].map(h => h.textContent);
  ok(hs.length >= 4, hs.join("・")); eq(hs[hs.length - 1], "一生が終わったら");
  const lis = root.querySelectorAll(".md-help li");
  ok(/SNSでシェア/.test(lis[lis.length - 1].textContent), lis[lis.length - 1].textContent); root.remove();
});
test("紙面: 誕生の画面に、時代に合った画風の画像と日付の欄が出る", () => {
  const root = document.createElement("div"); document.body.appendChild(root);
  const app = MD.app.mount(root, { seed: 5, instant: true, base: "../../" });
  const y = app.state.a.year, era = y <= 1968 ? "e1" : y <= 1999 ? "e2" : "e3";
  const img = root.querySelector(".md-screen img.md-photo");
  ok(img && img.getAttribute("src").endsWith("images/scenes/birth-" + era + ".webp"), img && img.getAttribute("src"));
  ok(img.alt.length > 0);
  ok(/^[〇一二三四五六七八九]{4}年$/.test(root.querySelector(".md-date span").textContent), root.querySelector(".md-date").textContent);
  eq(root.querySelector(".md-no").textContent, "1");
  root.remove();
});
test("紙面: 同じ場面が続くときは画像を出さず、場面が変わると出す", () => {
  const root = document.createElement("div"); document.body.appendChild(root);
  const app = MD.app.mount(root, { seed: 8, instant: true, base: "../../" });
  let seen = 0, k = 0, prevScene = null, trainRun = 0;
  while (!app.state.done && k++ < 300) {
    const node = app.state.node, img = root.querySelector(".md-screen img.md-photo");
    if (node === "train") { trainRun++; if (trainRun >= 2) ok(!img, "練習が続く2回目に画像 " + k); }
    else trainRun = 0;
    if (img) seen++;
    const bs = [...root.querySelectorAll("button[data-id]:not(:disabled)")].filter(b => b.dataset.id !== "back");
    app.click(bs[0].dataset.id);
  }
  ok(seen >= 3, "画像が出た画面 " + seen);
  ok(root.querySelector(".md-screen img.md-photo"), "一生の終わりに画像");
  root.remove();
});
test("紙面: 画像のファイルが全部ある", () => {
  for (const f of ["opening", ...["birth", "child", "train", "games", "podium", "retire"].flatMap(s => ["e1", "e2", "e3"].map(e => s + "-" + e))]) {
    const x = new XMLHttpRequest(); x.open("HEAD", "../../images/scenes/" + f + ".webp", false); x.send(); eq(x.status, 200, f);
  }
});
test("大会の途中経過: メダルなら「決勝」(団体の銅は3位決定戦)を通ってから色が出る", () => {
  for (let seed = 1; seed < 80; seed++) {
    const root = document.createElement("div"); document.body.appendChild(root);
    const app = MD.app.mount(root, { seed, instant: true, base: "../../" }), prng = MD.makeRng(seed); let k = 0;
    while (!app.state.done && k++ < 400) {
      const cs = MD.life.choices(app.state).filter(c => !c.disabled && c.id !== "back");
      app.click(MD.policies.good(cs, app.state, prng));
      const lines = [...root.querySelectorAll(".md-stage")].map(p => p.textContent);
      const i = lines.findIndex(t => /メダル$/.test(t) && !/届かず/.test(t));
      if (i > 0) { ok(["決勝……", "3位決定戦……"].includes(lines[i - 1]), lines.join(" / ")); root.remove(); return; }
    }
    root.remove();
  }
  ok(false, "メダルの大会に着かなかった");
});
test("競技の一覧: おすすめの印が画面に出る", () => {
  for (let seed = 1; seed < 40; seed++) {
    const root = document.createElement("div"); document.body.appendChild(root);
    const app = MD.app.mount(root, { seed, instant: true, base: "../../" }); let k = 0;
    while (app.state.node !== "sport" && !app.state.done && k++ < 80) {
      const bs = [...root.querySelectorAll("button[data-id]:not(:disabled)")].filter(b => !["early", "lower:start", "back"].includes(b.dataset.id) && !b.dataset.id.startsWith("parent:yes"));
      app.click(bs[0].dataset.id);
    }
    if (app.state.node === "sport") { eq(root.querySelectorAll(".md-choice .md-rec").length, 2); root.remove(); return; }
    root.remove();
  }
  ok(false, "競技の一覧に着かなかった");
});

test("紙面その3: 年表の帯、能力の横棒、号外とメダルの印", () => {
  for (let seed = 1; seed < 80; seed++) {
    const root = document.createElement("div"); document.body.appendChild(root);
    const app = MD.app.mount(root, { seed, instant: true, base: "../../" }), prng = MD.makeRng(seed); let k = 0;
    eq(root.querySelectorAll(".md-params .md-bar").length, MD.PARAMS.length);
    while (!app.state.done && k++ < 400) {
      const cs = MD.life.choices(app.state).filter(c => !c.disabled && c.id !== "back");
      app.click(MD.policies.good(cs, app.state, prng));
      if (app.state.node === "decide" && app.state.gamesResult.results.some(r => r.color)) {
        ok(root.querySelector(".md-extra"), "号外の帯"); ok(root.querySelector(".md-medal svg"), "メダルの印");
        const dots = root.querySelectorAll(".md-band .md-dot");
        ok(dots.length >= 2, "年表の点 " + dots.length); ok(root.querySelector(".md-band .md-dot.g, .md-band .md-dot.s, .md-band .md-dot.b"), "メダルの色の点");
        root.remove(); return;
      }
      if (app.state.node === "decide") ok(!root.querySelector(".md-extra"), "メダルなしで号外");
    }
    root.remove();
  }
  ok(false, "メダルの大会に着かなかった");
});
test("紙面その3: 2人目の人生は第2号", () => {
  const root = document.createElement("div"); document.body.appendChild(root);
  const app = MD.app.mount(root, { seed: 2, instant: true, base: "../../" }); let k = 0;
  while (!app.state.done && k++ < 400) { const bs = [...root.querySelectorAll("button[data-id]:not(:disabled)")].filter(b => b.dataset.id !== "back"); app.click(bs[bs.length - 1].dataset.id); }
  app.click("ui:again"); eq(root.querySelector(".md-no").textContent, "2"); root.remove();
});
test("絵と文: 出られなかった大会は画像なし、10・12歳は子どもの画像、代わりの画像は説明も合わせる", () => {
  const S = MD.app.sceneOf;
  eq(S({ node: "decide", gamesResult: { gate: "boycott", results: [] } }), null);
  eq(S({ node: "decide", gamesResult: { gate: "ok", results: [{ color: null }] } }), "games");
  eq(S({ node: "decide", gamesResult: { gate: "ok", results: [{ color: "g" }] } }), "podium");
  eq(S({ node: "growthA" }), "child"); eq(S({ node: "growthB" }), "child");
  const p = MD.app.photoOf("podium", 1985, "");
  ok(p.src.endsWith("podium-e2.webp"), p.src); eq(p.alt, "金・銀・銅のメダル"); eq(p.scene, "podium");   // 2026-12-09 に podium-e2 を作った
});
test("年の流れ: フィギュアスケートの選手に、1972年の夏の大会は書かない", () => {
  const s = MD.life.start(MD.makeRng(1), { birth: 1945, countryKey: "usa" });
  s.a.sportKey = "Figure Skating"; s.a.kindKey = MD.life.sportOptions(1960).find(o => o.sportKey === "Figure Skating").kindKey;
  const e = { year: 1972, age: 27, notes: [{ t: "games", season: "Summer", cancelled: false, absent: false, mine: false, held: false }] };
  const line = MD.text.yearLine(e, null, s, { name: { first: "", last: "A", full: "A" }, rng: MD.makeRng(2) });
  ok(!/夏の世界大会/.test(line), line);
});
test("シェア: まとめの画像は 1200x630、文に禁止の言葉が無く、URLに # と ? が入らない", () => {
  for (let i = 0; i < 20; i++) {
    const s = MD.life.start(MD.makeRng(82000 + i)); let k = 0;
    while (!s.done && k++ < 400) MD.life.choose(s, MD.life.choices(s).filter(c => !c.disabled && c.id !== "back")[0].id);
    const ctx = { name: { first: "太郎", last: "山田", full: "山田 太郎" }, rng: MD.makeRng(1) };
    const cv = MD.share.card(s, ctx); eq(cv.width, 1200); eq(cv.height, 630);
    const t = MD.share.text(s, ctx);
    ok(!/オリンピ|Olympic|undefined|NaN/.test(t), t); ok(/#メダリストの一生/.test(t), t);
  }
  ok(!/[#?]/.test(MD.share.url()), MD.share.url());
});
test("大会の進み方: 競技の形式に合う言葉(フィギュアは予選・準決勝を使わない、柔道は勝ち上がり、団体球技はリーグ)", () => {
  const F = MD.app.STAGE_FORMAT, all = k => { const f = F[MD.app.formatOf(k)]; return [].concat(f.win, f.lose, f.bronze || []).join(""); };
  ok(!/予選|準決勝/.test(all("Figure Skating")), all("Figure Skating")); ok(/ショートプログラム/.test(all("Figure Skating")));
  ok(/勝ち上がる/.test(all("Judo"))); ok(/一次リーグ/.test(all("Football"))); ok(/1本目/.test(all("Alpine Skiing")));
  eq(MD.app.formatOf("athletics_sprint"), "heats");
  // 銅の道があれば、最後は「……」で終わる(結果の行の前のため)
  Object.values(F).forEach(f => { ok(/……$/.test(f.win[f.win.length - 1])); if (f.bronze) ok(/……$/.test(f.bronze[f.bronze.length - 1])); });
});
test("選ぶ前の予告: 練習・子ども時代の選択肢には、すべて予告がある", () => {
  const miss = new Set();
  for (let i = 0; i < 40; i++) {
    const s = MD.life.start(MD.makeRng(83000 + i)); let k = 0;
    while (!s.done && k++ < 300) {
      const cs = MD.life.choices(s).filter(c => !c.disabled && c.id !== "back");
      if (["train", "child", "lower", "growthA", "growthB", "injury"].includes(s.node))
        cs.forEach(c => { if (!["early", "lower:start", "next"].includes(c.id) && !c.id.startsWith("tag:") && !MD.app.PREVIEW[c.id] && !MD.life.kidEffect(c.id)) miss.add(c.id); });
      MD.life.choose(s, cs[k % cs.length].id);
    }
  }
  eq([...miss].join(","), "");
});

// 字の大きさのボタン(2026-12-10 サトシさん)
(function () {
  test("字の大きさ: 押すたびに 標準→大→特大→最大→標準 と変わり、倍率が html に入る", () => {
    const root = document.createElement("div"); document.body.appendChild(root);
    MD.app.mount(root, { seed: 5, instant: true, base: "../../" });
    const btn = root.querySelector(".md-zoom"), z = () => document.documentElement.style.getPropertyValue("--md-zoom");
    ok(btn, "ボタンがある"); eq(btn.querySelector("b").textContent, "標準");
    const seen = [];
    for (let i = 0; i < 4; i++) { btn.click(); seen.push(btn.querySelector("b").textContent + ":" + z()); }
    eq(seen.join(","), "大:1.2,特大:1.45,最大:1.75,標準:1");
    document.documentElement.style.removeProperty("--md-zoom"); root.remove();
  });
  test("速さ: 押すたびに 1倍→2倍→4倍→1倍。押しても年は進まない", () => {
    const root = document.createElement("div"); document.body.appendChild(root);
    const app = MD.app.mount(root, { seed: 1, instant: true }), btn = root.querySelector(".md-speed"), node = app.state.node, seen = [];
    for (let i = 0; i < 3; i++) { btn.click(); seen.push(btn.querySelector("b").textContent + ":" + app.speed()); }
    eq(seen.join(","), "2倍:2,4倍:4,1倍:1"); eq(app.state.node, node); root.remove();
  });
})();
