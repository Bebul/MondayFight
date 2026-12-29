import {MF} from "./tournamentsData.mjs"
import {activeSeason, duelStats, initDateSlider, showDuelPositions} from "./cross.mjs"
import {getPlayers, downloadUserDataIntoLeague} from "./mondayFight.mjs"
import {playoff2026} from "../data/playoff2026.mjs"
import {drawDuelCard, loadArtwork} from "./duelCard.mjs"

const id = key => document.getElementById(key)

export function duelTime(date, time) {
  const parts = []
  if (date) {
    const [year, month, day] = date.split("-").map(Number)
    const weekday = new Date(year, month - 1, day).toLocaleDateString("cs-CZ", {weekday: "long"})
    parts.push(weekday.toUpperCase() + "  " + day + ". " + month + ". " + year)
  }
  if (time) parts.push(time)
  return parts.join("   •   ")
}

export function winEstimate(players) {
  const [a, b] = players
  if (!a.rating || !b.rating) return null
  const elo = 1 / (1 + 10 ** ((b.rating - a.rating) / 400))
  const total = a.points + b.points
  // History contributes at most half the estimate, reaching full weight at nine games.
  const historyWeight = Math.min(total / 18, .5)
  return elo * (1 - historyWeight) + historyWeight * a.points / (total || 1)
}

export function initCardsUI(data) {
  const selectors = [id("players1"), id("players2")]
  const title = id("title")
  const canvas = id("epicCard")
  const download = id("download")
  const status = id("status")
  const liveRatings = new Map()
  const lastRatings = new Map()
  for (const fight of data.mondayFights()) {
    for (const player of fight.standing.players) {
      if (player.rating && MF.playedAGame(player)) lastRatings.set(player.name, player.rating)
    }
  }

  let version = 0
  let fights, current
  function redraw() {
    if (!current) return
    const {players, art} = current
    const when = duelTime(id("date").value, id("time").value)
    const playoff = ["Osmifinále", "Čtvrtfinále", "Semifinále", "Finále", "Bitva o bronz"].includes(title.value)
    const seeded = playoff && players.every(p => playoff2026.seeds.includes(p.name))
    const live = players.every(p => liveRatings.has(p.name))
    for (const p of players) {
      p.rating = live ? liveRatings.get(p.name) : lastRatings.get(p.name)
      p.seed = seeded ? playoff2026.seeds.indexOf(p.name) + 1 : p.rank
    }
    const names = players.map(p => p.name).join(" × ")
    const heading = seeded ? "PlayOFF " + playoff2026.year : "Monday Fight"
    drawDuelCard(canvas, art, {
      players, heading, title: title.value, when, seeded, live,
      period: id("period").textContent, estimate: winEstimate(players)
    })
    canvas.setAttribute("aria-label", [heading, title.value, names, when].filter(Boolean).join(" · "))
    status.textContent = live ? "Blitz rating z Lichess." : "Blitz rating z posledního turnaje každého hráče."
    download.disabled = false
  }

  async function selectPlayers() {
    const request = ++version
    const names = selectors.map(select => select.value)
    download.disabled = true
    current = null
    id("positions").hidden = true
    canvas.hidden = true
    if (!names.every(Boolean) || names[0] === names[1]) {
      status.textContent = names.every(Boolean) ? "Vyber dva různé hráče." : "V tomto období není dost hráčů. Změň období statistik."
      return
    }
    status.textContent = "Připravuji kartičku…"
    try {
      const players = duelStats(data, fights, names)
      const art = await loadArtwork(names, playoff2026.background)
      if (version !== request) return
      current = {players, art}
      redraw()
      canvas.hidden = false
      const missing = names.filter(name => !liveRatings.has(name)).map(name => ({name}))
      if (missing.length) {
        downloadUserDataIntoLeague(missing).then(users => {
          for (const player of users) {
            const rating = player.data?.perfs?.blitz?.rating
            if (rating) liveRatings.set(player.name, rating)
          }
          if (version === request) redraw()
        })
      }
    } catch (error) {
      console.error(error)
      status.textContent = "Kartičku se nepodařilo vytvořit. Zkus obnovit stránku."
      return
    }
    showDuelPositions(data, fights, ...names)
    id("positions").hidden = !id("mostlyAsWhite").childElementCount && !id("mostlyAsBlack").childElementCount
  }

  function changePeriod() {
    const season = activeSeason()
    fights = MF.filterSeason(data.mondayFights(), season)
    const names = getPlayers(fights).sort((a, b) => a.localeCompare(b, "cs"))
    const selected = selectors.map(select => select.value)
    const defaults = [playoff2026.seeds[7], playoff2026.seeds[8]]
    selectors.forEach((select, i) => {
      select.replaceChildren(...names.map(name => new Option(name, name)))
      const other = i === 0 ? selected[1] : selectors[0].value
      select.value = [selected[i], defaults[i], ...names].find(name => names.includes(name) && name !== other) || ""
    })
    id("period").textContent = season.text || [season.from, season.to].map(d => d.toLocaleDateString("cs-CZ")).join(" – ")
    selectPlayers()
  }

  selectors.forEach(select => select.addEventListener("change", selectPlayers))
  for (const control of [title, id("date"), id("time")]) control.addEventListener("input", redraw)
  download.onclick = () => {
    const link = document.createElement("a")
    link.download = ["duel", ...selectors.map(s => s.value), id("date").value].filter(Boolean).join("-") + ".png"
    link.href = canvas.toDataURL("image/png")
    link.click()
  }
  id("controls").disabled = false
  title.value = "Osmifinále"
  initDateSlider(data, changePeriod)
  const year = [...id("seasons").children].find(button => button.mfSeason.text === playoff2026.year)
  if (year) year.click()
  else changePeriod()
}
