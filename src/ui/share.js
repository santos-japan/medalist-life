// 一生のまとめの画像と、SNSでのシェア(2026-12-09 サトシさんOK)。
// 画像は canvas に文字と図形だけで描く(外の画像を使わないので、file:// でも保存できる)。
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

  function card(state, ctx) {
    const a = state.a, t = MD.text.screen(Object.assign({}, state, { node: "result" }), ctx);
    const W = 1200, H = 630, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const g = cv.getContext("2d");
    g.fillStyle = C.paper; g.fillRect(0, 0, W, H);
    // 題字と太い線
    g.fillStyle = C.ink; g.textBaseline = "alphabetic";
    g.font = "800 40px " + MINCHO; g.textAlign = "center"; g.fillText("メダリストの一生", W / 2, 72);
    g.fillRect(48, 92, W - 96, 6);
    g.font = "400 18px " + MINCHO; g.fillStyle = C.sub; g.textAlign = "left";
    g.fillText("特別記録面", 48, 128);
    // 切り抜き(2026-12-11 案3): 右上に「号外」、まわりに切り取り線
    g.fillStyle = C.red; g.font = "800 22px " + MINCHO; g.textAlign = "right"; g.fillText("号外", W - 48, 128); g.textAlign = "left";
    g.save(); g.setLineDash([10, 8]); g.lineWidth = 2; g.strokeStyle = C.sub; g.strokeRect(12, 12, W - 24, H - 24); g.restore();
    // 見出し
    g.fillStyle = C.ink; g.font = "800 46px " + MINCHO;
    // 見出しに「――」があれば、そこで2行に分ける(両方が1行に収まるとき)
    const parts = t.title.split(" ―― ");
    const head = parts.length === 2 && parts.every(p => g.measureText(p).width <= W - 96) ? parts : wrap(g, t.title, W - 96).slice(0, 2);
    head.forEach((l, i) => g.fillText(l, 48, 188 + i * 58));
    let y = 188 + head.length * 58 + 4;
    // 人物の1行
    g.font = "400 22px " + MINCHO; g.fillStyle = C.sub;
    // 右の「世界大会の記録」(x=700から)に重ならない幅で折り返す
    const met = metHistory(state);
    wrap(g, (t.body[0] || "") + (t.body[1] || ""), 700 - 48 - 40).slice(0, met ? 3 : 4).forEach(l => { g.fillText(l, 48, y); y += 32; });
    // メダルの丸と数
    y += 16;
    let x = 48;
    ["g", "s", "b"].forEach(c => {
      const n = a.medals.filter(m => m.color === c).length;
      g.beginPath(); g.arc(x + 26, y + 26, 26, 0, Math.PI * 2); g.fillStyle = C[c]; g.fill();
      g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke();
      g.fillStyle = C.ink; g.font = "800 30px " + GOTHIC; g.fillText("×" + n, x + 62, y + 38);
      x += 170;
    });
    // 出会った歴史(時代の報せから1つ)。下の線より上に収まる行だけ書く
    if (met) {
      let hy = y + 52 + 34;
      g.font = "400 16px " + GOTHIC; g.fillStyle = C.sub; g.fillText("出会った歴史", 48, hy);
      g.font = "400 19px " + MINCHO; g.fillStyle = C.ink;
      wrap(g, (/^\d{4}年/.test(met.t) ? "" : met.y + "年 ") + met.t, 700 - 48 - 40).slice(0, 2).forEach(l => { hy += 28; if (hy < H - 80) g.fillText(l, 48, hy); });
    }
    // 世界大会の記録(新しいもの6つまで)
    const rows = a.records.filter(r => RES[r.result] || r.result === "none").slice(-6);
    let ry = 300;
    g.font = "400 16px " + GOTHIC; g.fillStyle = C.sub; g.fillText("世界大会の記録", 700, ry - 12);
    g.fillRect(700, ry - 4, W - 748, 1);
    rows.forEach((r, i) => {
      const yy = ry + 30 + i * 34;
      g.fillStyle = C.ink; g.font = "400 20px " + MINCHO;
      const res = RES[r.result] || "";
      g.fillText(r.year + "  " + MD.life.kindJa(r.kindKey), 700, yy);
      g.fillStyle = r.result in COLOR ? C.red : C.sub; g.textAlign = "right"; g.fillText(res, W - 48, yy); g.textAlign = "left";
    });
    if (!rows.length) { g.fillStyle = C.sub; g.font = "400 20px " + MINCHO; g.fillText("世界大会の舞台には届かなかった。", 700, ry + 30); }
    // 下の線と札
    g.fillStyle = C.ink; g.fillRect(48, H - 64, W - 96, 2);
    g.font = "400 18px " + GOTHIC; g.fillStyle = C.sub; g.fillText("1896年から2026年までの、本当の世界大会の記録をもとにしたゲーム", 48, H - 30);
    g.fillStyle = C.red; g.textAlign = "right"; g.font = "700 20px " + GOTHIC; g.fillText("#メダリストの一生", W - 48, H - 30);
    return cv;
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
