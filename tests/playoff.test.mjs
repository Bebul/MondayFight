import {test} from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {buildPlayoff, formatScore} from "../js/playoff.mjs"
import {playoff2026} from "../data/playoff2026.mjs"

const seeds = ["Jouzolean", "tomzr", "kunc99", "HonzaHonzaHonza", "mozkomor", "bebul",
  "pajk013", "Tekele", "MichaelChmiel", "DJ-Strelec", "RychlyLenochod", "Kamikazeee"]
const archive = readFileSync(new URL("../data/tournamentGames.ndjson", import.meta.url), "utf8")
const games = JSON.parse(archive.split("\n").find(line => line.includes('"playOFF2025"')))
  .games.sort((a, b) => a.createdAt - b.createdAt)
const replay = count => buildPlayoff(seeds, games.slice(0, count).reverse())

test("the 2026 draw is fixed before the first game", () => {
  const {rounds} = buildPlayoff(playoff2026.seeds, [])
  const names = m => m.players.map(p => p?.name)
  assert.deepEqual(rounds[0].map(names), [
    ["polgu", "HonzaHonzaHonza"], ["tomzr", "PeinSamaCzech"],
    ["pajk013", "RychlyLenochod"], ["DJ-Strelec", "kunc99"]
  ])
  assert.deepEqual(rounds[1].map(m => names(m)[0]), ["Jouzolean", "Tekele", "mozkomor", "bebul"])
  assert.ok(rounds.flat().every(m => !m.winner && !m.scores))
})

test("three completed matches advance just their winners", () => {
  const {rounds} = replay(17)
  assert.deepEqual(rounds[0].map(m => m.scores), [[3, 5], null, [.5, 3.5], [4, 1]])
  assert.deepEqual(rounds[1].map(m => m.players[1]?.name), ["MichaelChmiel", undefined, "DJ-Strelec", "bebul"])
  assert.ok(rounds.slice(1).flat().every(m => !m.scores && !m.winner))
  assert.equal(formatScore(.5), "½")
  assert.equal(formatScore(3.5), "3½")
})

test("the full tie-break pair counts, even when the first game breaks the tie", () => {
  for (const [count, scores] of [[6, [3, 3]], [7, [3, 4]], [8, [3, 5]]]) {
    const m = replay(count).left.opening[0]
    assert.deepEqual(m.scores, scores)
    assert.equal(m.winner?.name, count === 8 ? "MichaelChmiel" : undefined)
  }
  const extended = games.slice(0, 8).map(g => ({...g}))
  extended[7].winner = "black"
  assert.equal(buildPlayoff(seeds, extended).left.opening[0].winner, null)
  const repeat = games.slice(6, 8).map(g => ({...g, id: "extra" + g.id, createdAt: g.createdAt + 10000000}))
  assert.deepEqual(buildPlayoff(seeds, extended.concat(repeat)).left.opening[0].scores, [4, 6])
})

test("all eleven 2025 results remain stable through every incremental update", () => {
  const results = [
    [[3, 5], [0, 4], [.5, 3.5], [4, 1]],
    [[2.5, 3.5], [4, 2], [5, 3], [3.5, .5]],
    [[3.5, .5], [.5, 3.5]],
    [[1.5, 3.5]]
  ]
  let previous = replay(0)
  for (let count = 1; count <= games.length; count++) {
    const next = replay(count)
    previous.rounds.flat().forEach((m, i) => {
      if (m.winner) assert.deepEqual(next.rounds.flat()[i], m)
    })
    if (count < games.length) assert.equal(next.final.winner, null)
    previous = next
  }
  assert.deepEqual(previous.rounds.map(round => round.map(m => m.scores)), results)
  assert.equal(previous.final.winner.name, "kunc99")
})

test("duplicate IDs, unfinished games and missing prerequisites cannot advance a player", () => {
  const unfinished = {...games[1], winner: undefined, status: "started"}
  const {left, final} = buildPlayoff(seeds, [games[0], games[0], unfinished, ...games.slice(-5)])
  assert.deepEqual(left.opening[0].scores, [1, 0])
  assert.equal(final.scores, null)
})

test("the importer preserves past games and waits for the final before closing the event", async t => {
  const {createPlayOFFTournament} = await import("../Scripts/mfPlayOFF.mjs")
  const {LoadMFData} = await import("../js/tournamentsData.mjs")
  const {LAPI} = await import("../js/lichessAPIdownloader.mjs")
  const data = await LoadMFData(() => {}, [], [], {})
  const sample = structuredClone(games)
  for (const game of sample) {
    for (const {user} of Object.values(game.players)) {
      user.name = playoff2026.seeds[seeds.indexOf(user.name)]
      user.id = user.name.toLowerCase()
    }
  }
  const batches = []
  t.mock.method(LAPI, "lichessAPI", () => ({
    games: async ids => {
      batches.push(ids.split(","))
      return sample.filter(g => ids.split(",").includes(g.id))
    }
  }))
  const ids = sample.map(g => g.id)
  const [ongoing, first] = await createPlayOFFTournament(data, "2026", [ids[0], ids[0]])
  assert.equal(ongoing.isFinished, false)
  assert.equal(first.length, 1)
  data.addTournaments([ongoing])
  data.addGames({id: ongoing.id, games: first})
  const [finished, all] = await createPlayOFFTournament(data, "2026", ids)
  assert.deepEqual(batches, [[ids[0]], ids.slice(1)])
  assert.equal(finished.isFinished, true)
  assert.equal(finished.podium[0].name, playoff2026.seeds[2])
  assert.equal(all.length, games.length)
  await assert.rejects(createPlayOFFTournament(data, "2026", ["missing1"]), /chybí/)
})
