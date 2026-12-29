import {buildPlayoff, formatScore} from "./playoff.mjs"

const width = 2560, height = 1440
const gold = "#e5ba76", white = "#f9f4e8"
const stages = ["Osmifinále", "Čtvrtfinále", "Semifinále", "Finále"]
const pending = [
  [], ["", "Vítěz osmifinále"],
  ["Vítěz horního\nčtvrtfinále", "Vítěz dolního\nčtvrtfinále"],
  ["Vítěz levého\nsemifinále", "Vítěz pravého\nsemifinále"]
]

async function image(src) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

function drawPoster(ctx, config, bracket, background, king, portraits) {
  function text(value, x, y, size, color, align = "left", maxWidth = width, spacing = 0, font = "FjallaOne") {
    ctx.font = size + "px " + font
    ctx.letterSpacing = spacing + "px"
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = "middle"
    ctx.fillText(value, x, y, maxWidth)
  }

  function box(x, y, w, h, radius, fill, border, thickness = 1) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (border) {
      ctx.strokeStyle = border
      ctx.lineWidth = thickness
      ctx.stroke()
    }
  }

  function portrait(name, x, y, w, h) {
    const img = portraits.get(name)
    const scale = Math.min(w / img.width, h / img.height)
    const iw = img.width * scale, ih = img.height * scale
    ctx.drawImage(img, x + (w - iw) / 2, y + h - ih, iw, ih)
  }

  function connector(x1, y1, x2, y2, highlight = false) {
    const mid = (x1 + x2) / 2
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(mid, y1)
    ctx.lineTo(mid, y2)
    ctx.lineTo(x2, y2)
    ctx.strokeStyle = highlight ? "#d3ad6feb" : "#7d9ca0b8"
    ctx.lineWidth = highlight ? 3 : 2
    ctx.stroke()
  }

  function card(match, round, x, y, right = false) {
    const [w, h, photo, scoreWidth, size] = [
      [380, 254, 128, 53, 28], [352, 204, 99, 48, 27],
      [246, 224, 76, 39, 22], [248, 276, 87, 39, 22]
    ][round]
    const compact = round >= 2
    const row = h / 2
    const pad = compact ? 7 : 11
    const maxWidth = w - photo - scoreWidth - pad * 2
    ctx.save()
    ctx.translate(right ? width - x - w : x, y)
    ctx.shadowColor = "#020e1288"
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 10
    box(0, 0, w, h, 13, "#142c35")
    ctx.shadowColor = "transparent"
    ctx.clip()
    match.players.forEach((player, index) => {
      const top = index * row, cy = top + row / 2
      const px = right ? w - photo : 0
      const tx = right ? w - photo - pad : photo + pad
      const align = right ? "right" : "left"
      const win = player && player === match.winner
      if (player) {
        const gradient = ctx.createLinearGradient(right ? w : 0, top, right ? 0 : w, top + row * .6)
        gradient.addColorStop(0, "#244653")
        gradient.addColorStop(.53, "#152a35")
        gradient.addColorStop(1, "#122630")
        ctx.fillStyle = gradient
        ctx.fillRect(0, top, w, row)
        ctx.fillStyle = "#25495752"
        ctx.fillRect(px, top, photo, row)
        portrait(player.name, px, top, photo, row)
        ctx.font = "bold " + (compact ? 15 : 17) + "px PlayoffText"
        ctx.fillStyle = "#ddc293"
        ctx.textAlign = align
        ctx.textBaseline = "middle"
        ctx.letterSpacing = "0px"
        ctx.fillText(player.seed + ". nasazený", tx, cy - (compact ? 12 : 17), maxWidth)
        text(player.name, tx, cy + 12, size, win ? gold : white, align, maxWidth)
        if (win) {
          ctx.fillStyle = gold
          ctx.fillRect(right ? w - 4 : 0, top, 4, row)
        }
      } else {
        ctx.setLineDash([4, 4])
        box(px + photo * .225, top + row * .235, photo * .55, row * .53, 8, null, "#7c9da36e")
        ctx.setLineDash([])
        const lines = pending[round][index].split("\n")
        lines.forEach((line, i) => text(line, tx, cy + 20 * (i - (lines.length - 1) / 2),
          compact ? 17 : 20, "#b4cad0", align, maxWidth, 0, "PlayoffText"))
      }
      const sx = right ? scoreWidth / 2 : w - scoreWidth / 2
      const sw = compact ? 32 : 39, sh = compact ? 40 : 44
      box(sx - sw / 2, cy - sh / 2, sw, sh, 5, "#071821", win ? gold : "#72919b80")
      if (match.scores) text(formatScore(match.scores[index]) + (win && match.tiebreak ? "*" : ""), sx, cy + 1, compact ? 22 : 27,
        win ? gold : white, "center", sw - 5)
    })
    ctx.fillStyle = "#6c89914f"
    ctx.fillRect(0, row, w, 1)
    ctx.restore()
    box(right ? width - x - w : x, y, w, h, 13, null, round === 3 ? "#b99255" : "#5b7782", round === 3 ? 2 : 1)
  }

  ctx.drawImage(background, 0, 0, width, height)
  box(23.5, 23.5, width - 47, height - 47, 0, null, "#9ab0b23b")
  ctx.fillStyle = "#8aadb960"
  for (const y of [229, 1253]) ctx.fillRect(65, y, 2430, 1)
  text("MONDAY FIGHTS ARENA", 65, 71, 23, "#dbbd85", "left", 600, 7, "PlayoffText")
  text("TURNAJ ŠAMPIONŮ", 65, 151, 94, white, "left", 1200, 1)
  text(config.year, 2495, 134, 127, gold, "right", 400, 3)
  const emblem = document.createElement("canvas")
  emblem.width = king.width
  emblem.height = king.height
  const mask = emblem.getContext("2d")
  mask.drawImage(king, 0, 0)
  mask.globalCompositeOperation = "source-in"
  mask.fillStyle = "#ae8d58db"
  mask.fillRect(0, 0, king.width, king.height)
  const scale = Math.min(106 / king.width, 196 / king.height)
  ctx.drawImage(emblem, 1280 - king.width * scale / 2, 438 - king.height * scale / 2, king.width * scale, king.height * scale)

  for (const right of [false, true]) {
    const side = right ? bracket.right : bracket.left
    const mirror = x => right ? width - x : x
    const centers = [255, 671, 1008]
    centers.forEach((x, i) => text(stages[i].toUpperCase(), mirror(x), 275, 22, "#bfced0", "center", 250, 3))
    for (const i of [0, 1]) {
      const cy = 447 + i * 558
      connector(mirror(445), cy, mirror(495), cy + 51)
      connector(mirror(847), cy, mirror(880), 670 + i * 112)
      card(side.opening[i], 0, 65, cy - 127, right)
      card(side.quarters[i], 1, 495, cy - 102, right)
    }
    connector(mirror(1126), 726, mirror(1156), right ? 795 : 657, true)
    card(side.semi, 2, 880, 614, right)
  }
  text("FINÁLE", 1280, 275, 22, gold, "center", 240, 3)
  connector(1280, 864, 1280, 949, true)
  card(bracket.final, 3, 1156, 588)
  box(1131, 949, 298, 166, 12, "#122834", "#b99255")
  text("ŠAMPION " + config.year, 1280, 979, 22, gold, "center", 270, 2)
  if (bracket.final.winner) {
    const name = bracket.final.winner.name
    portrait(name, 1146, 1000, 103, 103)
    text(name, 1260, 1052, 26, white, "left", 155)
  } else {
    ctx.setLineDash([4, 4])
    box(1171, 1018, 218, 56, 6, null, "#b9925588")
    ctx.setLineDash([])
  }

  if (bracket.rounds.flat().some(match => match.tiebreak)) {
    text("* Vítězství po rozstřelu", 2495, 1313, 23, gold, "right", 540, 0, "PlayoffText")
  }
  if (config.withdrawals?.length) {
    text("ODSTOUPILI", 65, 1313, 21, "#c7bcaa", "left", 150, 2)
    let x = 213
    for (const name of config.withdrawals) {
      box(x, 1278, 69, 69, 9, "#28414a", "#718b9260")
      portrait(name, x, 1278, 69, 69)
      text(name, x + 81, 1313, 22, "#e0e6e1")
      x += 109 + ctx.measureText(name).width
    }
  }
}

export async function renderPlayoff(container, config, games) {
  const bracket = buildPlayoff(config.seeds, games)
  const section = document.createElement("section")
  section.className = "playoff-bracket"
  section.textContent = "Načítám pavouka…"
  container.replaceChildren(section)
  try {
    const names = [...config.seeds, ...(config.withdrawals || [])]
    const [background, king, avatars] = await Promise.all([
      image(config.background), image("img/players/logo-kral.png"),
      Promise.all(names.map(name => image("img/players/" + name.toLowerCase() + ".png"))),
      document.fonts.load("22px FjallaOne", "ŠAMPION"),
      document.fonts.load("20px PlayoffText", "Vítěz osmifinále")
    ])
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const portraits = new Map(names.map((name, i) => [name, avatars[i]]))
    drawPoster(canvas.getContext("2d"), config, bracket, background, king, portraits)

    const summary = bracket.rounds.flatMap((round, i) => round.map(match => {
      const players = match.players.map((p, j) => p?.name || pending[i][j].replace("\n", " "))
      const result = match.scores ? " " + match.scores.map(formatScore).join(" : ") : ""
      return stages[i] + " " + players.join(" – ") + result + (match.tiebreak ? " po rozstřelu" : "")
    }))
    if (bracket.final.winner) summary.push("Šampion " + bracket.final.winner.name)
    canvas.setAttribute("role", "img")
    canvas.setAttribute("aria-label", ["PlayOFF " + config.year, ...summary].join(". "))
    const download = document.createElement("button")
    download.type = "button"
    download.textContent = "Stáhnout pavouka v PNG (2560 × 1440)"
    download.onclick = () => {
      const link = document.createElement("a")
      link.download = "playOFF-" + config.year + ".png"
      link.href = canvas.toDataURL("image/png")
      link.click()
    }
    section.replaceChildren(canvas, download)
  } catch (error) {
    section.textContent = "Pavouka se nepodařilo načíst."
    console.error(error)
  }
}
