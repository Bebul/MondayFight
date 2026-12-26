// The first player gets the congratulations on the tournament page.
// Stable sorting preserves the tournament standings in case of a tie.
export function tournamentPerformances(fight) {
  return fight.standing.players
    .filter(p => p.points && p.points[0] >= 2 && p.points[0] + p.points[1] >= 4 &&
      Number.isFinite(p.performance) && Number.isFinite(p.rating))
    .map(p => ({name: p.name, difference: p.performance - p.rating}))
    .sort((a, b) => b.difference - a.difference)
}

class AchievementPerformance {
  constructor(result) {
    this.player = result.name
    this.record = result.difference
    this.img = "personal-best.png"
    this.desc = "Výkon nad Elo"
    this.points = 0
  }
}

class AchievementCongratulations {
  constructor(result) {
    this.player = result.name
    this.img = "gold-cup-2.png"
    this.desc = "Počet gratulací"
    this.points = 0
  }
}

export function performanceAchievements(fight) {
  const results = tournamentPerformances(fight)
  const awards = results.map(result => new AchievementPerformance(result))
  if (results.length) awards.push(new AchievementCongratulations(results[0]))
  return awards
}
