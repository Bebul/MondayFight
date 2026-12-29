import {Avatars} from "./podium.mjs"
import {formatScore} from "./playoff.mjs"

async function image(src) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export async function loadArtwork(names, background) {
  const [sky, portraits] = await Promise.all([
    image(background),
    Promise.all(names.map(name => image(Avatars.getAvatar(name)).catch(() => image("img/players/default2.png")))),
    document.fonts.load("40px FjallaOne", "ŠAMPIONŮ"),
    document.fonts.load("40px PlayoffText", "Čtvrtfinále"),
    document.fonts.load("700 40px PlayoffText", "VZÁJEMNÉ")
  ])
  return {sky, portraits}
}

const gold = "#e5ba76", ivory = "#faf4e5", muted = "#afc8cf", blue = "#83cccf"
const center = 800, columns = [392, 1208]

// One 4:5 canvas is used for both the live preview and the PNG.
export function drawDuelCard(canvas, {sky, portraits}, card) {
  const ctx = canvas.getContext("2d")
  const {players, title, heading, when, seeded, live, period, estimate} = card
  function text(value, x, y, size, color, max = 1400, spacing = 0, font = "FjallaOne", align = "center") {
    ctx.font = (font === "bold" ? "700 " : "") + size + "px " + (font === "bold" ? "PlayoffText" : font)
    ctx.letterSpacing = spacing + "px"
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = "middle"
    ctx.fillText(value, x, y, max)
  }

  function line(x1, y1, x2, y2, color = "#82aab54f", width = 2) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }

  function glow(x, y, radius, color) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, color.slice(0, 7) + "00")
    ctx.fillStyle = gradient
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }

  function star(x, y, radius, color) {
    glow(x, y, radius * 3, color + "66")
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? radius * .21 : radius
      ctx.lineTo(x + Math.cos(i * Math.PI / 4) * r, y + Math.sin(i * Math.PI / 4) * r)
    }
    ctx.closePath()
    ctx.fill()
  }

  // Keep the nebula and orbital lines, omitting the fixed names on the bracket.
  ctx.drawImage(sky, 873, 395, 814, 1018, 0, 0, 1600, 2000)
  ctx.fillStyle = "#04122042"
  ctx.fillRect(0, 0, 1600, 2000)
  let seed = 26
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 950; i++) {
    const radius = .6 + random() ** 3 * 2
    ctx.fillStyle = i % 3 ? "#c4eff658" : "#f8dca563"
    ctx.beginPath()
    ctx.arc(random() * 1600, random() * 1280, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  const skyPaths = [
    [[64, 320], [151, 196], [240, 240], [322, 106], [410, 168]],
    [[1182, 153], [1274, 201], [1393, 117], [1503, 253], [1473, 353]]
  ]
  for (const path of skyPaths) {
    path.forEach(([x, y], i) => {
      if (i) line(...path[i - 1], x, y, "#91c5cc72")
      if (i % 2) star(x, y, 12, gold)
      else star(x, y, 6, blue)
    })
  }
  text("MONDAY FIGHTS ARENA", center, 105, 35, gold, 710, 9, "bold")
  text(heading.toUpperCase(), center, title ? 228 : 260, 121, ivory, 890, 3)
  if (title) {
    line(420, 345, 560, 345, "#e5ba7690")
    line(1040, 345, 1180, 345, "#e5ba7690")
    text(title.toUpperCase(), center, 345, 49, gold, 440, 6)
  }

  portraits.forEach((img, i) => {
    const x = columns[i]
    glow(x, 691, 451, "#50a5b993")
    for (const r of [272, 293]) {
      ctx.strokeStyle = r === 272 ? "#a8d7dc5c" : "#93bcc12e"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, 722, r, 0, 2 * Math.PI)
      ctx.stroke()
    }
    star(x + (i ? 228 : -228), 538, 14, gold)
    const scale = Math.min(570 / img.width, 527 / img.height)
    const w = img.width * scale, h = img.height * scale
    ctx.drawImage(img, x - w / 2, 966 - h, w, h)
  })
  const fade = ctx.createLinearGradient(0, 785, 0, 2000)
  fade.addColorStop(0, "#0b1c2800")
  fade.addColorStop(.15, "#0b1c28")
  fade.addColorStop(.34, "#112e3a")
  fade.addColorStop(1, "#091923eb")
  ctx.fillStyle = fade
  ctx.fillRect(0, 785, 1600, 1215)
  line(center, 470, center, 600, "#e8c5858c")
  line(center, 802, center, 935, "#e8c5858c")
  star(center, 469, 11, gold)
  star(center, 935, 11, gold)
  text("VS", center, 711, 113, gold)
  players.forEach((p, i) => {
    text(p.name, columns[i], 975, 82, ivory, 658)
    const rank = p.seed ? p.seed + (seeded ? ". nasazený" : ". v lize") : "Mimo pořadí"
    text(rank, columns[i], 1060, 38, gold, 600, 1, "bold")
  })

  line(95, 1130, 1505, 1130, "#e5ba7680")
  line(95, 1260, 1505, 1260, "#e5ba7680")
  star(135, 1195, 13, gold)
  star(1465, 1195, 13, gold)
  const schedule = when ? when + "   /   LICHESS.ORG" : "LICHESS.ORG"
  text(schedule, center, 1200, 53, ivory, 1210, 3)

  const stats = [
    [live ? "Lichess blitz" : "Blitz při poslední účasti", p => p.rating ?? "–"],
    ["Vzájemná bilance", p => formatScore(p.points)],
    ["Nejrychlejší vzájemný mat", p => p.fastMate ? Math.ceil(p.fastMate / 2) + ". tahem" : "–"],
    ["Celková bilance", p => p.score.map(formatScore).join(" : ")],
    ["Typické zahájení", p => p.opening || "–"]
  ]
  stats.forEach(([label, value], i) => {
    const y = 1330 + i * 87
    text(label, center, y, 37, muted, 505, 0, "PlayoffText")
    text(value(players[0]), 112, y, 46, ivory, 422, 0, "FjallaOne", "left")
    text(value(players[1]), 1488, y, 46, ivory, 422, 0, "FjallaOne", "right")
    if (i < stats.length - 1) line(110, y + 42, 1490, y + 42)
  })
  line(95, 1735, 1505, 1735, "#e5ba7680")
  if (estimate !== null) {
    const percent = new Intl.NumberFormat("cs-CZ", {maximumFractionDigits: 1})
    const left = Math.round(estimate * 1000)
    text(percent.format(left / 10) + " %", 112, 1808, 58, gold, 400, 0, "FjallaOne", "left")
    text("ODHAD ŠANCÍ", center, 1808, 34, muted, 550, 4, "bold")
    text(percent.format((1000 - left) / 10) + " %", 1488, 1808, 58, blue, 400, 0, "FjallaOne", "right")
    const split = 112 + 1376 * estimate
    line(112, 1867, split - 5, 1867, gold, 12)
    line(split + 5, 1867, 1488, 1867, blue, 12)
  }
  text("MONDAY FIGHT LIGA   /   " + period, center, 1925, 29, muted, 1370, 4, "bold")
  ctx.lineWidth = 2
  ctx.strokeStyle = "#86a2a885"
  ctx.strokeRect(32, 32, 1536, 1936)
}
