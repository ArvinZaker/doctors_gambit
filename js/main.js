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
  if (!board || !status || !picker || !guide || !window.DGBoard) return;
  var frame = board.parentElement;
  var view = window.DGBoard.create({ frame: frame, board: board, ranks: frame.querySelector('.board-ranks'), files: frame.querySelector('.board-files') });
  var letters = { knight: 'N', bishop: 'B', rook: 'R', queen: 'Q', king: 'K', pawn: 'P' };

  var pieces = {
    knight: { name: 'Knight', guide: 'The knight moves in an L shape, two squares in one direction and one across.' },
    bishop: { name: 'Bishop', guide: 'The bishop moves any number of squares diagonally.' },
    rook: { name: 'Rook', guide: 'The rook moves any number of squares along a rank or file.' },
    queen: { name: 'Queen', guide: 'The queen moves any number of squares along a rank, file or diagonal.' },
    king: { name: 'King', guide: 'The king moves one square in any direction.' },
    pawn: { name: 'Pawn', guide: 'This white pawn moves toward rank 8. It can move one square forward, or two from rank 2. It captures diagonally and promotes on rank 8.' }
  };
  var selection = 'knight';
  var piece = selection; // the piece on the board: a pawn changes when it is promoted

  var FILES = 'abcdefgh';
  var squares = Array.from({ length: 64 }, function (_, i) {
    return { r: Math.floor(i / 8), c: i % 8 };
  });
  var game = null;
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
    switch (piece) {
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
    piece = selection;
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
    puzzleGoal.textContent = 'Get the ' + selection + ' to ' +
      name(squares[game.target].r, squares[game.target].c).toUpperCase() +
      ' in as few moves as possible. The outlined square is the target.' +
      (blockers.size ? ' The other pieces stay put and cannot be captured.' : '');
    puzzleGoal.hidden = false;
    puzzleExit.hidden = false;
    puzzleStart.textContent = 'New puzzle';
    render();
  }

  function squareOf(sq) { return { r: 8 - Number(sq[1]), c: FILES.indexOf(sq[0]) }; }

  // The movement rules of this practice board, handed to the shared board in board.js.
  var rules = {
    pieces: function () {
      var out = {};
      game?.blockers.forEach(function (type, key) { out[name(squares[key].r, squares[key].c)] = letters[type]; });
      out[name(position.r, position.c)] = letters[piece];
      return out;
    },
    targets: function (sq) {
      if (sq !== name(position.r, position.c) || game?.solved) return [];
      return squares.filter(function (to) { return canMove(position, to.r, to.c, game?.blockers); })
        .map(function (to) { return name(to.r, to.c); });
    },
    canMove: function () { return true; },
    promotes: function (from, to) { return piece === 'pawn' && to[1] === '8'; },
    move: function (from, to, promotion) {
      if (promotion) piece = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }[promotion];
      position = squareOf(to);
      if (game) {
        game.moves++;
        game.solved = index(position.r, position.c) === game.target;
      }
      return null;
    },
    mark: function (sq) {
      var at = squareOf(sq), key = index(at.r, at.c);
      var blocker = game?.blockers.has(key), goal = game?.target === key;
      return {
        square: goal ? 'is-goal' + (game.solved ? ' is-solved' : '') : '',
        piece: blocker ? 'is-blocker' : '',
        label: (goal ? ', target' : '') + (blocker ? ', blocking' : '')
      };
    }
  };

  function report() {
    puzzleRetry.hidden = !game?.solved;
    if (game?.solved) {
      status.textContent = game.moves === game.best
        ? 'Solved in ' + game.moves + ' moves. That’s the shortest route!'
        : 'Solved in ' + game.moves + ' moves. The shortest route takes ' + game.best + '.';
    } else if (game) {
      status.textContent = game.moves + ' ' + (game.moves === 1 ? 'move' : 'moves') + ' so far.';
    } else {
      status.textContent = piece === selection ? '' : 'Promoted! It now moves like a ' + piece + '.';
    }
  }

  function render() {
    var here = name(position.r, position.c);
    view.set(rules, { selected: here, keepSelected: true, onMoved: report });
    report();
  }

  picker.addEventListener('click', function (e) {
    var button = e.target.closest('button[data-piece]');
    if (!button) return;
    selection = button.dataset.piece;
    picker.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    guide.textContent = pieces[selection].guide;
    (document.querySelector('#play a') || document.getElementById('play')).textContent = 'Where can a ' + selection + ' go?';
    if (game) startGame();
    else resetPractice();
  });

  function resetPractice() {
    game = null;
    piece = selection;
    puzzleGoal.hidden = true;
    puzzleExit.hidden = true;
    puzzleStart.textContent = 'Play a game!';
    position = { r: selection === 'pawn' ? 6 : 4, c: 4 };
    render();
  }

  puzzleStart.addEventListener('click', startGame);
  puzzleRetry.addEventListener('click', function () {
    piece = selection;
    game.moves = 0;
    game.solved = false;
    position = game.start;
    render();
    view.focus(name(position.r, position.c));
  });
  puzzleExit.addEventListener('click', function () {
    resetPractice();
    puzzleStart.focus();
  });

  board.setAttribute('aria-describedby', 'board-hint');
  puzzleControls.hidden = false;
  picker.hidden = false;
  document.getElementById('piece-picker-label').hidden = false;
  render();
})();
