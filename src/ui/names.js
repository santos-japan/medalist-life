// 名前(仕様 §14)と国名の表示。名前はローマ字の「名 姓」。
(function (MD) {
  // 国の名前のファイルが読めないときの仮の一覧(国に依らない、よくある名前)
  const FALLBACK_FIRST_M = ["Alex", "Daniel", "David", "Leo", "Adam", "Victor", "Martin", "Samuel", "Oscar", "Hugo",
    "Felix", "Omar", "Ivan", "Marco", "Paul", "Elias", "Noah", "Adrian", "Tomas", "Karim"];
  const FALLBACK_FIRST_F = ["Anna", "Maria", "Sofia", "Elena", "Laura", "Nina", "Clara", "Lina", "Sara", "Mila",
    "Eva", "Julia", "Amira", "Rosa", "Alice", "Nora", "Lea", "Irene", "Hana", "Vera"];
  const FALLBACK_LAST = ["Silva", "Novak", "Haddad", "Petrov", "Costa", "Moreau", "Rossi", "Berg", "Kovac", "Mendes",
    "Larsen", "Weber", "Santos", "Horvat", "Dubois", "Nagy", "Ortiz", "Falk", "Romero", "Adler"];

  function eraOf(year) {
    return year < 1948 ? "prewar" : year < 1972 ? "postwar" : year < 1996 ? "coldwar" : "modern";
  }

  // namesObj: MD_DATA.names[key](無ければ null)。時代は 20 歳のころで決める
  function make(rng, namesObj, sex, birth, used) {
    const p = namesObj && namesObj.pools && namesObj.pools[eraOf(birth + 20) + ":" + sex];
    const fallback = !(p && p.first && p.first.length && p.last && p.last.length);
    const firsts = fallback ? (sex === "M" ? FALLBACK_FIRST_M : FALLBACK_FIRST_F) : p.first;
    const lasts = fallback ? FALLBACK_LAST : p.last;
    const exclude = new Set((namesObj && namesObj.exclude) || []);
    let first, last, full;
    for (let i = 0; i < 50; i++) {
      first = rng.pick(firsts); last = rng.pick(lasts); full = first + " " + last;
      if (!exclude.has(full) && !(used && used.has(full))) break;
    }
    if (used) used.add(full);
    return { first, last, full, fallback };
  }

  function countryName(regionKey, year) {
    const c = (window.MD_DATA.countriesJa || {})[regionKey];
    if (!c) return regionKey;
    const hit = c.era.find(([a, b]) => year >= a && year <= b);
    return hit ? hit[2] : c.ja;
  }

  // 種目名。性別の差はなしにしたので、頭の「男子」「女子」は出さない(2026-12-09 サトシさん)
  function eventName(id) {
    const t = window.MD_DATA.eventJa && id != null ? window.MD_DATA.eventJa[id] : "";
    return t ? t.replace(/^(男子|女子)/, "") : "";
  }
  MD.names = { eraOf, make, countryName, eventName };
})(window.MD);
