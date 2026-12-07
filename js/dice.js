// Dice chess sample player: a full chess set, a 3D d20 that tumbles, and both ways to play.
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
  var DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  var STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  var RAYS = { bishop: DIAG, rook: STRAIGHT, queen: DIAG.concat(STRAIGHT) };

  function pieceFor(n) {
    for (var i = 0; i < TABLE.length; i++) if (n <= TABLE[i].to) return TABLE[i].piece;
  }

  function roll() { return 1 + Math.floor(Math.random() * 20); }

  function inside(f, r) { return f >= 0 && f < 8 && r >= 0 && r < 8; }

  // Squares a piece of `color` standing on file f, rank r (0 is rank 1) can reach.
  // `at(f, r)` returns the piece standing there ({piece, color}) or nothing.
  // go: empty squares. hit: squares holding an enemy piece it can take.
  function moves(piece, f, r, color, at) {
    var go = [], hit = [];
    function look(x, y) {
      var there = at(x, y);
      if (!there) { go.push([x, y]); return true; }
      if (there.color !== color) hit.push([x, y]);
      return false;
    }
    if (piece === 'pawn') {
      var d = color === 'white' ? 1 : -1, home = color === 'white' ? 1 : 6;
      if (inside(f, r + d) && !at(f, r + d)) {
        go.push([f, r + d]);
        if (r === home && !at(f, r + 2 * d)) go.push([f, r + 2 * d]);
      }
      [-1, 1].forEach(function (s) {
        var there = inside(f + s, r + d) && at(f + s, r + d);
        if (there && there.color !== color) hit.push([f + s, r + d]);
      });
    } else if (piece === 'knight' || piece === 'king') {
      (piece === 'knight' ? KNIGHT : DIAG.concat(STRAIGHT)).forEach(function (s) {
        if (inside(f + s[0], r + s[1])) look(f + s[0], r + s[1]);
      });
    } else {
      RAYS[piece].forEach(function (s) {
        for (var x = f + s[0], y = r + s[1]; inside(x, y); x += s[0], y += s[1]) if (!look(x, y)) break;
      });
    }
    return { go: go, hit: hit };
  }

  // ---- The d20: an icosahedron with exact geometry. ----
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { return mul(a, 1 / Math.sqrt(dot(a, a))); }

  var T = (1 + Math.sqrt(5)) / 2;
  var VERTS = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T],
    [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map(unit);
  var TRIS = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2],
    [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11],
    [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  var INRADIUS = 0.7947, EDGE = 1.0515;

  // For every face: its centre c, and the frame X (along the base), Y (down the face), Z (out of the face).
  function frames() {
    return TRIS.map(function (t) {
      var p = t.map(function (i) { return VERTS[i]; });
      var c = mul(add(add(p[0], p[1]), p[2]), 1 / 3);
      var u = unit(sub(p[1], p[0])), v = unit(sub(p[2], mul(add(p[0], p[1]), 0.5)));
      var X = u, Y = mul(v, -1), Z = cross(X, Y);
      if (dot(Z, c) < 0) { X = mul(u, -1); Z = cross(X, Y); }
      return { c: c, X: X, Y: Y, Z: Z };
    });
  }
  var FRAMES = frames();

  // Opposite faces add up to 21, as on a real d20.
  function numbering() {
    var out = [], order = [1, 8, 3, 6, 5, 10, 7, 2, 9, 4], next = 0;
    for (var i = 0; i < 20; i++) {
      if (out[i]) continue;
      var j = -1;
      for (var k = 0; k < 20; k++) if (dot(FRAMES[i].c, FRAMES[k].c) < -0.99 * INRADIUS * INRADIUS) j = k;
      out[i] = order[next]; out[j] = 21 - order[next]; next++;
    }
    return out;
  }
  var NUMBERS = numbering();

  function faceOf(n) { return NUMBERS.indexOf(n); }

  // Rotation (rows X, Y, Z) that turns face i toward the viewer with its point up.
  function faceUp(i) {
    var f = FRAMES[i];
    return [f.X.slice(), f.Y.slice(), f.Z.slice()];
  }

  function qFromMat(m) {
    var t = m[0][0] + m[1][1] + m[2][2], s, w, x, y, z;
    if (t > 0) {
      s = Math.sqrt(t + 1) * 2; w = s / 4; x = (m[2][1] - m[1][2]) / s; y = (m[0][2] - m[2][0]) / s; z = (m[1][0] - m[0][1]) / s;
    } else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
      s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; w = (m[2][1] - m[1][2]) / s; x = s / 4; y = (m[0][1] + m[1][0]) / s; z = (m[0][2] + m[2][0]) / s;
    } else if (m[1][1] > m[2][2]) {
      s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; w = (m[0][2] - m[2][0]) / s; x = (m[0][1] + m[1][0]) / s; y = s / 4; z = (m[1][2] + m[2][1]) / s;
    } else {
      s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; w = (m[1][0] - m[0][1]) / s; x = (m[0][2] + m[2][0]) / s; y = (m[1][2] + m[2][1]) / s; z = s / 4;
    }
    return [w, x, y, z];
  }
  function qToMat(q) {
    var w = q[0], x = q[1], y = q[2], z = q[3];
    return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
      [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
      [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
  }
  function qMul(a, b) {
    return [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
      a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  }
  function qSlerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) { b = b.map(function (v) { return -v; }); d = -d; }
    var ka, kb;
    if (d > 0.9995) { ka = 1 - t; kb = t; } else {
      var th = Math.acos(d), s = Math.sin(th);
      ka = Math.sin((1 - t) * th) / s; kb = Math.sin(t * th) / s;
    }
    var q = [0, 1, 2, 3].map(function (i) { return a[i] * ka + b[i] * kb; });
    var n = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    return q.map(function (v) { return v / n; });
  }
  function qAxis(axis, angle) {
    var s = Math.sin(angle / 2);
    return [Math.cos(angle / 2), axis[0] * s, axis[1] * s, axis[2] * s];
  }
  function cssMatrix(m) {
    return 'matrix3d(' + [m[0][0], m[1][0], m[2][0], 0, m[0][1], m[1][1], m[2][1], 0, m[0][2], m[1][2], m[2][2], 0, 0, 0, 0, 1]
      .map(function (v) { return v.toFixed(5); }).join(',') + ')';
  }

  var api = { TABLE: TABLE, POINTS: POINTS, pieceFor: pieceFor, roll: roll, moves: moves, NUMBERS: NUMBERS,
    FRAMES: FRAMES, faceOf: faceOf, faceUp: faceUp, qFromMat: qFromMat, qToMat: qToMat, qMul: qMul, qSlerp: qSlerp, qAxis: qAxis,
    EDGE: EDGE, INRADIUS: INRADIUS };
  if (typeof window === 'undefined') { module.exports = api; return; }

  var root = document.getElementById('dice-player');
  if (!root) return;
  var NS = 'http://www.w3.org/2000/svg';
  var boardEl = root.querySelector('.dice-board'), dieEl = root.querySelector('.dice-d20');
  var shadowEl = root.querySelector('.dice-shadow'), say = root.querySelector('.dice-say');
  var resultUse = root.querySelector('.dice-result use'), resultNumber = root.querySelector('.dice-result output');
  var turnEl = root.querySelector('.dice-turn'), turnUse = turnEl.querySelector('use');
  var rollButton = root.querySelector('.dice-roll'), allButton = root.querySelector('.dice-all');
  var resetButton = root.querySelector('.dice-reset'), tallyBody = root.querySelector('.dice-tally tbody');
  var modeButtons = root.querySelectorAll('[data-mode]');
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var RADIUS = 70;
  var mode = 'set', busy = false, orientation = qFromMat(faceUp(faceOf(20)));
  var counts, board, order, next, turn, selected, rolled, shown, over;

  function key(f, r) { return f + ',' + r; }
  function name(f, r) { return 'abcdefgh'.charAt(f) + (r + 1); }
  function cap(word) { return word.charAt(0).toUpperCase() + word.slice(1); }
  function at(f, r) { return board[key(f, r)]; }

  function icon(piece) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 80 80');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(NS, 'use');
    use.setAttribute('href', '#piece-' + piece);
    use.setAttribute('width', '80');
    use.setAttribute('height', '80');
    svg.appendChild(use);
    return svg;
  }

  // ---- Build the die: twenty triangles, each with its piece icon and number. ----
  function buildDie() {
    var edge = EDGE * RADIUS, height = edge * Math.sqrt(3) / 2;
    dieEl.textContent = '';
    FRAMES.forEach(function (f, i) {
      var n = NUMBERS[i], piece = pieceFor(n);
      var face = document.createElement('div');
      face.className = 'dice-face is-' + piece;
      face.style.width = edge.toFixed(2) + 'px';
      face.style.height = height.toFixed(2) + 'px';
      face.style.left = (-edge / 2).toFixed(2) + 'px';
      face.style.top = (-height * 2 / 3).toFixed(2) + 'px';
      face.style.transformOrigin = '50% 66.667%';
      var c = mul(f.c, RADIUS);
      face.style.transform = 'matrix3d(' + [f.X[0], f.X[1], f.X[2], 0, f.Y[0], f.Y[1], f.Y[2], 0, f.Z[0], f.Z[1], f.Z[2], 0, c[0], c[1], c[2], 1]
        .map(function (v) { return v.toFixed(5); }).join(',') + ')';
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 100 86.6');
      var tri = document.createElementNS(NS, 'polygon');
      tri.setAttribute('points', '50,2 98,85 2,85');
      svg.appendChild(tri);
      var use = document.createElementNS(NS, 'use');
      use.setAttribute('href', '#piece-' + piece);
      use.setAttribute('x', '29'); use.setAttribute('y', '27');
      use.setAttribute('width', '42'); use.setAttribute('height', '42');
      svg.appendChild(use);
      var text = document.createElementNS(NS, 'text');
      text.setAttribute('x', '50'); text.setAttribute('y', '80');
      text.setAttribute('text-anchor', 'middle');
      text.textContent = String(n);
      svg.appendChild(text);
      face.appendChild(svg);
      dieEl.appendChild(face);
    });
    place(orientation, 0);
  }

  function place(q, lift) {
    dieEl.style.transform = 'translateY(' + (-lift).toFixed(1) + 'px) rotateX(-14deg) rotateY(16deg) ' + cssMatrix(qToMat(q));
    shadowEl.style.transform = 'scale(' + (1 - Math.min(0.4, lift / 160)).toFixed(3) + ')';
    shadowEl.style.opacity = String(1 - Math.min(0.6, lift / 140));
  }

  // The die hops, spins about a random axis and settles with face `n` toward you.
  function tumble(n, ms) {
    var target = qFromMat(faceUp(faceOf(n))), start = orientation;
    resultNumber.textContent = '';
    if (calm || ms === 0) { orientation = target; place(target, 0); return Promise.resolve(); }
    var axis = unit([Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5 + 0.2]);
    var turns = (2.5 + Math.random() * 1.5) * 2 * Math.PI, began = null;
    return new Promise(function (done) {
      function frame(now) {
        if (began === null) began = now;
        var t = Math.min(1, (now - began) / ms), e = 1 - Math.pow(1 - t, 3);
        var q = qMul(qAxis(axis, turns * (1 - e)), qSlerp(start, target, e));
        var lift = Math.abs(Math.sin(t * Math.PI * 2.2)) * 46 * (1 - t);
        place(q, lift);
        if (t < 1) requestAnimationFrame(frame);
        else { orientation = target; place(target, 0); done(); }
      }
      requestAnimationFrame(frame);
    });
  }

  function showResult(n, piece) {
    resultUse.setAttribute('href', '#piece-' + piece);
    resultNumber.textContent = String(n);
  }

  // ---- Game state ----
  function newGame() {
    board = {}; order = []; next = 0; turn = 'white'; selected = null; rolled = null; shown = null; over = null;
    [['white', 0, 1], ['black', 7, 6]].forEach(function (side) {
      var home = side[1], pawns = side[2];
      for (var f = 0; f < 8; f++) {
        board[key(f, pawns)] = { piece: 'pawn', color: side[0] };
        if (f === 4) board[key(f, home)] = { piece: 'king', color: side[0] };
        else board[key(f, home)] = { piece: 'pawn', color: side[0] };
      }
    });
    ['white', 'black'].forEach(function (color) {
      var ranks = color === 'white' ? [1, 0] : [6, 7];
      ranks.forEach(function (r) {
        for (var f = 0; f < 8; f++) if (board[key(f, r)].piece === 'pawn') order.push(key(f, r));
      });
    });
  }

  function playing() { return !over && (mode === 'risk' || next >= order.length); }

  function drawBoard() {
    var focus = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-key');
    boardEl.textContent = '';
    var go = {}, hit = {};
    if (shown) {
      shown.go.forEach(function (s) { go[key(s[0], s[1])] = true; });
      shown.hit.forEach(function (s) { hit[key(s[0], s[1])] = true; });
    }
    var live = playing();
    for (var r = 7; r >= 0; r--) {
      for (var f = 0; f < 8; f++) {
        var k = key(f, r), there = board[k];
        var own = live && there && there.color === turn;
        var target = live && (go[k] || hit[k]);
        var sq = document.createElement(own || target ? 'button' : 'div');
        sq.className = 'dice-sq ' + ((f + r) % 2 ? 'is-light' : 'is-dark');
        if (own || target) {
          sq.type = 'button';
          sq.setAttribute('data-key', k);
          sq.setAttribute('aria-label', name(f, r) + (there ? ', ' + there.color + ' ' + there.piece : ', empty') + (target ? ', move here' : ''));
        }
        if (there) {
          var art = icon(there.piece);
          art.setAttribute('class', 'is-' + there.color);
          sq.appendChild(art);
        }
        if (selected === k) sq.classList.add('is-selected');
        if (mode === 'set' && next < order.length && order[next] === k) sq.classList.add('is-next');
        if (go[k]) sq.classList.add('is-go');
        if (hit[k]) sq.classList.add('is-hit');
        boardEl.appendChild(sq);
      }
    }
    if (focus) {
      var again = boardEl.querySelector('[data-key="' + focus + '"]');
      if (again) again.focus();
    }
    var setup = mode === 'set' && next < order.length;
    var side = setup ? board[order[next]].color : turn;
    turnEl.setAttribute('class', 'dice-turn is-' + side);
    turnEl.setAttribute('aria-label', cap(side) + (setup ? ' pawns are being rolled' : ' to move'));
    turnEl.querySelector('title').textContent = cap(side) + (setup ? ' pawns are being rolled' : ' to move');
    rollButton.disabled = busy || !!over || (setup ? false : !(mode === 'risk' && selected && board[selected].piece === 'pawn' && !rolled));
    allButton.disabled = busy || !setup;
    resetButton.disabled = busy;
  }

  function showTally() {
    tallyBody.textContent = '';
    var total = 0;
    TABLE.forEach(function (t) { total += counts[t.piece]; });
    TABLE.forEach(function (t) {
      var row = tallyBody.insertRow(), head = row.insertCell();
      head.appendChild(icon(t.piece));
      head.setAttribute('title', cap(t.piece));
      var label = document.createElement('span');
      label.className = 'dice-hidden';
      label.textContent = cap(t.piece);
      head.appendChild(label);
      row.insertCell().textContent = counts[t.piece];
      row.insertCell().textContent = total ? Math.round(counts[t.piece] / total * 100) + '%' : '-';
      row.insertCell().textContent = t.share + '%';
    });
    root.querySelector('.dice-total').textContent = total + (total === 1 ? ' roll' : ' rolls');
  }

  function count(piece) { counts[piece]++; showTally(); }

  // Roll the die once and show it.
  async function throwDie(ms) {
    var n = roll(), piece = pieceFor(n);
    await tumble(n, ms);
    showResult(n, piece);
    count(piece);
    return { n: n, piece: piece };
  }

  async function setNext(ms) {
    var k = order[next], spot = k.split(','), side = cap(board[k].color);
    var got = await throwDie(ms);
    board[k].piece = got.piece;
    next++;
    drawBoard();
    say.textContent = next < order.length
      ? side + ' ' + name(+spot[0], +spot[1]) + ': ' + got.piece + '. ' + (order.length - next) + ' pawns left to roll.'
      : 'All thirty pawns are set. White moves first. Click a piece to see where it can go.';
  }

  async function rollAll() {
    while (next < order.length) await setNext(300);
  }

  async function rollRisk() {
    var spot = selected.split(',').map(Number);
    var got = await throwDie(1700);
    rolled = got.piece;
    shown = moves(got.piece, spot[0], spot[1], turn, at);
    var reach = shown.go.length + shown.hit.length;
    if (reach) {
      say.textContent = cap(turn) + ' rolled ' + got.n + ': ' + got.piece + '. Pick a marked square.';
      drawBoard();
    } else {
      say.textContent = cap(turn) + ' rolled ' + got.n + ': ' + got.piece + '. It has no move, so the turn is lost.';
      endTurn();
    }
  }

  function endTurn() {
    turn = turn === 'white' ? 'black' : 'white';
    selected = null; rolled = null; shown = null;
    drawBoard();
  }

  function pick(k) {
    var there = board[k], spot = k.split(',').map(Number);
    selected = k; rolled = null; shown = null;
    if (there.piece === 'king' || mode === 'set') {
      shown = moves(there.piece, spot[0], spot[1], turn, at);
      say.textContent = shown.go.length + shown.hit.length
        ? cap(there.color) + ' ' + there.piece + ' on ' + name(spot[0], spot[1]) + '. Pick a marked square.'
        : 'That piece cannot move now. Pick another.';
    } else {
      say.textContent = 'Pawn on ' + name(spot[0], spot[1]) + '. Roll the d20 to see how it moves.';
    }
    drawBoard();
  }

  function move(k) {
    var from = selected, taken = board[k];
    board[k] = board[from];
    delete board[from];
    if (taken && taken.piece === 'king') {
      over = turn;
      selected = null; rolled = null; shown = null;
      say.textContent = 'King taken. ' + cap(turn) + ' wins. Press reset to play again.';
      drawBoard();
      return;
    }
    say.textContent = (taken ? cap(turn) + ' takes the ' + taken.piece + ' on ' + name.apply(null, k.split(',').map(Number)) + '.' : cap(turn) + ' moves.');
    endTurn();
  }

  async function go(action) {
    if (busy) return;
    busy = true;
    drawBoard();
    try { await action(); }
    finally { busy = false; drawBoard(); }
  }

  function setMode(nextMode) {
    if (busy || nextMode === mode) return;
    mode = nextMode;
    Array.prototype.forEach.call(modeButtons, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    reset();
  }

  function reset() {
    counts = { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 };
    newGame();
    say.textContent = mode === 'set'
      ? 'Both sides have a king and fifteen pawns. Roll the d20 for each pawn, one at a time or all at once.'
      : 'Every pawn stays a pawn. White moves first: click a pawn, then roll. The king moves without a roll.';
    resultNumber.textContent = '20';
    resultUse.setAttribute('href', '#piece-queen');
    orientation = qFromMat(faceUp(faceOf(20)));
    place(orientation, 0);
    showTally();
    drawBoard();
  }

  Array.prototype.forEach.call(modeButtons, function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });
  boardEl.addEventListener('click', function (event) {
    var sq = event.target.closest('[data-key]');
    if (!sq || busy || !playing()) return;
    var k = sq.getAttribute('data-key');
    if (shown && (shown.go.concat(shown.hit)).some(function (s) { return key(s[0], s[1]) === k; })) move(k);
    else if (!rolled && board[k] && board[k].color === turn) pick(k);
  });
  rollButton.addEventListener('click', function () {
    if (mode === 'set') go(function () { return setNext(1500); });
    else go(rollRisk);
  });
  allButton.addEventListener('click', function () { go(rollAll); });
  resetButton.addEventListener('click', function () { if (!busy) reset(); });

  window.DGDice = api;
  buildDie();
  reset();
})();
