// 調整した数値。決め方は docs/2026-12-05-phase2-calibration.md。
// 決定済みの初期値(2026-12-05 サトシさん OK): K、上限 C の平均とばらつき。
// 2026-12-06 サトシさん OK: 金の差を 6 → 8、15 歳未満の死亡率を 3 分の 1。
// 2026-12-09: 早く始める道と親の出来事を入れて測り直し、決勝のラインを全部 0.5、体操はさらに 0.5 上げた。
// 2026-12-09(段階4): 出来事23種を入れて測り直し、決勝のラインを全部 2 下げた。
(function (MD) {
  MD.tuning = {
    K: { param: 0.6, tag: 0.9, spec: 0.45 },  // 育つ速さ
    C_MEAN: 80, C_SD: 10.2,                    // 上限 C(40〜100 に収める)
    M_DEFAULT: 84, M_TEAM: 80,                 // 決勝のライン(全体・団体)
    // 競技ごとの決勝のライン(上手な遊び方のメダル率が全体から大きく外れる競技だけ)。団体は "競技/team"
    M: {
      Shooting: 89, Equestrianism: 88, "Art Competitions": 88, Sailing: 87,
      "Ski Jumping": 86, Wrestling: 86, Weightlifting: 86, Archery: 85,
      Boxing: 83, Gymnastics: 81.5, "Synchronized Swimming": 76, "Hockey/team": 81,
    },
    GOLD_GAP: 8, S_SCALE: 4,                   // 金のライン M + 8、ばらつき 4
    CHILD_DEATH: 1 / 3,                        // 15 歳未満の死亡率の倍率
    PARENT: { p: 0.3, ageFrom: 3, ageTo: 5 },  // 親が競技をすすめる出来事(2026-12-09、仮の値)
    // 雪のある国: いちばん寒い月の平均気温が coldC ℃ 以下か、冬の競技のどれかでメダルの割合が share 以上(2026-12-09、仮の値)
    SNOW: { coldC: 8, share: 0.01 },
    // 出来事(段階4、2026-12-09、仮の値): 節目ごとに出す確率、1人生の上限、これ以上の節目では出さない
    EVENTS: { p: { child: 0.5, train: 0.65, after: 0.7, retire: 0.9 }, max: 10, nodeCap: 26 },
  };
})(window.MD);
