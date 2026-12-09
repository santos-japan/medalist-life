// 調整した数値。決め方は docs/2026-12-05-phase2-calibration.md。
// 決定済みの初期値(2026-12-05 サトシさん OK): K、上限 C の平均とばらつき。
// 2026-12-06 サトシさん OK: 金の差を 6 → 8、決勝のラインは全体 85.5・団体 81.5、15 歳未満の死亡率を 3 分の 1。
(function (MD) {
  MD.tuning = {
    K: { param: 0.6, tag: 0.9, spec: 0.45 },  // 育つ速さ
    C_MEAN: 80, C_SD: 10.2,                    // 上限 C(40〜100 に収める)
    M_DEFAULT: 85.5, M_TEAM: 81.5,                 // 決勝のライン(全体・団体)
    // 競技ごとの決勝のライン(上手な遊び方のメダル率が全体から大きく外れる競技だけ)。団体は "競技/team"
    M: {
      Shooting: 90.5, Equestrianism: 89.5, "Art Competitions": 89.5, Sailing: 88.5,
      "Ski Jumping": 87.5, Wrestling: 87.5, Weightlifting: 87.5, Archery: 86.5,
      Boxing: 84.5, Gymnastics: 82.5, "Synchronized Swimming": 77.5, "Hockey/team": 82.5,
    },
    GOLD_GAP: 8, S_SCALE: 4,                   // 金のライン M + 8、ばらつき 4
    CHILD_DEATH: 1 / 3,                        // 15 歳未満の死亡率の倍率
    PARENT: { p: 0.3, ageFrom: 3, ageTo: 5 },  // 親が競技をすすめる出来事(2026-12-09、仮の値)
  };
})(window.MD);
