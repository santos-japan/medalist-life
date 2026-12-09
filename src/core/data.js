// データの読み出し・補間・欠けの補い・外部効率 E。すべて MD.data の下。
// 国は region(同じ国の流れ: ソ連とロシア、東西ドイツなど)で1つにまとめる。
// まとめ方は仕様 §17-12 で未決定のため仮決め(段階2の報告で確認する)。
(function (MD) {
  const D = () => window.MD_DATA;
  // 国不明・難民選手団・個人参加は、生まれる国にしない
  const EXCLUDE_NOCS = new Set(["", "EOR", "ROT", "IOA", "UNK"]);
  const TIER_BONUS = { S: 0.12, A: 0.09, B: 0.06, C: 0.03, D: 0 };
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const regionKey = r => r.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

  // ---- 国 ----
  let countryList = null, byKey = null, nocToKey = null;
  function initCountries() {
    if (countryList) return;
    const groups = {};
    nocToKey = {};
    for (const [noc, v] of Object.entries(D().env)) {
      if (EXCLUDE_NOCS.has(noc) || !v.region) continue;
      const key = regionKey(v.region);
      (groups[key] = groups[key] || { key, region: v.region, nocs: [] }).nocs.push(noc);
      nocToKey[noc] = key;
    }
    countryList = Object.values(groups).sort((a, b) => a.region < b.region ? -1 : 1);
    byKey = {};
    countryList.forEach(c => { byKey[c.key] = c; });
  }
  function country(key) { initCountries(); return byKey[key]; }

  // 国の系列は、その系列を持つ NOC のうち、NOC と iso3 が同じもの(今の国)を優先して使う
  function seriesOf(countryKey, field) {
    const c = country(countryKey);
    if (!c) return null;
    let best = null;
    for (const noc of c.nocs) {
      const v = D().env[noc];
      if (!v || !v[field]) continue;
      if (!best || v.iso3 === noc) best = v[field];
      if (v.iso3 === noc) break;
    }
    return best;
  }

  // ---- 系列の値 ----
  // 配列型 {from, v[]}: 範囲外は端の値
  function arrayAt(s, year) {
    const i = clamp(Math.round(year) - s.from, 0, s.v.length - 1);
    return s.v[i];
  }
  // 年ごとの飛び飛び型 {"1950": x, …}: 直線補間、範囲外は端の値
  const sortedCache = new WeakMap();
  function sparseAt(s, year) {
    let pts = sortedCache.get(s);
    if (!pts) {
      pts = Object.keys(s).map(Number).sort((a, b) => a - b).map(y => [y, s[y]]);
      sortedCache.set(s, pts);
    }
    if (year <= pts[0][0]) return pts[0][1];
    const last = pts[pts.length - 1];
    if (year >= last[0]) return last[1];
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= year) lo = m; else hi = m; }
    const [y0, v0] = pts[lo], [y1, v1] = pts[hi];
    return v0 + (v1 - v0) * (year - y0) / (y1 - y0);
  }
  const valueAt = (s, year) => (Array.isArray(s.v) ? arrayAt(s, year) : sparseAt(s, year));

  // 国に系列が無いときは、同じ年の全国の中央値
  const medianCache = {};
  function worldMedian(field, year) {
    const k = field + ":" + year;
    if (k in medianCache) return medianCache[k];
    initCountries();
    const vals = [];
    for (const c of countryList) {
      const s = seriesOf(c.key, field);
      if (s) vals.push(valueAt(s, year));
    }
    vals.sort((a, b) => a - b);
    const n = vals.length;
    const m = n ? (n % 2 ? vals[(n - 1) / 2] : (vals[n / 2 - 1] + vals[n / 2]) / 2) : NaN;
    return (medianCache[k] = m);
  }
  function lookup(countryKey, field, year) {
    const s = seriesOf(countryKey, field);
    return s ? valueAt(s, year) : worldMedian(field, year);
  }

  // ---- 大会 ----
  let sportEditions = null;
  function initEditions() {
    if (sportEditions) return;
    sportEditions = {};
    const ev = D().editions.events;
    for (const e of D().editions.editions) {
      if (e.year === 1906 || e.cancelled) continue;
      const sports = new Set(e.events.map(id => ev[id].sport));
      for (const s of sports) (sportEditions[s] = sportEditions[s] || []).push(e);
    }
  }

  const tierOf = s => (s >= 0.20 ? "S" : s >= 0.10 ? "A" : s >= 0.04 ? "B" : s >= 0.01 ? "C" : "D");
  // 大会の年の並び ys で、year にいちばん近い位置(端は端の値)と、year より前の最後の位置(無ければ -1)
  function nearestIdx(ys, year) {
    let best = 0;
    for (let i = 1; i < ys.length; i++) if (Math.abs(ys[i] - year) < Math.abs(ys[best] - year)) best = i;
    return best;
  }
  function pastIdx(ys, year) { let i = -1; while (i + 1 < ys.length && ys[i + 1] < year) i++; return i; }
  // その年の大会で、その NOC がその競技に選手を出したか(大会の参加国と、競技が行われたかで近似)
  function editionEntered(sportKey, noc, year) {
    initEditions();
    return (sportEditions[sportKey] || []).some(ed => ed.year === year && ed.nocs.includes(noc));
  }

  MD.data = {
    regionKey,
    countries() { initCountries(); return countryList; },
    country,
    countryOfNoc(noc) { initCountries(); return nocToKey[noc] || null; },

    // その競技が行われた大会と、行われていた期間の中の同じ季節の中止大会(1906 年は除く)
    editionsFor(sportKey, season) {
      initEditions();
      const held = (sportEditions[sportKey] || []).filter(e => e.season === season);
      if (!held.length) return [];
      const first = held[0].year, last = held[held.length - 1].year;
      const cancelled = D().editions.editions.filter(e =>
        e.cancelled && e.season === season && e.year > first && e.year < last);
      return held.concat(cancelled).sort((a, b) => a.year - b.year);
    },
    participates(countryKey, edition) {
      const c = country(countryKey);
      return !!c && !edition.cancelled && c.nocs.some(n => edition.nocs.includes(n));
    },
    womenFrom(sportKey) {
      const s = D().sports.sports.find(x => x.key === sportKey);
      return s ? s.womenFrom : null;
    },
    sport(sportKey) { return D().sports.sports.find(x => x.key === sportKey) || null; },

    // region 内の NOC の share を足して段階を決める(段階1と同じ区切り)。
    // year を渡すと、その年の前後の大会で数えた「その時代の本当の強さ」(判定に使う。2026-12-10 サトシさん「国の強さを時代によって変更して」)。
    // year を省くと全時代の合計(前と同じ)
    share(sportKey, countryKey, year) {
      const c = country(countryKey);
      if (!c) return 0;
      const e = year != null && D().strengthEra && D().strengthEra[sportKey];
      if (e) {
        const i = nearestIdx(e.y, year);
        return c.nocs.reduce((sum, n) => sum + (e.t[n] ? e.t[n][i] : 0), 0) / 1000;
      }
      const t = D().strength[sportKey];
      if (!t) return 0;
      return c.nocs.reduce((sum, n) => sum + (t[n] ? t[n][0] : 0), 0);
    },
    // その年の時点で分かっている実績(year より前の大会、さかのぼって 11 年まで)。画面のヒント用で、未来の結果を含まない。
    // 一度も出ていない・その競技の大会がまだ無いときは null
    knownShare(sportKey, countryKey, year) {
      const c = country(countryKey), e = D().strengthEra && D().strengthEra[sportKey];
      if (!c || !e) return null;
      const i = pastIdx(e.y, year);
      if (i < 0) return null;
      let sum = 0, any = false;
      for (const n of c.nocs) { const v = e.p[n] ? e.p[n][i] : -1; if (v >= 0) { sum += v; any = true; } }
      // メダルが無い国は p に載っていない。その大会に選手を出していれば 0 として扱う
      if (!any && c.nocs.some(n => editionEntered(sportKey, n, e.y[i]))) return 0;
      return any ? sum / 1000 : null;
    },
    knownTier(sportKey, countryKey, year) {
      const s = MD.data.knownShare(sportKey, countryKey, year);
      return s == null ? null : tierOf(s);
    },
    // 勢い: 今わかる実績と、その 12 年前に分かっていた実績の差。1 伸びている / 0 / -1 落ちている。比べられなければ null
    trend(sportKey, countryKey, year) {
      const now = MD.data.knownShare(sportKey, countryKey, year);
      if (now == null) return null;
      const before = MD.data.knownShare(sportKey, countryKey, year - 12);
      if (before == null) return now >= 0.01 ? 1 : null;
      const d = now - before, th = Math.max(0.02, 0.3 * before);
      return d >= th ? 1 : d <= -th ? -1 : 0;
    },
    // その競技に選手を出した国の数(大会の年。year に近い大会の値、データの先は最後の値)。known なら year より前の大会
    field(sportKey, year, known) {
      const e = D().strengthEra && D().strengthEra[sportKey];
      if (!e) return null;
      const i = known ? pastIdx(e.y, year) : nearestIdx(e.y, year);
      return i < 0 ? null : e.f[i];
    },
    // 時代による難しさ: 出場国が少ない時代ほどメダルのラインが下がる(作る人の判断。値は MD.tuning.ERA)
    fieldShift(sportKey, year) {
      const e = D().strengthEra && D().strengthEra[sportKey], T = MD.tuning.ERA;
      if (!e || year == null) return 0;
      const last = e.f.slice(-3), ref = last.reduce((x, y) => x + y, 0) / last.length;
      const f = MD.data.field(sportKey, year);
      return clamp(T.k * Math.log(f / ref), T.lo, T.hi);
    },
    // いちばん寒い月の平均気温(℃、1991〜2020年の平均。World Bank CCKP / CRU TS 4.08)。無ければ null
    coldestC(countryKey) {
      const c = country(countryKey), cl = D().climate || {};
      if (!c) return null;
      let best = null;
      for (const noc of c.nocs) {
        if (cl[noc] == null) continue;
        if (best == null || D().env[noc].iso3 === noc) best = cl[noc];
        if (D().env[noc].iso3 === noc) break;
      }
      return best;
    },
    // 雪のある国か(5歳の教室の出し分けに使う。仮の値は MD.tuning.SNOW)
    snowy(countryKey) {
      const T = MD.tuning.SNOW, cold = MD.data.coldestC(countryKey);
      if (cold != null && cold <= T.coldC) return true;
      // 冬の大会で行われたことがある競技(フィギュアとアイスホッケーは夏の大会でも行われた)
      return D().sports.sports.some(sp => sp.seasons.includes("Winter") && MD.data.share(sp.key, countryKey) >= T.share);
    },
    tier(sportKey, countryKey, year) { return tierOf(MD.data.share(sportKey, countryKey, year)); },

    // 1896 未満は 1896、1996 より後は 1996 の値(配列の端)
    heightMean(countryKey, sex, birthYear) {
      return lookup(countryKey, sex === "M" ? "heightM" : "heightW", birthYear);
    },
    bmiMean(countryKey, sex, year) {
      return lookup(countryKey, sex === "M" ? "bmiM" : "bmiW", year);
    },
    gdp(countryKey, year) { return lookup(countryKey, "gdp", year); },
    life(countryKey, year) { return lookup(countryKey, "life", year); },
    u5(countryKey, year) { return lookup(countryKey, "u5", year); },

    // 外部効率 E(作る人の判断。仕様は範囲 0.7〜1.3 と材料だけを決めている)
    efficiency({ countryKey, sportKey, year, coach, camp }) {
      const g = MD.data.gdp(countryKey, year);
      const gdpNorm = clamp((Math.log10(g) - 3.0) / 1.3, 0, 1);
      const e = 0.75 + 0.35 * gdpNorm + TIER_BONUS[MD.data.tier(sportKey, countryKey, year)]
        + (coach ? 0.08 : 0) + (camp ? 0.10 : 0);
      return clamp(e, 0.7, 1.3);
    },

    // data/game/js/names/<key>.js を読んで done(names) を呼ぶ。base はページから data/ への道筋
    loadNames(regionKeyArg, done, base) {
      const have = D().names && D().names[regionKeyArg];
      if (have) { done(have); return; }
      const el = document.createElement("script");
      el.src = (base || "") + "data/game/js/names/" + regionKeyArg + ".js";
      el.onload = () => done((D().names || {})[regionKeyArg] || null);
      el.onerror = () => done(null);
      document.head.appendChild(el);
    },
  };
})(window.MD);
