(function () {
  'use strict';
  var section = document.getElementById('drop');
  if (!section || !window.DGBoard) return;

  var FILES = 'abcdefgh';
  var NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
  var STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  var DIAGONAL = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  var ALL = STRAIGHT.concat(DIAGONAL);
  var STEPS = {
    k: ALL, q: ALL, r: STRAIGHT, b: DIAGONAL,
    n: [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]],
    p: [[1, -1], [-1, -1]]
  };
  var START = '8/8/8/8/8/8/PPPPPPPP/RNBQKBNR';
  var BEST_KEY = 'dg-drop-best';

  function captures(position, kind, from) {
    var hits = [], file = FILES.indexOf(from[0]), rank = Number(from[1]);
    var reach = 'qrb'.indexOf(kind) >= 0 ? 7 : 1;
    STEPS[kind].forEach(function (step) {
      for (var distance = 1; distance <= reach; distance++) {
        var x = file + step[0] * distance, y = rank + step[1] * distance;
        if (x < 0 || x > 7 || y < 1 || y > 8) break;
        var sq = FILES[x] + y, piece = position[sq];
        if (!piece) continue;
        if (piece === piece.toUpperCase()) hits.push(sq);
        break;
      }
    });
    return hits;
  }

  function bestDrop(position, kind, count) {
    var best = null;
    for (var rank = 1; rank <= 8; rank++) {
      for (var file = 0; file < 8; file++) {
        var sq = FILES[file] + rank;
        if (position[sq]) continue;
        var hits = captures(position, kind, sq).length;
        if (hits > count) { best = { square: sq, count: hits }; count = hits; }
      }
    }
    return best;
  }

  function shuffle(bag) {
    for (var i = bag.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), piece = bag[i];
      bag[i] = bag[j];
      bag[j] = piece;
    }
    return bag;
  }

  function newBag() {
    var kinds = shuffle(Object.keys(NAMES));
    return shuffle(kinds.concat(kinds.slice(0, 2)));
  }

  function add(parent, tag, className, text) {
    var el = parent.appendChild(document.createElement(tag));
    el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function sound(name) { if (window.DGSound) window.DGSound.play(name); }

  function readBest() {
    try {
      var best = Number(window.localStorage.getItem(BEST_KEY));
      if (best >= 0 && best <= 16 && best % 1 === 0) return best;
    } catch (error) { /* Storage may be unavailable. */ }
    return 0;
  }

  var quiz = add(section, 'div', 'quiz');
  var hand = add(quiz, 'div', 'drop-hand');
  var art = add(hand, 'span', 'drop-art');
  var turn = add(hand, 'span', 'drop-turn');
  var scoreText = add(quiz, 'p', 'drop-score');
  var frame = add(quiz, 'div', 'board-frame');
  var parts = { frame: frame, ranks: add(frame, 'div', 'board-ranks'), board: add(frame, 'div', 'board'), files: add(frame, 'div', 'board-files') };
  parts.ranks.setAttribute('aria-hidden', 'true');
  parts.files.setAttribute('aria-hidden', 'true');
  var view = window.DGBoard.create(parts);
  var status = add(quiz, 'p', 'status quiz-status');
  status.setAttribute('role', 'status');
  var actions = add(quiz, 'div', 'quiz-actions');
  var show = add(actions, 'button', 'puzzle-exit', 'Show best square');
  var restart = add(actions, 'button', 'button', 'New game');
  show.type = restart.type = 'button';

  var white, before, bag, score, best = readBest(), better, busy, over, reviewing, cursor;

  function draw(position, mark) {
    var active = document.activeElement;
    var restoreFocus = parts.board.contains(active);
    if (restoreFocus) cursor = active.getAttribute('data-sq') || cursor;
    view.set({
      pieces: function () { return position; },
      targets: function () { return []; },
      canMove: function () { return false; },
      move: function () {},
      mark: function (sq) { if (sq === mark) return { square: 'is-picked', label: ', best square' }; }
    }, { onSquare: drop, cursor: cursor });
    view.lock(busy || over || reviewing);
    if (restoreFocus) view.focus(cursor);
  }

  function update() {
    var kind = bag[0], name = NAMES[kind];
    hand.hidden = over;
    if (!over) {
      art.innerHTML = '<span class="board-piece is-black"><svg aria-hidden="true"><use href="#piece-' +
        name + '"></use></svg></span>';
      turn.textContent = 'Black ' + name + ' · ' + bag.length + (bag.length === 1 ? ' piece left' : ' pieces left');
    }
    scoreText.textContent = 'Score ' + score + '/16 · Best ' + best + '/16';
  }

  function drop(sq) {
    if (busy || over || reviewing || white[sq]) return;
    busy = true;
    cursor = sq;
    show.hidden = true;
    restart.disabled = true;
    status.textContent = '';
    before = Object.assign({}, white);
    var kind = bag.shift(), hits = captures(before, kind, sq);
    better = bestDrop(before, kind, hits.length);
    var placed = Object.assign({}, before);
    placed[sq] = kind;
    draw(placed);
    sound('move');

    setTimeout(function () {
      hits.forEach(function (to) { view.strike(sq, to); });
      sound(hits.length ? 'capture' : 'wrong');
      setTimeout(function () {
        hits.forEach(function (to) { delete white[to]; delete placed[to]; });
        if (hits.length) {
          draw(placed);
          setTimeout(finish, 180);
        } else finish();
      }, hits.length ? 850 : 300);
    }, 120);

    function finish() {
      score += hits.length;
      over = !bag.length || score === 16;
      if (over && score > best) {
        best = score;
        try { window.localStorage.setItem(BEST_KEY, String(best)); }
        catch (error) { /* Keep the best for this page visit. */ }
      }
      busy = false;
      draw(white);
      update();
      status.textContent = 'Took ' + hits.length + (hits.length === 1 ? ' piece.' : ' pieces.') +
        (better ? ' The best square would have taken ' + better.count + '.' : '') +
        (over ? ' Game over. Score ' + score + ' out of 16.' : '');
      show.hidden = !better;
      restart.disabled = false;
      if (over) sound('done');
    }
  }

  show.addEventListener('click', function () {
    if (busy || !better) return;
    reviewing = !reviewing;
    draw(reviewing ? before : white, reviewing ? better.square : null);
    show.textContent = reviewing ? 'Back to game' : 'Show best square';
    if (reviewing) status.textContent += ' Best square: ' + better.square.toUpperCase() + '.';
    else status.textContent = status.textContent.replace(/ Best square: [A-H][1-8]\.$/, '');
  });

  function start() {
    if (busy) return;
    white = window.DGBoard.parse(START);
    bag = newBag();
    score = 0;
    over = reviewing = false;
    before = better = null;
    cursor = 'e2';
    show.hidden = true;
    show.textContent = 'Show best square';
    status.textContent = '';
    draw(white);
    update();
  }

  restart.addEventListener('click', start);
  start();
})();
