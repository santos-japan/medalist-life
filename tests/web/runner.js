// 小さな自作テスト。test() で登録し、ページを読み終えたら全部回して #summary に結果を書く。
(function () {
  const tests = [];
  class Fail extends Error {}
  window.test = (name, fn) => tests.push({ name, fn });
  window.ok = (cond, msg) => { if (!cond) throw new Fail(msg || "ok が偽"); };
  window.eq = (a, b, msg) => {
    if (a !== b) throw new Fail((msg ? msg + ": " : "") + JSON.stringify(a) + " !== " + JSON.stringify(b));
  };
  window.near = (a, b, tol, msg) => {
    if (!(Math.abs(a - b) <= tol)) throw new Fail((msg ? msg + ": " : "") + a + " と " + b + " の差が " + tol + " より大きい");
  };
  window.addEventListener("load", () => {
    let pass = 0; const fails = [];
    for (const t of tests) {
      try { t.fn(); pass++; } catch (e) { fails.push(t.name + " — " + (e && e.message)); }
    }
    const el = document.getElementById("summary");
    el.textContent = "PASS " + pass + " / FAIL " + fails.length;
    const ul = document.getElementById("fails");
    fails.forEach(f => { const li = document.createElement("li"); li.textContent = f; ul.appendChild(li); });
  });
})();
