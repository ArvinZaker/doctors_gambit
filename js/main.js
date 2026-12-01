(function () {
  'use strict';
  var board = document.getElementById('board');
  var status = document.getElementById('board-status');
  var picker = document.getElementById('piece-picker');
  var guide = document.getElementById('piece-guide');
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
  var cells = []; // cells[rank index 0..7 top to bottom][file 0..7]
  var focus = { r: 4, c: 4 };   // e4
  var position = { r: 4, c: 4 };

  function name(r, c) { return FILES[c] + (8 - r); }

  function canMove(r, c) {
    var dr = r - position.r;
    var dc = c - position.c;
    var rankGap = Math.abs(dr);
    var fileGap = Math.abs(dc);
    if (rankGap === 0 && fileGap === 0) return false;

    switch (selection) {
      case 'knight': return rankGap * fileGap === 2;
      case 'bishop': return rankGap === fileGap;
      case 'rook': return rankGap === 0 || fileGap === 0;
      case 'queen': return rankGap === fileGap || rankGap === 0 || fileGap === 0;
      case 'king': return Math.max(rankGap, fileGap) === 1;
      case 'pawn': return dc === 0 && (dr === -1 || (position.r === 6 && dr === -2));
    }
  }

  function list(names) {
    if (names.length === 1) return names[0];
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  function render(previous) {
    var piece = pieces[selection];
    var destinations = [];
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var b = cells[r][c];
        var has = r === position.r && c === position.c;
        var move = canMove(r, c);
        var square = name(r, c);
        if (move) destinations.push(square);
        b.className = 'sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark') +
          (has ? ' has-piece' : '') + (move ? ' is-move' : '');
        b.innerHTML = has
          ? '<span class="board-piece" aria-hidden="true"><svg><use href="#piece-' + selection + '"/></svg></span>'
          : '';
        b.setAttribute('aria-label', square + (has ? ', ' + selection : move ? ', ' + selection + ' can move here' : ''));
        b.tabIndex = (r === focus.r && c === focus.c) ? 0 : -1;
      }
    }
    var origin = piece.name + ' on ' + name(position.r, position.c);
    status.textContent = destinations.length
      ? origin + ' can move to ' + list(destinations.sort()) + '.'
      : origin + ' has no moves.';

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
    if (!canMove(r, c)) return;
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
    position = { r: selection === 'pawn' ? 6 : 4, c: 4 };
    focus = position;
    render(position);
  });

  build();
  picker.hidden = false;
  render();
})();
