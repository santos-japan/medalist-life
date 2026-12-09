// 調整した数値。決め方は docs/2026-12-05-phase2-calibration.md。
// 決定済みの初期値(2026-12-05 サトシさん OK): K、上限 C の平均とばらつき。
// 2026-12-06 サトシさん OK: 金の差を 6 → 8、15 歳未満の死亡率を 3 分の 1。
// 2026-12-09: 早く始める道と親の出来事を入れて測り直し、決勝のラインを全部 0.5、体操はさらに 0.5 上げた。
(function (MD) {
  MD.tuning = {
    K: { param: 0.6, tag: 0.9, spec: 0.45 },  // 育つ速さ
    C_MEAN: 80, C_SD: 10.2,                    // 上限 C(40〜100 に収める)
    M_DEFAULT: 86, M_TEAM: 82,                 // 決勝のライン(全体・団体)
    // 競技ごとの決勝のライン(上手な遊び方のメダル率が全体から大きく外れる競技だけ)。団体は "競技/team"
    M: {
      Shooting: 91, Equestrianism: 90, "Art Competitions": 90, Sailing: 89,
      "Ski Jumping": 88, Wrestling: 88, Weightlifting: 88, Archery: 87,
      Boxing: 85, Gymnastics: 83.5, "Synchronized Swimming": 78, "Hockey/team": 83,
    },
    GOLD_GAP: 8, S_SCALE: 4,                   // 金のライン M + 8、ばらつき 4
    CHILD_DEATH: 1 / 3,                        // 15 歳未満の死亡率の倍率
    PARENT: { p: 0.3, ageFrom: 3, ageTo: 5 },  // 親が競技をすすめる出来事(2026-12-09、仮の値)
    // 出来事(段階4、2026-12-09、仮の値): 節目ごとに出す確率、1人生の上限、これ以上の節目では出さない
    EVENTS: { p: { child: 0.5, train: 0.65, after: 0.7, retire: 0.9 }, max: 10, nodeCap: 30 },
  };
})(window.MD);
