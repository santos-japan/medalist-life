// 時代と国の条件(段階4、2026-12-09 サトシさん OK)。出典は 40_Resources/リサーチ/2026-12-09_世界大会の時代の条件.md。
(function (MD) {
  // 1988 年の大会からプロが出られるようになったので、1987 年までをアマチュア規定の時代とする
  const amateur = year => year <= 1987;
  // 0: 検査なし(1967 年まで)、1: 1968〜1999 年、2: 2000 年から(血液の検査・大会の外の検査)
  const testing = year => (year <= 1967 ? 0 : year <= 1999 ? 1 : 2);
  const DETECT = [0, 0.18, 0.35];
  const detectProb = year => DETECT[testing(year)];
  // 東ドイツの国の計画(1974〜)。東西ドイツを1つにまとめているので、ドイツ全体にかかる近似
  const stateDoping = (countryKey, year) => countryKey === "germany" && year >= 1974 && year <= 1989;
  // 国の支援制度が出やすい国と時代(仮の決め方): ソ連 1952〜1991、ドイツ 1949〜1990、豊かな国は 1970 年から
  function statePrograms(countryKey, year) {
    if (countryKey === "russia") return year >= 1952 && year <= 1991;
    if (countryKey === "germany" && year >= 1949 && year <= 1990) return true;
    return year >= 1970 && MD.data.gdp(countryKey, year) >= 15000;
  }
  const inWar = y => (y >= 1914 && y <= 1918) || (y >= 1939 && y <= 1945);
  // 国の名前が変わる年(前後1年)。名前の表は MD_DATA.countriesJa
  function regimeChange(countryKey, year) {
    const c = (window.MD_DATA.countriesJa || {})[countryKey];
    if (!c) return false;
    return c.era.some(([a, b]) => Math.abs(year - a) <= 1 || Math.abs(year - (b + 1)) <= 1);
  }
  // その国が from〜to 年のあいだに、一度でも大会に参加したか
  let yearsOf = null;
  function participatedBetween(countryKey, from, to) {
    if (!yearsOf) {
      yearsOf = {};
      for (const c of MD.data.countries()) yearsOf[c.key] = [];
      for (const e of window.MD_DATA.editions.editions) {
        if (e.cancelled || e.year === 1906) continue;
        for (const c of MD.data.countries()) if (c.nocs.some(n => e.nocs.includes(n))) yearsOf[c.key].push(e.year);
      }
    }
    return (yearsOf[countryKey] || []).some(y => y >= from && y <= to);
  }

  MD.era = { amateur, testing, detectProb, stateDoping, statePrograms, inWar, regimeChange, participatedBetween };
})(window.MD);
