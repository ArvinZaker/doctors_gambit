// Dice chess sample player: a simulated d20, the army roll and the risk-it roll.
(function () {
  'use strict';
  var TABLE = [
    { piece: 'pawn', to: 10, share: 50 },
    { piece: 'knight', to: 14, share: 20 },
    { piece: 'bishop', to: 17, share: 15 },
    { piece: 'rook', to: 19, share: 10 },
    { piece: 'queen', to: 20, share: 5 }
  ];
  var POINTS = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 };
  var KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  var RAYS = {
    bishop: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
    rook: [[1, 0], [-1, 0], [0, 1], [0, -1]],
    queen: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]
  };

  function pieceFor(n) {
    for (var i = 0; i < TABLE.length; i++) if (n <= TABLE[i].to) return TABLE[i].piece;
  }

  function roll() { return 1 + Math.floor(Math.random() * 20); }

  function inside(f, r) { return f >= 0 && f < 8 && r >= 0 && r < 8; }

  // Squares a White piece can reach from file f, rank r (0 is rank 1) on an empty board.
  // A pawn also attacks the two squares ahead and beside it ("hit").
  function moves(piece, f, r) {
    var go = [], hit = [];
    if (piece === 'pawn') {
      if (inside(f, r + 1)) go.push([f, r + 1]);
      if (r === 1) go.push([f, r + 2]);
      [-1, 1].forEach(function (d) { if (inside(f + d, r + 1)) hit.push([f + d, r + 1]); });
    } else if (piece === 'knight') {
      KNIGHT.forEach(function (d) { if (inside(f + d[0], r + d[1])) go.push([f + d[0], r + d[1]]); });
    } else {
      RAYS[piece].forEach(function (d) {
        for (var x = f + d[0], y = r + d[1]; inside(x, y); x += d[0], y += d[1]) go.push([x, y]);
      });
    }
    return { go: go, hit: hit };
  }

  var api = { TABLE: TABLE, POINTS: POINTS, pieceFor: pieceFor, roll: roll, moves: moves };
  if (typeof window === 'undefined') { module.exports = api; return; }

  var root = document.getElementById('dice-player');
  if (!root) return;
  var NS = 'http://www.w3.org/2000/svg';
  var boardEl = root.querySelector('.dice-board'), dieEl = root.querySelector('.dice-die');
  var dieNumber = dieEl.querySelector('output'), say = root.querySelector('.dice-say');
  var rollButton = root.querySelector('.dice-roll'), tallyBody = root.querySelector('.dice-tally tbody');
  var modeButtons = root.querySelectorAll('[data-mode]'), resetButton = root.querySelector('.dice-reset');
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mode = 'set', busy = false, army = {}, pawn = { f: 3, r: 3 }, shown = null;
  var counts = { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 };
  var KING = '4,0';

  function sleep(ms) { return new Promise(function (done) { setTimeout(done, calm ? 0 : ms); }); }

  function glyph(name) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 80 80');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(NS, 'use');
    use.setAttribute('href', '#piece-' + name);
    use.setAttribute('width', '80');
    use.setAttribute('height', '80');
    svg.appendChild(use);
    return svg;
  }

  function name(f, r) { return 'abcdefgh'.charAt(f) + (r + 1); }

  function drawBoard() {
    boardEl.textContent = '';
    var marks = {}, hits = {};
    if (mode === 'risk' && shown) {
      shown.go.forEach(function (s) { marks[s] = true; });
      shown.hit.forEach(function (s) { hits[s] = true; });
    }
    for (var r = 7; r >= 0; r--) {
      for (var f = 0; f < 8; f++) {
        var key = f + ',' + r;
        var sq = document.createElement(mode === 'risk' ? 'button' : 'div');
        sq.className = 'dice-sq ' + ((f + r) % 2 ? 'is-light' : 'is-dark');
        if (mode === 'risk') {
          sq.type = 'button';
          sq.setAttribute('aria-label', name(f, r) + (pawn.f === f && pawn.r === r ? ', your pawn' : ''));
          sq.setAttribute('data-f', f);
          sq.setAttribute('data-r', r);
        }
        var piece = null;
        if (mode === 'set') piece = key === KING ? 'king' : army[key];
        else if (pawn.f === f && pawn.r === r) piece = shown && shown.piece ? shown.piece : 'pawn';
        if (piece) sq.appendChild(glyph(piece));
        if (marks[key]) sq.classList.add('is-go');
        if (hits[key]) sq.classList.add('is-hit');
        boardEl.appendChild(sq);
      }
    }
  }

  function showTally() {
    tallyBody.textContent = '';
    var total = 0;
    TABLE.forEach(function (t) { total += counts[t.piece]; });
    TABLE.forEach(function (t) {
      var row = tallyBody.insertRow();
      row.insertCell().textContent = t.piece.charAt(0).toUpperCase() + t.piece.slice(1);
      row.insertCell().textContent = counts[t.piece];
      row.insertCell().textContent = total ? Math.round(counts[t.piece] / total * 100) + '%' : '-';
      row.insertCell().textContent = t.share + '%';
    });
    root.querySelector('.dice-total').textContent = total + (total === 1 ? ' roll' : ' rolls');
  }

  // The die tumbles through random numbers, then lands on the real one.
  async function tumble(final, steps) {
    dieEl.classList.add('is-rolling');
    for (var i = 0; i < steps; i++) {
      dieNumber.textContent = roll();
      await sleep(55 + i * 8);
    }
    dieNumber.textContent = final;
    dieEl.classList.remove('is-rolling');
  }

  function count(piece) { counts[piece]++; showTally(); }

  async function rollArmy() {
    var squares = [];
    for (var r = 1; r >= 0; r--) for (var f = 0; f < 8; f++) if (f + ',' + r !== KING) squares.push(f + ',' + r);
    army = {};
    drawBoard();
    var total = 0, tally = { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 };
    for (var i = 0; i < squares.length; i++) {
      var n = roll(), piece = pieceFor(n);
      await tumble(n, calm ? 0 : 4);
      army[squares[i]] = piece;
      count(piece);
      tally[piece]++;
      total += POINTS[piece];
      drawBoard();
      say.textContent = 'Roll ' + (i + 1) + ' of 15: ' + n + ', ' + piece + '.';
      await sleep(120);
    }
    var parts = TABLE.map(function (t) { return tally[t.piece] + ' ' + t.piece + (tally[t.piece] === 1 ? '' : 's'); });
    say.textContent = 'Your army: ' + parts.join(', ') + '. It is worth ' + total + ' points besides the king.';
  }

  async function rollRisk() {
    shown = null;
    drawBoard();
    var n = roll(), piece = pieceFor(n);
    await tumble(n, calm ? 0 : 12);
    shown = moves(piece, pawn.f, pawn.r);
    shown.piece = piece;
    count(piece);
    drawBoard();
    var from = name(pawn.f, pawn.r), reach = shown.go.length;
    say.textContent = 'Rolled ' + n + ': ' + piece + '. ' + (reach
      ? 'The pawn on ' + from + ' moves as a ' + piece + ' this turn: ' + reach + ' square' + (reach === 1 ? '' : 's') +
        (piece === 'pawn' ? ' ahead, and it may capture on the two diagonal squares ringed.' : ' marked.')
      : 'The pawn on ' + from + ' has no legal move as a ' + piece + '. You lose the turn.');
  }

  async function go() {
    if (busy) return;
    busy = true;
    rollButton.disabled = true;
    resetButton.disabled = true;
    try { await (mode === 'set' ? rollArmy() : rollRisk()); }
    finally { busy = false; rollButton.disabled = false; resetButton.disabled = false; }
  }

  function setMode(next) {
    if (busy || next === mode) return;
    mode = next;
    shown = null;
    Array.prototype.forEach.call(modeButtons, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    rollButton.textContent = mode === 'set' ? 'Roll the army (15 rolls)' : 'Roll the d20';
    say.textContent = mode === 'set'
      ? 'Roll once for each of your fifteen pawns. The king stays on e1.'
      : 'Click a square to put your pawn there, then roll the d20.';
    drawBoard();
  }

  Array.prototype.forEach.call(modeButtons, function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });
  boardEl.addEventListener('click', function (event) {
    var sq = event.target.closest('[data-f]');
    if (!sq || busy || mode !== 'risk') return;
    pawn = { f: Number(sq.getAttribute('data-f')), r: Number(sq.getAttribute('data-r')) };
    shown = null;
    drawBoard();
    say.textContent = 'Pawn on ' + name(pawn.f, pawn.r) + '. Roll the d20.';
    var again = boardEl.querySelector('[data-f="' + pawn.f + '"][data-r="' + pawn.r + '"]');
    if (again) again.focus();
  });
  rollButton.addEventListener('click', go);
  resetButton.addEventListener('click', function () {
    if (busy) return;
    counts = { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 };
    army = {};
    shown = null;
    dieNumber.textContent = '20';
    showTally();
    drawBoard();
  });

  window.DGDice = api;
  drawBoard();
  showTally();
})();
