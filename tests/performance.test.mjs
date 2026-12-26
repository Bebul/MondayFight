import {test} from "node:test"
import assert from "node:assert/strict"
import {collectHallOfFameAchievements} from "../js/mondayFight.mjs"

function player(name, difference, points = [2, 2]) {
  return {name, rating: 1600, performance: 1600 + difference, points}
}

function tournament(id, ...players) {
  return {id: String(id), rated: true, standing: {players},
    podium: [{name: players[0].name, nb: {game: 4, win: 2, berserk: 0}}]}
}

function awards(...fights) {
  const data = {
    findTournament: id => fights.find(fight => fight.id === id),
    findTournamentIx: id => fights.findIndex(fight => fight.id === id),
    tournamentGames: () => fights.map(() => ({games: []}))
  }
  return collectHallOfFameAchievements(data, fights)
}

test("the four-game and two-point thresholds apply to both rankings", () => {
  const fight = tournament(1,
    player("Too few games", 600, [3, 0]),
    player("Too few points", 500, [1.5, 3.5]),
    {name: "Missing performance", points: [4, 0], rating: 1500},
    player("Eligible", 200))
  const [records, congratulations] = awards(fight)
  assert.deepEqual(records.players.map(p => p.id), ["Eligible"])
  assert.deepEqual(congratulations.players.map(p => p.id), ["Eligible"])
  assert.equal(records.data.points, 0)
  assert.equal(congratulations.data.points, 0)
  assert.deepEqual(awards(tournament(2, player("A", 500, [1, 0]))), [])
})

test("each player keeps their maximum even if someone else won that tournament", () => {
  const first = tournament(1, player("A", 300), player("B", 220), player("C", 100))
  const second = tournament(2, player("B", 150), player("A", 120))
  const third = tournament(3, player("a", 160), player("C", 150))
  const [records, congratulations] = awards(first, second, third)
  assert.deepEqual(records.players.map(p => [p.id, p.count, p.tournament]),
    [["A", 300, "1"], ["B", 220, "1"], ["C", 150, "3"]])
  assert.deepEqual(congratulations.players.map(p => [p.id, p.count, p.tournament]),
    [["A", 2, "3"], ["B", 1, "2"]])
})

test("a tie gives one congratulation in standings order and preserves both records", () => {
  const fight = tournament(1, player("B", 200), player("A", 200), player("C", -10))
  const [records, congratulations] = awards(fight)
  assert.deepEqual(records.players.map(p => p.count), [200, 200, -10])
  assert.deepEqual(congratulations.players.map(p => p.id), ["B"])
})
