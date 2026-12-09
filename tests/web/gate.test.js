// 合言葉の画面。本当の合言葉はここに書かない(公開されるため)。テスト用の合言葉「テストの合言葉1」で確かめる
const TEST_HASH = "e9cc98428da85213ce2d2ea16d11e5d6e3fb61d61ff3ced08a05e91a172a2e72";
test("合言葉: SHA-256 が正しい(公式の例)", () => {
  eq(MD.gate.sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  eq(MD.gate.sha256(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  eq(MD.gate.sha256("a".repeat(100)), "2816597888e4a0d3a36b82b83316ab32680eb8f00f8cd3b904d681246d285a0e");
});
test("合言葉: 正しい合言葉だけ通る(全角の数字と前後の空白も可)", () => {
  ok(MD.gate.check("テストの合言葉1", TEST_HASH), "半角");
  ok(MD.gate.check("テストの合言葉１", TEST_HASH), "全角の数字");
  ok(MD.gate.check(" テストの合言葉1 ", TEST_HASH), "前後の空白");
  ok(!MD.gate.check("テストの合言葉2", TEST_HASH), "ちがう数字");
  ok(!MD.gate.check("", TEST_HASH), "空");
  ok(!MD.gate.check("テストの合言葉1"), "本物の合言葉とはちがう");
});
test("合言葉: 合うまでゲームは始まらない", () => {
  const root = document.createElement("div"); document.body.appendChild(root);
  let opened = 0;
  MD.gate.mount(root, () => { opened++; }, TEST_HASH);
  const input = root.querySelector("input"), form = root.querySelector("form");
  input.value = "ちがう"; form.dispatchEvent(new Event("submit", { cancelable: true }));
  eq(opened, 0); ok(/ちがいます/.test(root.textContent), root.textContent);
  input.value = "テストの合言葉1"; form.dispatchEvent(new Event("submit", { cancelable: true }));
  eq(opened, 1); root.remove();
});
test("合言葉: 日本語を入力できる欄になっている(パスワード用の欄は変換ができない)", () => {
  const root = document.createElement("div"); document.body.appendChild(root);
  MD.gate.mount(root, () => {}, TEST_HASH);
  eq(root.querySelector("input").type, "text"); root.remove();
});
