// Chess tower defense. White pieces are towers and hit the squares they attack in chess;
// black pieces walk a random road. Hybrid pieces (for example knight plus bishop) are planned for later:
// add an entry to TOWERS with a pattern that joins two others.
(function () {
  'use strict';
  var COLS = 14, ROWS = 9, CELL = 56, MIN_ROAD = 34;
  var START_MONEY = 100, START_LIVES = 20;
  // cost is what it costs to reach this piece: to place the pawn, or to upgrade into the next one.
  var TOWERS = [
    { name: 'pawn', cost: 40, dmg: 7, every: 1.0 },
    { name: 'knight', cost: 80, dmg: 14, every: 0.9 },
    { name: 'bishop', cost: 160, dmg: 24, every: 0.8 },
    { name: 'rook', cost: 320, dmg: 40, every: 0.75 },
    { name: 'queen', cost: 640, dmg: 75, every: 0.7 }
  ];
  var RANGE = 4;
  var ENEMIES = {
    pawn: { hp: 24, speed: 0.8, reward: 5, lives: 1 },
    knight: { hp: 40, speed: 1.25, reward: 8, lives: 1 },
    bishop: { hp: 60, speed: 1.0, reward: 11, lives: 1 },
    rook: { hp: 110, speed: 0.85, reward: 18, lives: 2 },
    queen: { hp: 200, speed: 1.1, reward: 32, lives: 3 },
    king: { hp: 900, speed: 0.55, reward: 160, lives: 5 }
  };
  var ORDER = ['pawn', 'knight', 'bishop', 'rook', 'queen'];
  var FIRST_WAVE = { pawn: 1, knight: 3, bishop: 5, rook: 8, queen: 11 };
  var KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  var DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function inside(c, r) { return c >= 0 && c < COLS && r >= 0 && r < ROWS; }
  function key(c, r) { return c + ',' + r; }
  function rand(n) { return Math.floor(Math.random() * n); }

  // The squares a piece standing on (c, r) hits.
  function pattern(name, c, r) {
    var out = [];
    function rays(dirs) {
      dirs.forEach(function (d) {
        for (var i = 1; i <= RANGE; i++) if (inside(c + d[0] * i, r + d[1] * i)) out.push([c + d[0] * i, r + d[1] * i]);
      });
    }
    if (name === 'pawn') DIAG.forEach(function (d) { if (inside(c + d[0], r + d[1])) out.push([c + d[0], r + d[1]]); });
    else if (name === 'knight') KNIGHT.forEach(function (d) { if (inside(c + d[0], r + d[1])) out.push([c + d[0], r + d[1]]); });
    else if (name === 'bishop') rays(DIAG);
    else if (name === 'rook') rays(ORTHO);
    else if (name === 'queen') rays(DIAG.concat(ORTHO));
    return out;
  }

  // A random road from the left edge to the right edge that never touches itself.
  function makePath() {
    for (var attempt = 0; attempt < 400; attempt++) {
      var path = [[0, 1 + rand(ROWS - 2)]], used = {}, nodes = 0;
      used[key(path[0][0], path[0][1])] = true;
      var found = (function walk() {
        var head = path[path.length - 1];
        if (head[0] === COLS - 1 && path.length >= MIN_ROAD) return true;
        if (++nodes > 6000) return false;
        var dirs = [[1, 0], [1, 0], [0, 1], [0, -1], [-1, 0]];
        for (var i = dirs.length - 1; i > 0; i--) { var j = rand(i + 1), t = dirs[i]; dirs[i] = dirs[j]; dirs[j] = t; }
        for (var k = 0; k < dirs.length; k++) {
          var c = head[0] + dirs[k][0], r = head[1] + dirs[k][1];
          if (!inside(c, r) || used[key(c, r)]) continue;
          var touching = 0;
          ORTHO.forEach(function (d) { if (used[key(c + d[0], r + d[1])]) touching++; });
          if (touching > 1) continue;
          path.push([c, r]);
          used[key(c, r)] = true;
          if (walk()) return true;
          path.pop();
          delete used[key(c, r)];
        }
        return false;
      })();
      if (found) return path;
    }
    var snake = [];
    for (var x = 0; x < COLS; x++) snake.push([x, 4]);
    return snake;
  }

  function newGame() {
    var path = makePath(), road = {};
    path.forEach(function (p) { road[key(p[0], p[1])] = true; });
    return { path: path, road: road, towers: [], enemies: [], queue: [], spawnIn: 0, wave: 0, active: false,
      money: START_MONEY, lives: START_LIVES, over: false, kills: 0, sent: 0 };
  }

  function towerAt(g, c, r) {
    for (var i = 0; i < g.towers.length; i++) if (g.towers[i].c === c && g.towers[i].r === r) return g.towers[i];
    return null;
  }

  function aim(t) {
    t.keys = {};
    pattern(TOWERS[t.tier].name, t.c, t.r).forEach(function (p) { t.keys[key(p[0], p[1])] = true; });
  }

  function place(g, c, r) {
    if (g.over || !inside(c, r) || g.road[key(c, r)] || towerAt(g, c, r) || g.money < TOWERS[0].cost) return false;
    var t = { c: c, r: r, tier: 0, cool: 0, flash: 0, spent: TOWERS[0].cost };
    aim(t);
    g.money -= TOWERS[0].cost;
    g.towers.push(t);
    return true;
  }

  function upgradeCost(t) { return t.tier < TOWERS.length - 1 ? TOWERS[t.tier + 1].cost : null; }

  function upgrade(g, t) {
    var cost = upgradeCost(t);
    if (g.over || cost === null || g.money < cost) return false;
    g.money -= cost;
    t.spent += cost;
    t.tier++;
    aim(t);
    return true;
  }

  function sellValue(t) { return Math.floor(t.spent * 0.6); }

  function sell(g, t) {
    var i = g.towers.indexOf(t);
    if (i < 0 || g.over) return false;
    g.money += sellValue(t);
    g.towers.splice(i, 1);
    return true;
  }

  // Strength grows by 19% a wave; pay-outs by 7%.
  function hpScale(wave) { return Math.pow(1.19, wave - 1); }
  function payScale(wave) { return Math.pow(1.07, wave - 1); }

  function waveList(wave) {
    var pool = ORDER.filter(function (n) { return wave >= FIRST_WAVE[n]; }), list = [];
    var count = 6 + Math.floor(wave * 1.6);
    for (var i = 0; i < count; i++) {
      // Newer pieces are likelier, so each wave leans on the newest kinds.
      var pickIndex = Math.min(pool.length - 1, Math.floor(Math.pow(Math.random(), 0.6) * pool.length));
      list.push(pool[pickIndex]);
    }
    if (wave % 10 === 0) list.push('king');
    return list;
  }

  function startWave(g) {
    if (g.active || g.over) return false;
    g.wave++;
    g.queue = waveList(g.wave);
    g.active = true;
    g.spawnIn = 0;
    return true;
  }

  function spawn(g, kind) {
    var base = ENEMIES[kind], hp = Math.round(base.hp * hpScale(g.wave));
    g.enemies.push({ kind: kind, hp: hp, max: hp, p: 0, speed: base.speed, reward: Math.round(base.reward * payScale(g.wave)), lives: base.lives });
  }

  function step(g, dt) {
    if (g.over) return;
    if (g.active && g.queue.length) {
      g.spawnIn -= dt;
      if (g.spawnIn <= 0) { spawn(g, g.queue.shift()); g.spawnIn = 0.9; }
    }
    var end = g.path.length - 1;
    g.enemies.forEach(function (e) { e.p += e.speed * dt; });
    g.enemies = g.enemies.filter(function (e) {
      if (e.p < end) return true;
      g.lives -= e.lives;
      return false;
    });
    g.towers.forEach(function (t) {
      t.flash = Math.max(0, t.flash - dt);
      t.cool -= dt;
      if (t.cool > 0) return;
      var hit = false, spec = TOWERS[t.tier];
      g.enemies.forEach(function (e) {
        var cell = g.path[Math.min(end, Math.round(e.p))];
        if (t.keys[key(cell[0], cell[1])]) { e.hp -= spec.dmg; hit = true; }
      });
      if (hit) { t.cool = spec.every; t.flash = 0.18; } else t.cool = 0;
    });
    g.enemies = g.enemies.filter(function (e) {
      if (e.hp > 0) return true;
      g.money += e.reward;
      g.kills++;
      return false;
    });
    if (g.lives <= 0) { g.lives = 0; g.over = true; g.active = false; return; }
    if (g.active && !g.queue.length && !g.enemies.length) {
      g.active = false;
      g.money += Math.round(15 * payScale(g.wave) + g.wave * 4);
    }
  }

  var api = { COLS: COLS, ROWS: ROWS, CELL: CELL, TOWERS: TOWERS, ENEMIES: ENEMIES, pattern: pattern, makePath: makePath,
    newGame: newGame, place: place, upgrade: upgrade, upgradeCost: upgradeCost, sell: sell, sellValue: sellValue,
    startWave: startWave, step: step, towerAt: towerAt, key: key };
  if (typeof window === 'undefined') { module.exports = api; return; }
  window.DGDefense = api;

  var section = document.getElementById('defense');
  if (!section) return;
  var canvas = section.querySelector('canvas'), ctx = canvas.getContext('2d');
  var hud = section.querySelector('.td-hud'), info = section.querySelector('.td-info');
  var actButton = section.querySelector('.td-act'), sellButton = section.querySelector('.td-sell');
  var waveButton = section.querySelector('.td-wave'), speedButton = section.querySelector('.td-speed');
  var mapButton = section.querySelector('.td-map');
  var W = COLS * CELL, H = ROWS * CELL, shapes = {};
  var game = newGame(), cursor = { c: 0, r: 0 }, speed = 1, running = false, last = 0;
  canvas.width = W; canvas.height = H;
  cursor = firstFree();

  function firstFree() {
    for (var c = 0; c < COLS; c++) for (var r = 0; r < ROWS; r++) if (!game.road[key(c, r)]) return { c: c, r: r };
    return { c: 0, r: 0 };
  }

  function glyph(name) {
    if (shapes[name]) return shapes[name];
    var symbol = document.getElementById('piece-' + name);
    var box = symbol.getAttribute('viewBox').split(/\s+/).map(Number);
    return (shapes[name] = { path: new Path2D(symbol.querySelector('path').getAttribute('d')), x: box[0], y: box[1] });
  }

  function piece(name, x, y, size, fill, edge) {
    var g = glyph(name), s = size / 80;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.translate(-g.x, -g.y);
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2 / s;
    ctx.fill(g.path);
    ctx.stroke(g.path);
    ctx.restore();
  }

  function centre(c, r) { return [c * CELL + CELL / 2, r * CELL + CELL / 2]; }

  function tint(cells, colour) {
    ctx.fillStyle = colour;
    cells.forEach(function (p) { ctx.fillRect(p[0] * CELL, p[1] * CELL, CELL, CELL); });
  }

  function spot() {
    var t = towerAt(game, cursor.c, cursor.r);
    return t;
  }

  function describe() {
    var t = spot(), line;
    if (game.over) line = 'The road is lost. Press New map to try again.';
    else if (t) {
      var now = TOWERS[t.tier], next = upgradeCost(t);
      line = now.name[0].toUpperCase() + now.name.slice(1) + ' on ' + 'abcdefghijklmn'.charAt(t.c) + (t.r + 1) + ': hits ' + Object.keys(t.keys).length +
        ' squares for ' + now.dmg + ' damage every ' + now.every + ' s. ' +
        (next === null ? 'The queen is the top piece.' : 'Upgrade to ' + TOWERS[t.tier + 1].name + ' costs ' + next + '.') + ' Selling gives ' + sellValue(t) + '.';
    } else if (game.road[key(cursor.c, cursor.r)]) line = 'This is the road. Pick a board square to build a pawn (' + TOWERS[0].cost + ').';
    else line = 'Empty square ' + 'abcdefghijklmn'.charAt(cursor.c) + (cursor.r + 1) + '. A pawn costs ' + TOWERS[0].cost + ' and hits the four diagonal squares.';
    info.textContent = line;
    actButton.disabled = game.over || (t ? upgradeCost(t) === null || game.money < upgradeCost(t) : game.road[key(cursor.c, cursor.r)] || game.money < TOWERS[0].cost);
    actButton.textContent = t ? (upgradeCost(t) === null ? 'Top piece' : 'Upgrade to ' + TOWERS[t.tier + 1].name + ' (' + upgradeCost(t) + ')') : 'Build a pawn (' + TOWERS[0].cost + ')';
    sellButton.disabled = !t || game.over;
    sellButton.textContent = t ? 'Sell (+' + sellValue(t) + ')' : 'Sell';
    waveButton.disabled = game.active || game.over;
    waveButton.textContent = 'Send wave ' + (game.wave + 1);
    hud.textContent = 'Wave ' + game.wave + '   Money ' + game.money + '   Lives ' + game.lives + '   Defeated ' + game.kills;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (var c = 0; c < COLS; c++) for (var r = 0; r < ROWS; r++) {
      var onRoad = game.road[key(c, r)];
      ctx.fillStyle = onRoad ? ((c + r) % 2 ? '#3A2A5E' : '#33244F') : ((c + r) % 2 ? '#E9D3A5' : '#9A6A3A');
      ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
    }
    // Entrance and exit arrows on the road.
    var a = game.path[0], z = game.path[game.path.length - 1];
    ctx.fillStyle = '#E6C27A';
    ctx.font = '700 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▶', a[0] * CELL + CELL / 2, a[1] * CELL + CELL / 2);
    ctx.fillText('⚑', z[0] * CELL + CELL / 2, z[1] * CELL + CELL / 2);

    var t = spot();
    var ghost = t ? pattern(TOWERS[t.tier].name, t.c, t.r) : (game.road[key(cursor.c, cursor.r)] ? [] : pattern('pawn', cursor.c, cursor.r));
    tint(ghost, 'rgba(230,194,122,0.35)');
    game.towers.forEach(function (tw) {
      if (tw.flash > 0) tint(pattern(TOWERS[tw.tier].name, tw.c, tw.r), 'rgba(200,40,40,' + (0.55 * tw.flash / 0.18).toFixed(2) + ')');
    });
    ctx.strokeStyle = '#E6C27A';
    ctx.lineWidth = 3;
    ctx.strokeRect(cursor.c * CELL + 2, cursor.r * CELL + 2, CELL - 4, CELL - 4);

    game.towers.forEach(function (tw) {
      piece(TOWERS[tw.tier].name, tw.c * CELL + 6, tw.r * CELL + 6, CELL - 12, '#F4E9D0', '#2B1A12');
    });
    game.enemies.forEach(function (e) {
      var i = Math.min(game.path.length - 2, Math.floor(e.p)), f = Math.min(1, e.p - i);
      var p = centre(game.path[i][0], game.path[i][1]), q = centre(game.path[i + 1][0], game.path[i + 1][1]);
      var x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f, size = e.kind === 'king' ? CELL - 4 : CELL - 14;
      piece(e.kind, x - size / 2, y - size / 2 - 2, size, '#1A1020', '#E6C27A');
      ctx.fillStyle = '#000';
      ctx.fillRect(x - 18, y - size / 2 - 8, 36, 5);
      ctx.fillStyle = '#C94B3B';
      ctx.fillRect(x - 18, y - size / 2 - 8, 36 * Math.max(0, e.hp) / e.max, 5);
    });
    if (game.over) {
      ctx.fillStyle = 'rgba(24,15,48,0.7)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#F4E9D0';
      ctx.font = '36px "IM FELL English", Georgia, serif';
      ctx.fillText('Checkmate. You reached wave ' + game.wave + '.', W / 2, H / 2);
    }
    describe();
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    var steps = speed * 2, h = dt * speed / steps;
    for (var i = 0; i < steps; i++) step(game, h);
    draw();
    var flashing = game.towers.some(function (tw) { return tw.flash > 0; });
    if (game.active || flashing) requestAnimationFrame(frame); else running = false;
  }

  function kick() {
    draw();
    if (!running && (game.active)) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }

  function act() {
    var t = spot();
    if (t) upgrade(game, t); else place(game, cursor.c, cursor.r);
    kick();
  }
  function doSell() { var t = spot(); if (t) sell(game, t); kick(); }
  function send() { startWave(game); kick(); }
  function newMap() { game = newGame(); cursor = firstFree(); running = false; kick(); }

  canvas.addEventListener('pointerdown', function (event) {
    var box = canvas.getBoundingClientRect();
    cursor = { c: Math.floor((event.clientX - box.left) / box.width * COLS), r: Math.floor((event.clientY - box.top) / box.height * ROWS) };
    cursor.c = Math.max(0, Math.min(COLS - 1, cursor.c));
    cursor.r = Math.max(0, Math.min(ROWS - 1, cursor.r));
    canvas.focus();
    draw();
  });
  canvas.addEventListener('keydown', function (event) {
    var moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, k = event.key;
    if (moves[k]) {
      cursor = { c: Math.max(0, Math.min(COLS - 1, cursor.c + moves[k][0])), r: Math.max(0, Math.min(ROWS - 1, cursor.r + moves[k][1])) };
      draw();
    } else if (k === 'Enter' || k === ' ') act();
    else if (k === 's' || k === 'S') doSell();
    else if (k === 'n' || k === 'N') send();
    else return;
    event.preventDefault();
  });
  actButton.addEventListener('click', act);
  sellButton.addEventListener('click', doSell);
  waveButton.addEventListener('click', send);
  mapButton.addEventListener('click', newMap);
  speedButton.addEventListener('click', function () {
    speed = speed === 1 ? 2 : speed === 2 ? 3 : 1;
    speedButton.textContent = 'Speed ' + speed + '×';
  });

  draw();
})();
