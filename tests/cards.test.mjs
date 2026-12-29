import {test} from "node:test"
import assert from "node:assert/strict"
import {duelTime, winEstimate} from "../js/cards.mjs"
import {duelStats} from "../js/cross.mjs"

test("the event date and time can be supplied independently", () => {
  assert.equal(duelTime("", ""), "")
  assert.equal(duelTime("", "19:30"), "19:30")
  assert.equal(duelTime("2027-01-08", ""), "PÁTEK  8. 1. 2027")
  assert.equal(duelTime("2027-01-08", "20:00"), "PÁTEK  8. 1. 2027   •   20:00")
})

test("odds account for half points and follow player order", () => {
  const pair = [{rating: 1800, points: 2.5}, {rating: 1800, points: .5}]
  const left = winEstimate(pair)
  assert.ok(Math.abs(left - (0.5 + 1 / 18)) < 1e-10)
  assert.equal(left + winEstimate(pair.reverse()), 1)
  assert.equal(winEstimate([{rating: 1800, points: 0}, {rating: 1800, points: 0}]), .5)
  assert.equal(winEstimate([{points: 0}, {rating: 1800, points: 0}]), null)
})

test("the card reports scores, draws and mates even when openings are missing", () => {
  const white = {user: {name: "A"}}
  const black = {user: {name: "B"}}
  const games = [
    {players: {white, black}, status: "mate", winner: "black", ply: 12},
    {players: {white: black, black: white}, status: "draw", ply: 50}
  ]
  const data = {tournamentGames: () => [{id: "test", games}]}
  const fights = [{id: "test", standing: {players: []}}]
  const [b, a] = duelStats(data, fights, ["B", "A"])
  assert.equal(b.points, 1.5)
  assert.equal(a.points, .5)
  assert.deepEqual(b.score, [1.5, .5])
  assert.equal(b.fastMate, 12)
  assert.equal(a.opening, undefined)
  assert.equal(a.fastMate, undefined)
})
