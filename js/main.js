(function () {
  'use strict';
  var board = document.getElementById('board');
  var status = document.getElementById('board-status');
  var picker = document.getElementById('piece-picker');
  var guide = document.getElementById('piece-guide');
  var puzzleControls = document.getElementById('puzzle-controls');
  var puzzleStart = document.getElementById('puzzle-start');
  var puzzleRetry = document.getElementById('puzzle-retry');
  var puzzleExit = document.getElementById('puzzle-exit');
  var puzzleGoal = document.getElementById('puzzle-goal');
  if (!board || !status || !picker || !guide) return;

  var pieces = {
    knight: { name: 'Knight', guide: 'The knight moves in an L shape, two squares in one direction and one across.' },
    bishop: { name: 'Bishop', guide: 'The bishop moves any number of squares diagonally.' },
    rook: { name: 'Rook', guide: 'The rook moves any number of squares along a rank or file.' },
    queen: { name: 'Queen', guide: 'The queen moves any number of squares along a rank, file or diagonal.' },
    king: { name: 'King', guide: 'The king moves one square in any direction.' },
    pawn: { name: 'Pawn', guide: 'This white pawn moves toward rank 8. It can move one square forward, or two from rank 2. It captures diagonally and promotes on rank 8.' }
  };
  var selection = 'knight';

  var FILES = 'abcdefgh';
  var squares = Array.from({ length: 64 }, function (_, i) {
    return { r: Math.floor(i / 8), c: i % 8 };
  });
  var game = null;
  var cells = []; // cells[rank index 0..7 top to bottom][file 0..7]
  var focus = { r: 4, c: 4 };   // e4
  var position = { r: 4, c: 4 };

  function name(r, c) { return FILES[c] + (8 - r); }

  function index(r, c) { return r * 8 + c; }

  function canMove(from, r, c, blockers) {
    var dr = r - from.r;
    var dc = c - from.c;
    var rankGap = Math.abs(dr);
    var fileGap = Math.abs(dc);
    if ((rankGap === 0 && fileGap === 0) || blockers?.has(index(r, c))) return false;

    var diagonal = rankGap === fileGap;
    var straight = rankGap === 0 || fileGap === 0;
    switch (selection) {
      case 'knight': return rankGap * fileGap === 2;
      case 'king': return Math.max(rankGap, fileGap) === 1;
      case 'bishop': if (!diagonal) return false; break;
      case 'rook': if (!straight) return false; break;
      case 'queen': if (!straight && !diagonal) return false; break;
      case 'pawn': if (dc !== 0 || (dr !== -1 && !(from.r === 6 && dr === -2))) return false; break;
    }
    for (var i = 1; i < Math.max(rankGap, fileGap); i++) {
      if (blockers?.has(index(from.r + i * Math.sign(dr), from.c + i * Math.sign(dc)))) return false;
    }
    return true;
  }

  function distancesFrom(start, blockers) {
    var distances = new Map([[index(start.r, start.c), 0]]);
    var queue = [start];
    for (var i = 0; i < queue.length; i++) {
      var from = queue[i];
      var distance = distances.get(index(from.r, from.c));
      squares.forEach(function (to, key) {
        if (distances.has(key) || !canMove(from, to.r, to.c, blockers)) return;
        distances.set(key, distance + 1);
        queue.push(to);
      });
    }
    return distances;
  }

  function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function startGame() {
    var start = selection === 'pawn' ? { r: 6, c: randomItem(squares).c } : randomItem(squares);
    var startIndex = index(start.r, start.c);
    var obstacles = squares.filter(function (square, key) {
      return key !== startIndex && (selection !== 'pawn' || square.c !== start.c);
    });
    var blockers = new Map();
    var types = ['pawn', 'bishop', 'rook'];
    types.forEach(function (type) {
      var offset = Math.floor(Math.random() * obstacles.length);
      var square = obstacles.splice(offset, 1)[0];
      blockers.set(index(square.r, square.c), type);
    });

    function targets(distances) {
      return Array.from(distances).filter(function (entry) { return entry[1] >= 2 && entry[1] <= 4; });
    }

    var choices = targets(distancesFrom(start, blockers));
    if (choices.length === 0) {
      blockers.clear();
      choices = targets(distancesFrom(start, blockers));
    }

    var target = randomItem(choices);
    game = { start: start, target: target[0], best: target[1], moves: 0, blockers: blockers, solved: false };
    position = start;
    focus = position;
    puzzleGoal.textContent = 'Get the ' + selection + ' to ' +
      name(squares[game.target].r, squares[game.target].c).toUpperCase() +
      ' in as few moves as possible. The outlined square is the target.' +
      (blockers.size ? ' The other pieces stay put and cannot be captured.' : '');
    puzzleGoal.hidden = false;
    puzzleExit.hidden = false;
    puzzleStart.textContent = 'New puzzle';
    render();
  }

  function render(previous) {
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var b = cells[r][c];
        var has = r === position.r && c === position.c;
        var key = index(r, c);
        var blocker = game?.blockers.get(key);
        var goal = game?.target === key;
        var move = !game?.solved && canMove(position, r, c, game?.blockers);
        var square = name(r, c);
        b.className = 'sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark') +
          (has ? ' has-piece' : '') + (move ? ' is-move' : '') +
          (goal ? ' is-goal' : '') + (goal && game.solved ? ' is-solved' : '');
        var icon = has ? selection : blocker;
        b.innerHTML = icon
          ? '<span class="board-piece' + (blocker ? ' is-blocker' : '') +
            '" aria-hidden="true"><svg><use href="#piece-' + icon + '"/></svg></span>'
          : '';
        b.setAttribute('aria-label', square + (goal ? ', target' : '') +
          (has ? ', ' + selection : blocker ? ', blocking ' + blocker : move ? ', legal move' : ''));
        b.tabIndex = (r === focus.r && c === focus.c) ? 0 : -1;
      }
    }
    puzzleRetry.hidden = !game?.solved;
    if (game?.solved) {
      status.textContent = game.moves === game.best
        ? 'Solved in ' + game.moves + ' moves. That’s the shortest route!'
        : 'Solved in ' + game.moves + ' moves. The shortest route takes ' + game.best + '.';
    } else if (game) {
      status.textContent = game.moves + ' ' + (game.moves === 1 ? 'move' : 'moves') + ' so far.';
    } else {
      status.textContent = '';
    }

    if (previous && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var current = cells[position.r][position.c];
      var artwork = current.firstElementChild;
      artwork.style.setProperty('--piece-x', (previous.c - position.c) * 100 + '%');
      artwork.style.setProperty('--piece-y', (previous.r - position.r) * 100 + '%');
      current.classList.add('is-animating');
      artwork.addEventListener('animationend', function () {
        current.classList.remove('is-animating');
      }, { once: true });
    }
  }

  function build() {
    board.innerHTML = '';
    board.setAttribute('role', 'grid');
    board.setAttribute('aria-label', 'Chessboard, 8 by 8');
    board.setAttribute('aria-describedby', 'board-hint');
    for (var r = 0; r < 8; r++) {
      var row = document.createElement('div');
      row.setAttribute('role', 'row');
      cells[r] = [];
      for (var c = 0; c < 8; c++) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'gridcell');
        b.dataset.r = r;
        b.dataset.c = c;
        cells[r][c] = b;
        row.appendChild(b);
      }
      board.appendChild(row);
    }
  }

  function moveFocus(r, c) {
    cells[focus.r][focus.c].tabIndex = -1;
    focus = { r: Math.max(0, Math.min(7, r)), c: Math.max(0, Math.min(7, c)) };
    cells[focus.r][focus.c].tabIndex = 0;
    cells[focus.r][focus.c].focus();
  }

  board.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var r = +b.dataset.r, c = +b.dataset.c;
    if (game?.solved || !canMove(position, r, c, game?.blockers)) return;
    if (game) {
      game.moves++;
      game.solved = index(r, c) === game.target;
    }
    var previous = position;
    position = { r: r, c: c };
    focus = position;
    render(previous);
    cells[focus.r][focus.c].focus();
  });

  board.addEventListener('keydown', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var r = +b.dataset.r, c = +b.dataset.c;
    var k = e.key;
    if (k === 'ArrowUp') moveFocus(r - 1, c);
    else if (k === 'ArrowDown') moveFocus(r + 1, c);
    else if (k === 'ArrowLeft') moveFocus(r, c - 1);
    else if (k === 'ArrowRight') moveFocus(r, c + 1);
    else if (k === 'Home') moveFocus(r, 0);
    else if (k === 'End') moveFocus(r, 7);
    else return;
    e.preventDefault();
  });

  picker.addEventListener('click', function (e) {
    var button = e.target.closest('button[data-piece]');
    if (!button) return;
    selection = button.dataset.piece;
    picker.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    guide.textContent = pieces[selection].guide;
    document.getElementById('play').textContent = 'Where can a ' + selection + ' go?';
    if (game) startGame();
    else resetPractice();
  });

  function resetPractice() {
    game = null;
    puzzleGoal.hidden = true;
    puzzleExit.hidden = true;
    puzzleStart.textContent = 'Play a game!';
    position = { r: selection === 'pawn' ? 6 : 4, c: 4 };
    focus = position;
    render();
  }

  puzzleStart.addEventListener('click', startGame);
  puzzleRetry.addEventListener('click', function () {
    game.moves = 0;
    game.solved = false;
    position = game.start;
    focus = position;
    render();
    cells[focus.r][focus.c].focus();
  });
  puzzleExit.addEventListener('click', function () {
    resetPractice();
    puzzleStart.focus();
  });

  build();
  puzzleControls.hidden = false;
  picker.hidden = false;
  document.getElementById('piece-picker-label').hidden = false;
  render();
})();
