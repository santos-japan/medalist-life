// 合言葉の画面(2026-12-09 サトシさん OK)。合言葉そのものは書かず、SHA-256 のハッシュだけを持つ。
// ブラウザだけで動く作りなので、守れるのは「知らない人がふらっと入れない」くらいまで。
// file:// でも動くように、SHA-256 はここで計算する(crypto.subtle は使わない)。
(function (MD) {
  const HASH = "34814e44167b856ac702dd0207c325b201b54e5b950d7f2eaf0d09f6c188ebca";

  function sha256(str) {
    const bytes = new TextEncoder().encode(str);
    const K = [];
    const H = [];
    const frac = x => ((x - Math.floor(x)) * 4294967296) >>> 0;
    for (let n = 2, found = 0; found < 64; n++) {
      let prime = true;
      for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
      if (!prime) continue;
      if (found < 8) H.push(frac(Math.sqrt(n)));
      K.push(frac(Math.cbrt(n)));
      found++;
    }
    const len = bytes.length, total = Math.ceil((len + 9) / 64) * 64;
    const m = new Uint8Array(total);
    m.set(bytes); m[len] = 0x80;
    const bits = len * 8;
    m[total - 4] = (bits >>> 24) & 255; m[total - 3] = (bits >>> 16) & 255; m[total - 2] = (bits >>> 8) & 255; m[total - 1] = bits & 255;
    m[total - 5] = Math.floor(bits / 4294967296) & 255;
    const rot = (x, n) => (x >>> n) | (x << (32 - n));
    const w = new Array(64);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = (m[off + i * 4] << 24) | (m[off + i * 4 + 1] << 16) | (m[off + i * 4 + 2] << 8) | m[off + i * 4 + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }

  // 全角の数字や前後の空白も受け付ける
  // hash はテストのときだけ渡す(テストに本当の合言葉を書かないため)
  const check = (input, hash) => sha256(String(input).normalize("NFKC").trim()) === (hash || HASH);

  // 合言葉が合ったら onOpen() を呼ぶ。保存はしないので、開くたびに聞く
  function mount(root, onOpen, hash) {
    root.innerHTML = '<div class="md-app"><form class="md-gate"><h1>メダリストの一生</h1>' +
      '<label for="md-pass">合言葉</label><input id="md-pass" type="text" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<button type="submit">はじめる</button><p class="md-gate-err" aria-live="polite"></p></form></div>';
    const form = root.querySelector("form"), input = root.querySelector("input"), err = root.querySelector(".md-gate-err");
    // 日本語の変換を決める Enter で送られないようにする(パスワード用の欄は日本語入力ができないため、普通の欄にした)
    input.addEventListener("keydown", e => { if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) e.preventDefault(); });
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (check(input.value, hash)) { root.innerHTML = ""; onOpen(); }
      else { err.textContent = "合言葉がちがいます。もう一度入れてください。"; input.select(); }
    });
    input.focus();
  }

  MD.gate = { sha256, check, mount };
})(window.MD);
