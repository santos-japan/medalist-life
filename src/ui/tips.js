// 「実は…」の豆知識(英語の名前は tips、2026-12-09 サトシさん OK)。
// 史実の出典は vault の 40_Resources/リサーチ/2026-12-09_実は豆知識の史実.md。番号はそのノートの表と同じ。
// 出すのは、大会の記事(判断の画面)と出来事の画面だけ。1つの画面に1つまでで、上から順に最初に合ったものを出す。
(function (MD) {
  const gate = s => s.node === "decide" && s.gamesResult ? s.gamesResult.gate : null;
  const year = s => (s.gamesResult ? s.gamesResult.year : s.a.year);
  const absent = (s, keys, years) => gate(s) === "boycott" && (!keys || keys.includes(s.a.countryKey)) && (!years || years.includes(year(s)));
  const ran = s => s.node === "decide" && s.gamesResult && !["boycott", "cancelled"].includes(s.gamesResult.gate);
  const ev = (s, key) => s.node === "event" && s.evKey === key;
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // 国や年が決まっているものを先に、広く当てはまるものをあとに並べる
  const list = [
    { id: 1, when: s => absent(s, ["germany"], [1920, 1924]),
      text: "第一次世界大戦のあと、ドイツは戦争を起こした側とされ、1920年と1924年の大会に招かれませんでした。" },
    { id: 2, when: s => absent(s, ["germany"], [1948]),
      text: "第二次世界大戦のあと、ドイツの大会委員会は連合国によって解散させられていました。正式な委員会がなかったため、1948年の大会には招かれませんでした。" },
    { id: 3, when: s => absent(s, ["japan"], [1948]),
      text: "第二次世界大戦のあと、日本はドイツと同じく1948年の大会に招かれませんでした。" },
    { id: 8, when: s => absent(s, ["south_africa"], range(1964, 1988)),
      text: "南アフリカは、人種によって人々を分ける政策(アパルトヘイト)のため、1964年から大会に出られませんでした。政策が終わり、1992年に復帰しました。" },
    { id: 9, when: s => absent(s, ["zimbabwe"], [1972]),
      text: "当時のローデシアは、アフリカ諸国の抗議を受けて招待が取り消され、1972年の大会に出られませんでした。" },
    { id: 10, when: s => absent(s, ["china"], range(1956, 1980)),
      text: "中国は台湾の扱いをめぐって大会を運営する国際組織と対立し、1958年に組織を離れました。1979年に解決し、夏の大会に戻ったのは1984年です。" },
    { id: 17, when: s => absent(s, ["russia"], range(1920, 1948)),
      text: "革命のあと、ソ連は考え方の違いから長いあいだ国際大会に参加しませんでした。初めて出場したのは1952年の大会です。" },
    { id: 19, when: s => absent(s, ["serbia"], [1992]),
      text: "1992年、ユーゴスラビアは国として出場できず、団体競技にも出られませんでした。個人の選手だけが「独立参加選手」として大会に出ました。" },
    { id: 20, when: s => absent(s, ["iraq", "lebanon"], [1956]),
      text: "1956年、スエズ運河をめぐってイギリス・フランス・イスラエルが軍を動かしました。これに抗議して、エジプト・イラク・レバノンが大会を欠場しました。" },
    { id: 21, when: s => absent(s, ["north_korea", "cuba", "ethiopia"], [1988]),
      text: "北朝鮮は韓国との共同開催を求めましたが認められず、1988年の大会への参加を取りやめました。キューバやエチオピアも同調しました。" },
    { id: 5, when: s => absent(s, null, [1980]) && !["russia", "taiwan"].includes(s.a.countryKey),
      text: "1979年にソ連がアフガニスタンに侵攻したことに抗議して、アメリカの呼びかけで60を超える国が1980年の大会への参加を取りやめました。" },
    { id: 6, when: s => absent(s, null, [1984]),
      text: "1984年の大会には、ソ連と東側の13か国が参加しませんでした。4年前の参加取りやめへの仕返しだと受け止められています。" },
    { id: 7, when: s => absent(s, null, [1976]) && !["taiwan", "zimbabwe"].includes(s.a.countryKey),
      text: "人種で人々を分ける政策をとっていた南アフリカに、ニュージーランドのラグビー代表が遠征しました。これに抗議して、アフリカの22か国などが1976年の大会を欠場しました。" },
    // 世界大戦のあとの大会で、自国が出られなかったとき(2026-12-09 サトシさん「戦争で出られないときは必ず解説」)
    { id: 23, when: s => absent(s, null, [1920]),
      text: "第一次世界大戦のあとの1920年の大会には、戦争で負けた側のドイツ・オーストリア・ハンガリー・ブルガリア・トルコが招かれませんでした。" },
    { id: 24, when: s => absent(s, null, [1948]),
      text: "1948年は、第二次世界大戦が終わって3年後の大会でした。ドイツと日本は招かれず、ソ連も参加しませんでした。" },
    { id: 4, when: s => gate(s) === "cancelled",
      text: "近代の世界大会が中止になったのは、1916年・1940年・1944年だけです。どれも世界大戦が理由でした。" },
    { id: 22, when: s => gate(s) === "noWomen",
      text: "女性が初めて世界大会に出たのは1900年で、997人の選手のうち22人でした。2024年の大会では、男女の数が同じになりました。" },
    { id: 11, when: s => ran(s) && s.a.countryKey === "taiwan" && year(s) >= 1984,
      text: "台湾は1984年から「チャイニーズ・タイペイ」という名前で大会に出ています。1979年に決まった、わざとあいまいにした呼び名です。" },
    { id: 12, when: s => ran(s) && s.a.countryKey === "germany" && year(s) >= 1956 && year(s) <= 1964,
      text: "1956年から1964年まで、東西に分かれたドイツは1つの合同チームで大会に出ていました。別々のチームになったのは1968年からです。" },
    { id: 18, when: s => ran(s) && s.a.countryKey === "russia" && year(s) === 1992,
      text: "1992年、ソ連が解体したあとの12の国は「合同チーム」として1つになって大会に出ました。バルト三国は加わりませんでした。" },
    { id: 13, when: s => ev(s, "dope") && s.a.countryKey === "germany" && s.a.year >= 1974 && s.a.year <= 1989,
      text: "東ドイツは1974年から、国の計画として選手に薬を使わせていました。秘密警察が見張り、関わった選手は1万人にのぼるともいわれます。このゲームでは、東西ドイツを1つの国として扱っています。" },
    { id: 14, when: s => ev(s, "dope") && s.a.year <= 1967,
      text: "世界大会で薬物の検査が始まったのは1968年です。それより前は、薬を使っても検査で見つかることはありませんでした。" },
    { id: 15, when: s => ev(s, "amateur"),
      text: "1912年の大会で金メダルを2つ取った選手が、以前に野球で少しお金をもらっていたと分かり、翌年メダルを取り消されました。名誉が完全に戻ったのは2022年です。" },
    { id: 16, when: s => ev(s, "sponsor") && s.a.year >= 1988,
      text: "プロ選手の出場は、1980年代後半から競技ごとに認められるようになりました。テニスでは1988年の大会からプロが出場しています。" },
  ];

  // その画面に出す豆知識の文(無ければ null)
  function pick(s) {
    if (!s || !s.a || s.done) return null;
    const t = list.find(x => x.when(s));
    return t ? t.text : null;
  }

  MD.tips = { list, pick };
})(window.MD);
