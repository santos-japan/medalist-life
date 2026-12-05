// 競技区分ごとの能力の重み(◎=3、○=2)とスキルの重み(◎=3、○=2、△=1)。
// 出典: 仕様 §7.1(新しい3能力の供給源)・§7.3(能力の写像表)・§8.2/§8.3(スキルの割り当て)。
// 区分のキーは sports.json の eventKinds の値(競技キー、または athletics_sprint など)。
(function (MD) {
  MD.PARAMS = ["筋力", "瞬発力", "スピード", "心肺持久力", "筋持久力", "柔軟性", "敏捷性", "体幹",
    "回復力", "器用さ", "頑丈さ", "動体視力", "美的感覚", "平衡感覚", "リズム感覚", "精神力"];
  MD.TAGS = ["バランス感覚", "回転感覚", "空中感覚", "リズム感", "フォーム再現性",
    "スタート反応", "距離感", "精密照準", "風・環境読み",
    "対人の読み", "戦術眼", "ペース配分", "チーム連携",
    "本番集中力", "表現力", "度胸", "勝負勘",
    "水感覚", "雪氷感覚", "相棒感覚", "道具感覚", "ライン読み",
    "技術習得力", "自己管理", "適応力", "当たりの強さ", "連戦耐性", "終盤の粘り"];

  // [能力◎, 能力○, スキル◎, スキル○, スキル△](空白区切り)
  const T = {
    athletics_sprint: ["瞬発力 スピード", "筋力 回復力", "スタート反応", "本番集中力", "フォーム再現性 連戦耐性"],
    athletics_distance: ["心肺持久力", "筋持久力 回復力 頑丈さ", "ペース配分", "戦術眼 終盤の粘り", "適応力"],
    athletics_hurdles_walk: ["心肺持久力 筋持久力", "柔軟性 回復力", "ペース配分", "リズム感", "終盤の粘り"],
    athletics_jump: ["瞬発力", "スピード 体幹", "空中感覚", "スタート反応", "バランス感覚"],
    athletics_throw: ["筋力 瞬発力", "体幹", "フォーム再現性", "道具感覚", "バランス感覚 本番集中力"],
    athletics_combined: ["瞬発力 心肺持久力", "筋力 スピード 回復力 頑丈さ", "連戦耐性", "スタート反応 ペース配分 技術習得力", ""],
    Swimming: ["筋持久力 スピード", "心肺持久力 回復力", "水感覚 リズム感", "スタート反応 ペース配分 連戦耐性", ""],
    swimming_open_water: ["心肺持久力", "筋持久力 頑丈さ", "水感覚 ペース配分", "適応力 戦術眼 終盤の粘り", ""],
    Diving: ["瞬発力 柔軟性", "体幹 美的感覚", "回転感覚 空中感覚", "度胸 表現力", "水感覚"],
    "Synchronized Swimming": ["柔軟性 筋持久力 美的感覚", "心肺持久力 体幹", "リズム感 表現力", "チーム連携 水感覚 バランス感覚", ""],
    "Water Polo": ["筋力 心肺持久力", "筋持久力 頑丈さ", "チーム連携 水感覚", "対人の読み 当たりの強さ", "道具感覚"],
    gymnastics_artistic: ["柔軟性 体幹", "筋力 瞬発力 美的感覚", "バランス感覚 回転感覚", "空中感覚 表現力 フォーム再現性", "度胸"],
    gymnastics_rhythmic: ["柔軟性 美的感覚", "器用さ 体幹", "表現力 リズム感", "道具感覚 バランス感覚", ""],
    gymnastics_trampoline: ["瞬発力", "体幹 柔軟性", "空中感覚 回転感覚", "バランス感覚 本番集中力", ""],
    Fencing: ["敏捷性", "瞬発力 器用さ", "距離感 対人の読み", "道具感覚 スタート反応", "勝負勘"],
    Judo: ["筋力 敏捷性", "体幹 頑丈さ", "対人の読み バランス感覚", "当たりの強さ 距離感", "勝負勘"],
    Wrestling: ["筋力 筋持久力", "敏捷性 頑丈さ 回復力", "対人の読み 当たりの強さ", "バランス感覚 終盤の粘り", ""],
    Boxing: ["瞬発力 敏捷性", "心肺持久力 頑丈さ", "対人の読み 距離感", "終盤の粘り 当たりの強さ 勝負勘", ""],
    Taekwondo: ["敏捷性 瞬発力", "柔軟性", "距離感", "対人の読み スタート反応", "道具感覚"],
    karate_kata: ["瞬発力 敏捷性", "柔軟性 体幹", "フォーム再現性", "表現力 本番集中力", ""],
    karate_kumite: ["瞬発力 敏捷性", "柔軟性 体幹", "対人の読み", "距離感 スタート反応", ""],
    Weightlifting: ["筋力 瞬発力", "体幹 頑丈さ", "フォーム再現性 本番集中力", "バランス感覚 自己管理", ""],
    Shooting: ["器用さ 体幹", "", "精密照準 本番集中力", "フォーム再現性", "道具感覚"],
    Archery: ["器用さ", "筋力 体幹", "精密照準", "風・環境読み 本番集中力", "フォーム再現性"],
    cycling_track: ["瞬発力 スピード", "筋力 筋持久力", "スタート反応 戦術眼", "ペース配分", "道具感覚 連戦耐性"],
    cycling_road: ["心肺持久力", "筋持久力 回復力 頑丈さ", "ペース配分 戦術眼", "ライン読み 終盤の粘り", "チーム連携 風・環境読み"],
    cycling_bmx_mtb: ["瞬発力 敏捷性", "体幹 頑丈さ", "バランス感覚 ライン読み", "度胸 道具感覚 スタート反応", ""],
    Rowing: ["筋持久力 心肺持久力", "筋力 回復力", "リズム感 ペース配分", "チーム連携 水感覚 終盤の粘り", ""],
    canoe_sprint: ["筋持久力", "筋力 心肺持久力", "水感覚 リズム感", "ペース配分 道具感覚", ""],
    canoe_slalom: ["筋持久力", "筋力 心肺持久力", "ライン読み 水感覚", "バランス感覚 道具感覚", "勝負勘"],
    Sailing: ["体幹", "敏捷性 器用さ", "風・環境読み ライン読み", "相棒感覚 戦術眼", "バランス感覚 適応力"],
    Equestrianism: ["体幹", "器用さ", "相棒感覚", "バランス感覚 本番集中力 表現力 ライン読み", ""],
    "Modern Pentathlon": ["心肺持久力 瞬発力", "筋持久力 器用さ 回復力", "連戦耐性", "精密照準 水感覚 相棒感覚 技術習得力", ""],
    Triathlon: ["心肺持久力", "筋持久力 回復力 頑丈さ", "ペース配分", "水感覚 連戦耐性 終盤の粘り", "ライン読み"],
    Football: ["心肺持久力 敏捷性", "スピード 瞬発力 頑丈さ", "チーム連携 戦術眼", "対人の読み 距離感", "終盤の粘り 連戦耐性"],
    Basketball: ["敏捷性 瞬発力", "スピード 心肺持久力", "チーム連携", "距離感 対人の読み 戦術眼", "空中感覚"],
    volleyball: ["瞬発力", "敏捷性 筋力", "チーム連携", "空中感覚 スタート反応", "当たりの強さ"],
    volleyball_beach: ["瞬発力 敏捷性", "心肺持久力", "チーム連携", "適応力 対人の読み", "空中感覚"],
    Handball: ["瞬発力 筋力", "敏捷性 頑丈さ", "チーム連携", "距離感 当たりの強さ 対人の読み", ""],
    Hockey: ["心肺持久力 敏捷性", "器用さ スピード", "チーム連携 道具感覚", "戦術眼", "対人の読み"],
    Rugby: ["筋力 頑丈さ", "スピード 心肺持久力 瞬発力", "チーム連携 当たりの強さ", "対人の読み 戦術眼 終盤の粘り", ""],
    Baseball: ["瞬発力 器用さ", "筋力 敏捷性", "距離感", "チーム連携 本番集中力 道具感覚 勝負勘", ""],
    Softball: ["瞬発力 器用さ", "筋力 敏捷性", "距離感", "チーム連携 道具感覚", "本番集中力"],
    Tennis: ["敏捷性 器用さ", "心肺持久力 回復力 瞬発力", "対人の読み 距離感", "道具感覚 終盤の粘り 勝負勘", "連戦耐性"],
    "Table Tennis": ["敏捷性 器用さ", "瞬発力", "スタート反応 対人の読み", "道具感覚 距離感", ""],
    Badminton: ["敏捷性", "瞬発力 心肺持久力 器用さ", "対人の読み 道具感覚", "スタート反応 距離感", "終盤の粘り"],
    Golf: ["器用さ", "瞬発力 体幹", "精密照準 フォーム再現性", "風・環境読み ライン読み 本番集中力", ""],
    "Figure Skating": ["柔軟性 瞬発力 美的感覚", "体幹 筋持久力", "表現力 回転感覚", "雪氷感覚 バランス感覚", "度胸"],
    "Speed Skating": ["スピード 筋持久力", "心肺持久力 体幹", "雪氷感覚 ペース配分", "リズム感 終盤の粘り", "ライン読み"],
    "Short Track Speed Skating": ["スピード 敏捷性", "瞬発力 体幹", "雪氷感覚 戦術眼", "対人の読み バランス感覚 勝負勘", "当たりの強さ"],
    "Alpine Skiing": ["体幹 敏捷性", "筋力 瞬発力 頑丈さ", "雪氷感覚 ライン読み", "度胸 風・環境読み バランス感覚", ""],
    "Cross Country Skiing": ["心肺持久力 筋持久力", "回復力", "ペース配分 雪氷感覚", "リズム感 終盤の粘り", "道具感覚"],
    "Ski Jumping": ["瞬発力 体幹", "", "空中感覚 風・環境読み", "度胸 本番集中力", "バランス感覚"],
    "Nordic Combined": ["心肺持久力 瞬発力", "筋持久力", "ペース配分 空中感覚", "雪氷感覚 連戦耐性", ""],
    Biathlon: ["心肺持久力", "器用さ 体幹", "ペース配分 精密照準", "雪氷感覚 本番集中力", "終盤の粘り"],
    "Freestyle Skiing": ["瞬発力 柔軟性", "体幹 敏捷性", "空中感覚 回転感覚", "雪氷感覚 度胸 表現力", ""],
    Snowboarding: ["体幹 敏捷性", "瞬発力 柔軟性", "バランス感覚 雪氷感覚", "回転感覚 空中感覚 表現力", "度胸"],
    Bobsleigh: ["瞬発力 筋力", "スピード", "雪氷感覚 ライン読み", "スタート反応 チーム連携", "相棒感覚"],
    Luge: ["体幹", "瞬発力 頑丈さ", "雪氷感覚 ライン読み", "バランス感覚 本番集中力", "度胸"],
    Skeleton: ["体幹", "瞬発力 頑丈さ", "雪氷感覚", "度胸 スタート反応 ライン読み", ""],
    Curling: ["器用さ", "体幹", "精密照準 戦術眼", "雪氷感覚 チーム連携 道具感覚", ""],
    Skateboarding: ["敏捷性 体幹", "瞬発力 頑丈さ", "バランス感覚", "空中感覚 回転感覚 表現力 度胸", ""],
    "Sport Climbing": ["筋持久力 柔軟性", "筋力 体幹", "ライン読み バランス感覚", "フォーム再現性 本番集中力", "度胸"],
    Surfing: ["体幹 敏捷性", "瞬発力", "風・環境読み バランス感覚", "適応力 ライン読み 戦術眼", "勝負勘"],
    Breaking: ["瞬発力 柔軟性 美的感覚", "筋力 体幹", "表現力 リズム感", "回転感覚 空中感覚 勝負勘", ""],
    "Ski Mountaineering": ["心肺持久力", "筋持久力 頑丈さ", "ペース配分 雪氷感覚", "適応力 ライン読み 終盤の粘り", ""],
    // §8.3 ネタ枠・廃止競技: 能力の重みなし(芸術競技だけ美的感覚◎)
    "Art Competitions": ["美的感覚", "", "表現力", "", ""],
    "Tug-Of-War": ["", "", "チーム連携 リズム感", "", ""],
    Polo: ["", "", "相棒感覚 チーム連携", "", ""],
    Cricket: ["", "", "チーム連携 距離感", "", ""],
    Croquet: ["", "", "精密照準", "", ""],
    Roque: ["", "", "精密照準", "", ""],
    "Basque Pelota": ["", "", "距離感 道具感覚", "", ""],
    "Jeu De Paume": ["", "", "距離感 対人の読み", "", ""],
    Racquets: ["", "", "距離感 対人の読み", "", ""],
    Lacrosse: ["", "", "チーム連携 道具感覚", "", ""],
    Motorboating: ["", "", "相棒感覚 ライン読み", "", ""],
    Alpinism: ["", "", "ペース配分 適応力", "", ""],
    "Military Ski Patrol": ["", "", "ペース配分 精密照準", "", ""],
    Aeronautics: ["", "", "相棒感覚", "", ""],
    // 仕様の表に無い(作る人の判断。報告に書いた)
    "Ice Hockey": ["筋力 敏捷性", "スピード 頑丈さ", "チーム連携 雪氷感覚", "当たりの強さ 道具感覚", ""],
  };
  T["Rugby Sevens"] = T.Rugby; // §8.3: 7人制はラグビー行で処理

  // 新しい3能力(§7.1 の「主な供給源」)と、写像表に抜けていた動体視力(§7.1 の供給源。仮置き)
  const EXTRA = {
    平衡感覚: [["gymnastics_artistic", "Skateboarding", "Surfing", "Snowboarding"],
      ["Alpine Skiing", "Freestyle Skiing", "Figure Skating", "gymnastics_trampoline", "Diving",
        "gymnastics_rhythmic", "cycling_bmx_mtb", "Equestrianism"]],
    リズム感覚: [["Synchronized Swimming", "gymnastics_rhythmic", "Breaking"],
      ["Rowing", "Swimming", "Cross Country Skiing", "Speed Skating", "canoe_sprint", "Figure Skating"]],
    精神力: [["Shooting", "Archery"],
      ["Golf", "Biathlon", "Curling", "Weightlifting", "Ski Jumping", "Diving", "Equestrianism", "Modern Pentathlon"]],
    動体視力: [[],
      ["Football", "Basketball", "volleyball", "volleyball_beach", "Handball", "Hockey", "Ice Hockey",
        "Rugby", "Rugby Sevens", "Water Polo", "Baseball", "Softball", "Tennis", "Table Tennis", "Badminton",
        "Boxing", "Fencing", "Judo", "Wrestling", "Taekwondo", "karate_kumite", "Shooting"]],
  };

  // 区分 → 競技キー(分かれている競技だけ)
  const PARENT = {
    athletics_: "Athletics", swimming_open_water: "Swimming", gymnastics_: "Gymnastics",
    cycling_: "Cycling", canoe_: "Canoeing", karate_: "Karate", volleyball: "Volleyball",
  };
  const MAIN = {
    Athletics: "athletics_sprint", Cycling: "cycling_track", Canoeing: "canoe_sprint",
    Gymnastics: "gymnastics_artistic", Karate: "karate_kumite", Volleyball: "volleyball",
  };
  // いつも団体で戦う競技(それ以外は種目ごとに editions の team で決める)
  const TEAM = new Set(["Football", "Basketball", "volleyball", "volleyball_beach", "Handball", "Hockey",
    "Ice Hockey", "Rugby", "Rugby Sevens", "Water Polo", "Baseball", "Softball", "Polo", "Cricket",
    "Lacrosse", "Tug-Of-War"]);

  const words = s => (s ? s.split(" ") : []);
  const sportOf = k => {
    for (const pre in PARENT) if (k.startsWith(pre)) return PARENT[pre];
    return k;
  };
  const tagGroupOf = sportKey => {
    const s = (MD_DATA.sports.sports || []).find(x => x.key === sportKey);
    return s ? s.tagGroup : null;
  };

  const cache = {};
  function build(k) {
    const row = T[k];
    if (!row) return null;
    const p = {}, t = {};
    words(row[1]).forEach(n => { p[n] = 2; });
    words(row[0]).forEach(n => { p[n] = 3; });
    for (const n in EXTRA) {
      if (EXTRA[n][1].includes(k)) p[n] = Math.max(p[n] || 0, 2);
      if (EXTRA[n][0].includes(k)) p[n] = 3;
    }
    words(row[4]).forEach(n => { t[n] = 1; });
    words(row[3]).forEach(n => { t[n] = 2; });
    words(row[2]).forEach(n => { t[n] = 3; });
    const g = tagGroupOf(sportOf(k));
    return { key: k, sport: sportOf(k), p, t, tagHeavy: g === "A" || g === "B", team: TEAM.has(k) ? true : null };
  }

  MD.defs = {
    kind(k) { return cache[k] || (cache[k] = build(k)); },
    mainKind(sportKey) { return MAIN[sportKey] || sportKey; },
    sportOf,
  };
})(window.MD);
