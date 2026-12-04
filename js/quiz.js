(function () {
  'use strict';
  var data = window.QUIZ;
  var page = document.getElementById('practice');
  if (!data || !page) return;

  var NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
  var LEVELS = ['easy', 'medium', 'hard'];

  // The sections, in the order people learn them.
  var SECTIONS = [
    { mode: 'piece', id: 'pieces', title: 'Pieces', intro: 'Learn each piece by the names of its parts.' },
    { mode: 'basics', id: 'good-moves', title: 'Good moves and castling', intro: 'Control the centre, bring out knights and bishops, castle early and put rooks on open files.' },
    { mode: 'mate', id: 'checkmates', title: 'Checkmates', intro: 'Finish the game.' },
    { mode: 'tactic', id: 'forks-and-skewers', title: 'Forks and skewers', intro: 'Attack two pieces at once and win one.' },
    { mode: 'opening', id: 'openings', title: 'Openings', intro: 'Play the first moves while the computer answers.' }
  ];

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function element(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function add(parent, tag, className, text) { return parent.appendChild(element(tag, className, text)); }

  function button(parent, className, text) {
    var b = add(parent, 'button', className, text);
    b.type = 'button';
    return b;
  }

  function sound(name, delay) { if (window.DGSound) window.DGSound.play(name, delay); }

  function count(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function colourName(side) { return side === 'w' ? 'White' : 'Black'; }

  function normal(text) {
    return text.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\b(the|a|an|its)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // One practice section. Every section is built and run by this.
  function practice(config, number) {
    var mode = config.mode, isPlate = mode === 'piece', isLesson = mode === 'basics';
    var inOrder = isPlate || isLesson;      // no levels: one after the other
    var level = 'easy', queue = {}, item, solved, mistakes, hints, hinted, timer;
    var view, line, step, rules, waiting;   // a line of moves on the board
    var watcher;                            // waits for the board to be on screen
    var boxes, active;                      // a plate of boxes to fill
    var at = 0;                             // place in a section that goes in order

    var section = add(page, 'section', 'practice-section');
    section.id = config.id;
    section.setAttribute('aria-labelledby', config.id + '-title');
    add(section, 'p', 'label', 'Step ' + number);
    add(section, 'h2', '', config.title).id = config.id + '-title';
    add(section, 'p', 'hint', config.intro);
    var quiz = add(section, 'div', 'quiz');

    var levelButtons = [];
    if (!inOrder) {
      var levelRow = add(quiz, 'div', 'presets quiz-levels');
      levelRow.setAttribute('role', 'group');
      levelRow.setAttribute('aria-label', config.title + ' difficulty');
      levelButtons = LEVELS.map(function (name) {
        var b = button(levelRow, '', name.charAt(0).toUpperCase() + name.slice(1));
        b.setAttribute('data-level', name);
        b.addEventListener('click', function () { level = name; ask(); });
        return b;
      });
    }
    var prompt = add(quiz, 'p', 'quiz-prompt');
    var plate, plateImg, boxLayer, parts;
    if (isPlate) {
      plate = add(quiz, 'div', 'quiz-plate');
      plateImg = add(plate, 'img', '');
      plateImg.alt = 'A drawing of a chess piece with a line from each part to an empty box';
      boxLayer = add(plate, 'div', 'quiz-boxes');
    } else {
      var frame = add(quiz, 'div', 'board-frame');
      parts = { frame: frame, ranks: add(frame, 'div', 'board-ranks'), board: add(frame, 'div', 'board'), files: add(frame, 'div', 'board-files') };
      parts.ranks.setAttribute('aria-hidden', 'true');
      parts.files.setAttribute('aria-hidden', 'true');
      view = window.DGBoard.create(parts);
    }
    var status = add(quiz, 'p', 'status quiz-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    var answer = add(quiz, 'div', 'quiz-answer');
    var actions = add(quiz, 'div', 'quiz-actions');
    var hint = button(actions, 'puzzle-exit quiz-hint', 'Hint');
    var show = button(actions, 'puzzle-exit quiz-show', 'Show answer');
    var reset = button(actions, 'puzzle-exit quiz-reset', 'Reset board');
    var next = button(actions, 'button quiz-next', 'Next');
    var video = mode === 'opening' ? add(quiz, 'div', 'quiz-video') : null;

    /* ---- Lines: lessons, checkmates, forks and skewers, openings. One board, one behaviour. ---- */

    // Start position, every move, the colour the player takes, and how many moves are played before the player's first.
    function lineOf() {
      if (isLesson) {
        var first = item.moves[0];
        return { fen: item.start, moves: item.lead.concat(first, item.replies[first]), side: item.fen.split(' ')[1], lead: item.lead.length };
      }
      if (mode !== 'opening') return { fen: item.fen, moves: item.moves, side: item.fen.split(' ')[1], lead: 0 };
      var game = new window.DGChess.Chess(), start = game.fen();
      var moves = item.moves.replace(/\d+\./g, ' ').trim().split(/\s+/).map(function (san) {
        var m = game.move(san);
        return m.from + m.to + (m.promotion || '');
      });
      // The player takes the side that makes the last move of the opening.
      return { fen: start, moves: moves, side: moves.length % 2 ? 'w' : 'b', lead: moves.length % 2 ? 0 : 1 };
    }

    function linePrompt() {
      if (isLesson) return item.title + '. ' + colourName(line.side) + ' to move. ' + item.prompt;
      var side = colourName(line.side);
      if (mode === 'opening') return 'Play the ' + item.name + ' as ' + side + '. The computer plays ' + colourName(line.side === 'w' ? 'b' : 'w') + '.';
      if (mode === 'mate') return side + ' to move. Checkmate in ' + (line.moves.length + 1) / 2 + '.';
      return side + ' to move. Find the fork or skewer.';
    }

    // Moves that lead up to the question wait until the board can be seen, so none of them is missed.
    function whenSeen(run) {
      if (!window.IntersectionObserver) { run(); return; }
      watcher = new window.IntersectionObserver(function (entries) {
        if (!entries.some(function (e) { return e.isIntersecting; })) return;
        stopWaiting();
        run();
      }, { threshold: 0.6 });
      watcher.observe(parts.frame);
    }

    function stopWaiting() {
      clearTimeout(timer);
      if (watcher) watcher.disconnect();
      watcher = null;
    }

    function setBoard() {
      stopWaiting();
      waiting = false;
      hinted = false;
      step = 0;
      reset.hidden = true;
      rules = window.DGBoard.chess(line.fen);
      view.set(rules, {
        flipped: line.side === 'b',
        cursor: line.side === 'b' ? 'e7' : 'e2',
        onTry: function (from, to, promotion) {
          if (solved) return true;
          if (from + to + (promotion || '') === line.moves[step]) return true;
          // A lesson can have several good moves, each with its own reply.
          if (isLesson && item.moves.indexOf(from + to) >= 0) {
            line.moves.splice(step, 2, from + to, item.replies[from + to]);
            return true;
          }
          // Any move that gives checkmate finishes a checkmate puzzle.
          if (mode === 'mate' && rules.mates(from, to, promotion)) { step = line.moves.length - 1; return true; }
          miss('Not that one. Try again, or take a hint.');
          return false;
        },
        onMoved: function () {
          if (solved) { reset.hidden = false; return; }
          hinted = false;
          step++;
          if (step === line.moves.length) { complete(); return; }
          status.textContent = 'Good. Here is the reply.';
          playOn(1);
        },
        onWait: function () { status.textContent = colourName(rules.turn()) + ' to move.'; }
      });
      // Play the moves that lead to the player's first turn.
      if (line.lead) {
        waiting = true;
        view.lock(true);
        status.textContent = 'Watch the moves.';
        whenSeen(function () { playOn(line.lead); });
      }
    }

    // The computer plays the next moves of the line, one after another.
    function playOn(moves) {
      waiting = true;
      view.lock(true);
      timer = setTimeout(function () {
        var move = line.moves[step];
        view.move(move.slice(0, 2), move.slice(2, 4), move.charAt(4) || undefined);
        step++;
        if (moves > 1 && step < line.moves.length) { playOn(moves - 1); return; }
        waiting = false;
        view.lock(false);
        if (solved) reset.hidden = false;
        else if (step === line.moves.length) complete();
        else status.textContent = 'Your move.';
      }, 900);
    }

    // First press picks the piece to move, the second also shows where it goes.
    function lineHint() {
      if (waiting) return;
      var move = line.moves[step], from = move.slice(0, 2), to = move.slice(2, 4);
      var name = NAMES[rules.pieces()[from].toLowerCase()];
      if (!hinted) hints++;
      view.hint(from, hinted ? to : null);
      status.textContent = hinted
        ? 'Hint: ' + name + ' from ' + from.toUpperCase() + ' to ' + to.toUpperCase() +
          (move.charAt(4) ? ', promoting to a ' + NAMES[move.charAt(4)] : '') + '.'
        : 'Hint: move the ' + name + ' on ' + from.toUpperCase() + '.';
      hinted = true;
    }

    /* ---- Pieces: type inside the boxes on the plate and press Enter. ---- */

    function setPlate() {
      plateImg.src = item.image;
      plateImg.width = item.width;
      plateImg.height = item.height;
      boxLayer.textContent = '';
      boxes = item.boxes.map(function (box, i) {
        var el = element('form', 'quiz-box'), input = element('input');
        ['left', 'top', 'width', 'height'].forEach(function (side, k) { el.style[side] = box.box[k] * 100 + '%'; });
        input.type = 'text';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.setAttribute('autocapitalize', 'off');
        input.setAttribute('enterkeyhint', 'done');
        input.placeholder = i === 0 ? '1 Piece?' : String(i + 1);
        input.setAttribute('aria-label', i === 0 ? 'Box 1, name of the piece' : 'Box ' + (i + 1) + ', name of the part');
        input.addEventListener('focus', function () {
          el.className = 'quiz-box';
          if (active !== i) { active = i; hinted = false; }
        });
        el.addEventListener('submit', function (event) { event.preventDefault(); check(i); });
        el.appendChild(input);
        boxLayer.appendChild(el);
        return { box: box, el: el, input: input, filled: false, wrong: 0 };
      });
      active = 0;
    }

    // Swap the typing field for the answer.
    function fill(i, state) {
      var entry = boxes[i];
      entry.filled = true;
      entry.el.textContent = '';
      entry.el.className = 'quiz-box ' + state;
      add(entry.el, 'b', '', entry.box.latin);
      if (entry.box.english) add(entry.el, 'small', '', entry.box.english);
    }

    function nextEmpty(from) {
      for (var k = 1; k <= boxes.length; k++) {
        var i = (from + k) % boxes.length;
        if (!boxes[i].filled) return i;
      }
      return -1;
    }

    // The fuller hint, given after three wrong tries on one box.
    function clue(i) {
      var box = boxes[i].box, letter = box.latin.charAt(0);
      if (!box.english) return 'Hint for box ' + (i + 1) + ': it starts with ' + letter + ' and has ' + box.latin.length + ' letters.';
      return 'Hint for box ' + (i + 1) + ': in plain English it is “' + box.english + '”. The Latin starts with ' + letter + '.';
    }

    function check(i) {
      var entry = boxes[i], typed = normal(entry.input.value);
      if (!typed || solved || entry.filled) return;
      active = i;
      if (!entry.box.accept.some(function (a) { return normal(a) === typed; })) {
        entry.wrong++;
        if (entry.wrong === 3) hints++;
        entry.input.value = '';
        entry.el.className = 'quiz-box';
        void entry.el.offsetWidth;   // restart the shake
        entry.el.className = 'quiz-box is-wrong';
        miss(entry.wrong >= 3 ? clue(i) : 'Not that one. Try again, or take a hint.');
        return;
      }
      fill(i, 'is-right');
      var empty = nextEmpty(i);
      if (empty < 0) { complete(); return; }
      sound('right');
      status.textContent = 'Correct.';
      active = empty;
      hinted = false;
      boxes[empty].input.focus();
    }

    function plateHint() {
      if (!hinted) hints++;
      hinted = true;
      status.textContent = 'Hint for box ' + (active + 1) + ': it starts with ' + boxes[active].box.latin.charAt(0) + '.';
      boxes[active].input.focus();
    }

    /* ---- Shared by every section. ---- */

    function miss(message) {
      mistakes++;
      sound('wrong');
      status.textContent = message;
    }

    function finish(message) {
      solved = true;
      status.textContent = message;
      show.hidden = true;
      hint.hidden = true;
      answer.textContent = '';
      if (isPlate) {
        item.facts.forEach(function (fact) { add(answer, 'p', '', fact); });
      } else if (isLesson) {
        add(answer, 'p', 'quiz-name', item.title);
        add(answer, 'p', '', item.why);
      } else {
        add(answer, 'p', 'quiz-name', mode === 'opening' ? item.name + ' (' + item.eco + ')' : item.line);
        if (mode === 'opening') {
          add(answer, 'p', '', item.moves);
          add(answer, 'p', '', item.idea);
        } else if (mode === 'tactic') {
          add(answer, 'p', '', 'A ' + item.piece + ' ' + item.kind + '.');
        } else if (item.pattern) {
          add(answer, 'p', '', 'Pattern: ' + item.pattern + '.');
        }
        var a = add(add(answer, 'p'), 'a', '', mode === 'opening' ? 'Source' : 'Open this puzzle on Lichess');
        a.href = item.source || item.url;
        a.rel = 'noopener';
      }
      answer.hidden = false;
      next.focus();
    }

    function complete() {
      if (!isPlate) reset.hidden = false;
      sound('done', isPlate ? 0 : 0.8);   // after the sound of the last move
      finish((mode === 'opening' ? 'Line complete. ' : 'Solved. ') +
        (mistakes || hints ? count(mistakes, 'mistake') + ', ' + count(hints, 'hint') + '.' : 'No mistakes, no hints.'));
    }

    // One lesson video for the opening on the board.
    function showVideo() {
      video.textContent = '';
      var player = add(video, 'iframe', '');
      player.src = 'https://www.youtube-nocookie.com/embed/' + item.video.id;
      player.title = item.video.title;
      player.setAttribute('loading', 'lazy');
      player.setAttribute('allow', 'encrypted-media; picture-in-picture; fullscreen');
      player.setAttribute('allowfullscreen', '');
      var caption = add(video, 'p');
      var link = add(caption, 'a', '', item.video.title);
      link.href = 'https://www.youtube.com/watch?v=' + item.video.id;
      link.rel = 'noopener';
      add(caption, 'span', '', ' by ' + item.video.channel);
    }

    function ask() {
      clearTimeout(timer);
      // Pieces and lessons go in the order they are learned; everything else is shuffled within its level.
      if (inOrder) {
        item = data[mode][at];
      } else {
        if (!queue[level] || !queue[level].length) queue[level] = shuffle(data[mode].filter(function (x) { return x.level === level; }));
        item = queue[level].pop();
        levelButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === level)); });
      }
      solved = false;
      mistakes = 0;
      hints = 0;
      hinted = false;
      status.textContent = '';
      answer.hidden = true;
      hint.hidden = false;
      show.hidden = false;
      reset.hidden = true;
      if (video) showVideo();
      if (isPlate) {
        prompt.textContent = 'Type inside a box, in Latin or English, and press Enter.';
        setPlate();
      } else {
        line = lineOf();
        prompt.textContent = linePrompt();
        setBoard();
      }
    }

    hint.addEventListener('click', function () {
      if (solved) return;
      if (isPlate) plateHint(); else lineHint();
    });

    show.addEventListener('click', function () {
      if (solved) return;
      stopWaiting();
      finish('Here is the answer.');
      if (isPlate) boxes.forEach(function (b, i) { if (!b.filled) fill(i, 'is-shown'); });
      else playOn(line.moves.length - step);
    });

    // Put the pieces back where the question started.
    reset.addEventListener('click', function () {
      status.textContent = '';
      setBoard();
    });

    next.addEventListener('click', function () {
      if (inOrder) at = (at + 1) % data[mode].length;
      ask();
    });

    ask();
  }

  SECTIONS.forEach(function (config, i) {
    if (i) add(page, 'hr', 'rule');
    practice(config, i + 1);
  });
  page.hidden = false;
  // The sections did not exist when the browser first looked for the address's #name.
  var wanted = location.hash && document.getElementById(location.hash.slice(1));
  if (wanted) wanted.scrollIntoView();
})();
