// 一生のまとめの画像と、SNSでのシェア(2026-12-09 サトシさんOK)。
// 画像は canvas に描く。写真は data: の文字で埋め込んだものだけを使う(外の画像を読まないので、file:// でも保存できる)。
// シェアの文とURLに合言葉は入れない(URLは場所だけ。# や ? の後ろは付けない)。
(function (MD) {
  const C = { ink: "#1d1c1a", sub: "#5d5952", paper: "#ebe8e1", red: "#a8201a", g: "#b8902f", s: "#9b9a95", b: "#9c6a3c" };
  const MINCHO = '"Yu Mincho", "YuMincho", "Hiragino Mincho ProN", "Noto Serif JP", serif';
  const GOTHIC = '"Yu Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif';
  const COLOR = { g: "金", s: "銀", b: "銅" };
  const RES = { g: "金メダル", s: "銀メダル", b: "銅メダル", none: "メダルなし" };

  // 1行に収まるように文字で折り返す
  function wrap(g, text, maxW) {
    const lines = []; let cur = "";
    // 「。」「、」などは行の頭に置かず、前の行の終わりにぶら下げる
    for (const ch of text) { if (g.measureText(cur + ch).width > maxW && cur && !"。、)）」』".includes(ch)) { lines.push(cur); cur = ch; } else cur += ch; }
    if (cur) lines.push(cur);
    return lines;
  }

  // 右の写真(2026-12-11 サトシさん「シェアするクリア後画像は、写真つきにして」)。
  // 写真は data/game/js/sharePhotos.js に data: の文字で入っている(file:// でも保存できる)。いちばんよいメダルの色で選ぶ
  const NOT_RAN = ["cancelled", "boycott", "notHeld", "noWomen", "noMen", "tooYoung", "belowQ", "belowR", "banned", "pro"];
  const imgs = {};
  function photoKey(a) {
    const best = ["g", "s", "b"].find(c => a.medals.some(m => m.color === c));
    if (best) return best;
    return a.records.some(r => !NOT_RAN.includes(r.result)) ? "none" : "never";
  }
  function photo(key) {
    const src = window.MD_DATA && window.MD_DATA.sharePhotos && window.MD_DATA.sharePhotos[key];
    if (!src) return null;
    if (!imgs[key]) { imgs[key] = new Image(); imgs[key].src = src; }
    return imgs[key];
  }

  // tall が true なら縦長(1080x1350)。ふだんは横長(1200x630)
  function card(state, ctx, tall) {
    const cv = document.createElement("canvas");
    cv.width = tall ? 1080 : 1200; cv.height = tall ? 1350 : 630;
    const img = photo(photoKey(state.a)), draw = tall ? paintTall : paint;
    draw(cv, state, ctx, img);
    // 写真の読み込みが間に合わなかったときは、読み終わったら描き直す
    if (img && !img.complete) img.addEventListener("load", () => draw(cv, state, ctx, img), { once: true });
    return cv;
  }
  // スポーツ新聞の一面(2026-12-11 サトシさん「インパクトある画像デザインを」)。
  // いちばん目立たせるのは、5文字までの特大の見出し(例: 3連覇・幻の金・17歳の銀)だけ。ほかは小さく静かに置く。
  // 色は墨・紙・朱の3色(メダルの丸だけメダルの色)。写真は右の 680px に敷き、左の端を紙の色にぼかして見出しを重ねる
  const HEAVY = '"Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif';
  // 今日の一生なら「今日の一生 12月11日」(題字の横に添える)。ふだんは空
  function dailyLabel(state) {
    const k = state.opts && state.opts.daily && state.opts.dailyKey;
    return k ? "今日の一生 " + Number(k.slice(5, 7)) + "月" + Number(k.slice(8, 10)) + "日" : "";
  }
  function shortTitle(state, ctx) {
    const a = state.a, tp = MD.text.turning(state, ctx);
    if (tp && tp.short) return tp;
    const best = ["g", "s", "b"].find(c => a.medals.some(m => m.color === c));
    const ran = a.records.some(r => !NOT_RAN.includes(r.result));
    return { short: best ? RES[best] : ran ? "挑戦の一生" : "夢の途中", head: null };
  }
  function paint(cv, state, ctx, img) {
    const a = state.a, t = MD.text.screen(Object.assign({}, state, { node: "result" }), ctx), tp = shortTitle(state, ctx);
    const W = cv.width, H = cv.height, PX = 520, L = 56, TW = 660;   // 写真は PX から右、文は L から TW の幅
    const g = cv.getContext("2d");
    g.fillStyle = C.paper; g.fillRect(0, 0, W, H);
    g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round";
    if (img && img.complete && img.naturalWidth) {
      g.drawImage(img, PX, 0, W - PX, H);
      const fade = g.createLinearGradient(PX, 0, PX + 220, 0);
      fade.addColorStop(0, "rgba(235,232,225,1)"); fade.addColorStop(1, "rgba(235,232,225,0)");
      g.fillStyle = fade; g.fillRect(PX, 0, 220, H);
    }
    // 号外(朱の札)
    g.fillStyle = C.red; g.fillRect(L, 48, 104, 48);
    g.fillStyle = C.paper; g.font = "900 30px " + HEAVY; g.fillText("号外", L + 22, 83);
    g.fillStyle = C.ink; g.font = "700 20px " + HEAVY; g.fillText("メダリストの一生" + (dailyLabel(state) ? "  " + dailyLabel(state) : ""), L + 124, 80);
    // 特大の見出し: いちばん長い5文字でも幅 TW に収まる大きさ(最大 180px)。紙の色のふちで写真の上でも読める
    let fs = 180; g.font = "900 " + fs + "px " + HEAVY;
    const w0 = g.measureText(tp.short).width; if (w0 > TW) { fs = Math.floor(fs * TW / w0); g.font = "900 " + fs + "px " + HEAVY; }
    const by = 120 + fs * 0.92;
    g.lineWidth = 14; g.strokeStyle = C.paper; g.strokeText(tp.short, L, by);
    g.fillStyle = C.ink; g.fillText(tp.short, L, by);
    // 見出しの続き(記事の見出しを1〜2行)。朱の細い線を頭に
    let y = by + 64;
    const sub = (tp.head || t.title).replace(" ―― ", " ");
    g.font = "700 30px " + HEAVY;
    const lines = wrap(g, sub, TW).slice(0, 2);
    g.fillStyle = C.red; g.fillRect(L, y - 30, 6, lines.length * 42 - 8);
    g.fillStyle = C.ink;
    lines.forEach((l, i) => { g.lineWidth = 8; g.strokeStyle = C.paper; g.strokeText(l, L + 20, y + i * 42); g.fillText(l, L + 20, y + i * 42); });
    y += lines.length * 42 + 16;
    // 人物の1行(名前・国・生まれと没年・最初の競技)
    g.font = "400 20px " + HEAVY; g.fillStyle = C.sub;
    const w1 = whoLine(g, state, ctx, TW); g.lineWidth = 6; g.strokeStyle = C.paper; g.strokeText(w1, L, y); g.fillText(w1, L, y);
    // メダルの丸と数(下にそろえる)
    let x = L; const my = H - 150;
    ["g", "s", "b"].forEach(c => {
      const n = a.medals.filter(m => m.color === c).length;
      g.beginPath(); g.arc(x + 24, my + 24, 24, 0, Math.PI * 2); g.fillStyle = C[c]; g.fill();
      g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke();
      g.fillStyle = C.ink; g.font = "900 36px " + HEAVY; g.lineWidth = 6; g.strokeStyle = C.paper;
      g.strokeText("×" + n, x + 58, my + 38); g.fillText("×" + n, x + 58, my + 38);
      x += 150;
    });
    // 下の札: ハッシュタグと、見た人への問いかけ
    g.font = "700 22px " + HEAVY; g.fillStyle = C.red; g.fillText("#メダリストの一生", L, H - 40);
    const hw = g.measureText("#メダリストの一生").width;
    g.fillStyle = C.ink; g.font = "400 22px " + HEAVY; g.lineWidth = 6; g.strokeStyle = C.paper;
    g.strokeText("あなたの一生は、何色？", L + hw + 24, H - 40); g.fillText("あなたの一生は、何色？", L + hw + 24, H - 40);
  }

  // 人物の1行。収まらないときは、競技 → 国の順に外す(途中で切らない)
  function whoLine(g, state, ctx, maxW) {
    const a = state.a, sp = (a.sports || [])[0] ? MD.life.kindJa(a.sports[0]) : "";
    const life = a.birth + "〜" + (a.birth + (a.deathAge || 0)) + "年";
    const base = ctx.name.full + "  " + MD.names.countryName(a.countryKey, a.birth + 20) + "  " + life;
    return [base + (sp ? "  " + sp : ""), base, ctx.name.full + "  " + life].find(x => g.measureText(x).width <= maxW) || wrap(g, ctx.name.full, maxW)[0];
  }
  // 縦長(1080x1350・横4:縦5)。X と Instagram の投稿で切られない縦長(2026-12-11 サトシさん「Aで」。調べた結果は vault の 40_Resources/リサーチ/2026-12-11_SNSの画像の縦横比.md)。
  // 横長と同じ紙面を、上に写真・下に見出しで積む。メダルの数は、いちばん下の札の右に置く
  function paintTall(cv, state, ctx, img) {
    const a = state.a, t = MD.text.screen(Object.assign({}, state, { node: "result" }), ctx), tp = shortTitle(state, ctx);
    const W = cv.width, H = cv.height, L = 72, TW = W - L * 2, PH = 700;   // 写真は上から PH まで
    const g = cv.getContext("2d");
    g.fillStyle = C.paper; g.fillRect(0, 0, W, H);
    g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round";
    if (img && img.complete && img.naturalWidth) {
      // 枠いっぱいに敷く。上をそろえ、はみ出す下を切る(人の顔を切らないように)
      const k = Math.max(W / img.naturalWidth, PH / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
      g.save(); g.beginPath(); g.rect(0, 0, W, PH); g.clip();
      g.drawImage(img, (W - iw) / 2, 0, iw, ih); g.restore();
      const fade = g.createLinearGradient(0, PH - 260, 0, PH);
      fade.addColorStop(0, "rgba(235,232,225,0)"); fade.addColorStop(1, "rgba(235,232,225,1)");
      g.fillStyle = fade; g.fillRect(0, PH - 260, W, 260);
    }
    // 号外(朱の札)。題字は紙の色の帯にのせる(写真の上でも読める)
    g.fillStyle = C.red; g.fillRect(L, 64, 140, 64);
    g.fillStyle = C.paper; g.font = "900 42px " + HEAVY; g.fillText("号外", L + 28, 112);
    g.font = "700 30px " + HEAVY;
    const band = "メダリストの一生" + (dailyLabel(state) ? "  " + dailyLabel(state) : ""), nw = g.measureText(band).width;
    g.fillStyle = C.paper; g.fillRect(L + 140, 64, nw + 44, 64);
    g.fillStyle = C.ink; g.fillText(band, L + 162, 107);
    // 特大の見出し(最大 300px・幅 TW に収める)。写真のぼかしにかかる高さに置く
    let fs = 300; g.font = "900 " + fs + "px " + HEAVY;
    const w0 = g.measureText(tp.short).width; if (w0 > TW) { fs = Math.floor(fs * TW / w0); g.font = "900 " + fs + "px " + HEAVY; }
    const by = 760;
    g.lineWidth = 18; g.strokeStyle = C.paper; g.strokeText(tp.short, L - 4, by);
    g.fillStyle = C.ink; g.fillText(tp.short, L - 4, by);
    // 見出しの続き(2行まで)。朱の細い線を頭に
    let y = by + 80;
    const sub = (tp.head || t.title).replace(" ―― ", " ");
    g.font = "700 40px " + HEAVY;
    const lines = wrap(g, sub, TW - 30).slice(0, 2);
    g.fillStyle = C.red; g.fillRect(L, y - 38, 7, lines.length * 56 - 12);
    g.fillStyle = C.ink;
    lines.forEach((l, i) => g.fillText(l, L + 30, y + i * 56));
    y += (lines.length - 1) * 56 + 72;
    g.font = "400 28px " + HEAVY; g.fillStyle = C.sub;
    g.fillText(whoLine(g, state, ctx, TW), L, y);
    // 出会った歴史(縦長だけ。2行まで)
    const met = metHistory(state);
    if (met) {
      y += 58;
      g.font = "700 26px " + HEAVY; g.fillStyle = C.red; g.fillText("出会った歴史", L, y);
      g.font = "400 32px " + HEAVY; g.fillStyle = C.ink;
      wrap(g, (/^\d{4}年/.test(met.t) ? "" : met.y + "年 ") + met.t, TW).slice(0, 2).forEach(l => { y += 44; g.fillText(l, L, y); });
    }
    // いちばん下の札: 左にハッシュタグと問いかけ、右にメダルの丸と数
    g.fillStyle = C.ink; g.fillRect(L, H - 170, TW, 3);
    g.font = "700 34px " + HEAVY; g.fillStyle = C.red; g.fillText("#メダリストの一生", L, H - 104);
    g.font = "400 34px " + HEAVY; g.fillStyle = C.ink; g.fillText("あなたの一生は、何色？", L, H - 56);
    let x = W - L - 3 * 150; const my = H - 112;
    ["g", "s", "b"].forEach(c => {
      const n = a.medals.filter(m => m.color === c).length;
      g.beginPath(); g.arc(x + 26, my, 26, 0, Math.PI * 2); g.fillStyle = C[c]; g.fill();
      g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke();
      g.fillStyle = C.ink; g.font = "900 40px " + HEAVY; g.fillText("×" + n, x + 62, my + 14);
      x += 150;
    });
  }

  // 人生で届いた時代の報せから1つ: 自分の国を挙げたもの → 自分の競技のもの → いちばん新しいもの
  function metHistory(state) {
    const h = window.MD_DATA.history, seen = state.chronSeen ? [...state.chronSeen] : [];
    if (!h || !seen.length) return null;
    const rows = seen.map(i => h[i]).filter(Boolean);
    return rows.find(r => r.n.length) || rows.find(r => r.sp !== "ALL") || rows[rows.length - 1];
  }
  // シェアの文。見出しと、遊んだ人生の一言
  function text(state, ctx) {
    const a = state.a, t = MD.text.screen(Object.assign({}, state, { node: "result" }), ctx);
    const n = a.medals.length;
    const d = dailyLabel(state);
    return (d ? d + "。" : "") + t.title + "。『メダリストの一生』で" + (n ? "メダル" + n + "個の一生を生きた。" : "ひとりの選手の一生を生きた。") + " #メダリストの一生";
  }
  // 遊んでいるページの場所(http(s) のときだけ。# や ? の後ろは付けない)
  function url() { return /^https?:$/.test(location.protocol) ? location.origin + location.pathname : ""; }

  function save(cv, name) {
    const link = document.createElement("a");
    link.download = name || "medalist-life.png"; link.href = cv.toDataURL("image/png");
    document.body.appendChild(link); link.click(); link.remove();
  }
  // 端末のシェア(画像つき)が使えればそれで、使えなければ X の投稿画面を開く
  async function share(state, ctx) {
    const cv = card(state, ctx), msg = text(state, ctx), u = url();
    try {
      const blob = await new Promise(res => cv.toBlob(res, "image/png"));
      const file = new File([blob], "medalist-life.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: msg + (u ? " " + u : "") }); return "shared"; }
    } catch (e) { if (e && e.name === "AbortError") return "cancel"; }
    window.open("https://x.com/intent/post?text=" + encodeURIComponent(msg) + (u ? "&url=" + encodeURIComponent(u) : ""), "_blank", "noopener");
    return "intent";
  }

  MD.share = { card, text, url, save, share, metHistory };
})(window.MD);
