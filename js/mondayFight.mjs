/* jshint -W033, esversion: 9 */
import {MF, getTournamentId} from "./tournamentsData.mjs"
import {Chess} from "../chess.js/esm-1.4.0/chess.mjs"
import {LAPI} from "./lichessAPIdownloader.mjs"
import {addNewGamesStats} from "./analyze.mjs"
import {Avatars, getTrophies, getTipHtml, MFPodium, collectAchievements} from "./podium.mjs"
import {tournamentSpec} from "../data/tournamentSpecs.mjs";
import {initImagePuzzles} from "./imagePuzzle.mjs"
import {renderPlayoff} from "./playoffView.mjs"
import {performanceAchievements, tournamentPerformances} from "./performance.mjs"

function playerRank(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined) return undefined
  return player.rank
}

function playerScore(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return 0
  return player.score
}

function playerPresence(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return 0
  return 1
}

function playerRatingDiff(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return 0
  return player.diff
}

function playerFastestMate(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return 0
  return player.mate
}

function playerFastestGame(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return 0
  return player.fast
}

function playerSensation(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return 0
  return player.sensation
}

function playerGambits(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return 0
  return player.gambits
}

function playerPerformance(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || player.performance === undefined) return 0
  return player.performance
}

function playerAvgOponent(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || player.avgOponent === undefined) return 0
  return player.avgOponent
}

// returns (myPoints, opoPoints)
function playerPoints(fight, playerName) {
  if (!fight) return [0,0]
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || player.points === undefined || !MF.playedAGame(player)) return [0,0]
  return player.points
}

function playerPointsOld(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return [0, 0]
  let myPts = 0
  let opPts = 0
  if (Array.isArray(player.sheet.scores)) {
    player.sheet.scores.forEach( score => {
      let pts = 0
      if (Array.isArray(score)) {
        if (score[0] <= 1) pts = score[0]/2
        else if (score[0] == 2) {
          if (score[1] == 3) pts = 0.5
          else pts = 1
        } else pts = 1
      } else pts = score / 2
      myPts += pts
      opPts += 1-pts
    })
  } else if (typeof player.sheet.scores == "string" || player.sheet.scores instanceof String){
    let streak = 0
    player.sheet.scores.split("").reverse().forEach(function(score) {
      // 0 is always loss
      // 1 is always draw
      // 2 is win for no fire and draw otherwise
      // 3 is always win with berserk and no fire
      // 4 is always win
      // 5 is always win
      let pts = 1 // assume we won
      if (streak < 2) pts = Math.min(score,2) / 2
      else if (score <=2) pts = score / 4
      if (pts === 1) streak++
      else streak = 0
      myPts += pts
      opPts += 1-pts
    })
  }
  return [myPts, opPts]
}

function jouzocoins(fight, playerName) {
  let player = fight.standing.players.find( pl => pl.name==playerName )
  if (player === undefined || !MF.playedAGame(player)) return 0
  let plCount = MF.playersCountWhoPlayed(fight)
  let rank = player.rank
  if (plCount >= 10 && rank <= 6) return [11, 8, 6, 4, 2, 2][rank-1]
  else if (rank <= 4) return [10, 7, 5, 3][rank-1]
  return 1
}

function getTotalScore(player, theFights) {
  let total = 0
  theFights.forEach(fight => {
    fight.standing.players.forEach(pl => {
      if (pl.name==player) total += pl.score
    })
  })
  return total
}

function getTotalPresence(player, theFights) {
  let total = 0
  theFights.forEach(fight => {
    fight.standing.players.forEach(pl => {
      if (pl.name==player && MF.playedAGame(pl)) total += 1
    })
  })
  return total
}

function getTotalRatingDiff(player, theFights) {
  let total = 0
  theFights.forEach(fight => {
    fight.standing.players.forEach(pl => {
      if (pl.name==player && pl.diff) total += pl.diff
    })
  })
  return total
}

function getTotalMates(player, theFights) {
  let total = 0
  theFights.forEach(fight => {
    fight.standing.players.forEach(pl => {
      if (pl.name==player && pl.mate) total += pl.mate
    })
  })
  return total
}

function getTotalFastest(player, theFights) {
  let total = 0
  theFights.forEach(fight => {
    fight.standing.players.forEach(pl => {
      if (pl.name==player && pl.fast) total += pl.fast
    })
  })
  return total
}

function getTotalSensations(player, theFights) {
  let total = 0
  theFights.forEach(fight => {
    fight.standing.players.forEach(pl => {
      if (pl.name==player && pl.sensation) total += pl.sensation
    })
  })
  return total
}

function getTotalGambits(player, theFights) {
  let total = 0
  theFights.forEach(fight => {
    fight.standing.players.forEach(pl => {
      if (pl.name==player && pl.gambits) total += pl.gambits
    })
  })
  return total
}

function getTotalGames(player, theFights) {
  let total = 0
  theFights.forEach(fight => {
    fight.standing.players.forEach(pl => {
      if (pl.name==player) total += pl.points.reduce((acc, a) => acc + a, 0)
    })
  })
  return total
}

function getTotalStalemates(data, theFights, stalemates) {
  theFights.forEach(fight => {
    let id = fight.id
    let ix = data.findTournamentIx(id)
    let games = data.tournamentGames()[ix]
    games.games.forEach(g => {
      if (g.status === 'stalemate') {
        [g.players.white, g.players.black].forEach(p => {
          let stat = stalemates.get(p.user.name) || 0
          stalemates.set(p.user.name, stat + 1)
        })
      }
    })
  })
}

function getTotalBerserks(data, theFights, berserks) {
  theFights.forEach(fight => {
    let id = fight.id
    let ix = data.findTournamentIx(id)
    let games = data.tournamentGames()[ix]
    games.games.forEach(g => {
      [g.players.white, g.players.black].forEach(p => {
        if (p.berserk === true) {
          let stat = berserks.get(p.user.name) || 0
          berserks.set(p.user.name, stat + 1)
        }
      })
    })
  })
}

function getTotalPoints(playerName, theFights) {
  let total = 0
  theFights.forEach( fight => total += playerPoints(fight, playerName)[0] )
  return total
}

function getAvgPerformance(playerName, theFights) {
  let games = getTotalGames(playerName, theFights)
  if (games > 0) {
    let total = 0
    theFights.forEach(
      fight => {
        let fgames = playerPoints(fight, playerName)[0] + playerPoints(fight, playerName)[1]
        total += playerPerformance(fight, playerName) * fgames
      }
    )
    return Math.round(total / games)
  } else return 0
}

function getAvgOponent(playerName, theFights) {
  let games = getTotalGames(playerName, theFights)
  if (games > 0) {
    let total = 0
    theFights.forEach(
      fight => {
        let fgames = playerPoints(fight, playerName)[0] + playerPoints(fight, playerName)[1]
        total += playerAvgOponent(fight, playerName) * fgames
      }
    )
    return Math.round(total / games)
  } else return 0
}

function getTotalJouzocoinsList(playerName, theFights) {
  let total = []
  theFights.forEach(fight => {
    fight.standing.players.forEach( pl => {
      if (pl.name==playerName) total.push(jouzocoins(fight, playerName))
    })
  })
  return total
}

function getTotalJouzocoins(playerName, theFights) {
  let total = 0
  theFights.forEach( fight => total += jouzocoins(fight, playerName) )
  return total
}

export function getPlayers(theFights) {
  let playersAr = []
  theFights.forEach(fight => {
    fight.standing.players.forEach((player) => {
      if (MF.playedAGame(player) && !playersAr.includes(player.name)) playersAr.push(player.name)
    })
  })
  return playersAr
}

function addFightsPoints(playerOut, playerName, theFights) {
  var ix = 1
  theFights.forEach(fight => {
    let rank = playerRank(fight, playerName)
    if (rank === undefined) playerOut['t' + ix++] = undefined
    else playerOut['t' + ix++] = {
      players: MF.playersCountWhoPlayed(fight),
      rank: playerRank(fight, playerName),
      jouzoCoins: jouzocoins(fight, playerName),
      score: playerScore(fight, playerName),
      points: playerPoints(fight, playerName)[0],
      present: playerPresence(fight, playerName),
      games: playerPoints(fight, playerName)[0]+playerPoints(fight, playerName)[1],
      performance: playerPerformance(fight, playerName),
      oponent: playerAvgOponent(fight, playerName),
      diff: playerRatingDiff(fight, playerName),
      mate: playerFastestMate(fight, playerName),
      fast: playerFastestGame(fight, playerName),
      sensation: playerSensation(fight, playerName),
      gambits: playerGambits(fight, playerName)
    }
  })
}

function getDataOfPlayers(theFights) {
  let players = getPlayers(theFights)
  let tableData = []
  players.forEach( player => {
      let averagePerformance = getAvgPerformance(player, theFights)
      let averageOponent = getAvgOponent(player, theFights)
      let totalPoints = getTotalPoints(player, theFights) + averagePerformance / 10000
      let thePlayer = {
        name: player,
        nameUrl: "https://lichess.org/@/" + player,
        jouzoCoins: getTotalJouzocoins(player, theFights),
        totalScore: getTotalScore(player, theFights),
        totalPts: totalPoints,
        present: getTotalPresence(player, theFights),
        games: getTotalGames(player, theFights),
        avgPerformance: averagePerformance,
        avgOponent: averageOponent,
        ratingDiff: getTotalRatingDiff(player, theFights),
        fastestMates: getTotalMates(player, theFights),
        fastestGames: getTotalFastest(player, theFights),
        sensations: getTotalSensations(player, theFights),
        gambits: getTotalGambits(player, theFights)
      }
      addFightsPoints(thePlayer, player, theFights)
      tableData.push(thePlayer)
    }
  )
  return tableData
}

function generatePlayersTableColumns(theFights, enableJouzocoins) {
  let leaderboardColumns = [
    {formatter: "rownum", headerSort: false, resizable:false}, //add auto incrementing row number
    {title: "Hráč", field: "nameUrl", resizable:false, formatter:"link", formatterParams:{ labelField:"name", target:"_blank"}},
    {title: "Pt", field: "totalPts", resizable:false, headerSortStartingDir:"desc", headerTooltip:"celkový počet bodů", formatter: totalPtsFormatter},
    {title: "Sc", field: "totalScore", resizable:false, headerSortStartingDir:"desc", headerTooltip:"celkové skóre"},
    {title: "G", field: "games", resizable:false, headerSortStartingDir:"desc", headerTooltip:"počet her"},
    {title: "P", field: "avgPerformance", resizable:false, headerSortStartingDir:"desc", headerTooltip:"průměrná performance"},
    {title: "O", field: "avgOponent", resizable:false, headerSortStartingDir:"desc", headerTooltip:"průměrný oponent"},
    {title: "R", field: "ratingDiff", resizable:false, headerSortStartingDir:"desc", headerTooltip:"změna ratingu"},
    {title: "M", field: "fastestMates", resizable:false, headerSortStartingDir:"desc", headerTooltip:"nejrychlejší mat"},
    {title: "F", field: "fastestGames", resizable:false, headerSortStartingDir:"desc", headerTooltip:"nejrychlejší hra"},
    {title: "S", field: "sensations", resizable:false, headerSortStartingDir:"desc", headerTooltip:"senzace turnaje"},
    {title: "X", field: "gambits", resizable:false, headerSortStartingDir:"desc", headerTooltip:"počet gambitů"},
    {title: "#", field: "present", resizable:false, headerSortStartingDir:"desc", headerTooltip:"počet odehraných turnajů"}
  ]
  if (enableJouzocoins) leaderboardColumns.push({title: "Jz", field: "jouzoCoins", resizable:false, headerSortStartingDir:"desc", headerTooltip:"slavné Jouzocoins"})
  let columnsBuilder = [
    {//create column group
      title: "Monday Fights Leaderboard",
      frozen:true,//frozen column group on left of table
      columns: leaderboardColumns
    }
  ]
  let curMonth
  let curColumns = []
  let colNo = 1

  let mainMFURL = window.location.origin + "/MondayFight"

  function pushFight(fight, tooltip) {
    curColumns.push(
      {
        title: `<a href='${mainMFURL}/?mf=${fight.id}'>${colNo}</a>`,
        field: "t" + colNo++,
        headerTooltip: tooltip,
        headerSort: false,
        align: "center",
        resizable: false,
        formatter: jouzoCoinsFormatter,
        bottomCalc: "count"
      }
    )
  }

  function pushMonth() {
    columnsBuilder.push(
      {
        title: curMonth,
        columns: curColumns
      }
    )
    curColumns = []
  }

  theFights.forEach( fight => {
    let date = new Date(fight.startsAt)
    let month = ['Leden','Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'][date.getMonth()]
    if (curMonth !== month) {
      if (curMonth !== undefined) pushMonth()
      curMonth = month
    }
    pushFight(fight, date.toDateString())
  })
  pushMonth()

  return columnsBuilder
}


////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// Parse.pgn demo
function loadDoc() {

  function logger(logLine) {
    document.getElementById("gamesJson").innerHTML = logLine
  }
  let downloadedTournamentsGames = LAPI.lichessAPI().downloadMissingTournamentGames(logger)
  document.getElementById("gamesJson").innerHTML = JSON.stringify(downloadedTournamentsGames, null, 0)

  /*
  let xhttp = new XMLHttpRequest()
  xhttp.onreadystatechange = function() {
    if (this.readyState === 4 && this.status === 200) {
      // see https://github.com/mliebelt/pgn-parser and https://github.com/Bebul/MondayFight/issues/7#issuecomment-721996465
      let gameList = parsePgn(this.responseText, {startRule: "games"})   // or sample: '[White "Me"] [Black "Magnus"] 1. f4 e5 2. g4 Qh4#'
      let theList = "<ol>"
      gameList.forEach(function(x) {
        theList += '<li>'+ x.tags.UTCTime + ' ' + x.tags.White + ' : ' + x.tags.Black + ' ' + x.tags.Result + '</li>'
      })
      theList += "</ol>"
      document.getElementById("demoRequest").innerHTML = theList
    }
  }
  // CORS policy problem: FIX - Enabling "Allow Unsigned Requests" in Build Execution and Deployment -> Debugger setting of Webstorm fixed it for now.
  //xhttp.open("GET", "https://lichess.org/api/tournament/5upWReOp/results", true)   // Pgn can be downloaded like this: "https://lichess.org/api/tournament/5upWReOp/games?pgnInJson=true"
  xhttp.open("GET", "https://lichess.org/api/tournament/5upWReOp/games", true)
  xhttp.send()
*/
}

const zeroPad = (num, places) => String(num).padStart(places, '0')
function formatTime(time) {
  let minutes = Math.floor(time / 60)
  let seconds = time % 60
  return minutes + ":" + zeroPad(seconds, 2)
}

export function gameListData(games) {
  let tableData = []
  games.games.forEach( g => {
    let result = ""
    if (g.winner === "black") result = "0-1"
    else if (g.winner === "white") result = "1-0"
    else result = "½-½"
    let opening = ""
    if (g.opening !== undefined) opening = g.opening.name
    let ply = g.ply
    let time = Math.floor((g.lastMoveAt - g.createdAt) / 1000)

    Number.prototype.padLeft = function(base,chr){
      var  len = (String(base || 10).length - String(this).length)+1
      return len > 0? new Array(len).join(chr || '0')+this : this
    }
    let d = new Date(0) // The 0 there is the key, which sets the date to the epoch
    d.setUTCSeconds(g.createdAt/1000)
    let date = [d.getFullYear().padLeft(), (d.getMonth()+1).padLeft(), d.getDate().padLeft()].join('/')+' '+ [d.getHours().padLeft(), d.getMinutes().padLeft(), d.getSeconds().padLeft()].join(':')

    let url = "https://lichess.org/" + g.id

    let mainMFURL = window.location.origin + "/MondayFight"

    let row = {
      "id": g.id,
      "date": {date: date, html: `<a href="${mainMFURL}/?mf=${getTournamentId(g)}" class="result-url">${date}</a>`},
      "speed": g.speed,
      "white": g.players.white.user.name,
      "black": g.players.black.user.name,
      "result": {result: result, html: `<a href="${url}" class="result-url">${result}</a>`},
      "moves": ply,
      "time": time,
      "opening": opening,
      "status": g.status,
      "trophy": getTrophies(g),
      "rated": g.rated
    }
    tableData.push(row)
  })
  return tableData
}

export var gameListTable
export function createGameListTable(games, tableId, addDate, noStats, winner) {
  let gamesData = gameListData(games)

  function detectWhiteWinner(cell, pars) {
    if (cell._cell.row.data.result.result=="1-0") return "<b>"+cell.getValue()+"</b>"
    else return cell.getValue()
  }
  function detectBlackWinner(cell, pars) {
    if (cell._cell.row.data.result.result=="0-1") return "<b>"+cell.getValue()+"</b>"
    else return cell.getValue()
  }
  let columnsAr = [{formatter: "rownum", headerSort: false, resizable:false}] //add auto incrementing row number
  if (addDate) {
    columnsAr.push({title: "date", field: "date", resizable:false, formatter: (cell, pars) => cell.getValue().html, sorter: (a, b) => a.date.localeCompare(b.date)})
  }
  columnsAr = columnsAr.concat([
    {title: "speed", field: "speed", resizable:false, align: "center"},
    {title: "white", field: "white", resizable:false, formatter: detectWhiteWinner},
    {title: "black", field: "black", resizable:false, formatter: detectBlackWinner},
    {title: "result", field: "result", resizable:false, align: "center", formatter: (cell, pars) => cell.getValue().html, sorter: (a, b) => a.result.localeCompare(b.result)},
    {title: "moves", field: "moves", align: "center", resizable:false, formatter: (cell, pars) => Math.floor((cell.getValue()+1)/2) },
    {title: "time", field: "time", align: "center", resizable:false, formatter: (cell, pars) => formatTime(cell.getValue()) },
    {title: "opening", field: "opening", resizable:false},
    {title: "status", field: "status", align: "center", resizable:false},
    {title: "trophy", field: "trophy", align: "center", resizable:false, formatter: (cell, pars) => cell.getValue()}
  ])
  gameListTable = new Tabulator(tableId, {
    layout: "fitDataTable",
    reactiveData: true, // we want setData having effect
    rowFormatter: function(row){
      if (row.getData().date && row.getData().date.html.match(/playOFF/)) {
        let col = '#ff5c33'
        if (row.getData().rated) {
          col = '#def'
          if (row.getPosition(false) % 2 > 0) col = '#d0e0f0'
        } else if (row.getPosition(false) % 2 > 0) col = '#f53'
        const children = row.getElement().childNodes[1].style.backgroundColor = col
      }
    },
    columns: columnsAr
  })
  gameListTable.setData(gamesData)

  if (noStats != true) createStatisticsBars(gamesData, tableId, winner)
}


function myLinkFormatter(cell, formatterParams) {
  let cellValue = cell.getValue()
  let data = cell.getData()
  let label = data.name
  let rank = data.rank
  let prank = data.prank


  let color = "red"
  if (rank < 5) color = "green"
  else if (rank < 13) color = "blue"

  let arrow = ""
  if (rank - prank < 0) arrow = "<span style='color: green'><b>&#9650;</b></span>"
  else if (rank - prank > 0) arrow = "<span style='color: red'><b>&#9660;</b></span>"

  return `<a class="league-link" href="${cellValue}" target="_blank" style="color: ${color}">${label}${arrow}</a>`
}

function rankFormatter(cell, formatterParams) {
  let cellValue = cell.getValue()
  let rank = cell.getData().rank

  let color = "red"
  if (rank < 5) color = "green"
  else if (rank < 13) color = "blue"

  cell.getElement().style.backgroundColor = color
  return `<span style="color:lightgray"><b>${cellValue}</b></span>`
}

export function getLeagueDataOfPlayers(data, theFights, mfId, getStalemates) {
  let lastFight = theFights.find(fight =>
    fight.id === mfId
  )
  let players = getPlayers(theFights)
  let tableData = []
  let stalemates = new Map()
  if (getStalemates) getTotalStalemates(data, theFights, stalemates)

  players.forEach( player => {
      let averagePerformance = getAvgPerformance(player, theFights)
      let totalPoints = getTotalPoints(player, theFights) + averagePerformance / 10000
      let thePlayer = {
        name: player,
        nameUrl: "https://lichess.org/@/" + player,
        totalPts: totalPoints,
        prevPts: totalPoints - playerPoints(lastFight, player)[0],
        games: getTotalGames(player, theFights),
        ratingDiff: getTotalRatingDiff(player, theFights),
        stalemates: stalemates.get(player) || 0
      }
      tableData.push(thePlayer)
    }
  )
  let sorted = tableData.sort( (a,b) => {
    if (a.prevPts > b.prevPts) return -1
    else if (a.prevPts < b.prevPts) return 1
    else return 0
  })
  sorted.forEach(
    (player, index) =>
      player.prank = index + 1
  )

  sorted = tableData.sort( (a,b) => {
    if (a.totalPts > b.totalPts) return -1
    else if (a.totalPts < b.totalPts) return 1
    else return 0
  })

  sorted.forEach(
    (player, index) =>
      player.rank = index + 1
  )

  return sorted
}


let leagueHistory = new Map()
function initLeagueHistory(data, date) {
  leagueHistory = new Map()

  let theFights = MF.filterUpTo(data.mondayFights(), date)

  getPlayers(theFights).forEach(p => leagueHistory.set(p, {p: 0, e: 0, g: 0, history: []}))

  theFights.forEach(f => {
     f.standing.players.forEach(p => {
       let pl = leagueHistory.get(p.name)
       if (pl) {
         pl.p += p.points[0]
         let games = p.sheet.scores.length
         if (games > 0) {
           pl.e = (pl.e * pl.g + p.performance * games) / (pl.g + games)
           pl.g += games
         }
       }
     })
    Array.from(leagueHistory.keys()).forEach(p => {
        let pl = leagueHistory.get(p)
        pl.history.push({p: pl.p, g: pl.g, e: pl.e})
      }
    )
  })

  let showNames = function() {
    let plAr = Array.from(leagueHistory.keys())
    let pls = plAr.map(name => {
      return {name: name, d: leagueHistory.get(name) }
    })
    pls.sort(function(a,b) {
      return b.d.p - a.d.p
    })
    return pls.splice(0,8).map(p => p.name)
  }()

  let plAr = Array.from(leagueHistory.keys())
  let datasets = plAr.map(function(name) {
    let history = leagueHistory.get(name).history.map(h => h.p || undefined)
    return {
      label: name,
      data: history,
      hidden: showNames.indexOf(name) < 0
    }
  })
  datasets.sort(function(a,b) {
    return leagueHistory.get(b.label).p - leagueHistory.get(a.label).p
  })
  let tableData = {
    labels: theFights.map(f => {
        let d = new Date(f.startsAt)
        return [d.getDate(), d.getMonth() + 1].join('.')
      }
    ),
    datasets: datasets
  }

  return tableData
}

export function changeChartDataType(type) {
  function getData(h) {
    switch (type) {
      case "games": return h.g || undefined
      case "performance": return Math.round(h.e) || undefined
      default: return h.p || undefined
    }
  }

  myChart.data.datasets.forEach(function(d) {
    d.data = leagueHistory.get(d.label).history.map(h => getData(h))
  })

  myChart.data.datasets.sort(function(a,b) {
    return getData(leagueHistory.get(b.label)) - getData(leagueHistory.get(a.label))
  })
  myChart.update()
}

export function leagueDataFromFights(data, fights, stalemates) {
  let mfId = fights.at(-1).id
  return {
    league: getLeagueDataOfPlayers(data, fights, mfId, stalemates),
    count: fights.length
  }
}

export function getLeagueData(data) {
  let mfId = data.tournamentGames()[data.currentGameListTableIx].id
  let date = new Date(data.findTournament(mfId).startsAt)
  let fights = MF.filterUpTo(data.mondayFights(), date)
  return leagueDataFromFights(data, fights)
}

export function collectHallOfFameAchievements(data, fights) {
  let achievements = []
  fights.forEach(fight => {
    let id = fight.id
    let ix = data.findTournamentIx(id)
    let games = data.tournamentGames()[ix]
    let newAchievements = collectAchievements(data, id, games, achievements)
    newAchievements.push(...performanceAchievements(fight))
    newAchievements.forEach(a => {
      a.ix = ix
      a.t = id
    })
    achievements = achievements.concat(newAchievements)
  })

  // group achievements by ...
  let grouped = Object.groupBy(achievements, (a) => a.constructor.name);

  function plId(a) {
    if (a.player && a.player.user && a.player.user.name) return a.player.user.name
    else return a.player
  }

  let stats = []
  for (const a in grouped) {
    let items = grouped[a]
    let pl = Object.groupBy(items, (a) => plId(a).toLowerCase())
    let players = []
    Object.values(pl).forEach(entries => {
      // Link records to the best performance and other awards to the latest occurrence.
      const selected = entries.reduce((best, item) => {
        if (item.record !== best.record) return item.record > best.record ? item : best
        return item.ix > best.ix ? item : best
      })
      players.push({id: plId(entries[0]), count: selected.record ?? entries.length,
        last: selected.ix, tournament: selected.t})
    })
    players.sort((a,b) => b.count - a.count - 1e-3 * (b.last - a.last))
    let s = {
      name: a,
      data: items[0],
      players: players
    }
    stats.push(s)
  }
  stats.sort((a,b) => (a.data.points === 0) - (b.data.points === 0) ||
    (b.data.points ?? 1) - (a.data.points ?? 1))

  return stats
}

export async function downloadUserDataIntoLeague(league) {
  let ids = league.map(p => p.name).join(',')
  return await LAPI.lichessAPI().users(ids).then( users => {
    for (let i= 0; i<league.length; i++) {
      const name = league[i].name
      let data = users.find(u => u.username === name)
      league[i].data = data
    }
    return league
  })
}

function createChained(data, league) {
  let {streak, record} = data.streaks()

  let chains = []

  function top12(pl) {
    let ix = league.findIndex(p => p.name === pl)
    return ix >= 0 && ix <= 12
  }

  streak.value.forEach(function(value) {
    let [player, ar] = value
    if (top12(player)) {
      ar.value.forEach(function(v) {
        let [opo, value] = v
        if (value <= -8 && top12(opo)) {
          chains.push({w: opo, l: player, n: -value})
        }
      })
    }
  })

  chains.sort((a,b) => b.n - a.n)

  let el = document.getElementById("chained")
  if (el){
    let html = `<b>Rekord: ${record.winner}</b> drtil <i>${record.loser}</i> <b>${record.n}</b> her v řadě! Viz <a href="index.html?mf=${record.id}">turnaj</a>.<br>\n`
    html += "<h2>Aktuálně</h2><img src='img/achievements/broken-chain.png'><br>"
    chains.forEach(function(ch) {
      html += `<b>${ch.w}</b> drtí <i>${ch.l}</i> už <b>${ch.n}</b> her v řadě.<br>\n`
    })
    el.innerHTML = html
  }
}

export var leagueTable
export function createLeagueTable(data, tableId, leagueNoId, spiderId, challengeAvgId, challengerId) {
  document.getElementById(tableId.substring(1)).innerHTML = ""

  const {league: dataOfPlayers, count: fightsCount} = getLeagueData(data)

  createChained(data, dataOfPlayers)

  leagueTable = new Tabulator(tableId, {
    layout: "fitDataTable",
    reactiveData:true, // we want setData having effect
    data: dataOfPlayers,
    columns: [
      {title: "", field: "rank", headerSort: false, resizable:false, align: "center", formatter:rankFormatter},
      {title: "Hráč", field: "nameUrl", headerSort: false, resizable:false, formatter:myLinkFormatter},
      {title: "Pt", field: "totalPts", headerSort: false, resizable:false, headerSortStartingDir:"desc", headerTooltip:"celkový počet bodů", formatter: totalPtsFormatter},
      {title: "G", field: "games", headerSort: false, resizable:false, headerSortStartingDir:"desc", headerTooltip:"počet her"},
      {title: "R", field: "ratingDiff", headerSort: false, resizable:false, headerSortStartingDir:"desc", headerTooltip:"změna ratingu"},
    ]
  })

  if (spiderId) {
    let mfId = data.tournamentGames()[data.currentGameListTableIx].id
    let date = new Date(data.findTournament(mfId).startsAt)
    drawSpider(dataOfPlayers, spiderId, date.getFullYear(), spiderConfigByCurrentMonth())
  }

  if (leagueNoId) {
    document.getElementById(leagueNoId).innerHTML = `${fightsCount}.týden`
  }
  if (challengeAvgId) {
    let weeksLeft = 53 - fightsCount // year 2023 has 53 mondays
    let text = "** mission failed **"
    if (weeksLeft > 0) {
      let jouzoPts = Math.round(2 * dataOfPlayers[0].totalPts) / 2
      let avg = Math.round(10 * (371.5 - jouzoPts) / weeksLeft) / 10
      text = avg.toString()
    } else if (dataOfPlayers[0].totalPts >= 371.5) text = "** mission accomplished **"
    let id1 = document.getElementById(challengeAvgId)
    if (id1) id1.innerHTML = `${text}`
    let id2 = document.getElementById(challengerId)
    if (id2) id2.innerHTML = `${dataOfPlayers[0].name}`
  }
}

export function createHallOfFamePlyerList(achievements, id) {
  let playersEl = document.getElementById(id.substring(1))

  let pl = new Map()
  achievements.forEach(a => {
    if (a.data.points === 0) return
    a.players.forEach(p => {
      let player = pl.get(p.id.toLowerCase()) || {id:p.id, points:0}
      player.points += p.count * Math.floor(a.data.points || 1)
      pl.set(p.id.toLowerCase(), player)
    })
  })
  let dataOfPlayers = Array.from(pl.values()).sort((a,b) => b.points - a.points)

  function playerSection(pl) {
    let color = (pl.rank < 2) ? "crown" : (pl.rank < 3 ? "silver" : (pl.rank < 4 ? "bronze" : "offline"));
    let dataIcon = ""

    return `
      <li>
        <a class="${color} user-link ulpt" href="https://lichess.org/@/${pl.id}">
          <i class="line"></i>
          ${pl.id}
        </a>
        <span ${dataIcon} class="text">${pl.points}</span>
      </li>
    `
  }

  let players = ""
  for (let i=0; i<dataOfPlayers.length; i++) {
    let player = dataOfPlayers[i]
    player.rank = i + 1
    players += playerSection(player)
  }

  playersEl.innerHTML = players
}

function createSection(plData, dName, img, desc) {
  let lines = ""
  for (let i=0; i<10; i++) {
    let color = (i<1) ? "crown" : (i < 2 ? "silver" : (i < 3 ? "bronze" : "offline"));
    let p = plData[i]
    if (p && p[dName] > 0) {
      lines += `<li><span class="${color} user-link ulpt"><i class="line"></i>${p.name}</span>${p[dName]}</li>`
    }
  }
  return `<section class="user-top"><h2 class="text">${img}<span>${desc}</span></h2><ol>` +
      lines + `</ol></section>`
}

function createFastMaters(fights, players) {
  let fMates = players.league.map(p => {
    p.fMates = getTotalMates(p.name, fights)
    return p
  })
  fMates.sort((a,b) => b.fMates - a.fMates)

  let imgName = "strelec.png"
  let img = `<img src="img/achievements/${imgName}" width="40px" style="margin:0 5px 0 -5px"/>`

  return createSection(fMates, "fMates", img, "Nejrychlejší maty")
}

function createStalemates(players) {
  let imgName = "kun.png"
  let img = `<img src="img/achievements/${imgName}" style="margin:0 5px 0 -5px;max-height: 40px"/>`

  return createSection(players.league.sort((a,b) => b.stalemates - a.stalemates), "stalemates", img, "Největší Patař")
}

function createGamesCounts(players) {
  let imgName = "kralovna.png"
  let img = `<img src="img/achievements/${imgName}" style="margin:0 5px 0 -5px;max-height: 40px"/>`

  return createSection(players.league.sort((a,b) => b.games - a.games), "games", img, "Odehrané partie")
}

function createGambiters(fights, players) {
  let gambits = players.league.map(p => {
    p.gambits = getTotalGambits(p.name, fights)
    return p
  })
  gambits.sort((a,b) => b.gambits - a.gambits)
  let imgName = "kral.png"
  let img = `<img src="img/achievements/${imgName}" style="margin:0 5px 0 -5px;max-height: 40px"/>`

  return createSection(gambits, "gambits", img, "Gambitáři")
}

function createBerserkers(data, fights, players) {
  let bMap = new Map()
  getTotalBerserks(data, fights, bMap)
  let berserks = players.league.map(p => {
    p.berserk = bMap.get(p.name) || 0
    return p
  })
  berserks.sort((a,b) => b.berserk - a.berserk)
  let imgName = "berserker.png"
  let img = `<img src="img/achievements/${imgName}" style="margin:0 5px 0 -5px;max-height: 40px"/>`

  return createSection(berserks, "berserk", img, "Berserkáři")
}

export function createHallOfFame(data, fights, achievementsId, playerListId) {
  let achievementsEl = document.getElementById(achievementsId.substring(1))

  let achievements = collectHallOfFameAchievements(data, fights)

  createHallOfFamePlyerList(achievements, playerListId)

  let players = leagueDataFromFights(data, fights, true)
  let fastMaters = createFastMaters(fights, players)
  let stalematers = createStalemates(players)
  let gambitters = createGambiters(fights, players)
  let berserkers = createBerserkers(data, fights, players)
  let gamesCounts = createGamesCounts(players)

  function achievementsSection(a) {
    let lines = ""
    for (let i=0; i<10; i++) {
      let color = (i<1) ? "crown" : (i < 2 ? "silver" : (i < 3 ? "bronze" : "offline"));
      let p = a.players[i]
      if (p) {
        const value = a.data.record !== undefined && p.count > 0 ? "+" + p.count : p.count
        lines += `<li><a class="${color} user-link ulpt" href="index.html?mf=${p.tournament}"><i class="line"></i>${p.id}</a>${value}</li>`
      }
    }
    let desc = (a.data.hof || a.data.desc).toLowerCase().replaceAll("<br>", " ")
    let img =""
    if (a.data.img) img = `<img src="img/achievements/${a.data.img}" width="40px" style="max-height:40px;object-fit:contain;margin:0 5px 0 -5px"/>`
    else {
      img = '<div style="position:relative;max-width:50px; max-height:40px;margin:0 5px 0 -5px">' +
          `<img src="img/achievements/${a.data.frame}" width="40px"/>` +
          `<img src="img/achievements/${a.data.pic}" class="achievementImg" style="max-height: 30px;text-align: center"/></div>`
    }
    return `<section class="user-top"><h2 class="text">${img}<a href="" title="hodnota: ${a.data.points}">${desc}</a></h2><ol>` +
      lines + `</ol></section>`
  }

  // collect special Hall of Fame sections
  let hallOfFameSections = []
  fights.forEach(fight => {
    let s = tournamentSpec.find(s => s.id === fight.id)
    if (s && s.hallOfFame) hallOfFameSections.push(s.hallOfFame)
  })
  hallOfFameSections.sort((a,b) => b[0] - a[0])

  let achievementsHtml = ""
  hallOfFameSections.forEach(s => achievementsHtml += s[1])

  achievementsHtml += fastMaters
  achievementsHtml += stalematers
  achievementsHtml += gambitters
  achievementsHtml += berserkers
  achievementsHtml += gamesCounts

  achievements.forEach(a => achievementsHtml += achievementsSection(a))

  achievementsEl.innerHTML = achievementsHtml
  initImagePuzzles(achievementsEl)
}

function collectChessboardStats(data, fights) {
  let squaresMap = new Map()
  fights.forEach(fight => {
    let id = fight.id
    let ix = data.findTournamentIx(id)
    if (ix < 0) return
    let games = data.tournamentGames()[ix].games
    
    games.forEach(game => {
      if (game.status === "mate" && game.winner) {
        let square = ""
        if (game.players[game.winner].stats?.mate?.square) {
          square = game.players[game.winner].stats.mate.square
        } else {
          try {
            const chess = new Chess()
            chess.load_pgn(game.moves)
            const board = chess.board()
            const losingColor = game.winner === "white" ? "b" : "w"
            
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const piece = board[r][c]
                if (piece && piece.type === "k" && piece.color === losingColor) {
                  square = String.fromCharCode(97 + c) + (8 - r)
                  break
                }
              }
              if (square) break
            }
          } catch (e) {
            console.error("Error parsing game for king position:", e, game.moves)
            // Fallback na původní logiku extrakce pole z posledního tahu
            let lastMove = game.moves.split(" ").pop()
            square = lastMove.replace(/[#+]/g, '').slice(-2)
          }
        }
        
        // Ověříme, že square vypadá jako pole (např. f7)
        if (/^[a-h][1-8]$/.test(square)) {
          let winnerName = ""
          let loserName = ""
          if (game.winner === "white") {
            winnerName = game.players.white.user.name
            loserName = game.players.black.user.name
          } else if (game.winner === "black") {
            winnerName = game.players.black.user.name
            loserName = game.players.white.user.name
          }
          
          if (winnerName && loserName) {
            if (!squaresMap.has(square)) {
              squaresMap.set(square, {
                winners: new Map(),
                losers: new Map()
              })
            }
            let stats = squaresMap.get(square)
            
            const updatePlayerStats = (map, name, date, gameId) => {
              let playerStat = map.get(name) || { count: 0, lastDate: 0, lastGameId: "" }
              playerStat.count++
              if (date > playerStat.lastDate) {
                playerStat.lastDate = date
                playerStat.lastGameId = gameId
              }
              map.set(name, playerStat)
            }

            updatePlayerStats(stats.winners, winnerName, game.createdAt, game.id)
            updatePlayerStats(stats.losers, loserName, game.createdAt, game.id)
          }
        }
      }
    })
  })
  return squaresMap
}

export function createChessboards(data, fights, id, year) {
  const container = id.startsWith("#") ? document.getElementById(id.substring(1)) : document.getElementById(id);
  if (container) {
    container.innerHTML = "";

    if (year) {
      const mainTitle = document.createElement("h1");
      mainTitle.className = "chessboard-main-title";
      mainTitle.innerText = `Krotitelé šachovnic ${year}`;
      container.appendChild(mainTitle);
    }
    
    const stats = collectChessboardStats(data, fights);
    console.log("Chessboard Stats:", stats);

    // Vytvoření šachovnic s novými barvami
    createChessboard(container, "winners", "Nejvíce matů (Vítězové)", "Dal mat králi", stats, s => s?.winners);
    createChessboard(container, "losers", "Nejvíce matů (Poražení)", "Král dostal mat", stats, s => s?.losers);

    // Vytvoření selektoru hráčů a kontejneru pro osobní šachovnici
    const selectorContainer = document.createElement("div");
    selectorContainer.id = "player-selector-container";
    selectorContainer.style.margin = "30px auto";
    selectorContainer.style.textAlign = "center";
    selectorContainer.style.maxWidth = "840px";

    const label = document.createElement("label");
    label.htmlFor = "player-select";
    label.style.color = "#bababa";
    label.style.fontSize = "1.3em";
    label.style.marginRight = "10px";
    label.innerText = "Statistiky pro hráče:";

    const select = document.createElement("select");
    select.id = "player-select";
    select.style.background = "#3c3934";
    select.style.color = "#fff";
    select.style.border = "1px solid #262421";
    select.style.padding = "5px 10px";
    select.style.borderRadius = "4px";
    select.style.fontSize = "1.2em";

    const defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.text = "-- Vyber hráče --";
    select.appendChild(defaultOpt);

    selectorContainer.appendChild(label);
    selectorContainer.appendChild(select);
    container.appendChild(selectorContainer);

    const personalContainer = document.createElement("div");
    personalContainer.id = "personal-chessboard";
    container.appendChild(personalContainer);

    setupPlayerSelector(data, fights, stats, select, personalContainer);
    renderGlobalMatingTable(data, fights);
  }
}

function renderGlobalMatingTable(data, fights) {
  const container = document.getElementById("global-mating-stats-container");
  if (!container) return;
  container.innerHTML = "";

  // Mapa: playerName -> { squares: Set, lastDate: number }
  const playerStats = new Map();

  fights.forEach(fight => {
    let id = fight.id;
    let ix = data.findTournamentIx(id);
    if (ix < 0) return;
    let games = data.tournamentGames()[ix].games;

    games.forEach(game => {
      if (game.status === "mate" && game.winner) {
        let winnerName = "";
        if (game.winner === "white") {
          winnerName = game.players.white.user.name;
        } else {
          winnerName = game.players.black.user.name;
        }

        let square = "";
        if (game.players[game.winner].stats?.mate?.square) {
          square = game.players[game.winner].stats.mate.square;
        } else {
          try {
            const chess = new Chess();
            chess.load_pgn(game.moves);
            const board = chess.board();
            const losingColor = game.winner === "white" ? "b" : "w";
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const piece = board[r][c];
                if (piece && piece.type === "k" && piece.color === losingColor) {
                  square = String.fromCharCode(97 + c) + (8 - r);
                  break;
                }
              }
              if (square) break;
            }
          } catch (e) {
            let lastMove = game.moves.split(" ").pop();
            square = lastMove.replace(/[#+]/g, '').slice(-2);
          }
        }

        if (/^[a-h][1-8]$/.test(square)) {
          let stat = playerStats.get(winnerName);
          if (!stat) {
            stat = { squares: new Set(), lastDate: 0 };
            playerStats.set(winnerName, stat);
          }
          if (!stat.squares.has(square)) {
            stat.squares.add(square);
            if (game.createdAt > stat.lastDate) {
              stat.lastDate = game.createdAt;
            }
          }
        }
      }
    });
  });

  const sortedPlayers = Array.from(playerStats.entries())
    .map(([name, stat]) => ({
      name,
      count: stat.squares.size,
      lastDate: stat.lastDate
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.lastDate - b.lastDate; // Dříve dosaženo = výš
    });

  if (sortedPlayers.length === 0) return;

  const tableWrapper = document.createElement("div");
  tableWrapper.className = "player-control-table-wrapper";
  tableWrapper.style.marginTop = "20px";

  const table = document.createElement("table");
  table.className = "player-control-table";
  
  const thead = document.createElement("thead");
  thead.innerHTML = `<tr>
    <th>Hráč</th>
    <th style="text-align: center">Polí</th>
  </tr>`;
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  sortedPlayers.forEach(p => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <a class="user-link ulpt" href="https://lichess.org/@/${p.name}" target="_blank">
          <img class="uflair" src="${Avatars.getAvatar(p.name)}" style="height: 1.2em; vertical-align: middle; margin-right: 5px;">
          ${p.name}
        </a>
      </td>
      <td style="text-align: center; font-weight: bold;">${p.count}</td>
    `;
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  tableWrapper.appendChild(table);
  container.appendChild(tableWrapper);
}

function setupPlayerSelector(data, fights, stats, select, personalContainer) {
  if (!select || !personalContainer) return;

  // Najdeme všechny hráče, kteří v tomto období dali aspoň jeden mat
  const matingPlayersSet = new Set();
  if (stats) {
    stats.forEach(squareStats => {
      if (squareStats.winners) {
        squareStats.winners.forEach((playerStat, playerName) => {
          matingPlayersSet.add(playerName);
        });
      }
    });
  }

  const players = Array.from(matingPlayersSet).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  
  // Vyčistíme select (kromě první option)
  while (select.options.length > 1) {
    select.remove(1);
  }

  players.forEach(name => {
    const opt = document.createElement("option");
    opt.value = name;
    opt.text = name;
    select.add(opt);
  });

  select.onchange = () => {
    const playerName = select.value;
    personalContainer.innerHTML = "";
    if (playerName) {
      createPersonalChessboard(personalContainer, playerName, fights, data);
    }
  };
}

function createPersonalChessboard(container, playerName, fights, data) {
  // Posbíráme statistiky matů pro konkrétního hráče
  // Klíč: square, Hodnota: { count: number, firstDate: number, opponent: string }
  const personalStats = new Map();

  fights.forEach(fight => {
    let id = fight.id;
    let ix = data.findTournamentIx(id);
    if (ix < 0) return;
    let games = data.tournamentGames()[ix].games;

    games.forEach(game => {
      if (game.status === "mate" && game.winner) {
        let winnerName = "";
        let loserName = "";
        if (game.winner === "white") {
          winnerName = game.players.white.user.name;
          loserName = game.players.black.user.name;
        } else {
          winnerName = game.players.black.user.name;
          loserName = game.players.white.user.name;
        }

        if (winnerName === playerName) {
          // Hráč dal mat
          let square = "";
          if (game.players[game.winner].stats?.mate?.square) {
            square = game.players[game.winner].stats.mate.square;
          } else {
            // Fallback (zjednodušený pro rychlost, v collectChessboardStats je to kompletní)
            // Ale raději použijeme stejnou logiku jako v collectChessboardStats pokud není square v datech
            try {
              const chess = new Chess();
              chess.load_pgn(game.moves);
              const board = chess.board();
              const losingColor = game.winner === "white" ? "b" : "w";
              for (let r = 0; r < 8; r++) {
                for (let c = 0; c < 8; c++) {
                  const piece = board[r][c];
                  if (piece && piece.type === "k" && piece.color === losingColor) {
                    square = String.fromCharCode(97 + c) + (8 - r);
                    break;
                  }
                }
                if (square) break;
              }
            } catch (e) {
              let lastMove = game.moves.split(" ").pop();
              square = lastMove.replace(/[#+]/g, '').slice(-2);
            }
          }

          if (/^[a-h][1-8]$/.test(square)) {
            let stat = personalStats.get(square);
            if (!stat) {
              stat = { count: 0, firstDate: game.createdAt, opponent: loserName, gameId: game.id };
              personalStats.set(square, stat);
            }
            stat.count++;
            if (game.createdAt < stat.firstDate) {
              stat.firstDate = game.createdAt;
              stat.opponent = loserName;
              stat.gameId = game.id;
            }
          }
        }
      }
    });
  });

  const wrapper = document.createElement("div");
  wrapper.className = `chessboard-wrapper personal`;

  const titleEl = document.createElement("h2");
  titleEl.className = "chessboard-title";
  titleEl.innerText = `Kde ${playerName} dává maty`;
  wrapper.appendChild(titleEl);

  const board = document.createElement("div");
  board.className = "chessboard";
  wrapper.appendChild(board);
  container.appendChild(wrapper);

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const square = document.createElement("div");
      const isLight = (row + col) % 2 === 0;
      square.className = `square ${isLight ? 'light' : 'dark'}`;
      const squareCoords = `${String.fromCharCode(97 + col)}${8 - row}`;

      const stat = personalStats.get(squareCoords);
      if (stat) {
        const content = document.createElement("div");
        content.className = "content";
        content.style.cursor = "pointer";

        const img = document.createElement("img");
        img.src = Avatars.getAvatar(playerName);
        img.title = playerName;

        const countLabel = document.createElement("div");
        countLabel.innerText = stat.count;
        countLabel.style.marginTop = "2px";

        content.appendChild(img);
        content.appendChild(countLabel);

        content.addEventListener("click", (e) => {
          e.stopPropagation();
          showPersonalTooltip(e, squareCoords, stat);
        });

        square.appendChild(content);
      }
      board.appendChild(square);
    }
  }
}

function showPersonalTooltip(event, square, stat) {
  let tooltip = document.getElementById("chessboard-tooltip");
  if (!tooltip) {
    tooltip = document.createElement("div");
    tooltip.id = "chessboard-tooltip";
    tooltip.className = "chess-tooltip";
    document.body.appendChild(tooltip);
    
    // Zastavíme propagaci kliknutí uvnitř tooltipu, aby se nezavřel při kliku na odkaz
    tooltip.addEventListener("click", (e) => e.stopPropagation());
    
    document.addEventListener("click", () => tooltip.classList.remove("visible"));
  }

  const dateStr = new Date(stat.firstDate).toLocaleDateString("cs-CZ");
  const gameLink = stat.gameId ? `https://lichess.org/${stat.gameId}` : null;
  
  let html = `<h2>Mat na ${square}</h2>
    <div style="font-size: 1em; color: #d5d5d5;">
      První mat: <b>${dateStr}</b><br>
      Soupeř: <b>${stat.opponent}</b>
    </div>`;

  if (gameLink) {
    html += `<div style="margin-top: 10px;">
      <a href="${gameLink}" target="_blank" style="color: #3692e7; text-decoration: none; font-weight: bold;">Zobrazit partii</a>
    </div>`;
  }

  tooltip.innerHTML = html;

  tooltip.style.left = `${event.pageX + 10}px`;
  tooltip.style.top = `${event.pageY + 10}px`;
  tooltip.classList.add("visible");
}

function createChessboard(container, type, title, tooltipTitle, stats, dataSelector) {
  const wrapper = document.createElement("div");
  wrapper.className = `chessboard-wrapper ${type}`;

  if (title) {
    const titleEl = document.createElement("h2");
    titleEl.className = "chessboard-title";
    titleEl.innerText = title;
    wrapper.appendChild(titleEl);
  }

  const board = document.createElement("div");
  board.className = "chessboard";

  const ownedSquares = new Map(); // name -> { count: number, lastDate: number }

  wrapper.appendChild(board);
  container.appendChild(wrapper);

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const square = document.createElement("div");
      const isLight = (row + col) % 2 === 0;
      square.className = `square ${isLight ? 'light' : 'dark'}`;
      
      const file = String.fromCharCode(97 + col);
      const rank = 8 - row;
      const squareCoords = `${file}${rank}`;
      square.id = `${type}-${squareCoords}`;

      if (stats && dataSelector) {
        const squareStats = stats.get(squareCoords);
        const playersMap = dataSelector(squareStats);
        
        if (playersMap && playersMap.size > 0) {
          // Najdeme hráče s nejvyšším počtem (se stejným řazením jako v tooltipu)
          const sortedPlayers = Array.from(playersMap.entries())
            .map(([name, stats]) => ({ name, ...stats }))
            .sort((a, b) => {
              if (b.count !== a.count) return b.count - a.count;
              return a.lastDate - b.lastDate; // Dřívější datum (menší timestamp) má přednost
            });

          const topPlayerData = sortedPlayers[0];
          const topPlayer = topPlayerData?.name;
          const maxCount = topPlayerData?.count;

          if (topPlayer) {
            // Sledujeme statistiky pro tabulku pod šachovnicí
            let pStats = ownedSquares.get(topPlayer) || { count: 0, lastDate: 0 };
            pStats.count++;
            if (topPlayerData.lastDate > pStats.lastDate) {
              pStats.lastDate = topPlayerData.lastDate;
            }
            ownedSquares.set(topPlayer, pStats);

            const content = document.createElement("div");
            content.className = "content";
            
            const img = document.createElement("img");
            img.src = Avatars.getAvatar(topPlayer);
            img.title = topPlayer;
            
            const countLabel = document.createElement("div");
            countLabel.innerText = maxCount;
            countLabel.style.marginTop = "2px";

            content.appendChild(img);
            content.appendChild(countLabel);
            
            // Tooltip logic
            content.style.cursor = "pointer";
            content.addEventListener("click", (e) => {
              e.stopPropagation();
              showChessboardTooltip(e, squareCoords, playersMap, tooltipTitle);
            });

            square.appendChild(content);
          }
        }
      }

      board.appendChild(square);
    }
  }

  if (ownedSquares.size > 0) {
    renderPlayerControlTable(container, ownedSquares);
  }
}

function renderPlayerControlTable(container, ownedSquares) {
  const tableWrapper = document.createElement("div");
  tableWrapper.className = "player-control-table-wrapper";

  const sorted = Array.from(ownedSquares.entries())
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.lastDate - b.lastDate; // Dřívější datum (menší timestamp) má přednost
    });

  let html = `<table class="player-control-table">
    <thead>
      <tr>
        <th>Hráč</th>
        <th>Ovládnutá pole</th>
        <th>Poslední výskyt</th>
      </tr>
    </thead>
    <tbody>`;

  sorted.forEach(p => {
    const dateStr = p.lastDate ? new Date(p.lastDate).toLocaleDateString("cs-CZ") : "-";
    html += `<tr>
      <td>
        <a class="user-link" href="https://lichess.org/@/${p.name}" target="_blank" style="display: flex; align-items: center; text-decoration: none; color: #d5d5d5;">
          <img class="uflair" src="${Avatars.getAvatar(p.name)}" style="height: 1.2em; margin-right: 8px;" />
          ${p.name}
        </a>
      </td>
      <td style="text-align: center;">${p.count}</td>
      <td style="text-align: right; font-variant-numeric: tabular-nums;">${dateStr}</td>
    </tr>`;
  });

  html += `</tbody></table>`;
  tableWrapper.innerHTML = html;
  container.appendChild(tableWrapper);
}

function showChessboardTooltip(event, square, playersMap, titlePrefix) {
  let tooltip = document.getElementById("chessboard-tooltip");
  if (!tooltip) {
    tooltip = document.createElement("div");
    tooltip.id = "chessboard-tooltip";
    tooltip.className = "chess-tooltip";
    document.body.appendChild(tooltip);
    
    // Zastavíme propagaci kliknutí uvnitř tooltipu, aby se nezavřel při kliku na odkaz
    tooltip.addEventListener("click", (e) => e.stopPropagation());
    
    document.addEventListener("click", () => {
      tooltip.classList.remove("visible");
    });
  }

  const players = Array.from(playersMap.entries())
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.lastDate - b.lastDate; // Dřívější datum (menší timestamp) má přednost
    })
    .slice(0, 10);

  let html = `<h2>${titlePrefix.split(" (")[0]} na ${square}</h2>`;
  html += `<ol class="user-top" style="pointer-events: auto">`;
  players.forEach(p => {
    const gameLink = p.lastGameId ? `https://lichess.org/${p.lastGameId}` : `https://lichess.org/@/${p.name}`;
    html += `<li style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
      <a class="user-link" href="${gameLink}" target="_blank" style="display: flex; align-items: center; text-decoration: none; color: #d5d5d5;">
        <img class="uflair" src="${Avatars.getAvatar(p.name)}" style="height: 1.2em; margin-right: 4px;" />
        &nbsp;${p.name}
      </a>
      <span class="text" style="color: #bababa;">${p.count}</span>
    </li>`;
  });
  html += `</ol>`;

  tooltip.innerHTML = html;
  tooltip.style.left = `${event.pageX + 10}px`;
  tooltip.style.top = `${event.pageY + 10}px`;
  tooltip.classList.add("visible");
}

let myChart
export function createLeagueHistoryChart(data, chartId, date) {
  if (chartId) {
    const chartDiv = document.getElementById(chartId);

    const typeSelector = document.createElement("form")
    let lbl = document.createElement("b")
    lbl.appendChild(document.createTextNode("Data v grafu: "))
    typeSelector.appendChild(lbl)
    const selData = {
      points: false,
      games: false,
      performance: false
    }
    let first = true
    let listener = function(key){ return () => changeChartDataType(key) }
    for (let key in selData) {
      let input = document.createElement("input");
      input.type = "radio";
      input.setAttribute("name", "type")
      input.setAttribute("value", key)
      input.addEventListener('click', listener(key))
      if (first) {
        input.setAttribute("checked", true)
        first = false
      }

      let label = document.createElement("label");
      label.innerText = key;
      typeSelector.appendChild(input);
      typeSelector.appendChild(label);
    }
    chartDiv.appendChild(typeSelector)

    let ctx = document.createElement("canvas")
    ctx.setAttribute("class", "league-chart")
    let someDiv = document.createElement("div")
    someDiv.appendChild(ctx)
    chartDiv.appendChild(someDiv)

    if (! date) {
      let mfId = data.tournamentGames()[data.currentGameListTableIx].id
      date = new Date(data.findTournament(mfId).startsAt)
    }
    let tableData = initLeagueHistory(data, date)

    myChart = new Chart(ctx, {
      type: 'line',
      data: tableData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            labels: {
              boxWidth: 10
            }
          }
        }
      }
    });


  }
}

function getGameListResultStats(gamesData) {
  let white = 0, draw = 0, black = 0
  gamesData.forEach(row => {
    if (row.result.result == '1-0') white++
    else if (row.result.result == '0-1') black++
    else draw++
  })
  return ['', white, draw, black]
}

function getGameListMostActivePlayerStats(gamesData, winner) {
  let bossPlayer = ""
  if (winner) {
    bossPlayer = winner
  } else {
    let players = new Map()
    let incrementPlayer = function(player) {
      let data = players.get(player)
      if (data === undefined) data = 0
      data++
      players.set(player, data)
    }
    gamesData.forEach(row => {
      incrementPlayer(row.white)
      incrementPlayer(row.black)
    })
    let max = ["", -1]
    for(let [pl, num] of players){
      if (num > max[1]) max=[pl, num]
    }
    bossPlayer = max[0]
  }
  let bossWhite = {win: 0, draw: 0, loss: 0}
  let bossBlack = {win: 0, draw: 0, loss: 0}
  gamesData.forEach(row => {
    if (row.white==bossPlayer) {
      if (row.result.result == "1-0") bossWhite.win++
      else if (row.result.result == "0-1") bossWhite.loss++
      else bossWhite.draw++
    } else if (row.black==bossPlayer) {
      if (row.result.result == "0-1") bossBlack.win++
      else if (row.result.result == "1-0") bossBlack.loss++
      else bossBlack.draw++
    }
  })
  return {player: bossPlayer, whiteStats: bossWhite, blackStats: bossBlack}
}

var myGoogleCharts = new Map()

export function updateMostActivePlayer(id, gamesData, winner) {
  let plStats = getGameListMostActivePlayerStats(gamesData, winner)

  let barData = myGoogleCharts.get(id+'plwhite')
  if (barData !== undefined) {
    let data = google.visualization.arrayToDataTable([
      ['Genre', plStats.player + ' wins', 'Draw', 'Black wins'],
      [plStats.player + ' White', plStats.whiteStats.win, plStats.whiteStats.draw, plStats.whiteStats.loss]
    ])
    barData.chart.draw(data, barData.options)
  }
  let barData2 = myGoogleCharts.get(id+'plblack')
  if (barData2 !== undefined) {
    let data = google.visualization.arrayToDataTable([
      ['Genre', 'White wins', 'Draw', plStats.player + ' wins'],
      [plStats.player + ' Black', plStats.blackStats.loss, plStats.blackStats.draw, plStats.blackStats.win]
    ])
    barData2.chart.draw(data, barData2.options)
  }
  let barData3 = myGoogleCharts.get(id+'plall')
  if (barData3 !== undefined) {
    let data = google.visualization.arrayToDataTable([
      ['Genre', plStats.player + ' wins', plStats.player + ' draw', plStats.player + ' loss'],
      ['', plStats.whiteStats.win+plStats.blackStats.win, plStats.whiteStats.draw+plStats.blackStats.draw, plStats.whiteStats.loss+plStats.blackStats.loss]
    ])
    barData3.chart.draw(data, barData3.options)
  }
}

export function updateGoogleBar(barid, gamesData) {
  let barData = myGoogleCharts.get(barid)
  if (barData !== undefined) {
    let statsData = getGameListResultStats(gamesData)
    let data = google.visualization.arrayToDataTable([
      ['Genre', 'White wins', 'Draw', 'Black wins'],
      statsData
    ])
    barData.chart.draw(data, barData.options)
  }
}

function createStatisticsBars(gamesData, tableId, winner) {
  let wbStat = getGameListResultStats(gamesData)
  let wbArrayData = [['Genre', 'White wins', 'Draw', 'Black wins'], wbStat]
  let id = null
  let idHash = tableId.match(/#(.+)/)
  if (Array.isArray(idHash)) id = idHash[1]
  if (id != null) {
    // see: https://stackoverflow.com/questions/1248081/how-to-get-the-browser-viewport-dimensions
    //const vw = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0)
    const vw = Math.max(document.documentElement.clientWidth || 0, 360)

    createStatsBar4GameList(wbArrayData, id+"Bar", vw)

    let plStats = getGameListMostActivePlayerStats(gamesData, winner)
    let plwhiteData = [
      ['Genre', plStats.player + ' wins', 'Draw', 'Black wins'],
      [plStats.player + ' White', plStats.whiteStats.win, plStats.whiteStats.draw, plStats.whiteStats.loss]
    ]
    createStatsBar4GameList(plwhiteData, id+"plwhite", vw)
    let plblackData = [
      ['Genre', 'White wins', 'Draw', plStats.player + ' wins'],
      [plStats.player + ' Black', plStats.blackStats.loss, plStats.blackStats.draw, plStats.blackStats.win]
    ]
    createStatsBar4GameList(plblackData, id+"plblack", vw)
    let plallData = [
      ['Genre', plStats.player + ' wins', plStats.player + ' draw', plStats.player + ' loss'],
      ['', plStats.whiteStats.win+plStats.blackStats.win, plStats.whiteStats.draw+plStats.blackStats.draw, plStats.whiteStats.loss+plStats.blackStats.loss]
    ]
    createStatsBar4GameList(plallData, id+"plall", vw, ['#9c0', 'grey', 'red'])
  }
}

function createStatsBar4GameList(arrayData, id, vw, colorListPar) {
  let colorList = (colorListPar !== undefined) ? colorListPar : ['white', 'grey', 'black']
  let barElement = document.getElementById(id)

  // Draw the chart and set the chart values
  let drawChart = function() {
    var data = google.visualization.arrayToDataTable(arrayData)

    var options = {
      width: Math.min(vw, 600),
      height: 80,
      legend: { position: 'top', maxLines: 3 },
      bar: { groupWidth: '75%' },
      colors: colorList,
      backgroundColor: '#E4E4E4',
      isStacked: 'percent'
    }
    // Display the chart inside the <div> element with id="piechart"
    var chart = new google.visualization.BarChart(barElement)
    myGoogleCharts.set(id, {'chart': chart, 'options': options})
    chart.draw(data, options)
  }

  if (barElement != null && globalThis.google?.charts) {
    // Load google charts
    google.charts.load('current', {'packages':['corechart']})

    google.charts.setOnLoadCallback(drawChart)
  }
}

////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// fetch demo
function textFile2String(path) {
  fetch(path)
    .then(response => response.text())
    .then((data) => {
      console.log(data)
    })
}

////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// main initialization

function updateHTMLWithDownloadedTournaments(data, downloadedTournaments) {
  let tag = document.getElementById("finalJson")
  tag.innerHTML = JSON.stringify(downloadedTournaments, null, 0);

  // recalculate data and tables
  if (downloadedTournaments.length > 0) {
    let table10 = allMyTables.get("#last10")
    if (table10 !== undefined) {
      let theFights = MF.last10(data.mondayFights())
      table10.setColumns(generatePlayersTableColumns(theFights))
      table10.setData(getDataOfPlayers(theFights))
    }

    let tableAll = allMyTables.get("#mondayFightsLeaderboard")
    if (tableAll !== undefined) {
      let theFights = MF.filterYear(data.mondayFights(), 2022)
      tableAll.setColumns(generatePlayersTableColumns(theFights))
      tableAll.setData(getDataOfPlayers(theFights))
    }
  }
}

export function download(filename, text) {
  var element = document.createElement('a');
  element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(text));
  element.setAttribute('download', filename);

  element.style.display = 'none';
  document.body.appendChild(element);

  element.click();

  document.body.removeChild(element);
}

export function toNDJson(arr) {
  return arr.reduce(function(ndjson, obj) {
    return ndjson + JSON.stringify(obj) + "\n"
  }, "")
}

export function processAdmin(data) {

  // nice is: https://developers.google.com/web/updates/2015/03/introduction-to-fetch
  //textFile2String('pgn/parsePgn.js')

  const queryString = window.location.search
  const urlParams = new URLSearchParams(queryString)

  const admin = urlParams.get('bebul')!=null
  if (admin) {
    let allFights = data.jouzoleanAndBebulsTournaments()

    document.getElementById("adminStuff").style.display = "block"
    let text = ""
/*
    let text = "<table><th>Url</th><th>Players</th><th>Games</th><th>Date</th><th>Gold</th><th>Score</th><th>ELO</th><th>Silver</th><th>Score</th><th>ELO</th><th>Bronze</th><th>Score</th><th>ELO</th>"
    allFights.forEach( function myFunction(value) {
      let info = '<td><a href="https://lichess.org/tournament/' + value.id + '">' + value.id + '<\a></td>'
      info += '<td>' + value.nbPlayers + '</td>'
      info += '<td>' + value.stats.games + '</td>'
      info += '<td>' + value.startsAt + '</td>'
      let winner = value.standing.players[0]
      info += '<td>' + winner.name + '</td>'
      info += '<td>' + winner.score + '</td>'
      info += '<td>' + winner.rating + '</td>'
      winner = value.standing.players[1]
      info += '<td>' + winner.name + '</td>'
      info += '<td>' + winner.score + '</td>'
      info += '<td>' + winner.rating + '</td>'
      if (value.nbPlayers > 2) {
        winner = value.standing.players[2]
        info += '<td>' + winner.name + '</td>'
        info += '<td>' + winner.score + '</td>'
        info += '<td>' + winner.rating + '</td>'
      }
      text += "<tr>" + info + "</tr>"
    })
    text += "</table>"
*/
    text += "      <div style=\"margin: 10px 0\">\n" +
      "                <button id=\"dwnlALL\">Download ALL new Monday Fight Tournamens</button>\n" +
      "            <div>Zadej id konkrétního turnaje, který chceš downloadovat:\n" +
      "                <input type=\"text\" id=\"tournamentDwnlID\" style=\"width:100%\">\n" +
      "                <input type='checkbox' id='rename' checked='true'>Rename</input>" +
      "                <br>\n" +
      "                <button id=\"dwnl\">Download</button>\n" +
      "            </div>\n" +
      "        </div>\n" +
      "  <hr><pre id='tournamentDwnlResult'>Tady se objeví výsledek downloadu</pre>" +
      "  <hr><pre id='tournamentGamesResult'>Tady se objeví výsledek downloadu her</pre>"

    document.getElementById("demo").innerHTML = text
    document.getElementById("dwnl").onclick = function() {
      let rename = document.getElementById("rename").checked
      LAPI.onDwnlTournamentClicked(data, rename)
    }

    let replacer = function(key, value) {
      if(value instanceof Map) {
        return {
          dataType: 'Map',
          value: Array.from(value.entries()), // or with spread: value: [...value]
        };
      } else {
        return value;
      }
    }

    document.getElementById("dwnlALL").onclick = function() {
      LAPI.lichessTournamentsAPI(allFights, ["bebul","Jouzolean"]).downloadMissing(LAPI.updateHTMLurlRequestsList)
        .then(function(downloadedTournaments) {
            if (downloadedTournaments.length) {
              data.addTournaments(downloadedTournaments) // updates mondayFights and everything
              updateHTMLWithDownloadedTournaments(data, downloadedTournaments)
              LAPI.lichessAPI().downloadMissingTournamentGames(data, LAPI.updateHTMLurlRequestsList)
                .then(function(games) {
                  data.addGames(games)
                  downloadedTournaments.forEach(t => data.addExtras(t))
                  addNewGamesStats(data, games)
                    .then(function(result) {
                      download("tournaments.ndjson", toNDJson(data.jouzoleanAndBebulsTournaments()))
                      download("tournamentGames.ndjson", toNDJson(data.tournamentGames()))
                      download("streaks.json", JSON.stringify(data.streaks(), replacer))
                    })
                })
            }/* else {
              addNewGamesStats(data, [])
                .then(function(result) {
                  download("tournaments.ndjson", toNDJson(data.jouzoleanAndBebulsTournaments()))
                  download("tournamentGames.ndjson", toNDJson(data.tournamentGames()))
                  download("streaks.json", JSON.stringify(data.streaks(), replacer))
                })
            }*/
          }
        )
    }
  }
}

////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// Table helpers, formatters etc.
function jouzoCoinsFormatter(cell, formatterParams) {
  let cellValue = cell.getValue()
  if (cellValue===undefined) return ""
  if (cellValue.rank == 1) cell.getElement().style.backgroundColor = "gold"
  else if (cellValue.rank == 2) cell.getElement().style.backgroundColor = "silver"
  else if (cellValue.rank == 3) cell.getElement().style.backgroundColor = "#cd7f32"
/*
  else if (cellValue.rank == 4) cell.getElement().style.backgroundColor = "lightgreen"
  else if (cellValue.rank <= 6 && cellValue.players >= 10) cell.getElement().style.backgroundColor = "orange"
*/
  let value = ''
  let mfMode = this.table.mfMode
  if (mfMode === 'jouzoCoins') value = cellValue.jouzoCoins
  else if (mfMode === 'present') value = cellValue.present
  else if (mfMode === 'totalScore') value = cellValue.score
  else if (mfMode === 'totalPts') value = cellValue.points
  else if (mfMode === 'games') value = cellValue.games
  else if (mfMode === 'avgPerformance') value = cellValue.performance
  else if (mfMode === 'avgOponent') value = cellValue.oponent
  else if (mfMode === 'ratingDiff') value = cellValue.diff
  else if (mfMode === 'fastestMates') value = cellValue.mate
  else if (mfMode === 'fastestGames') value = cellValue.fast
  else if (mfMode === 'sensations') value = cellValue.sensation
  else if (mfMode === 'gambits') value = cellValue.gambits

  if (cellValue.present) return value
  else return ""
}

function totalPtsFormatter(cell, formatterParams) {
  let cellValue = cell.getValue()
  if (cellValue===undefined) return ""
  return Math.floor(2 * cellValue) / 2
}

function dataSortedFunc(sorters) {
  let newMode
  sorters.forEach( function(srt) {
      if (srt.field === 'jouzoCoins' ||
        srt.field === 'totalScore' ||
        srt.field === 'totalPts' ||
        srt.field === 'games' ||
        srt.field === 'avgPerformance' ||
        srt.field === 'avgOponent' ||
        srt.field === 'ratingDiff' ||
        srt.field === 'fastestMates' ||
        srt.field === 'fastestGames' ||
        srt.field === 'sensations' ||
        srt.field === 'gambits'
      ) newMode = srt.field
    }
  )
  if (newMode !== undefined && this.mfMode != newMode) {
    this.mfMode = newMode
    //and we must call something like row.reformat() or column.reformat for each column
   this.redraw(true)
  }
}

export var allMyTables = new Map()
export function createPlayersTable(theFights, tableId, enableJouzocoins) {
  document.getElementById(tableId.substring(1)).innerHTML = ""
  let playersTable = new Tabulator(tableId, {
    layout: "fitDataTable",
    reactiveData:true, // we want setData having effect
    dataSorted: dataSortedFunc,
    data: getDataOfPlayers(theFights),
    columns: generatePlayersTableColumns(theFights, enableJouzocoins)
  })
  allMyTables.set(tableId, playersTable)
  if (enableJouzocoins) playersTable.setSort("jouzoCoins", "desc")
  else playersTable.setSort([{column: "totalPts", dir: "desc"}])
}

export function defaultBoardConfig(tournament) {
  let date = new Date(tournament.startsAt)
  let year = date.getFullYear()
  let playOFF = tournament.id.includes("playOFF")
  let s = tournamentSpec.find(s => s.id === tournament.id)
  if (s && s.config) return s.config
  else if (playOFF) return {theme: "metal", pieceStyle: "spatial"}
  else {
    switch (year) {
      case 2020: return {theme: "sportverlag", pieceStyle: "alpha"}
      case 2021: return {theme: "blue", pieceStyle: "wikipedia"}
      case 2022: return {theme: "horsey", pieceStyle: "gioco"}
      case 2023: return {theme: "brown", pieceStyle: "wikipedia"}
      case 2024: return {theme: "blue3", pieceStyle: "merida"}
      case 2025: return {theme: "canvas3", pieceStyle: "alpha"}
      case 2026: return {theme: "brown", pieceStyle: "staunty"}
      default: return {theme: "brown", pieceStyle: "wikipedia"}
    }
  }
}

function tournamentSpecHtml(tournament, games) {
  function specTagRegExp(tag) {
    return new RegExp(`<${tag}[ ]+json='([^'<]*)'[ ]*([^<]*)\\/>`)
  }
  let s = tournamentSpec.find(s => s.id === tournament.id)
  if (s) {
    let html = s.html
    let playOFF = s.playOFF
    let init = []

    let parseHtml = function(html) {
      let specialTagList = ["tooltip", "board"]
      for (let tagIx in specialTagList) {
        let tag = specialTagList[tagIx]
        let done = false
        do {
          let regex = specTagRegExp(tag)
          let matches = html.match(regex)
          // 0 = "<tooltip json='id:"sachycvek", size:1.0' style='margin:80px 20px 150px 20px'/>"
          // 1 = "id:"sachycvek", size:1.0"
          // 2 = "style='margin:80px 20px 150px 20px'"
          if (matches) {
            let json = matches[1]
            let parsed = JSON.parse(matches[1]) // id, size
            let finalHtml = ""
            switch (tag) {
              case "tooltip":
                let {html: tooltipHtml, init: ignoringInit} = getTipHtml(games.games, tournament, parsed.id, parsed.size)
                finalHtml = `<div class="tooltip no-dots" ${matches[2]}><div class="tooltiptext" style="z-index:0; visibility:visible; position:relative; font-size:${parsed.size}em">${tooltipHtml}</div></div>`
                html = html.replace(regex, `<div ${matches[2]}>${finalHtml}</div>`)
                break
              case "board":
                const parsedId = parsed.id
                let game = games.games.find(g => g.id === parsedId)
                let defaults = {...{
                  pgn: MFPodium.toPGN(game, false),
                  showCoords: false, coordsInner: false, headers: true,
                  movesHeight: 60
                }, ...defaultBoardConfig(tournament)}
                const config = {...defaults, ...parsed}  // merge with possible other values in json
                const boardId = `board-${parsed.id}`
                const PGNVConst = PGNV
                finalHtml = `<div class="boards board"><div id="${boardId}"></div></div>`
                html = html.replace(regex, `<div ${matches[2]}>${finalHtml}</div>`)
                let initF = function() { PGNVConst.pgnView(boardId, {...config, ...{boardSize: document.getElementById(boardId).clientWidth - 10}}) }
                init.push(initF) // margin compensation
                break
            }
          } else done = true
        } while (!done)
      }
      return html
    }
    if (html) html = parseHtml(html)
    if (playOFF) playOFF = parseHtml(playOFF)
    return {html: html, playOFF: playOFF, init: init}
  } else return s
}

export function updateSpecificTournamentHtml(divId, data, games) {
  let tournament = data.findTournament(games.id)
  let s = tournamentSpec.find(s => s.id === tournament.id)
  if (s) {
    let {html, playOFF, init} = tournamentSpecHtml(tournament, games)
    document.getElementById(divId).innerHTML = html
    const panel = document.getElementById(divId + '-play-off')
    if (s.bracket) renderPlayoff(panel, s.bracket, games.games)
    else panel.innerHTML = playOFF || ""
    if (s.init) s.init()
    init.forEach(f => f())
    initImagePuzzles(document.getElementById(divId))
    if (playOFF) initImagePuzzles(document.getElementById(divId + '-play-off'))
  }
  else {
    document.getElementById(divId).innerHTML = ""
    let playOff = document.getElementById(divId + '-play-off')
    if (playOff) playOff.innerHTML = ""
  }
}

export function updateTournamentHtmlAuto(divId, tournamentId, data) {
  let fight = data.findTournament(tournamentId)
  const [borec] = tournamentPerformances(fight)
  let borecAvg = fight.standing.players.reduce(function(current, player) {
    if (!player.points || player.points[0] + player.points[1] < 4) return current
    return !current || player.avgOponent > current.avgOponent ? player : current
  }, null)
  const congratulations = borec ? `<span class="player-blue"><b>${borec.name}</b></span> zahrál o ${borec.difference} lépe, než odpovídá jeho ratingu. Gratulujeme!` : ""
  const opponents = borecAvg ? `<span class="player-blue"><b>${borecAvg.name}</b></span> čelil nejtěžším soupeřům s ratingem ${borecAvg.avgOponent} v průměru.` : ""
  document.getElementById(divId).innerHTML = `${congratulations}
     ${opponents}
     `
}

class SpiderConfig {
  constructor(background = "img/players/background.jpg", filter = "none", filterMan = undefined, dx = 0, dy = 0, dyText = 0, dxMan = 0, dyMan = 0) {
    this.filter = filter
    this.filterMan = filterMan
    this.dx = dx
    this.dy = dy
    this.dxMan = dxMan
    this.dyMan = dyMan
    this.dyText = dyText
    this.background = background
  }
  get manDX() {
    return this.dx + this.dxMan
  }
  get manDY() {
    return this.dy + this.dyMan
  }
}

function sketchy(filterMan, dxMan, dyMan) {
  return new SpiderConfig("img/players/background2.jpg", "url(#sketchy)", filterMan, 0, 5, 10, dxMan || 0, dyMan || 0)
}
function sketchyTurbulent() {
  return sketchy("url(#turbulence20)")
}
function sketchyOutline(filterMan) {
  return sketchy(filterMan || "url(#outline)", 5, -8)
}
function sketchyOutline2() {
  return sketchyOutline("url(#outline2)")
}
function outline(filterMan, dxMan, dyMan) {
  return new SpiderConfig("img/players/background2.jpg", "url(#outline)", filterMan || "url(#outline)", 0, 5, 0, dxMan || 0, dyMan || 0)
}
function silhouette() {
  return new SpiderConfig("img/players/background2.jpg", "invert(50%) brightness(50%)")
}
function extruded(filterMan) {
  let config = new SpiderConfig("img/players/background2.jpg", "url(#extruded)", filterMan)
  config.filterBackground = "hue-rotate(180deg)"
  config.dyText = 2
  return config
}
function extrudedPlayers(hueRotate) {
  let config = extruded("none")
  config.filterBackground = "hue-rotate(180deg)" + (hueRotate ? " " + hueRotate : "")
  config.notRenderFirstPlayer = false
  config.filter = config.filter + (hueRotate ? " " + hueRotate : "")
  return config
}
function saintValentine() {
  let config = sketchyTurbulent()
  config.filterBackground = "hue-rotate(120deg)"
  config.notRenderFirstPlayer = false
  config.filter = config.filter + " hue-rotate(90deg)"
  config.filterMan = config.filterMan + " sepia(0.8) hue-rotate(290deg) saturate(1.1) drop-shadow(0 0 25px red)"
  config.dyText = 10
  config.bottomText = "❤️"
  config.bottomTextSize = 5
  return config
}

function spiderConfigByCurrentMonth() {
  let date = new Date()
  if (date.getMonth() === 1) return saintValentine()
  let seed = (date.getFullYear() + date.getMonth()) % 8 // 2025 + 0 for january 2025
  switch (seed) {
    case 0: return silhouette()
    case 1: return sketchy()
    case 2: return silhouette()
    case 3: return extruded()
    case 4: return sketchyOutline()
    case 5: return extrudedPlayers("hue-rotate(350deg)")
    case 6: return outline()
    case 7: return sketchyTurbulent()
  }
}

const withdrawals = ['daniel_cervenka', 'mrazek']
async function drawSpider(dataOfPlayers, spiderId, year, config = sketchyOutline()) {
  // filter withdrawals
  let playerList = dataOfPlayers.map(p => p.name).filter(p =>
    ! withdrawals.includes(p.toLowerCase())
  )
  const withdrawingPlayers = withdrawals.filter(name =>
    dataOfPlayers.some(player => player.name.toLowerCase() === name)
  )

  let GLOB = {
    width: 1190, height: 670,
    padX: 20, padTop: 60, padBottom: 20,
    centerWidth: 150,
    fontSize: 45,
    conex: 90
  }
  GLOB.netH = GLOB.height - GLOB.padTop - GLOB.padBottom
  GLOB.picH = 0.9 * GLOB.netH / 6
  GLOB.wPicH = GLOB.picH * 0.8

  let canvas = document.getElementById(spiderId)
  let ctx = canvas.getContext("2d")

  Promise.all([
    document.fonts.load("18px 'Bahnshrift Light'"),
    document.fonts.load("18px 'FjallaOne'")
  ]).then(function() {
    let img = new Image()
    img.onload = function () {
      if (config.filterBackground) ctx.filter = config.filterBackground
      ctx.drawImage(img, 0, 0)
      ctx.filter = "none"

      let topLine = GLOB.padTop
      ctx.font = `${1.3 * GLOB.fontSize}px FjallaOne`
      ctx.filter = config.filter
      let text = "MONDAY FIGHT ARENA"
      let textInfo = ctx.measureText(text)
      let textX = 0.5 * GLOB.width - textInfo.width / 2
      ctx.fillText(text, textX, topLine + 10)

      let fs2 = 1.3 * GLOB.fontSize * 25 / 45
      ctx.font = `${fs2}px FjallaOne`
      let text2 = `TURNAJ ŠAMPIONŮ ${year}`
      let textInfo2 = ctx.measureText(text2)
      ctx.fillStyle = "red";
      //ctx.fillText(text2,  textX + textInfo.width - textInfo2.width, topLine + 1.2 * fs2 )
      ctx.fillText(text2, 0.5 * GLOB.width - textInfo2.width / 2, topLine + 1.2 * fs2 + 20)
      ctx.filter = "none"

      let fs3 = GLOB.fontSize * 13 / 45
      let fs4 = GLOB.fontSize * 20 / 45
      ctx.fillStyle = "#888";
      ctx.font = `condensed ${fs3}px Bahnshrift Light`
      let nums = [1, 8, 9, 4, 5, 12, 2, 7, 10, 3, 6, 11]

      function trLeft(x) {
        return x + GLOB.padX
      }

      function trRight(x) {
        return GLOB.width - x - GLOB.padX
      }

      function alignLeft(trans, x) {
        return trans(x)
      }

      function alignRight(trans, x, text) {
        let width = ctx.measureText(text).width
        return trans(x) - width
      }

      function drawWithdrawals() {
        let images = []
        function initF(img) {
          return () => {
            images.push(img)
            if (images.length === withdrawingPlayers.length) {
              let space = 10
              let totalLength = images.reduce(function f(a, img) {
                let aspect = img.width / img.height
                return a + aspect * GLOB.wPicH
              }, 0)
              totalLength += space * (withdrawingPlayers.length - 1)

              let curX = (GLOB.width - totalLength) / 2
              images.forEach( function(img) {
                let aspect = img.width / img.height
                if (!config.notRenderFirstPlayer) {
                  ctx.filter = config.filter
                  ctx.drawImage(img, curX, GLOB.netH, aspect * GLOB.wPicH, GLOB.wPicH)
                }
                if (config.filterMan) {
                  ctx.filter = config.filterMan
                  ctx.drawImage(img, config.manDX + curX, GLOB.netH, aspect * (GLOB.wPicH - config.manDY), GLOB.wPicH - config.manDY)
                }
                ctx.filter = "none"
                curX += aspect * GLOB.wPicH + space
              })
            }
          }
        }
        if (withdrawingPlayers.length > 0) {
          let fs2 = 1.3 * GLOB.fontSize * 15 / 45
          ctx.font = `${fs2}px FjallaOne`
          let text2 = "ODSTOUPILI"
          let textInfo2 = ctx.measureText(text2)
          ctx.fillStyle = "red";
          ctx.filter = config.filter
          ctx.fillText(text2, 0.5 * GLOB.width - textInfo2.width / 2, GLOB.netH - config.dyText)
          ctx.filter = "none"

          for (let i = 0; i < withdrawingPlayers.length; i++) {
            let name = withdrawingPlayers[i]
            let avatar = Avatars.getAvatar(name, "img/achievements/kun.png")
            if (avatar) {
              let img = new Image();
              img.onload = initF(img)
              img.src = avatar
            }
          }
        } else {
          let fontSize = config.bottomTextSize || 2.5
          let text2 = config.bottomText || "HROZNĚ  TO  TU  HROTÍME !"
          let fs2 = fontSize * GLOB.fontSize * 15 / 45
          ctx.font = `${fs2}px FjallaOne`
          let textInfo2 = ctx.measureText(text2)
          ctx.filter = config.filter
          ctx.fillText(text2, 0.5 * GLOB.width - textInfo2.width / 2, (GLOB.netH + GLOB.height) / 2 - config.dyText)
          ctx.filter = "none"
        }
      }

      drawWithdrawals()

      function drawNet(trans, right) {
        let img = new Image();
        img.onload = function () {
          // 60*121 i.e. 1:2
          ctx.filter = config.filter
          ctx.drawImage(img, (GLOB.width - GLOB.centerWidth) / 2, 250, GLOB.centerWidth, 2 * GLOB.centerWidth)
          ctx.filter = "none"
        }
        function onLoadA(image, right, y) {
          return () => {
            let aspect = image.width / image.height
            let imgX = right ? 0 : aspect * GLOB.picH
            if (!config.notRenderFirstPlayer) {
              ctx.filter = config.filter
              ctx.drawImage(image, trans(imgX) - aspect * GLOB.picH, y - GLOB.picH, aspect * GLOB.picH, GLOB.picH)
            }
            if (config.filterMan) {
              ctx.filter = config.filterMan
              ctx.drawImage(image, config.manDX + trans(imgX) - aspect * GLOB.picH, y - 0.5 * config.manDY - GLOB.picH, aspect * (GLOB.picH - config.manDY), GLOB.picH - config.manDY)
            }
            ctx.filter = "none"
          }
        }
        function onLoadB(image, right, y, len) {
          return () => {
            let aspect = image.width / image.height
            let imgX = right ? aspect * GLOB.picH : 0
            if (!config.notRenderFirstPlayer) {
              ctx.filter = config.filter
              ctx.drawImage(image, trans(imgX + len - aspect * GLOB.picH), y - GLOB.picH, aspect * GLOB.picH, GLOB.picH)
            }
            if (config.filterMan) {
              ctx.filter = config.filterMan
              ctx.drawImage(image, config.manDX+ trans(imgX + len - aspect * GLOB.picH), y - 0.5 * config.manDY - GLOB.picH, aspect * (GLOB.picH - config.manDY), (GLOB.picH - config.manDY))
            }
            ctx.filter = "none"
          }
        }
        img.src = "img/players/logo-kral.png"

        let x = trans(0)
        for (let i = 1; i <= 6; i++) {
          let y = GLOB.padTop + i * GLOB.netH / 6
          ctx.moveTo(x, y);
          let len = (GLOB.width - GLOB.centerWidth) / 2 - 2 * GLOB.conex
          if (i % 3 !== 1) len -= GLOB.conex
          ctx.lineTo(trans(len), y)

          // texts
          let no = nums.shift()
          let txNo = `${no}.`
          ctx.fillStyle = "#888";
          ctx.font = `condensed ${fs3}px Bahnshrift Light`
          let alx = right ? alignRight(trans, 0, txNo) : alignLeft(trans, 0)
          ctx.fillText(txNo, alx, y + 1.2 * fs3)
          ctx.fillStyle = "black";
          ctx.font = `condensed ${fs4}px Bahnshrift Light`
          let name = playerList[no - 1]
          if (i % 3 === 2) {
            alx = right ? alignLeft(trans, len, name) : alignRight(trans, len, name)
            ctx.fillText(name, alx, y - 0.3 * fs4 - 1.5 * config.dyText)
            // avatar
            let avatar = Avatars.getAvatar(name, "img/achievements/kun.png")
            if (avatar) {
              let img = new Image();
              img.onload = onLoadA(img, right, y)
              img.src = avatar
            }
          } else {
            alx = right ? alignRight(trans, 0, name) : alignLeft(trans, 0, name)
            ctx.fillText(name, alx, y - 0.3 * fs4 - 1.5 * config.dyText)
            // avatar
            let avatar = Avatars.getAvatar(name, "img/achievements/strelec.png")
            if (avatar) {
              let img = new Image();
              img.onload = onLoadB(img, right, y, len)
              img.src = avatar
            }
          }

          if (i % 3 === 2) {
            ctx.lineTo(trans(len), y + GLOB.netH / 6)
            ctx.moveTo(trans(len), y + GLOB.netH / 12)
            ctx.lineTo(trans(len + GLOB.conex), y + GLOB.netH / 12)
          }
          if (i % 3 === 1) {
            ctx.lineTo(trans(len), y + GLOB.netH / 4)
            ctx.moveTo(trans(len), y + GLOB.netH / 8)
            ctx.lineTo(trans(len + GLOB.conex), y + GLOB.netH / 8)
            if (i === 1) {
              ctx.lineTo(trans(len + GLOB.conex), y + GLOB.netH / 8 + GLOB.netH / 2)
              ctx.moveTo(trans(len + GLOB.conex), y + GLOB.netH / 8 + GLOB.netH / 4)
              ctx.lineTo(trans(len + 1.75 * GLOB.conex), y + GLOB.netH / 8 + GLOB.netH / 4)
            }
          }
          ctx.filter = config.filter
          ctx.stroke();
          ctx.filter = "none"
        }
      }

      ctx.beginPath();
      ctx.strokeStyle = "black";
      drawNet(trLeft, false)
      drawNet(trRight, true)
    }
    img.src = config.background
  })
}

export function capitalizeFirstLetter(string) {
  return string.charAt(0).toUpperCase() + string.slice(1);
}

/**
 ![https://en.wikipedia.org/wiki/Elo_rating_system#Mathematical_details](https://bebul.github.io/MondayFight/img/elo.png)
*/
function playerOddsByELO(players) {
  let [rA, rB] = players.map(pl => pl.data.perfs.blitz.rating)
  let qA = Math.pow(10, rA / 400)
  let qB = Math.pow(10, rB / 400)
  let eA = qA / (qA + qB)
  let eB = qB / (qA + qB)
  return [eA, eB]
}
function playerOddsByHistory(players) {
  let cross = players[0].crossData.pl0 + players[0].crossData.pl1
  let nums = cross.split('-').map(n => Number.parseInt(n))
  if (nums.length < 2) nums = [0,0]
  let denom = nums[0] + nums[1] || 1
  return {
    count: nums[0] + nums[1],
    odds: [nums[0] / denom , nums[1] / denom]
  }
}
function playerOdds(players, f) {
  let factor = f || 0.5
  let byELO = playerOddsByELO(players)
  let {count: count, odds: byHistory} = playerOddsByHistory(players)
  if (count < 10) factor += (1 - factor) * (9 - count) / 9
  let odds = []
  console.log(`factor:${factor}`)
  for (let i=0; i<2; i++) {
    odds[i] = factor * byELO[i] + (1-factor) * byHistory[i]
  }
  return odds
}

export async function drawEpicCard(dataOfPlayers, crossData, title, cardId) {
  if (!Array.isArray(crossData) || crossData.length != 2) return;

  let GLOB = {
    width: 400, height: 600,
    padTop: 180, fontSize: 45, picH: 65
  }

  let canvas = document.getElementById(cardId)
  let ctx = canvas.getContext("2d")

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  // find players in the dataOfPlayers to know their order
  let pl = crossData.map(p => {
      let ret = dataOfPlayers.find(pl => pl.name.toLowerCase() === p.name.toLowerCase())
      ret['crossData'] = p
      return ret
  })
  if (pl.length !== 2) return;
  let titans = pl.sort((a,b) => a.rank - b.rank)
  titans.forEach(p => p.avatar = Avatars.getAvatar(p.name))

  Promise.all([
    downloadUserDataIntoLeague(dataOfPlayers),
    document.fonts.load("18px 'BankGothicCondensed'"),
    document.fonts.load("18px 'BankGothic'"),
  ])
    .then(function() {
    let img = new Image()
    img.onload = function () {
      ctx.drawImage(img, 0, 0)

      ctx.fillStyle = "orange";
      let topLine = GLOB.padTop
      ctx.font = `${0.3 * GLOB.fontSize}px BankGothicCondensed`
      let text = title
      let textInfo = ctx.measureText(text)
      let textX = 0.5 * GLOB.width - textInfo.width / 2
      ctx.fillText(text, textX, topLine + 10)

      ctx.font = `22px BankGothicCondensed`
      let vsText = "Vs."
      let vsInfo = ctx.measureText(vsText)
      let vsX = 0.5 * GLOB.width - vsInfo.width / 2
      ctx.fillText(vsText, vsX, 212 + 30)

      for (let ix=0; ix<2; ix++) {
        // avatar
        let avatar = Avatars.getAvatar(titans[ix].name, "img/players/jouzolean.gif")
        if (avatar) {
          let img = new Image();
          img.onload = function () {
            let aspect = img.width / img.height
            let picW = aspect * GLOB.picH
            let imgX = (ix > 0) ? GLOB.width - 180 + (180 - picW)/2 : (180 - picW)/2
            ctx.drawImage(img, imgX, 174 - GLOB.picH, picW, GLOB.picH)
          }
          img.src = avatar
        }

        ctx.fillStyle = "#eee";
        let topLine = 212 + 40 * ix
        ctx.font = `22px BankGothic`
        let prettyName = capitalizeFirstLetter(titans[ix].name)
        let textInfo = ctx.measureText(prettyName)
        let textX = 0.5 * GLOB.width - textInfo.width / 2
        ctx.fillText(prettyName, textX, topLine + 10)
      }

      function percents(x) {
        return `${Math.round(x * 1000) / 10} %`
      }

      function fastMate(ply) {
        if (!ply) return ""
        return `${Math.floor((ply + 1) / 2)}. tahem`
      }

      function getELO(ix) {
        if (titans[ix].data.disabled) return "disabled"
        else return titans[ix].data.perfs.blitz.rating
      }

      let lines = [
        {c:'Nasazení', f: ix => titans[ix].rank, font: '15px BankGothic'},
        {c:'Lichess elo', f: ix => getELO(ix), font: '15px BankGothic'},
        {c:'Vzájemná bilance', f: ix => titans[ix].crossData.pl0 + titans[ix].crossData.pl1, font: '15px BankGothic'},
        {c:'Dal mat druhému', f: ix => fastMate(titans[ix].crossData.fastMate), font: '15px BankGothic'},
        {c:'Celková bilance', f: ix =>  titans[ix].crossData.score, font: '14px BankGothic'},
        {c:'Typické zahájení', f: ix => titans[ix].crossData.opening.name, font: '13px BankGothicCondensed'},
        {c:'Šance na výhru', f: ix => percents(playerOdds(titans)[ix]), font: '15px BankGothic'}
      ];

      function drawLine(n, lines, top, sz) {
        let line = lines[n]
        let h = (GLOB.height - top) / lines.length
        let hoff = h/2 - sz/2
        ctx.fillStyle = "#fff";
        let topLine = top + n * h + hoff
        ctx.font = `${sz}px BankGothic`
        let textInfo = ctx.measureText(line.c)
        let textX = 0.5 * GLOB.width - textInfo.width / 2
        ctx.fillText(line.c, textX, topLine + 10)

        ctx.fillStyle = "#EFB400";
        ctx.font = line.font || `${0.65 * sz}px BankGothicCondensed`

        let leftText = line.f(0)
        let leftX = 10
        ctx.fillText(leftText, leftX, topLine + 10)

        let rightText = line.f(1)
        let rightInfo = ctx.measureText(rightText)
        ctx.fillText(rightText, GLOB.width - leftX - rightInfo.width, topLine + 10)
      }

      for (let i=0; i<lines.length; i++) {
        drawLine(i, lines, 284, 17)
      }

      ctx.strokeStyle = "black";
    }
    img.src = "img/epicBackground.png"
  })
}
