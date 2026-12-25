import {test} from "node:test"
import assert from "node:assert/strict"
import {addStats} from "../js/analyze.mjs"
import {collectAchievements, collectTrophies} from "../js/podium.mjs"

const tournament = {
  id: "test", rated: true,
  podium: [{name: "White", nb: {game: 2, win: 1, berserk: 0}}]
}

function shortGame(status) {
  const moves = status === "mate" ? "d4 h6 Bxh6 gxh6 e4 f6 Qh5#" : "d4 h6 Bxh6 gxh6 e4"
  return {
    id: "short", status, moves, ply: moves.split(" ").length, winner: "white",
    players: {white: {user: {name: "White"}}, black: {user: {name: "Black"}}}
  }
}

function checkAwards(game, fast, sacrifice) {
  const data = {findTournament: () => tournament}
  const awards = collectAchievements(data, tournament.id, {games: [game]})
  const icons = collectTrophies(game).tr
  assert.equal(awards.some(a => a.desc === "Raketově rychle"), fast)
  assert.equal(awards.some(a => a.desc === "Oběť<br>střelce"), sacrifice)
  assert.equal(icons.has("&#128640;"), fast)
  assert.equal(icons.has("<span style='color:red'>&#9815;</span>"), sacrifice)
}

for (const status of ["outoftime", "timeout"]) {
  test(`no speed or sacrifice awards on ${status}, even with old stats`, async () => {
    const game = shortGame(status)
    game.players.white.stats = {bishopSac: true, sensation: true}
    game.players.black.stats = {bishopSac: true}
    checkAwards(game, false, false)
    await addStats(game, tournament)
    assert.deepEqual(game.players.white.stats, {sensation: true})
    assert.equal(game.players.black.stats, undefined)
    checkAwards(game, false, false)
  })
}

for (const status of ["mate", "resign"]) {
  test(`speed and sacrifice awards still apply on ${status}`, async () => {
    const game = shortGame(status)
    await addStats(game, tournament)
    checkAwards(game, true, true)
  })
}

test("fast wins require 3 to 18 plies", () => {
  for (const ply of [2, 3, 18, 19]) {
    checkAwards({...shortGame("resign"), ply}, ply === 3 || ply === 18, false)
  }
})
