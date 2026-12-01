(function () {
  'use strict';
  var board = document.getElementById('board');
  var status = document.getElementById('board-status');
  if (!board || !status) return;

  var FILES = 'abcdefgh';
  var JUMPS = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  var cells = []; // cells[rank index 0..7 top to bottom][file 0..7]
  var focus = { r: 4, c: 4 };   // e4
  var knight = { r: 4, c: 4 };

  function name(r, c) { return FILES[c] + (8 - r); }

  function movesFrom(r, c) {
    var out = [];
    JUMPS.forEach(function (j) {
      var rr = r + j[0], cc = c + j[1];
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) out.push([rr, cc]);
    });
    out.sort(function (a, b) { return name(a[0], a[1]) < name(b[0], b[1]) ? -1 : 1; });
    return out;
  }

  function list(names) {
    if (names.length === 1) return names[0];
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  function render(announce) {
    var moves = movesFrom(knight.r, knight.c);
    var isMove = {};
    moves.forEach(function (m) { isMove[m[0] + ',' + m[1]] = true; });
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var b = cells[r][c];
        var has = r === knight.r && c === knight.c;
        var mv = !!isMove[r + ',' + c];
        b.className = 'sq ' + ((c + (8 - r)) % 2 === 1 ? 'light' : 'dark') + (has ? ' has-knight' : '') + (mv ? ' is-move' : '');
        b.innerHTML = has ? '<span class="knight" aria-hidden="true">♞</span>' : '';
        b.setAttribute('aria-label', name(r, c) + (has ? ', knight' : mv ? ', knight can move here' : ''));
        b.tabIndex = (r === focus.r && c === focus.c) ? 0 : -1;
      }
    }
    if (announce) {
      status.textContent = 'Knight on ' + name(knight.r, knight.c) + ' can move to ' +
        list(moves.map(function (m) { return name(m[0], m[1]); })) + '.';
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
    focus = { r: Math.max(0, Math.min(7, r)), c: Math.max(0, Math.min(7, c)) };
    render(false);
    cells[focus.r][focus.c].focus();
  }

  board.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    knight = { r: +b.dataset.r, c: +b.dataset.c };
    focus = { r: knight.r, c: knight.c };
    render(true);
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

  build();
  render(true);
})();
