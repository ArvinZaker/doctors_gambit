// The one board engine on this site: drawing, selecting, legal-move marks, sliding pieces, move arrows,
// captures, check and checkmate, and keyboard control. A page only supplies the rules of the position.
(function () {
  'use strict';
  var NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
  var FILES = 'abcdefgh';
  var SVG = 'http://www.w3.org/2000/svg';

  function parse(fen) {
    var pieces = {};
    fen.split(' ')[0].split('/').forEach(function (row, r) {
      var file = 0;
      row.split('').forEach(function (ch) {
        if (/\d/.test(ch)) { file += Number(ch); return; }
        pieces[FILES[file] + (8 - r)] = ch;
        file++;
      });
    });
    return pieces;
  }

  // Check or checkmate against the side to move, as { kind, king, from }, or null.
  function threat(chess) {
    if (!chess.inCheck()) return null;
    var side = chess.turn(), king = null;
    chess.board().forEach(function (row) {
      row.forEach(function (p) { if (p && p.type === 'k' && p.color === side) king = p.square; });
    });
    return { kind: chess.isCheckmate() ? 'mate' : 'check', king: king, from: chess.attackers(king, side === 'w' ? 'b' : 'w') };
  }

  function colour(ch) { return ch === ch.toUpperCase() ? 'w' : 'b'; }

  function load(fen) { return new window.DGChess.Chess(fen, { skipValidation: true }); }

  // Rules of real chess for one position, from chess.js.
  function chess(start) {
    var fen = start;
    function turn() { return fen.split(' ')[1]; }
    // The position with the given colour to move, so either side's moves can be listed.
    function as(side) {
      var fields = fen.split(' ');
      if (fields[1] !== side) { fields[1] = side; fields[3] = '-'; }
      return load(fields.join(' '));
    }
    return {
      turn: turn,
      pieces: function () { return parse(fen); },
      canMove: function (from) { return colour(parse(fen)[from]) === turn(); },
      targets: function (sq) {
        var ch = parse(fen)[sq];
        if (!ch) return [];
        var to = as(colour(ch)).moves({ square: sq, verbose: true })
          .filter(function (m) { return m.captured !== 'k'; })
          .map(function (m) { return m.to; });
        return Array.from(new Set(to));
      },
      promotes: function (from, to) { return parse(fen)[from].toLowerCase() === 'p' && (to[1] === '8' || to[1] === '1'); },
      // Returns the square of a captured piece, or null.
      move: function (from, to, promotion) {
        var game = as(turn()), m = game.move({ from: from, to: to, promotion: promotion || 'q' });
        fen = game.fen();
        if (!m.captured) return null;
        return m.flags.indexOf('e') >= 0 ? to[0] + from[1] : to;
      },
      threat: function () { return threat(as(turn())); },
      mates: function (from, to, promotion) {
        var game = as(turn());
        game.move({ from: from, to: to, promotion: promotion || 'q' });
        return game.isCheckmate();
      }
    };
  }

  function svg(tag, attrs) {
    var el = document.createElementNS(SVG, tag);
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }

  function span(className, text) {
    var el = document.createElement('span');
    el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function create(parts) {
    var frame = parts.frame, board = parts.board, ranks = parts.ranks, files = parts.files;
    var overlay = document.createElement('div');
    overlay.className = 'board-fx';
    overlay.setAttribute('aria-hidden', 'true');
    frame.appendChild(overlay);
    var chooser = document.createElement('div');
    chooser.className = 'board-promote';
    chooser.hidden = true;
    chooser.setAttribute('role', 'group');
    chooser.setAttribute('aria-label', 'Promote the pawn to');
    frame.appendChild(chooser);
    var cells = {}, cursor = 'e2', timer;
    var rules, options = {}, flipped = false, last = [], selected = null, locked = false;

    function squareName(row, col) {
      return FILES[flipped ? 7 - col : col] + (flipped ? row + 1 : 8 - row);
    }

    // Column and row on screen, 0 to 7.
    function place(sq) {
      var col = FILES.indexOf(sq[0]), row = 8 - Number(sq[1]);
      return flipped ? { x: 7 - col, y: 7 - row } : { x: col, y: row };
    }

    function centre(sq) {
      var p = place(sq);
      return { x: p.x * 100 + 50, y: p.y * 100 + 50 };
    }

    function piece(ch) {
      var holder = span('board-piece ' + (ch === ch.toUpperCase() ? 'is-white' : 'is-black'));
      holder.innerHTML = '<svg aria-hidden="true"><use href="#piece-' + NAMES[ch.toLowerCase()] + '"></use></svg>';
      return holder;
    }

    function slide(from, to) {
      var cell = cells[to], art = cell && cell.querySelector('.board-piece');
      if (!art) return;
      var a = place(from), b = place(to);
      art.style.setProperty('--piece-x', (a.x - b.x) * 100 + '%');
      art.style.setProperty('--piece-y', (a.y - b.y) * 100 + '%');
      cell.className += ' is-moving' + (cell.getAttribute('data-piece') === 'n' ? ' is-hop' : '');
    }

    function arrow(drawing, from, to, kind) {
      var a = centre(from), b = centre(to);
      var length = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / length, uy = (b.y - a.y) / length;
      var sx = a.x + ux * 25, sy = a.y + uy * 25, ex = b.x - ux * 32, ey = b.y - uy * 32;
      var head = (b.x - ux * 8) + ',' + (b.y - uy * 8) + ' ' + (ex - uy * 28) + ',' + (ey + ux * 28) + ' ' + (ex + uy * 28) + ',' + (ey - ux * 28);
      var g = svg('g', { 'class': 'fx-arrow ' + kind });
      g.appendChild(svg('line', { x1: sx, y1: sy, x2: ex, y2: ey, 'class': 'fx-edge' }));
      g.appendChild(svg('polygon', { points: head, 'class': 'fx-edge' }));
      g.appendChild(svg('line', { x1: sx, y1: sy, x2: ex, y2: ey, 'class': 'fx-core' }));
      g.appendChild(svg('polygon', { points: head, 'class': 'fx-head' }));
      drawing.appendChild(g);
    }

    function burst(sq, count, reach, kind) {
      var p = place(sq);
      for (var i = 0; i < count; i++) {
        var angle = i * 2.399963, far = reach * (0.45 + (i * 37 % 10) / 11);
        var s = span('fx-spark ' + kind + (i % 3 === 0 ? ' is-light' : ''));
        s.style.left = (p.x + 0.5) * 12.5 + '%';
        s.style.top = (p.y + 0.5) * 12.5 + '%';
        s.style.setProperty('--dx', Math.cos(angle) * far + 'cqw');
        s.style.setProperty('--dy', (Math.sin(angle) * far + 6) + 'cqw');
        overlay.appendChild(s);
      }
    }

    function ring(sq, kind) {
      var p = place(sq), r = span('fx-ring ' + kind);
      r.style.left = (p.x + 0.5) * 12.5 + '%';
      r.style.top = (p.y + 0.5) * 12.5 + '%';
      overlay.appendChild(r);
    }

    // animate: slide the last move and play its capture, check or checkmate effect.
    function draw(animate, captured, promoted) {
      clearTimeout(timer);
      chooser.hidden = true;
      var pieces = rules.pieces(), targets = selected ? rules.targets(selected) : [];
      var danger = rules.threat ? rules.threat() : null;
      board.textContent = '';
      ranks.textContent = '';
      files.textContent = '';
      overlay.textContent = '';
      frame.classList.remove('is-shaking', 'is-quaking');
      cells = {};
      for (var row = 0; row < 8; row++) {
        var line = document.createElement('div');
        line.setAttribute('role', 'row');
        board.appendChild(line);
        for (var col = 0; col < 8; col++) {
          var sq = squareName(row, col), ch = pieces[sq], mark = (rules.mark && rules.mark(sq)) || {};
          var dark = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 1;
          var target = targets.indexOf(sq) >= 0;
          var el = document.createElement('button');
          el.type = 'button';
          el.className = 'sq ' + (dark ? 'dark' : 'light') +
            (last.indexOf(sq) >= 0 ? ' is-last' : '') +
            (sq === selected ? ' is-picked' : '') +
            (target ? (ch ? ' is-capture' : ' is-move') : '') +
            (danger && danger.king === sq ? ' is-' + danger.kind : '') +
            (mark.square ? ' ' + mark.square : '');
          el.setAttribute('role', 'gridcell');
          el.setAttribute('data-sq', sq);
          el.setAttribute('aria-label', sq.toUpperCase() + (ch ? ' ' + (colour(ch) === 'w' ? 'white ' : 'black ') + NAMES[ch.toLowerCase()] : '') +
            (mark.label || '') + (target ? ', legal move' : ''));
          el.tabIndex = sq === cursor ? 0 : -1;
          if (ch) {
            var art = piece(ch);
            if (mark.piece) art.className += ' ' + mark.piece;
            el.appendChild(art);
            el.setAttribute('data-piece', ch.toLowerCase());
          }
          cells[sq] = el;
          line.appendChild(el);
        }
      }
      for (var i = 0; i < 8; i++) {
        ranks.appendChild(span('', String(flipped ? i + 1 : 8 - i)));
        files.appendChild(span('', 'ABCDEFGH'[flipped ? 7 - i : i]));
      }
      if (animate && last.length) {
        if (window.DGSound) window.DGSound.play(danger ? danger.kind : captured ? 'capture' : 'move', 0.2);
        slide(last[0], last[1]);
        // Castling: the rook moves with the king.
        if (cells[last[1]].getAttribute('data-piece') === 'k' && Math.abs(FILES.indexOf(last[0][0]) - FILES.indexOf(last[1][0])) === 2) {
          var short = last[1][0] === 'g', rank = last[1][1];
          slide((short ? 'h' : 'a') + rank, (short ? 'f' : 'd') + rank);
        }
        if (captured) burst(captured, 16, 13, 'is-capture');
        if (promoted) {
          burst(last[1], 24, 18, 'is-capture');
          if (window.DGSound) window.DGSound.play('right', 0.35);
        }
      }
      var drawing = svg('svg', { viewBox: '0 0 800 800' });
      overlay.appendChild(drawing);
      if (last.length) arrow(drawing, last[0], last[1], 'is-moved');
      if (!danger) return;
      var mate = danger.kind === 'mate';
      danger.from.forEach(function (from) { arrow(drawing, from, danger.king, 'is-attack'); });
      if (!animate) return;
      frame.classList.add(mate ? 'is-quaking' : 'is-shaking');
      ring(danger.king, 'is-first');
      if (mate) {
        ring(danger.king, 'is-second');
        burst(danger.king, 44, 42, 'is-mate');
        overlay.appendChild(span('fx-flash'));
      }
      var banner = span('fx-banner ' + (mate ? 'is-mate' : 'is-check'), mate ? 'Checkmate' : 'Check');
      overlay.appendChild(banner);
      timer = setTimeout(function () { banner.hidden = true; }, mate ? 2800 : 1300);
    }

    /* Show a new position. rules: pieces(), targets(sq), canMove(sq), move(from, to, promotion), and optionally
       threat() and mark(sq). setup: flipped, last [from, to], selected, cursor, keepSelected,
       onTry(from, to, promotion) (return false to refuse), onMoved(), onWait(), onSquare(sq) (every tap goes here). */
    function set(newRules, setup) {
      rules = newRules;
      options = setup || {};
      flipped = !!options.flipped;
      last = options.last || [];
      selected = options.selected || null;
      cursor = options.cursor || selected || 'e2';
      locked = false;
      draw(true);
    }

    // Pick the piece on from; with to, also point at the square.
    function hint(from, to) {
      selected = from;
      draw(false);
      if (to) arrow(overlay.querySelector('svg'), from, to, 'is-hint');
    }

    // An attack from one square on another: arrow and sparks, without moving a piece.
    function strike(from, to) {
      arrow(overlay.querySelector('svg'), from, to, 'is-attack');
      burst(to, 16, 13, 'is-capture');
    }

    function move(from, to, promotion) {
      var promoted = !!(rules.promotes && rules.promotes(from, to));
      var captured = rules.move(from, to, promotion);
      last = [from, to];
      selected = options.keepSelected ? to : null;
      draw(true, captured, promoted);
    }

    // The player's move, once any promotion piece has been chosen.
    function attempt(from, to, promotion) {
      if (options.onTry && options.onTry(from, to, promotion) === false) {
        selected = null;
        draw(false);
        focus(to);
        return;
      }
      move(from, to, promotion);
      focus(to);
      if (options.onMoved) options.onMoved(from, to, promotion);
    }

    // Ask which piece a pawn becomes. A tap on the board instead cancels the move.
    function choose(from, to) {
      var white = colour(rules.pieces()[from]) === 'w';
      chooser.textContent = '';
      ['q', 'r', 'b', 'n'].forEach(function (kind) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-promote', kind);
        b.setAttribute('aria-label', NAMES[kind]);
        b.setAttribute('title', NAMES[kind]);
        b.appendChild(piece(white ? kind.toUpperCase() : kind));
        b.addEventListener('click', function () {
          chooser.hidden = true;
          attempt(from, to, kind);
        });
        chooser.appendChild(b);
      });
      chooser.hidden = false;
      chooser.children[0].focus();
    }

    chooser.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      chooser.hidden = true;
      focus(cursor);
    });

    // Tap a piece to see where it can go; tap a marked square to move it there.
    function tap(sq) {
      if (!rules || locked) return;
      cursor = sq;
      if (options.onSquare) { options.onSquare(sq); return; }
      if (!chooser.hidden) {
        selected = null;
      } else if (selected && rules.targets(selected).indexOf(sq) >= 0) {
        if (!rules.canMove(selected)) {
          if (options.onWait) options.onWait();
          selected = null;
        } else {
          if (rules.promotes && rules.promotes(selected, sq)) choose(selected, sq);
          else attempt(selected, sq);
          return;
        }
      } else {
        selected = sq !== selected && rules.targets(sq).length ? sq : null;
      }
      draw(false);
      focus(sq);
    }

    function focus(sq) {
      if (cells[cursor]) cells[cursor].tabIndex = -1;
      cursor = sq;
      cells[sq].tabIndex = 0;
      cells[sq].focus();
    }

    board.addEventListener('keydown', function (event) {
      var el = event.target.closest('button[data-sq]');
      if (!el) return;
      var at = place(el.getAttribute('data-sq'));
      var to = { ArrowLeft: [at.y, at.x - 1], ArrowRight: [at.y, at.x + 1], ArrowUp: [at.y - 1, at.x], ArrowDown: [at.y + 1, at.x],
        Home: [at.y, 0], End: [at.y, 7] }[event.key];
      if (!to) return;
      event.preventDefault();
      focus(squareName(Math.max(0, Math.min(7, to[0])), Math.max(0, Math.min(7, to[1]))));
    });

    board.addEventListener('click', function (event) {
      var el = event.target.closest('button[data-sq]');
      if (el) tap(el.getAttribute('data-sq'));
    });

    board.setAttribute('role', 'grid');
    board.setAttribute('aria-label', 'Chessboard, 8 by 8');

    return { set: set, move: move, strike: strike, hint: hint, focus: focus, lock: function (on) { locked = on; } };
  }

  window.DGBoard = { create: create, chess: chess, parse: parse };
})();
