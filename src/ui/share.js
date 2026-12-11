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
    for (const ch of text) { if (g.measureText(cur + ch).width > maxW && cur && !"。、)」』".includes(ch)) { lines.push(cur); cur = ch; } else cur += ch; }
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

  function card(state, ctx) {
    const cv = document.createElement("canvas");
    cv.width = 1200; cv.height = 630;
    const img = photo(photoKey(state.a));
    paint(cv, state, ctx, img);
    // 写真の読み込みが間に合わなかったときは、読み終わったら描き直す
    if (img && !img.complete) img.addEventListener("load", () => paint(cv, state, ctx, img), { once: true });
    return cv;
  }
  function paint(cv, state, ctx, img) {
    const a = state.a, t = MD.text.screen(Object.assign({}, state, { node: "result" }), ctx);
    const W = cv.width, H = cv.height, PX = 780, L = 48, R = 740, CW = R - L;   // 写真は右の 420px、文は左の L〜R
    const g = cv.getContext("2d");
    g.fillStyle = C.paper; g.fillRect(0, 0, W, H);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    // 写真と、下の暗いぼかし(出会った歴史を載せる)
    const met = metHistory(state);
    if (img && img.complete && img.naturalWidth) {
      g.drawImage(img, PX, 0, W - PX, H);
      if (met) {
        const gr = g.createLinearGradient(0, H - 230, 0, H);
        gr.addColorStop(0, "rgba(29,28,26,0)"); gr.addColorStop(0.45, "rgba(29,28,26,0.7)"); gr.addColorStop(1, "rgba(29,28,26,0.9)");
        g.fillStyle = gr; g.fillRect(PX, H - 230, W - PX, 230);
        let hy = H - 96;
        g.font = "400 16px " + GOTHIC; g.fillStyle = C.paper; g.fillText("出会った歴史", PX + 28, hy);
        g.font = "400 20px " + MINCHO;
        wrap(g, (/^\d{4}年/.test(met.t) ? "" : met.y + "年 ") + met.t, W - PX - 56).slice(0, 2).forEach(l => { hy += 30; g.fillText(l, PX + 28, hy); });
      }
      g.fillStyle = C.ink; g.fillRect(PX - 2, 0, 2, H);
    }
    // 題字と太い線
    g.fillStyle = C.ink; g.font = "800 40px " + MINCHO; g.textAlign = "center"; g.fillText("メダリストの一生", (L + R) / 2, 72); g.textAlign = "left";
    g.fillRect(L, 92, CW, 6);
    g.font = "400 18px " + MINCHO; g.fillStyle = C.sub; g.fillText("特別記録面", L, 128);
    // 切り抜き(2026-12-11 案3): 「号外」と、まわりの切り取り線
    g.fillStyle = C.red; g.font = "800 22px " + MINCHO; g.textAlign = "right"; g.fillText("号外", R, 128); g.textAlign = "left";
    // 見出し(「――」があれば、両方が1行に収まるときにそこで2行に分ける)
    g.fillStyle = C.ink; g.font = "800 42px " + MINCHO;
    const parts = t.title.split(" ―― ");
    const head = parts.length === 2 && parts.every(p => g.measureText(p).width <= CW) ? parts : wrap(g, t.title, CW).slice(0, 2);
    head.forEach((l, i) => g.fillText(l, L, 180 + i * 52));
    let y = 180 + head.length * 52 + 2;
    // 人物と分かれ目の文
    g.font = "400 20px " + MINCHO; g.fillStyle = C.sub;
    wrap(g, (t.body[0] || "") + (t.body[1] || ""), CW).slice(0, 3).forEach(l => { g.fillText(l, L, y); y += 30; });
    // メダルの丸と数
    y += 10;
    let x = L;
    ["g", "s", "b"].forEach(c => {
      const n = a.medals.filter(m => m.color === c).length;
      g.beginPath(); g.arc(x + 22, y + 22, 22, 0, Math.PI * 2); g.fillStyle = C[c]; g.fill();
      g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke();
      g.fillStyle = C.ink; g.font = "800 26px " + GOTHIC; g.fillText("×" + n, x + 54, y + 32);
      x += 150;
    });
    y += 44 + 46;
    // 世界大会の記録(メダル → 決勝進出 → 残りの新しいもの、の順に選ぶ。下の線の上に収まるだけ)
    const all = a.records.filter(r => RES[r.result]);
    const medalRow = r => r.result in COLOR, finRow = r => !medalRow(r) && r.finalist;
    const rows = all.filter(medalRow).concat(all.filter(finRow), all.filter(r => !medalRow(r) && !finRow(r)).reverse()).slice(0, 6);
    const fit = rows.slice(0, Math.max(0, Math.floor((H - 84 - y - 26) / 28) + 1)).sort((p, q) => p.year - q.year);
    g.font = "400 15px " + GOTHIC; g.fillStyle = C.sub; g.fillText("世界大会の記録", L, y - 8);
    g.fillRect(L, y - 2, CW, 1);
    fit.forEach((r, i) => {
      const yy = y + 24 + i * 28;
      g.fillStyle = C.ink; g.font = "400 18px " + MINCHO; g.fillText(r.year + "  " + MD.life.kindJa(r.kindKey), L, yy);
      g.fillStyle = r.result in COLOR ? C.red : C.sub; g.textAlign = "right"; g.fillText(finRow(r) ? "決勝進出" : RES[r.result], R, yy); g.textAlign = "left";
    });
    if (!all.length) { g.fillStyle = C.sub; g.font = "400 18px " + MINCHO; g.fillText("世界大会の舞台には届かなかった。", L, y + 24); }
    // 下の線と札
    g.fillStyle = C.ink; g.fillRect(L, H - 64, CW, 2);
    g.font = "400 15px " + GOTHIC; g.fillStyle = C.sub; g.fillText("本当の世界大会の記録(1896〜2026年)をもとにしたゲーム", L, H - 32);
    g.fillStyle = C.red; g.textAlign = "right"; g.font = "700 18px " + GOTHIC; g.fillText("#メダリストの一生", R, H - 32); g.textAlign = "left";
    g.save(); g.setLineDash([10, 8]); g.lineWidth = 2; g.strokeStyle = C.sub; g.strokeRect(12, 12, W - 24, H - 24); g.restore();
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
    return t.title + "。『メダリストの一生』で" + (n ? "メダル" + n + "個の一生を生きた。" : "ひとりの選手の一生を生きた。") + " #メダリストの一生";
  }
  // 遊んでいるページの場所(http(s) のときだけ。# や ? の後ろは付けない)
  function url() { return /^https?:$/.test(location.protocol) ? location.origin + location.pathname : ""; }

  function save(cv) {
    const link = document.createElement("a");
    link.download = "medalist-life.png"; link.href = cv.toDataURL("image/png");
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
