// The same draw drives both the tournament import and the web page.
const normalize = name => name.toLowerCase()
const pairKey = (a, b) => [a, b].sort().join("|")
const userId = side => side?.user && normalize(side.user.id || side.user.name)
const drawStatuses = new Set(["draw", "stalemate", "outoftime", "timeout"])

export function isFinishedGame(game) {
  return game.winner === "white" || game.winner === "black" || drawStatuses.has(game.status)
}

function groupGames(games) {
  const pairs = new Map()
  const seen = new Set()
  for (const game of [...games].sort((a, b) => a.createdAt - b.createdAt)) {
    if (!game.id || seen.has(game.id)) continue
    const white = userId(game.players.white)
    const black = userId(game.players.black)
    if (!white || !black) continue
    if (!isFinishedGame(game)) continue
    const key = pairKey(white, black)
    if (!pairs.has(key)) pairs.set(key, [])
    pairs.get(key).push(game)
    seen.add(game.id)
  }
  return pairs
}

function score(players, pairs) {
  const games = players.every(Boolean) && pairs.get(pairKey(players[0].id, players[1].id))
  if (!games) return {players, scores: null, winner: null}

  const scores = [0, 0]
  for (const [i, game] of games.entries()) {
    if (game.winner) {
      const winnerId = userId(game.players[game.winner])
      scores[players[0].id === winnerId ? 0 : 1]++
    } else {
      scores[0] += 0.5
      scores[1] += 0.5
    }
    // Stop at the deciding game, even if the archive includes an extra game.
    // After 3:3 each tie-break must be played as a complete pair.
    const count = i + 1
    const leader = scores[0] > scores[1] ? 0 : 1
    if (count <= 6 && scores[leader] >= 3.5) return {players, scores, winner: players[leader]}
    if (count > 6 && count % 2 === 0 && scores[0] !== scores[1]) {
      return {players, scores, winner: players[leader], tiebreak: true}
    }
  }
  return {players, scores, winner: null}
}

export function buildPlayoff(seeds, games) {
  if (seeds.length !== 12 || new Set(seeds.map(normalize)).size !== 12) {
    throw new Error("PlayOFF vyžaduje 12 různých hráčů.")
  }
  const players = seeds.map((name, i) => ({name, id: normalize(name), seed: i + 1}))
  const pairs = groupGames(games)
  function wing(groups) {
    const opening = groups.map(([, a, b]) => score([players[a - 1], players[b - 1]], pairs))
    const quarters = groups.map(([seed], i) => score([players[seed - 1], opening[i].winner], pairs))
    const semi = score(quarters.map(match => match.winner), pairs)
    return {opening, quarters, semi}
  }
  const left = wing([[1, 8, 9], [4, 5, 12]])
  const right = wing([[2, 7, 10], [3, 6, 11]])
  const final = score([left.semi.winner, right.semi.winner], pairs)
  const rounds = [
    [...left.opening, ...right.opening],
    [...left.quarters, ...right.quarters],
    [left.semi, right.semi],
    [final]
  ]
  return {left, right, final, rounds}
}

export function formatScore(value) {
  return String(value).replace(".5", "½").replace(/^0½$/, "½")
}
