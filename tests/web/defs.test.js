test("全区分に定義がある", () => {
  const kinds = new Set(Object.values(MD_DATA.sports.eventKinds));
  for (const k of kinds) ok(MD.defs.kind(k), "定義なし: " + k);
});
test("仕様の値を写している", () => {
  eq(MD.defs.kind("athletics_sprint").p["瞬発力"], 3);
  eq(MD.defs.kind("athletics_sprint").t["スタート反応"], 3);
  eq(MD.defs.kind("Swimming").t["水感覚"], 3);
  eq(MD.defs.kind("Figure Skating").p["美的感覚"], 3);
  eq(MD.defs.kind("Shooting").p["精神力"], 3);
  eq(MD.defs.kind("gymnastics_artistic").p["平衡感覚"], 3);
  eq(MD.defs.kind("athletics_distance").t["適応力"], 1);
  ok(MD.defs.kind("Shooting").tagHeavy);
  ok(!MD.defs.kind("Swimming").tagHeavy);
});
test("16能力・28スキル", () => { eq(MD.PARAMS.length, 16); eq(MD.TAGS.length, 28); });
test("重みに出てくる名前は一覧にある", () => {
  for (const k of new Set(Object.values(MD_DATA.sports.eventKinds))) {
    const d = MD.defs.kind(k);
    Object.keys(d.p).forEach(n => ok(MD.PARAMS.includes(n), k + ":" + n));
    Object.keys(d.t).forEach(n => ok(MD.TAGS.includes(n), k + ":" + n));
  }
});
test("使われない能力が無い・動体視力は22競技", () => {
  const kinds = [...new Set(Object.values(MD_DATA.sports.eventKinds))];
  for (const n of MD.PARAMS) ok(kinds.some(k => MD.defs.kind(k).p[n]), "未使用: " + n);
  eq(kinds.filter(k => MD.defs.kind(k).p["動体視力"]).length, 22);
});
test("代表の区分", () => {
  eq(MD.defs.mainKind("Athletics"), "athletics_sprint");
  eq(MD.defs.mainKind("Swimming"), "Swimming");
  eq(MD.defs.mainKind("Judo"), "Judo");
  for (const s of MD_DATA.sports.sports) ok(MD.defs.kind(MD.defs.mainKind(s.key)), "代表なし: " + s.key);
});
