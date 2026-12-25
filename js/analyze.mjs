/* jshint -W033, esversion: 6 */
import {MFPodium} from "./podium.mjs"
import {toNDJson, download, getPlayers} from "./mondayFight.mjs"
import {getStreaks} from "./cross.mjs"
import {getTournamentId, isTimeForfeit} from "./tournamentsData.mjs"
import {Chess, SQUARES} from "../chess.js/esm-1.4.0/chess.mjs"

export function processAnalyze(data) {
  let allFights = data.jouzoleanAndBebulsTournaments()

  const adminStuff = document.createElement("div");
  adminStuff.style.display = "block"

  adminStuff.innerHTML = "      <div style=\"margin: 10px 0\">\n" +
    "            <div>Zadej id konkrétní hry, kterou chceš analyzovat:\n" +
    "                <input type=\"text\" id=\"gameID\" style=\"width:100%\">\n" +
    "                <button id=\"analyze\">Analyze</button><button id=\"analyzeAll\">Analyze ALL</button>" +
    "            </div>\n" +
    "        </div>\n" +
    "        <hr>" +
    "        <div id='analyzeStatus'></div>" +
    "        <div id='analyzeResult'></div>" +
    "        <button id=\"extras\">Add Tournament Extras</button>"

  document.body.appendChild(adminStuff)

  document.getElementById("analyze").onclick = function() {
    var gameId = document.getElementById("gameID").value
    analyzeGame(data, gameId, reporter())
  }

  document.getElementById("analyzeAll").onclick = function() {
    analyzeAll(data, reporter())
  }

  document.getElementById("extras").onclick = function() {
    data.addExtras() //all
    download("tournaments.ndjson", toNDJson(data.jouzoleanAndBebulsTournaments()))
  }
}

export let AnalyzeKeyList =   [
  "sensation", "smothered", "centerMate", "castling", "promotion", "enPassant", "sacrifice",
  "queens", "epCheck", "monkey", "fastest", "scholar", "legal", "arabian", "anastasia", "blackburneMate", "halfburne", "fullmaterial", "bishopSac", "kingkong", "garde", "overtime", "highest", "best", "worst", "hook", "bodenMate", "doubleBishopMate", "dovetailMate", "triangleMate", "blindSwineMate"
]

function reporter() {
  return {
    line: function(html) {
      let resultEl = document.getElementById("analyzeResult")
      let lineDiv = document.createElement("div")
      lineDiv.innerHTML = html
      resultEl.appendChild(lineDiv)
    },
    status: function(html) {
      let resultEl = document.getElementById("analyzeStatus")
      resultEl.innerHTML = html
    }
  }
}

async function reportHeadline(g, report) {
  await report.line(`
    <h1>${g.players.white.user.name} : ${g.players.black.user.name}, ${g.winner} wins</h1>
    <h2>${g.opening.name}</h2>
    ${g.moves}`
  )
}

function algebraic(i, j) {
  return 'abcdefgh'.substring(j, j + 1) + '87654321'.substring(i, i + 1)
}

function squareIsSmothered(board, i,j) {
  let c = board[i][j].color
  for (let r=i-1; r<i+2; r++) {
    for (let f=j-1; f<j+2; f++) {
      if (r>=0 && r<8 && f>=0 && f<8 && (!board[r][f] || board[r][f].color!=c)) return false
    }
  }
  return true
}

function countQueens(board, color) {
  let queens = 0
  for (let i = 0; i < board.length; i++) {
    for (let j = 0; j < board[i].length; j++) {
      let sq = board[i][j]
      if (sq && sq.type=="q" && sq.color==color)
        queens++
    }
  }
  return queens
}

function findQueens(board, color) {
  var queens = []
  for (let i = 0; i < board.length; i++) {
    for (let j = 0; j < board[i].length; j++) {
      let sq = board[i][j]
      if (sq && sq.type=="q" && sq.color==color)
        queens.push(algebraic(i,j))
    }
  }
  return queens
}

function isMateAfterRemove(chess, r, f) {
  let squares = SQUARES
  let square = squares[8*r+f]
  let sq = chess.remove(square)
  let isMate = chess.isCheckmate()
  chess.put(sq, square)
  return isMate
}

function isLastRankOrFile(square) {
  let file = square.charAt(0)
  let rank = square.charAt(1)
  return (file==='a' || file==='h' || rank==='1' || rank==='8')
}

const SquaresMap = {
  a8: 0, b8: 1, c8: 2, d8: 3, e8: 4, f8: 5, g8: 6, h8: 7,
  a7: 16, b7: 17, c7: 18, d7: 19, e7: 20, f7: 21, g7: 22, h7: 23,
  a6: 32, b6: 33, c6: 34, d6: 35, e6: 36, f6: 37, g6: 38, h6: 39,
  a5: 48, b5: 49, c5: 50, d5: 51, e5: 52, f5: 53, g5: 54, h5: 55,
  a4: 64, b4: 65, c4: 66, d4: 67, e4: 68, f4: 69, g4: 70, h4: 71,
  a3: 80, b3: 81, c3: 82, d3: 83, e3: 84, f3: 85, g3: 86, h3: 87,
  a2: 96, b2: 97, c2: 98, d2: 99, e2: 100, f2: 101, g2: 102, h2: 103,
  a1: 112, b1: 113, c1: 114, d1: 115, e1: 116, f1: 117, g1: 118, h1: 119
};

const FLAGS = {
  NORMAL: 'n',
  CAPTURE: 'c',
  BIG_PAWN: 'b',
  EP_CAPTURE: 'e',
  PROMOTION: 'p',
  KSIDE_CASTLE: 'k',
  QSIDE_CASTLE: 'q',
  NULL_MOVE: '-',
};

function blackburneMate(chess, loseColor, mate) {
  if (mate.piece !== 'b') return false // must be bishop mate

  let color = loseColor==='w' ? 'b' : 'w'
  let board = chess.board()
  let knights = findPieces('n', color, board)
  let knightIsImportant = knights.find(square => {
    let sq = SquaresMap[square]
    return !isMateAfterRemove(chess, sq >> 4, sq & 15)
  })
  if (!knightIsImportant) return false

  let bishops = findPieces('b', color, board)
  let uselessBishop = bishops.length < 2 || bishops.find(square => {
    let sq = SquaresMap[square]
    return isMateAfterRemove(chess, sq >> 4, sq & 15)
  })

  return !uselessBishop
}

function arabianMate(chess, loseColor, mate) {
  let board = chess.board()
  if (mate.square == 'a8' && board[2][2] && board[2][2].type=="n" && board[2][2].color!=loseColor) {
    return ((board[0][1] && board[0][1].type=="r" && board[0][1].color!=loseColor) || (board[1][0] && board[1][0].type=="r" && board[1][0].color!=loseColor))
      && !isMateAfterRemove(chess,2,2)
  }
  if (mate.square == 'h8' && board[2][5] && board[2][5].type=="n" && board[2][5].color!=loseColor) {
    return ((board[0][6] && board[0][6].type=="r" && board[0][6].color!=loseColor) || (board[1][7] && board[1][7].type=="r" && board[1][7].color!=loseColor))
      && !isMateAfterRemove(chess,2,5)
  }
  if (mate.square == 'a1' && board[5][2] && board[5][2].type=="n" && board[5][2].color!=loseColor) {
    return ((board[7][1] && board[7][1].type=="r" && board[7][1].color!=loseColor) || (board[6][0] && board[6][0].type=="r" && board[6][0].color!=loseColor))
      && !isMateAfterRemove(chess,5,2)
  }
  if (mate.square == 'h1' && board[5][5] && board[5][5].type=="n" && board[5][5].color!=loseColor) {
    return ((board[7][6] && board[7][6].type=="r" && board[7][6].color!=loseColor) || (board[6][7] && board[6][7].type=="r" && board[6][7].color!=loseColor))
      && !isMateAfterRemove(chess,5,5)
  }
  return false
}

function anastasiaMate(chess, loseColor, mate) {
  let board = chess.board()
  if (mate.piece!='r') return false
  let file = mate.square.charCodeAt(0)-96
  let rank = mate.square.charAt(1)
  let rookFile = mate.to.charCodeAt(0)-96
  let rookRank = mate.to.charAt(1)
  if (file == '1' && rookFile == file &&
    board[8-rank][1] && board[8-rank][1].type=='p' && board[8-rank][1].color==loseColor &&
    board[8-rank][3] && board[8-rank][3].type=='n' && board[8-rank][3].color!=loseColor) {
    return !isMateAfterRemove(chess,8-rank,3)
  }
  if (file == '8' && rookFile == file &&
    board[8-rank][6] && board[8-rank][6].type=='p' && board[8-rank][6].color==loseColor &&
    board[8-rank][4] && board[8-rank][4].type=='n' && board[8-rank][4].color!=loseColor) {
    return !isMateAfterRemove(chess,8-rank,4)
  }
  if (rank == '1' && rookRank == rank &&
    board[6][file-1] && board[6][file-1].type=='p' && board[6][file-1].color==loseColor &&
    board[4][file-1] && board[4][file-1].type=='n' && board[4][file-1].color!=loseColor) {
    return !isMateAfterRemove(chess, 4,file-1)
  }
  if (rank == '8' && rookRank == rank &&
    board[1][file-1] && board[1][file-1].type=='p' && board[1][file-1].color==loseColor &&
    board[3][file-1] && board[3][file-1].type=='n' && board[3][file-1].color!=loseColor) {
    return !isMateAfterRemove(chess,3,file-1)
  }
  return false
}

function hookMate(chess, loseColor, mate) {
  if (mate.piece !== 'r') return false // Hook mate končí věží

  let board = chess.board()
  let winColor = loseColor === 'w' ? 'b' : 'w'

  // 1. Věž dává mat a je v sousedství krále (vzdálenost 1)
  let kingSq88 = SquaresMap[mate.square]
  let rookSq88 = SquaresMap[mate.to]

  if (squareDistance(kingSq88, rookSq88) !== 1) return false

  // 2. Věž musí být kryta jezdcem, který je také v sousedství krále
  let rookAttackers = chess.attackers(mate.to, winColor)
  for (let knightPos of rookAttackers) {
    let knightSq88 = SquaresMap[knightPos]
    let piece = board[knightSq88 >> 4][knightSq88 & 15]

    if (piece && piece.type === 'n' && squareDistance(knightSq88, kingSq88) === 1) {
      // 3. Jezdec musí být kryt pěšcem
      let knightAttackers = chess.attackers(knightPos, winColor)
      for (let pawnPos of knightAttackers) {
        let pawnSq88 = SquaresMap[pawnPos]
        let pawnPiece = board[pawnSq88 >> 4][pawnSq88 & 15]
        if (pawnPiece && pawnPiece.type === 'p') {
          return true
        }
      }
    }
  }
  return false
}

function bodenOrDoubleBishopMate(chess, loseColor, mate) {
  let board = chess.board()
  let winColor = loseColor === 'w' ? 'b' : 'w'
  let kingSq88 = SquaresMap[mate.square]
  
  let bishops = findPieces('b', winColor, board)
  if (bishops.length < 2) return null

  // Check all squares adjacent to the king
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      let targetSq88 = (i << 4) | j
      if (squareDistance(targetSq88, kingSq88) < 2) {
        // If the square is attacked, it must be ONLY by bishops (from the winning side)
        let attackers = chess.attackers(algebraic(i,j), winColor)
        if (attackers.length > 0) {
          for (let attackerPos of attackers) {
            let attackerSq88 = SquaresMap[attackerPos]
            let piece = board[attackerSq88 >> 4][attackerSq88 & 15]
            if (piece && piece.type !== 'b') {
              return null
            }
          }
        }
      }
    }
  }

  let b1 = SquaresMap[bishops[0]]
  let b2 = SquaresMap[bishops[1]]
  let k = kingSq88

  if ((file88(b1) < file88(k)) === (file88(b2) > file88(k))) {
    return "bodenMate"
  } else {
    return "doubleBishopMate"
  }
}

function dovetailMate(chess, loseColor, mate) {
  let board = chess.board()
  let winColor = loseColor === 'w' ? 'b' : 'w'
  let kingSq88 = SquaresMap[mate.square]

  // King must not be on the edge
  let kf = file88(kingSq88)
  let kr = rank88(kingSq88)
  if (kf === 0 || kf === 7 || kr === 0 || kr === 7) return false

  let queenSq88 = SquaresMap[mate.to]
  let qf = file88(queenSq88)
  let qr = rank88(queenSq88)

  if (
    mate.piece !== 'q' ||
    qf === kf ||
    qr === kr ||
    squareDistance(queenSq88, kingSq88) !== 1
  ) {
    return false
  }

  // Check all squares adjacent to the king
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      let targetSq88 = (r << 4) | f
      if (squareDistance(targetSq88, kingSq88) === 1) {
        if (targetSq88 === queenSq88) continue

        let targetAlg = algebraic(r, f)
        let attackers = chess.attackers(targetAlg, winColor)
        
        if (attackers.length === 1 && attackers[0] === mate.to) {
          if (board[r][f]) return false
        } else if (attackers.length > 0) {
          return false
        }
      }
    }
  }
  return true
}

function triangleMate(chess, loseColor, mate) {
  let board = chess.board()
  let winColor = loseColor === 'w' ? 'b' : 'w'
  let kingSq88 = SquaresMap[mate.square]
  let kf = file88(kingSq88)
  let kr = rank88(kingSq88)

  let winPieces = []
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      let piece = board[r][f]
      if (piece && piece.color === winColor) {
        winPieces.push({ type: piece.type, sq88: (r << 4) | f })
      }
    }
  }

  let queens = winPieces.filter(p => p.type === 'q')
  let rooks = winPieces.filter(p => p.type === 'r')

  for (let q of queens) {
    for (let r of rooks) {
      let qSq = q.sq88
      let rSq = r.sq88

      // Both one square away from king (distance 1)
      if (squareDistance(qSq, kingSq88) === 1 && squareDistance(rSq, kingSq88) === 1) {
        let qf = file88(qSq), qr = rank88(qSq)
        let rf = file88(rSq), rr = rank88(rSq)

        // Same rank, separated by one square
        if (qr === rr && Math.abs(qf - rf) === 2) {
          // king must be on the rank above or below, at the middle file.
          if (kr !== qr && Math.abs(qf - kf) === 1 && Math.abs(rf - kf) === 1) {
            // all three other squares must be empty
            if (board[kr][qf] || board[kr][rf] || board[qr][kf]) return false
            else return true
          }
        }
        // Same file, separated by one square
        if (qf === rf && Math.abs(qr - rr) === 2) {
          if (kf !== qf && Math.abs(qr - kr) === 1 && Math.abs(rr - kr) === 1) {
            // all three other squares must be empty
            if (board[qr][kf] || board[rr][kf] || board[kr][qf]) return false
            else return true
          }
        }
      }
    }
  }
  return false
}

function blindSwineMate(chess, loseColor, mate) {
  let board = chess.board()
  let winColor = loseColor === 'w' ? 'b' : 'w'
  let kingSq88 = SquaresMap[mate.square]
  let kf = file88(kingSq88)
  let kr = rank88(kingSq88)

  let winRooks = []
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      let piece = board[r][f]
      if (piece && piece.color === winColor && piece.type === 'r') {
        winRooks.push({ sq88: (r << 4) | f })
      }
    }
  }

  if (winRooks.length < 2) return false

  // Blind Swine mate involves two rooks on the 7th rank (relative to opponent)
  // or generally in a 2x2 area with the king.
  // Lichess/Python doesn't seem to have a specific blind_swine_mate in the shared snippet,
  // but the description says "Two rooks team up to mate the king in an area of 2 by 2 squares."

  for (let i = 0; i < winRooks.length; i++) {
    for (let j = i + 1; j < winRooks.length; j++) {
      let r1 = winRooks[i].sq88
      let r2 = winRooks[j].sq88

      // Check if both rooks and king are within a 2x2 area.
      let maxFile = Math.max(kf, file88(r1), file88(r2))
      let minFile = Math.min(kf, file88(r1), file88(r2))
      let maxRank = Math.max(kr, rank88(r1), rank88(r2))
      let minRank = Math.min(kr, rank88(r1), rank88(r2))

      if (maxFile - minFile <= 1 && maxRank - minRank <= 1) {
        // They are in a 2x2 area.
        return true
      }
    }
  }

  return false
}

function squareDistance(sq1, sq2) {
  let file1 = sq1 & 15, rank1 = sq1 >> 4
  let file2 = sq2 & 15, rank2 = sq2 >> 4
  return Math.max(Math.abs(file1 - file2), Math.abs(rank1 - rank2))
}

function countPieces(board, color) {
  let count = 0
  for (let i = 0; i < board.length; i++) {
    for (let j = 0; j < board[i].length; j++) {
      if (board[i][j] && board[i][j].color === color) count++
    }
  }
  return count
}

function findKing(color, board) {
  for (let i = 0; i < board.length; i++) {
    for (let j = 0; j < board[i].length; j++) {
      let sq = board[i][j]
      if (sq && sq.type==="k" && sq.color===color) {
        // detect smothered position
        let ret = {square: algebraic(i,j)}
        if (squareIsSmothered(board, i, j)) ret.smothered = true
        if (i>=3 && i<5 && j>=3 && j<5) ret.centerMate = true
        return ret
      }
    }
  }
  return null
}

function isGarde(color, chess) {
  let queens = findQueens(chess.board(), color)
  let opoColor = "w"
  if (color === "w") opoColor = "b"
  let atq = queens.find(queen =>
      chess.isAttacked(queen, opoColor)
  )
  return atq !== undefined
}

function findPieces(type, color, board) {
  let ret = []
  for (let i = 0; i < board.length; i++) {
    for (let j = 0; j < board[i].length; j++) {
      let sq = board[i][j]
      if (sq && sq.type===type && sq.color===color) {
        ret.push(algebraic(i,j))
      }
    }
  }
  return ret
}

function file88(i) {
  return i & 15
}

function rank88(i) {
  return i >> 4
}

function squaresAreSymmetric(a, b) {
  let sqa = SquaresMap[a]
  let sqb = SquaresMap[b]
  return rank88(sqa) === 7-rank88(sqb) && file88(sqa) === file88(sqb)
}

function monkeyPlay(history) {
  for (let i=2; i<=history.length; i+=2) {
    let mw = history[i-2]
    let mb = history[i-1]

    if (!squaresAreSymmetric(mw.from, mb.from) || !squaresAreSymmetric(mw.to, mb.to)) return (i-2)/2
  }
  return Math.floor(history.length / 2)
}

function queenSacrificeMatingAttack(history) {
  if (history.length >= 11) {
    let captured = {w: 0, b: 0}
    let promoted = {w: 0, b: 0}
    for (let i=history.length-11; i<history.length; i++) {
      let m = history[i]
      if (m.captured && m.captured==="q") captured[m.color]++
      if (i < history.length-1 && m.flags && m.flags.includes("p")) promoted[m.color]++
    }
    let winner = history[history.length-1].color
    let loser = history[history.length-2].color
    return captured[loser]>0 && (captured[winner] + promoted[winner] - captured[loser] < 0)
  }
  return false
}

let bishopsa = 0
let bishopsh = 0
function analyzeBishopSac(g, history, stats) {
  if (g.winner) {
    if (g.winner === "white" && g.moves.match(/Bxh6 gxh6/) && !g.moves.match(/Bxh6 gxh6 .xf6/)) {
      let move = history.find(m => m.san === 'Bxh6' && m.color === 'w')
      if (move && move.captured === 'p') {
        console.log(`${g.id} oběť střelce na sloupci h ${++bishopsh}x`)
        stats.bishopSac = true
      }
    }
    if (g.winner === "black" && g.moves.match(/Bxh3 gxh3/) && !g.moves.match(/Bxh3 gxh3 .xf3/)) {
      let move = history.find(m => m.san === 'Bxh3' && m.color === 'b')
      if (move && move.captured === 'p') {
        console.log(`${g.id} oběť střelce na sloupci h ${++bishopsh}x`)
        stats.bishopSac = true
      }
    }
    if (g.winner === "white" && g.moves.match(/Bxa6 bxa6/) && !g.moves.match(/Bxa6 bxa6 .xc6/)) {
      let move = history.find(m => m.san === 'Bxa6' && m.color === 'w')
      if (move && move.captured === 'p') {
        console.log(`${g.id} oběť střelce na sloupci a ${++bishopsa}x`)
        stats.bishopSac = true
      }
    }
    if (g.winner === "black" && g.moves.match(/Bxa3 bxa3/) && !g.moves.match(/Bxa3 bxa3 .xc3/)) {
      let move = history.find(m => m.san === 'Bxa3' && m.color === 'b')
      if (move && move.captured === 'p') {
        console.log(`${g.id} oběť střelce na sloupci a ${++bishopsa}x`)
        stats.bishopSac = true
      }
    }
    if (g.winner === "white" && g.moves.match(/Bxh7\+? Kxh7/)) {
      let move = history.find(m => m.san.match(/Bxh7\+?/) && m.color === 'w')
      if (move && move.captured === 'p') {
        console.log(`${g.id} oběť střelce na h7 ${++bishopsh}x`)
        stats.bishopSac = true
      }
    }
    if (g.winner === "black" && g.moves.match(/Bxh2\+? Kxh2/)) {
      let move = history.find(m => m.san.match(/Bxh2\+?/) && m.color === 'b')
      if (move && move.captured === 'p') {
        console.log(`${g.id} oběť střelce na h2 ${++bishopsh}x`)
        stats.bishopSac = true
      }
    }
  }
}

function stripToPly(g, ply) {
  let moves = g.moves.split(' ')
  let stripped = []
  for (let i = 0; i < ply; i++) stripped.push(moves[i])
  let ret = { ...g }
  ret.moves = stripped.join(" ")
  return ret
}

export function positionAfter(g, ply) {
  let chess = new Chess()
  if (g.initialFen || g.ply < ply) return null
  let gStripped = stripToPly(g, ply)
  let pgn = MFPodium.toPGN(gStripped, true)
  chess.loadPgn(pgn)
  return chess.fen()
}

let grandmasters = Array("sachycvek")
function GMSide(g) {
  if (grandmasters.includes(g.players.white.user.id)) return "w"
  if (grandmasters.includes(g.players.black.user.id)) return "b"
  return null
}

function analyzeGM(GM, history, sideGM) {
  for (let n = 0; n < history.length; n++) {
    let m = history[n]
    if (m.color!==sideGM) {
      if (m.captured) {
        if (!GM.captured) GM.captured = {}
        if (!GM.captured[m.captured]) GM.captured[m.captured] = 1
        else GM.captured[m.captured]++
      } else if (m.san.includes("O-O-O")) {
        GM.long = true
      }
      if (m.san.includes("+")) {
        if (!GM.checks) GM.checks = 1
        else GM.checks++
      }
    }
    let next = n+1 < history.length ? history[n+1] : null
    if (next && next.captured && next.captured===m.captured && m.to===next.to) {
      if (!GM.exch) GM.exch = {}
      GM.exch[m.captured] = true // we cannot count as for instance Ne4 Nxe4 Nxe4 Nxe4 a4 is not double exchange
    }
  }
}

function countPawns(board, color, column) {
  let pawns = 0
  for (let i = 0; i < 8; i++) {
    let sq = board[i][column]
    if (sq && sq.color === color && sq.type === 'p') pawns++
  }
  return pawns
}

function analyzeHistory(chess, history, initialFen) {
  //let chess = new Chess() // cannot use new Chess(), it fails when run in node.js
  if (initialFen) chess.load(initialFen)
  else chess.reset()
  let pawnsMax = {w: 0, b: 0}
  for (let i = 0; i < history.length; i++) {
    let m = history[i]
    chess.move(m)
    if (m.piece === 'p' && m.captured &&
      (i === history.length-1 || history[i+1].to !== m.to)
    ) {
      let board = chess.board()
      let column = SquaresMap[m.to] & 0x0f
      let pawns = countPawns(board, m.color, column)
      if (pawns > pawnsMax[m.color]) pawnsMax[m.color] = pawns
    }
  }

  return pawnsMax
}

async function analyzeMoves(g, t, report, chessP) {
  let stats = {}

  let sideGM= GMSide(g)
  let GM = null
  if (sideGM) GM = {}

  let tEndTime = (new Date(t.startsAt)).getTime() + t.minutes * 60000
  if (tEndTime - g.lastMoveAt >= -1100000 && tEndTime - g.lastMoveAt < 11000 && g.status=="mate" && !g.overtime) stats.lucky = true;
  let moves = g.moves.split(" ")
  let chess = chessP || new Chess()
  let pgn = MFPodium.toPGN(g, true)
  chess.loadPgn(pgn)

  let history = chess.history({verbose: true})

  stats.pawns = analyzeHistory(chess, history, g.initialFen) // record is LmtgAYf0 with 4 pawns in one column by bukowskic

  for(let prop in FLAGS) {
    stats[FLAGS[prop]] = {w:0, b:0}
  }
  stats.epCheck = {w:0, b:0}

  let board = chess.board()

  let queens = {w:0, b:0}
  for (let color of ["w", "b"]) {
    queens[color] = countQueens(board, color)
  }
  stats.queens = queens

  let monkeyMoves = monkeyPlay(history)
  stats.monkey = {w:0, b: monkeyMoves}

  history.forEach(function(m) {
    for (let i = 0; i < m.flags.length; i++) {
      stats[m.flags.charAt(i)][m.color]++
      if (m.flags.charAt(i)===("e") && m.san.includes("+")) stats.epCheck[m.color]++
    }
  })

  if (GM) analyzeGM(GM, history, sideGM)

  if (!isTimeForfeit(g)) analyzeBishopSac(g, history, stats)

  // now mate
  let mate = (g.status==="mate") ? function(){
    let loseColor = (g.winner === "white") ? "b" : "w"
    let winColor = (g.winner === "white") ? "w" : "b"
    let lastMove = history[history.length-1]

    let mate = findKing(loseColor, board)
    mate.piece = lastMove.piece
    mate.to = lastMove.to
    if (isGarde(loseColor, chess)) {
      mate.garde = true
    }
    if (lastMove.flags.includes("k") || lastMove.flags.includes("q")) mate.castling = true
    if (lastMove.flags.includes("p")) mate.promotion = true
    if (lastMove.flags.includes("e")) mate.enPassant = true
    if (queenSacrificeMatingAttack(history)) mate.sacrifice = true
    if ((mate.piece === "q" || mate.piece === "b") && (mate.to === "f7" || mate.to === "f2") && history.length <= 18) mate.scholar = true
    if (g.moves.match(/Ne5 [^\s]+ Bxf7\+ Ke7 Nd5#|Ne4  [^\s]+ Bxf2\+ Ke2 Nd4#/)) mate.legal = true
    if (arabianMate(chess, loseColor, mate)) mate.arabian = true
    if (anastasiaMate(chess, loseColor, mate)) mate.anastasia = true
    if (blindSwineMate(chess, loseColor, mate)) mate.blindSwineMate = true
    if (hookMate(chess, loseColor, mate)) mate.hook = true
    if (triangleMate(chess, loseColor, mate)) mate.triangleMate = true
    if (dovetailMate(chess, loseColor, mate)) mate.dovetailMate = true
    let bbm = bodenOrDoubleBishopMate(chess, loseColor, mate)
    if (bbm === "bodenMate") mate.bodenMate = true
    else if (bbm === "doubleBishopMate") mate.doubleBishopMate = true
    if (blackburneMate(chess, loseColor, mate)) {
      if (!isLastRankOrFile(mate.square)) mate.halfburne = true
      else mate.blackburneMate = true // mated king must not be in the center
    }
    if (countPieces(board, winColor)===16) {
      mate.fullmaterial = true
      if (countQueens(board, winColor) > 1) mate.kingkong = true
    }
    return mate
  }() : null

  if (mate) stats.mate = mate

  if (report) await report.line(`moves ply ${moves.length} stats ${JSON.stringify(stats)}`)

  return stats
}

async function analyzeGame(data, gameId, report) {
  let g = data.findGame(gameId)
  if (g) {
    let t = data.findTournament(getTournamentId(g))
    await Promise.resolve()
      .then(result => reportHeadline(g, report))
      .then(result => addStats(g, t, report))
  } else  {
    report(`<h1>Game ${gameId} not found</h1>`)
  }
}

async function analyzeAll(data, report) {
  await addAllStats(data, report)
    .then(result => {
      console.log("ALL DONE")
      download("tournamentGames.ndjson", toNDJson(data.tournamentGames()))
    })
}

export async function addStats(g, t, report, chess) {
  //console.log(`called ${g.id}`)
  await analyzeMoves(g, t, report, chess)
    .then(function(result) {
        for(let side in g.players) {
          let player = g.players[side]
          let color = (side == "white") ? "w" : "b"
          let stats = player.stats || {} // because sensation is already calculated in addExtras

          if (result.e[color] > 0) stats.ep = result.e[color]      // number of en passant moves
          if (result.p[color] > 0) stats.promo = result.p[color]   // number of promotions
          if (result.epCheck[color] > 0) stats.epCheck = true
          if (result.queens[color] > 2) stats.queens = result.queens[color]
          if (result.monkey[color] >= 5) stats.monkey = result.monkey[color]
          if (result.bishopSac) stats.bishopSac = true
          else delete stats.bishopSac
          if (result.pawns[color] > 2) stats.pawns = result.pawns[color]
            if (g.winner==side && result.mate) stats.mate = result.mate
          if (Object.keys(stats).length > 0) {
            if (stats.queens) console.log(`${g.id} has ${stats.queens} queens`)
            if (stats.pawns) console.log(`${g.id} has placed ${stats.pawns} pawns in column`)
            if (stats.mate && stats.mate.enPassant) console.log(`${g.id} player delivered enPassant mate`)
            if (stats.epCheck) console.log(`${g.id} player delivered en passant check`)
            if (stats.mate && stats.mate.smothered) console.log(`${g.id} smothered mate`)
            if (stats.mate && stats.mate.centerMate) console.log(`${g.id} center mate`)
            if (stats.mate && stats.mate.promotion) console.log(`${g.id} promotion mate`)
            if (stats.mate && stats.mate.castling) console.log(`${g.id} castling mate`)
            if (stats.mate && stats.mate.sacrifice) console.log(`${g.id} queen sacrifice attack`)
            if (stats.mate && stats.mate.piece == "k") console.log(`${g.id} mate by king move`)
            if (stats.mate && (stats.mate.to == "f2" || stats.mate.to == "f7")) console.log(`${g.id} weak square f7 / f2`)
            if (stats.monkey) console.log(`${g.id} monkey play ${stats.monkey} moves`)
            if (g.winner==side && result.lucky) {
              stats.lucky = true
              console.log(`${g.id} delivered mate in last 10 seconds`)
            }
            if (stats.mate && stats.mate.scholar) console.log(`${g.id} scholar mate`)
            if (stats.mate && stats.mate.legal) console.log(`${g.id} legal mate`)
            if (stats.mate && stats.mate.arabian) console.log(`${g.id} arabian mate`)
            if (stats.mate && stats.mate.anastasia) console.log(`${g.id} anastasia's mate`)
            if (stats.mate && stats.mate.bodenMate) console.log(`${g.id} bodens's mate`)
            if (stats.mate && stats.mate.hook) console.log(`${g.id} hook's mate`)
            if (stats.mate && stats.mate.doubleBishop) console.log(`${g.id} double bishop mate`)
            if (stats.mate && stats.mate.blackburneMate) console.log(`${g.id} Blackburne's mate`)
            if (stats.mate && stats.mate.halfburne) console.log(`${g.id} semi Blackburne's mate`)
            if (stats.mate && stats.mate.fullmaterial) console.log(`${g.id} Full material mate`)
            if (stats.mate && stats.mate.kingkong) console.log(`${g.id} King kong mate`)
            if (stats.mate && stats.mate.garde) console.log(`${g.id} Mate-Garde`)

            player.stats = stats
          } else if (player.stats) {
            delete player.stats
          }
        }
      }
    )
}

async function addGamesStats(data, games, report, chessP) {
  let gamesCount = games.length

  Number.prototype.padLeft = function(base,chr){
    var  len = (String(base || 10).length - String(this).length)+1;
    return len > 0? new Array(len).join(chr || '0')+this : this;
  }

  let days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  let months = ['ledna','února','března','dubna','května','června','července','srpna','září','října','listopadu','prosince'];

  function getStatus(g) {
    let html = `<h2>Processing: ${gamesCount - games.length}/${gamesCount}</h2>`

    let d = new Date(g.createdAt);
    var day = days[d.getDay() ];
    let date = [d.getDate(), d.getMonth()+1].join('.')+' '+d.getFullYear()+' '+[d.getHours(), d.getMinutes().padLeft()].join(':')+' '+day;
    html += `<h2>${date}</h2>`
    return html
  }

  async function nextStat(data, games, report) {
    let timeout = 0
    const promiseTimeout = time => result => new Promise(resolve => setTimeout(resolve, time, result));

    let g = games.shift()
    if (g) {
      if (report) report.status(getStatus(g))
      let t = data.findTournament(getTournamentId(g))
      if (t) await addStats(g, t, report, chessP)
        .then(promiseTimeout(timeout))
        .then(result => nextStat(data, games, report))
    }
  }

  await nextStat(data, games, report)
}

async function addAllStats(data, report) {
  let games = []
  data.forEachGame(g => games.push(g))
  await addGamesStats(data, games, report)
}

export async function addNewGamesStats(data, newGames, report, chessP) {
  //let fights = MF.filterYear(data.mondayFights(), -1)
  let fights = data.mondayFights()
  getStreaks(data, getPlayers(fights), fights, true)

  let games = []
  newGames.forEach(function(g) {
    games = games.concat(g.games)
  })
  await addGamesStats(data, games, report, chessP)
    .then(result => console.log("addNewGamesStats is DONE"))
}
