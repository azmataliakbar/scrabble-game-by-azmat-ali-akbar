'use strict';

/* ============================================================
   Scrabble — plain HTML/CSS/JS
   ============================================================ */

/* ---------------- Constants ---------------- */
const LETTER_VALUES = {
  A:1, B:3, C:3, D:2, E:1, F:4, G:2, H:4, I:1, J:8, K:5, L:1, M:3,
  N:1, O:1, P:3, Q:10, R:1, S:1, T:1, U:1, V:4, W:4, X:8, Y:4, Z:10
};

const LETTER_COUNTS = {
  A:9, B:2, C:2, D:4, E:12, F:2, G:3, H:2, I:9, J:1, K:1, L:4, M:2,
  N:6, O:8, P:2, Q:1, R:6, S:4, T:6, U:4, V:2, W:2, X:1, Y:2, Z:1, '?':2
};

/* Premium square layouts (0-indexed coordinates). */
const PREMIUM = {
  15: {
    TW: [[0,0],[0,7],[0,14],[7,0],[7,14],[14,0],[14,7],[14,14]],
    DW: [[7,7],[1,1],[2,2],[3,3],[4,4],[10,10],[11,11],[12,12],[13,13],[1,13],[2,12],[3,11],[4,10],[10,4],[11,3],[12,2],[13,1]],
    TL: [[1,5],[1,9],[5,1],[5,5],[5,9],[5,13],[9,1],[9,5],[9,9],[9,13],[13,5],[13,9]],
    DL: [[0,3],[0,11],[2,6],[2,8],[3,0],[3,7],[3,14],[6,2],[6,6],[6,8],[6,12],[7,3],[7,11],[8,2],[8,6],[8,8],[8,12],[11,0],[11,7],[11,14],[12,6],[12,8],[14,3],[14,11]]
  },
  11: {
    TW: [[0,0],[0,10],[10,0],[10,10],[0,5],[5,0],[5,10],[10,5]],
    DW: [[5,5],[4,4],[4,6],[6,4],[6,6],[3,3],[3,7],[7,3],[7,7]],
    TL: [[2,2],[2,8],[8,2],[8,8],[2,5],[8,5],[5,2],[5,8]],
    DL: [[1,1],[1,9],[9,1],[9,9],[1,5],[9,5],[5,1],[5,9],[1,3],[1,7],[3,1],[3,9],[7,1],[7,9],[9,3],[9,7]]
  },
  9: {
    TW: [[0,0],[0,8],[8,0],[8,8],[0,4],[4,0],[4,8],[8,4]],
    DW: [[4,4],[3,3],[3,5],[5,3],[5,5],[2,2],[2,6],[6,2],[6,6]],
    TL: [[1,1],[1,7],[7,1],[7,7],[1,4],[7,4],[4,1],[4,7]],
    DL: [[0,2],[0,6],[2,0],[2,8],[6,0],[6,8],[8,2],[8,6],[2,4],[6,4],[4,2],[4,6]]
  }
};

/* ---------------- Dictionary ---------------- */
const WORD_SET = new Set(window.SCRABBLE_WORDS);
// Guarantee common 2-letter words are present regardless of source list.
['aa','ab','ad','ae','ag','ah','ai','al','am','an','ar','as','at','aw','ax','ay',
 'ba','be','bi','bo','by','de','do','ed','ef','eh','el','em','en','er','es','et','ex',
 'fa','fe','go','ha','he','hi','hm','ho','id','if','in','is','it','jo','ka','ki','la',
 'li','lo','ma','me','mi','mm','mo','mu','my','na','ne','no','nu','od','oe','of','oh',
 'oi','om','on','op','or','os','ow','ox','oy','pa','pe','pi','po','qi','re','sh','si',
 'so','ta','te','ti','to','uh','um','un','up','us','ut','we','wo','xi','xu','ya','ye','yo','za'
].forEach(w => WORD_SET.add(w));

/* ---------------- DOM ---------------- */
const $ = id => document.getElementById(id);
const setupEl = $('setup');
const gameEl = $('game');
const boardEl = $('board');
const rackEl = $('rack');
const playersBarEl = $('players-bar');
const turnEl = $('turn-indicator');
const bagCountEl = $('bag-count');
const msgEl = $('message');
const letterPickerEl = $('letter-picker');
const letterGridEl = $('letter-grid');
const gameOverEl = $('game-over');

/* ---------------- Audio ---------------- */
let audioCtx = null;
function ac() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  return audioCtx;
}
function tone(freq, start, dur, type, vol) {
  const ctx = ac();
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol || 0.14, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function sfx(name) {
  try {
    switch (name) {
      case 'place': tone(720, 0, 0.06, 'square', 0.09); break;
      case 'invalid': tone(150, 0, 0.18, 'sawtooth', 0.11); tone(110, 0.09, 0.2, 'sawtooth', 0.1); break;
      case 'valid': tone(523, 0, 0.1, 'sine', 0.14); tone(659, 0.09, 0.12, 'sine', 0.14); tone(784, 0.18, 0.2, 'sine', 0.14); break;
      case 'bingo': tone(523, 0, 0.11); tone(659, 0.1, 0.11); tone(784, 0.2, 0.11); tone(1047, 0.3, 0.28); break;
      case 'turn': tone(440, 0, 0.08, 'triangle', 0.09); break;
      case 'gameover': tone(523, 0, 0.15); tone(659, 0.15, 0.15); tone(784, 0.3, 0.15); tone(1047, 0.45, 0.4); break;
    }
  } catch (e) { /* audio unavailable */ }
}

/* ---------------- State ---------------- */
let state = null;
let selectedPlayers = 2;
let selectedSize = 11;

/* ---------------- Setup selection ---------------- */
document.querySelectorAll('#player-opts .opt-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    selectedPlayers = parseInt(btn.dataset.players, 10);
    document.querySelectorAll('#player-opts .opt-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    sfx('place');
  });
});
document.querySelectorAll('#size-opts .opt-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    selectedSize = parseInt(btn.dataset.size, 10);
    document.querySelectorAll('#size-opts .opt-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    sfx('place');
  });
});
$('startBtn').addEventListener('click', startGame);

/* ---------------- Helpers ---------------- */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function effLetter(p) { return p.isBlank ? (p.blankLetter || '?') : p.ch; }
function letterValue(ch) { return ch === '?' ? 0 : (LETTER_VALUES[ch] || 0); }
function cellKey(r, c) { return r + ',' + c; }

function buildPremiumMap(size) {
  const map = new Map();
  const def = PREMIUM[size];
  for (const type of Object.keys(def)) {
    for (const [r, c] of def[type]) map.set(cellKey(r, c), type);
  }
  return map;
}

function buildBag() {
  const bag = [];
  for (const [ch, count] of Object.entries(LETTER_COUNTS)) {
    for (let i = 0; i < count; i++) bag.push(ch);
  }
  return shuffle(bag);
}

function drawTiles(player) {
  while (player.rack.length < 7 && state.bag.length) {
    const ch = state.bag.pop();
    player.rack.push({ ch, isBlank: ch === '?' });
  }
}

/* ---------------- Start / new game ---------------- */
function startGame() {
  const names = selectedPlayers === 1
    ? ['You', 'Computer']
    : Array.from({ length: selectedPlayers }, (_, i) => 'Player ' + (i + 1));

  const players = names.map((name, i) => ({
    name,
    isHuman: !(selectedPlayers === 1 && i === 1),
    rack: [],
    score: 0,
    leftover: 0
  }));

  state = {
    size: selectedSize,
    premium: buildPremiumMap(selectedSize),
    board: Array.from({ length: selectedSize }, () => Array(selectedSize).fill(null)),
    bag: buildBag(),
    players,
    current: 0,
    firstMove: true,
    gameOver: false,
    aiRunning: false,
    consecutivePasses: 0,
    pending: [],
    usedRackIndices: [],
    selectedRackIdx: null,
    selectedBlankLetter: null,
    pickerRackIdx: null
  };

  players.forEach(p => drawTiles(p));

  setupEl.hidden = true;
  gameEl.hidden = false;
  gameOverEl.hidden = true;
  letterPickerEl.hidden = true;

  renderAll();
  showMsg(players[0].name + ' goes first!');
  sfx('turn');
}

/* ---------------- Rendering ---------------- */
function updateBoardMetrics() {
  const w = boardEl.clientWidth || 300;
  const borderPad = 24; // 6px border + 6px padding on each side
  const gaps = (state.size - 1) * 1;
  const cell = Math.max(8, (w - borderPad - gaps) / state.size);
  document.documentElement.style.setProperty('--cell-px', cell + 'px');
}

function renderAll() {
  renderPlayersBar();
  renderBoard();
  renderRack();
  renderStatus();
  updateBoardMetrics();
}

function renderPlayersBar() {
  playersBarEl.innerHTML = '';
  state.players.forEach((p, i) => {
    const chip = document.createElement('div');
    chip.className = 'player-chip' + (i === state.current ? ' active' : '') + (p.isHuman ? '' : ' ai');
    chip.innerHTML = `<span class="pname">${p.name}</span><span class="pscore">${p.score}</span>`;
    playersBarEl.appendChild(chip);
  });
  bagCountEl.textContent = 'Tiles left: ' + state.bag.length;
}

function renderStatus() {
  const p = state.players[state.current];
  if (state.gameOver) { turnEl.textContent = 'Game over'; }
  else if (!p.isHuman) { turnEl.textContent = p.name + ' is thinking…'; }
  else { turnEl.textContent = p.name + '\u2019s turn'; }

  const human = p.isHuman && !state.gameOver;
  $('playBtn').disabled = !human;
  $('swapBtn').disabled = !human;
  $('passBtn').disabled = !human;
}

function renderBoard() {
  boardEl.style.gridTemplateColumns = 'repeat(' + state.size + ', 1fr)';
  boardEl.innerHTML = '';
  const center = Math.floor(state.size / 2);
  const pendingMap = new Map(state.pending.map(p => [cellKey(p.r, p.c), p]));

  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      const type = state.premium.get(cellKey(r, c));
      if (type) cell.classList.add('prem', type.toLowerCase());
      const isCenter = (r === center && c === center);
      if (isCenter) cell.classList.add('center');

      const label = document.createElement('span');
      label.className = 'prem-label';
      if (isCenter) label.textContent = '\u2605';
      else if (type) label.textContent = type;
      cell.appendChild(label);

      const committed = state.board[r][c];
      const pending = pendingMap.get(cellKey(r, c));
      const tile = pending || committed;
      if (tile) {
        const t = document.createElement('div');
        t.className = 'tile' + (pending ? ' pending' : '') + (tile.isBlank ? ' blank' : '');
        const letter = tile.isBlank ? (tile.blankLetter || '?') : tile.ch;
        t.innerHTML = '<span class="tile-letter">' + letter + '</span>' +
                      '<span class="tile-score">' + (tile.isBlank ? 0 : (LETTER_VALUES[letter] || 0)) + '</span>';
        cell.appendChild(t);
      }

      cell.addEventListener('click', () => onCellClick(r, c));
      boardEl.appendChild(cell);
    }
  }
}

function renderRack() {
  rackEl.innerHTML = '';
  const p = state.players[state.current];
  if (!p.isHuman || state.gameOver) {
    rackEl.innerHTML = '<div class="rack-status">' + (state.gameOver ? 'Game finished' : (p.name + ' is thinking\u2026')) + '</div>';
    return;
  }
  p.rack.forEach((tile, i) => {
    const used = state.usedRackIndices.includes(i);
    const btn = document.createElement('div');
    btn.className = 'rack-tile' + (used ? ' used' : '') + (tile.isBlank ? ' blank' : '') + (state.selectedRackIdx === i ? ' selected' : '');
    const letter = tile.isBlank ? '' : tile.ch;
    btn.innerHTML = '<span class="tile-letter">' + letter + '</span>' +
                    '<span class="tile-score">' + (tile.isBlank ? 0 : (LETTER_VALUES[tile.ch] || 0)) + '</span>';
    btn.addEventListener('click', () => onRackClick(i));
    rackEl.appendChild(btn);
  });
}

function showMsg(text) { msgEl.textContent = text; }

/* ---------------- Tile interaction ---------------- */
function onRackClick(i) {
  const p = state.players[state.current];
  if (!p.isHuman || state.gameOver) return;
  if (state.usedRackIndices.includes(i)) return;
  const tile = p.rack[i];
  if (tile.isBlank) {
    openLetterPicker(i);
  } else {
    state.selectedRackIdx = i;
    state.selectedBlankLetter = null;
    renderRack();
    sfx('place');
  }
}

function onCellClick(r, c) {
  const p = state.players[state.current];
  if (!p.isHuman || state.gameOver) return;

  const existingPending = state.pending.find(x => x.r === r && x.c === c);
  if (existingPending) {
    state.pending = state.pending.filter(x => !(x.r === r && x.c === c));
    state.usedRackIndices = state.usedRackIndices.filter(x => x !== existingPending.rackIndex);
    state.selectedRackIdx = null;
    renderAll();
    sfx('place');
    return;
  }
  if (state.board[r][c]) { showMsg('That square is occupied'); return; }
  if (state.selectedRackIdx === null) { showMsg('Select a tile from your rack first'); return; }

  const i = state.selectedRackIdx;
  const tile = p.rack[i];
  if (state.usedRackIndices.includes(i)) return;

  state.pending.push({
    r, c,
    ch: tile.ch,
    isBlank: tile.isBlank,
    blankLetter: tile.isBlank ? (state.selectedBlankLetter || 'A') : null,
    rackIndex: i
  });
  state.usedRackIndices.push(i);
  state.selectedRackIdx = null;
  state.selectedBlankLetter = null;
  renderAll();
  sfx('place');
}

/* ---------------- Blank letter picker ---------------- */
function openLetterPicker(rackIdx) {
  state.pickerRackIdx = rackIdx;
  state.selectedRackIdx = rackIdx;
  letterGridEl.innerHTML = '';
  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code);
    const b = document.createElement('button');
    b.textContent = letter;
    b.addEventListener('click', () => {
      state.selectedBlankLetter = letter;
      state.selectedRackIdx = state.pickerRackIdx;
      letterPickerEl.hidden = true;
      renderRack();
      showMsg('Blank set to ' + letter + '. Tap a square to place it.');
      sfx('place');
    });
    letterGridEl.appendChild(b);
  }
  letterPickerEl.hidden = false;
}
$('letterCancel').addEventListener('click', () => {
  letterPickerEl.hidden = true;
  state.pickerRackIdx = null;
  state.selectedRackIdx = null;
  state.selectedBlankLetter = null;
  renderRack();
});

/* ---------------- Validation & scoring ---------------- */
function adjacentToExisting(r, c) {
  const b = state.board;
  if (r > 0 && b[r - 1][c]) return true;
  if (r < state.size - 1 && b[r + 1][c]) return true;
  if (c > 0 && b[r][c - 1]) return true;
  if (c < state.size - 1 && b[r][c + 1]) return true;
  return false;
}

function validateAndScore(placements) {
  if (!placements.length) return null;
  const size = state.size;
  const board = state.board;
  const newCells = new Map();
  for (const p of placements) newCells.set(cellKey(p.r, p.c), p);

  // Must not overlap existing tiles.
  for (const p of placements) if (board[p.r][p.c]) return null;

  // Must lie in a single straight line.
  const rows = new Set(placements.map(p => p.r));
  const cols = new Set(placements.map(p => p.c));
  let horizontal;
  if (rows.size === 1) horizontal = true;
  else if (cols.size === 1) horizontal = false;
  else return null;

  // No gaps along the line (existing tiles may fill gaps).
  if (horizontal) {
    const r = placements[0].r;
    const minC = Math.min(...placements.map(p => p.c));
    const maxC = Math.max(...placements.map(p => p.c));
    for (let c = minC; c <= maxC; c++) {
      if (!board[r][c] && !newCells.has(cellKey(r, c))) return null;
    }
  } else {
    const c = placements[0].c;
    const minR = Math.min(...placements.map(p => p.r));
    const maxR = Math.max(...placements.map(p => p.r));
    for (let r = minR; r <= maxR; r++) {
      if (!board[r][c] && !newCells.has(cellKey(r, c))) return null;
    }
  }

  // First move must cover the center; later moves must touch an existing tile.
  if (state.firstMove) {
    const center = Math.floor(size / 2);
    if (!placements.some(p => p.r === center && p.c === center)) return null;
  } else {
    if (!placements.some(p => adjacentToExisting(p.r, p.c))) return null;
  }

  function cellInfo(r, c) {
    const np = newCells.get(cellKey(r, c));
    if (np) return { r, c, ch: effLetter(np), isBlank: np.isBlank, isNew: true };
    const ex = board[r][c];
    return { r, c, ch: ex.ch, isBlank: ex.isBlank, isNew: false };
  }

  const words = [];

  // Main word.
  const mainCells = [];
  if (horizontal) {
    const r = placements[0].r;
    let c = Math.min(...placements.map(p => p.c));
    while (c - 1 >= 0 && (board[r][c - 1] || newCells.has(cellKey(r, c - 1)))) c--;
    let cc = c;
    while (cc < size && (board[r][cc] || newCells.has(cellKey(r, cc)))) {
      mainCells.push(cellInfo(r, cc));
      cc++;
    }
  } else {
    const c = placements[0].c;
    let r = Math.min(...placements.map(p => p.r));
    while (r - 1 >= 0 && (board[r - 1][c] || newCells.has(cellKey(r - 1, c)))) r--;
    let rr = r;
    while (rr < size && (board[rr][c] || newCells.has(cellKey(rr, c)))) {
      mainCells.push(cellInfo(rr, c));
      rr++;
    }
  }
  if (mainCells.length >= 2) words.push(mainCells);

  // Cross words through each newly placed tile.
  for (const p of placements) {
    const cross = [];
    if (horizontal) {
      let r = p.r;
      while (r - 1 >= 0 && (board[r - 1][p.c] || newCells.has(cellKey(r - 1, p.c)))) r--;
      let rr = r;
      while (rr < size && (board[rr][p.c] || newCells.has(cellKey(rr, p.c)))) {
        cross.push(cellInfo(rr, p.c));
        rr++;
      }
    } else {
      let c = p.c;
      while (c - 1 >= 0 && (board[p.r][c - 1] || newCells.has(cellKey(p.r, c - 1)))) c--;
      let cc = c;
      while (cc < size && (board[p.r][cc] || newCells.has(cellKey(p.r, cc)))) {
        cross.push(cellInfo(p.r, cc));
        cc++;
      }
    }
    if (cross.length >= 2) words.push(cross);
  }

  if (words.length === 0) return null;

  // Every formed word must be a real word.
  for (const w of words) {
    const str = w.map(c => c.ch).join('').toLowerCase();
    if (!WORD_SET.has(str)) return null;
  }

  // Score.
  let total = 0;
  for (const w of words) total += scoreWord(w);
  if (placements.length === 7) total += 50; // bingo
  return total;
}

function scoreWord(cells) {
  let points = 0;
  let mult = 1;
  for (const cell of cells) {
    let v = cell.isBlank ? 0 : (LETTER_VALUES[cell.ch] || 0);
    const type = cell.isNew ? state.premium.get(cellKey(cell.r, cell.c)) : null;
    if (type) {
      if (type === 'DL') v *= 2;
      else if (type === 'TL') v *= 3;
      else if (type === 'DW') mult *= 2;
      else if (type === 'TW') mult *= 3;
    }
    points += v;
  }
  return points * mult;
}

/* ---------------- Committing a move ---------------- */
function commitHumanMove(placements, score) {
  const player = state.players[state.current];
  for (const p of placements) {
    state.board[p.r][p.c] = { ch: p.ch, isBlank: p.isBlank, blankLetter: p.blankLetter };
  }
  player.score += score;
  state.firstMove = false;

  const idxs = state.pending.map(p => p.rackIndex).sort((a, b) => b - a);
  for (const i of idxs) player.rack.splice(i, 1);
  drawTiles(player);

  state.pending = [];
  state.usedRackIndices = [];
  state.selectedRackIdx = null;
  state.selectedBlankLetter = null;
  state.consecutivePasses = 0;

  showMsg('+' + score + (placements.length === 7 ? '  \u2014  BINGO! +50' : ''));
  renderAll();
  if (placements.length === 7) sfx('bingo'); else sfx('valid');

  if (afterTurn()) return;
  advanceTurn();
}

function afterTurn() {
  const emptyRack = state.players.some(p => p.rack.length === 0);
  if (state.bag.length === 0 && emptyRack) { endGame(); return true; }
  const passLimit = Math.max(4, state.players.length * 2);
  if (state.consecutivePasses >= passLimit) { endGame(); return true; }
  return false;
}

function advanceTurn() {
  state.current = (state.current + 1) % state.players.length;
  state.pending = [];
  state.usedRackIndices = [];
  state.selectedRackIdx = null;
  state.selectedBlankLetter = null;
  renderAll();
  sfx('turn');

  const player = state.players[state.current];
  if (!player.isHuman && !state.gameOver) {
    setTimeout(() => aiTurn(), 750);
  }
}

/* ---------------- Pass / Swap ---------------- */
function passTurn() {
  const p = state.players[state.current];
  if (!p.isHuman || state.gameOver) return;
  state.consecutivePasses++;
  state.pending = [];
  state.usedRackIndices = [];
  state.selectedRackIdx = null;
  state.selectedBlankLetter = null;
  showMsg(p.name + ' passes');
  renderAll();
  sfx('turn');
  if (afterTurn()) return;
  advanceTurn();
}

function swapRack() {
  const p = state.players[state.current];
  if (!p.isHuman || state.gameOver) return;
  if (state.bag.length < p.rack.length) { showMsg('Not enough tiles left to swap'); sfx('invalid'); return; }
  const tiles = p.rack;
  p.rack = [];
  for (const t of tiles) state.bag.push(t.ch);
  shuffle(state.bag);
  drawTiles(p);
  state.consecutivePasses++;
  state.pending = [];
  state.usedRackIndices = [];
  state.selectedRackIdx = null;
  state.selectedBlankLetter = null;
  showMsg(p.name + ' swapped tiles');
  renderAll();
  sfx('place');
  if (afterTurn()) return;
  advanceTurn();
}

/* ---------------- AI ---------------- */
function generateRackWords(rack) {
  const found = new Set();
  const letters = rack.map(t => t.ch === '?' ? '?' : t.ch);
  const n = letters.length;

  function addResolved(s) {
    const q = [];
    for (let i = 0; i < s.length; i++) if (s[i] === '?') q.push(i);
    if (q.length === 0) {
      if (WORD_SET.has(s.toLowerCase())) found.add(s);
      return;
    }
    const chars = s.split('');
    (function fill(pos) {
      if (pos === q.length) {
        const w = chars.join('');
        if (WORD_SET.has(w.toLowerCase())) found.add(w);
        return;
      }
      for (let code = 65; code <= 90; code++) {
        chars[q[pos]] = String.fromCharCode(code);
        fill(pos + 1);
      }
    })(0);
  }

  (function rec(used, s) {
    if (s.length >= 2) addResolved(s);
    if (s.length === n) return;
    for (let i = 0; i < n; i++) {
      if (used & (1 << i)) continue;
      rec(used | (1 << i), s + letters[i]);
    }
  })(0, '');

  return found;
}

function matchLettersToRack(letters, rack) {
  const used = new Array(rack.length).fill(false);
  const result = [];
  for (const ch of letters) {
    let idx = -1, isBlank = false;
    for (let i = 0; i < rack.length; i++) if (!used[i] && rack[i].ch === ch) { idx = i; break; }
    if (idx === -1) {
      for (let i = 0; i < rack.length; i++) if (!used[i] && rack[i].ch === '?') { idx = i; isBlank = true; break; }
    }
    if (idx === -1) return null;
    used[idx] = true;
    result.push({ rackIndex: idx, isBlank });
  }
  return result;
}

function findBestMove(rack) {
  const size = state.size;
  const words = generateRackWords(rack);
  let best = null;

  function tryPlace(word, r, c, dir) {
    const len = word.length;
    if (dir === 'H' && c + len > size) return;
    if (dir === 'V' && r + len > size) return;

    if (!state.firstMove) {
      let connects = false;
      for (let k = 0; k < len; k++) {
        const rr = dir === 'V' ? r + k : r;
        const cc = dir === 'H' ? c + k : c;
        if (state.board[rr][cc] || adjacentToExisting(rr, cc)) { connects = true; break; }
      }
      if (!connects) return;
    }

    const letters = word.split('');
    const placements = [];
    let ok = true;
    for (let k = 0; k < len; k++) {
      const rr = dir === 'V' ? r + k : r;
      const cc = dir === 'H' ? c + k : c;
      const existing = state.board[rr][cc];
      if (existing) {
        if (existing.ch !== letters[k]) { ok = false; break; }
      } else {
        placements.push({ r: rr, c: cc, ch: letters[k], isBlank: false, blankLetter: letters[k] });
      }
    }
    if (!ok || placements.length === 0) return;

    const score = validateAndScore(placements);
    if (score !== null && (!best || score > best.score)) {
      best = { placements, score, word };
    }
  }

  for (const word of words) {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        tryPlace(word, r, c, 'H');
        tryPlace(word, r, c, 'V');
      }
    }
  }

  // Single-letter extensions of existing words (hooks).
  const ext = generateExtensions(rack);
  for (const e of ext) {
    const score = validateAndScore(e.placements);
    if (score !== null && (!best || score > best.score)) {
      best = { placements: e.placements, score, word: e.word };
    }
  }

  return best;
}

function generateExtensions(rack) {
  const size = state.size;
  const results = [];
  const unique = [...new Set(rack.filter(t => t.ch !== '?').map(t => t.ch))];

  function wordH(r, start, end) {
    let s = '';
    for (let c = start; c <= end; c++) s += state.board[r][c].ch;
    return s;
  }
  function wordV(c, start, end) {
    let s = '';
    for (let r = start; r <= end; r++) s += state.board[r][c].ch;
    return s;
  }

  // Horizontal words.
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (state.board[r][c]) {
        const start = c;
        while (c < size && state.board[r][c]) c++;
        const end = c - 1;
        for (const L of unique) {
          if (start - 1 >= 0 && !state.board[r][start - 1]) {
            const w = L + wordH(r, start, end);
            if (WORD_SET.has(w.toLowerCase())) results.push({ placements: [{ r, c: start - 1, ch: L, isBlank: false, blankLetter: L }], word: w });
          }
          if (end + 1 < size && !state.board[r][end + 1]) {
            const w = wordH(r, start, end) + L;
            if (WORD_SET.has(w.toLowerCase())) results.push({ placements: [{ r, c: end + 1, ch: L, isBlank: false, blankLetter: L }], word: w });
          }
        }
      } else c++;
    }
  }

  // Vertical words.
  for (let c = 0; c < size; c++) {
    let r = 0;
    while (r < size) {
      if (state.board[r][c]) {
        const start = r;
        while (r < size && state.board[r][c]) r++;
        const end = r - 1;
        for (const L of unique) {
          if (start - 1 >= 0 && !state.board[start - 1][c]) {
            const w = L + wordV(c, start, end);
            if (WORD_SET.has(w.toLowerCase())) results.push({ placements: [{ r: start - 1, c, ch: L, isBlank: false, blankLetter: L }], word: w });
          }
          if (end + 1 < size && !state.board[end + 1][c]) {
            const w = wordV(c, start, end) + L;
            if (WORD_SET.has(w.toLowerCase())) results.push({ placements: [{ r: end + 1, c, ch: L, isBlank: false, blankLetter: L }], word: w });
          }
        }
      } else r++;
    }
  }

  return results;
}

function aiTurn() {
  const player = state.players[state.current];
  if (state.gameOver || player.isHuman || state.aiRunning) return;
  state.aiRunning = true;

  const best = findBestMove(player.rack);
  if (best) {
    commitAIMove(best);
  } else {
    state.consecutivePasses++;
    showMsg(player.name + ' passes');
    sfx('turn');
  }

  state.aiRunning = false;
  renderAll();

  if (afterTurn()) return;
  advanceTurn();
}

function commitAIMove(best) {
  const player = state.players[state.current];
  const letters = best.placements.map(p => p.ch);
  const match = matchLettersToRack(letters, player.rack);
  if (!match) { state.consecutivePasses++; showMsg(player.name + ' passes'); return; }

  best.placements.forEach((p, i) => {
    if (match[i].isBlank) { p.isBlank = true; p.blankLetter = p.ch; }
  });

  const score = validateAndScore(best.placements);
  if (score === null) { state.consecutivePasses++; return; }

  for (const p of best.placements) {
    state.board[p.r][p.c] = { ch: p.ch, isBlank: p.isBlank, blankLetter: p.blankLetter };
  }
  player.score += score;
  state.firstMove = false;

  const idxs = match.map(m => m.rackIndex).sort((a, b) => b - a);
  for (const i of idxs) player.rack.splice(i, 1);
  drawTiles(player);
  state.consecutivePasses = 0;

  showMsg(player.name + ' played "' + best.word + '" for +' + score);
  if (best.placements.length === 7) sfx('bingo'); else sfx('valid');
}

/* ---------------- End game ---------------- */
function endGame() {
  state.gameOver = true;

  for (const p of state.players) {
    p.leftover = p.rack.reduce((s, t) => s + (t.isBlank ? 0 : (LETTER_VALUES[t.ch] || 0)), 0);
    p.score -= p.leftover;
  }
  if (state.bag.length === 0) {
    const empties = state.players.filter(p => p.rack.length === 0);
    if (empties.length) {
      const totalLeft = state.players.reduce((s, p) => s + p.leftover, 0);
      empties.forEach(e => e.score += totalLeft);
    }
  }

  const sorted = [...state.players].sort((a, b) => b.score - a.score);
  const winner = sorted[0];

  $('gameOverTitle').textContent = winner.name + ' wins!';
  const list = $('gameOverScores');
  list.innerHTML = '';
  sorted.forEach(p => {
    const row = document.createElement('div');
    row.className = 'score-row' + (p === winner ? ' winner' : '');
    row.innerHTML = '<span class="sname">' + p.name + '</span><span class="sval">' + p.score + '</span>';
    list.appendChild(row);
  });

  gameOverEl.hidden = false;
  renderAll();
  sfx('gameover');
}

/* ---------------- Control events ---------------- */
$('playBtn').addEventListener('click', () => {
  const p = state.players[state.current];
  if (!p.isHuman || state.gameOver) return;
  if (!state.pending.length) { showMsg('Place at least one tile first'); sfx('invalid'); return; }

  const placements = state.pending.map(x => ({ r: x.r, c: x.c, ch: x.ch, isBlank: x.isBlank, blankLetter: x.blankLetter }));
  const score = validateAndScore(placements);
  if (score === null) { showMsg('Not a valid play \u2014 check your word'); sfx('invalid'); return; }

  commitHumanMove(placements, score);
});

$('passBtn').addEventListener('click', passTurn);
$('swapBtn').addEventListener('click', swapRack);
$('newGameBtn').addEventListener('click', () => {
  gameOverEl.hidden = true;
  letterPickerEl.hidden = true;
  setupEl.hidden = false;
  gameEl.hidden = true;
});
$('gameOverNewBtn').addEventListener('click', () => {
  gameOverEl.hidden = true;
  letterPickerEl.hidden = true;
  setupEl.hidden = false;
  gameEl.hidden = true;
});

$('howToSetup').addEventListener('click', () => { $('how-to-play').hidden = false; });
$('howToBtn').addEventListener('click', () => { $('how-to-play').hidden = false; });
$('howToClose').addEventListener('click', () => { $('how-to-play').hidden = true; });

window.addEventListener('resize', () => { if (state && !gameEl.hidden) updateBoardMetrics(); });
