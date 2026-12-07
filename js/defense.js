// Chess tower defense. White pieces are towers and hit the squares they attack in chess;
// black pieces walk a random road. Hybrid pieces (for example knight plus bishop) are planned for later:
// add an entry to TOWERS with a pattern that joins two others.
(function () {
  'use strict';
  var COLS = 14, ROWS = 9, CELL = 56, MIN_ROAD = 58;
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

  // Clear this many waves to win. The wave 30 king is the last boss. You can keep going after that.
  var WIN_WAVE = 30;

  function newGame() {
    var path = makePath(), road = {};
    path.forEach(function (p) { road[key(p[0], p[1])] = true; });
    return { path: path, road: road, towers: [], enemies: [], queue: [], spawnIn: 0, wave: 0, active: false,
      money: START_MONEY, lives: START_LIVES, over: false, won: false, kills: 0, sent: 0, pops: [], next: waveList(1), total: 0 };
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
    g.queue = g.next;
    g.total = g.queue.length;
    g.next = waveList(g.wave + 1);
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
    g.enemies.forEach(function (e) { e.p += e.speed * dt; e.hit = Math.max(0, (e.hit || 0) - dt); });
    g.pops.forEach(function (o) { o.t -= dt; });
    g.pops = g.pops.filter(function (o) { return o.t > 0; });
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
        if (t.keys[key(cell[0], cell[1])]) { e.hp -= spec.dmg; e.hit = 0.15; hit = true; }
      });
      if (hit) { t.cool = spec.every; t.flash = 0.18; } else t.cool = 0;
    });
    g.enemies = g.enemies.filter(function (e) {
      if (e.hp > 0) return true;
      g.money += e.reward;
      g.kills++;
      g.pops.push({ p: e.p, text: '+' + e.reward, t: 0.9 });
      return false;
    });
    if (g.lives <= 0) { g.lives = 0; g.over = true; g.active = false; return; }
    if (g.active && !g.queue.length && !g.enemies.length) {
      g.active = false;
      if (g.wave >= WIN_WAVE) g.won = true;
      g.money += Math.round(15 * payScale(g.wave) + g.wave * 4);
    }
  }

  var api = { COLS: COLS, ROWS: ROWS, CELL: CELL, TOWERS: TOWERS, ENEMIES: ENEMIES, pattern: pattern, makePath: makePath,
    newGame: newGame, place: place, upgrade: upgrade, upgradeCost: upgradeCost, sell: sell, sellValue: sellValue,
    startWave: startWave, step: step, WIN_WAVE: WIN_WAVE, towerAt: towerAt, key: key };
  if (typeof window === 'undefined') { module.exports = api; return; }
  window.DGDefense = api;

  var section = document.getElementById('defense');
  if (!section) return;
  var canvas = section.querySelector('canvas'), ctx = canvas.getContext('2d');
  var hud = section.querySelector('.td-hud'), info = section.querySelector('.td-info');
  var actButton = section.querySelector('.td-act'), sellButton = section.querySelector('.td-sell'), pawnButton = section.querySelector('.td-pawn');
  var waveButton = section.querySelector('.td-wave'), speedButton = section.querySelector('.td-speed');
  var mapButton = section.querySelector('.td-map');
  var HUD = 48, W = COLS * CELL, H = ROWS * CELL + HUD, shapes = {};
  var BLACK = '#1C110B', GOLD = '#E6C27A', PAPER = '#F4E9D0', INK = '#2B1A12';
  var deep = '#3A2014', walnut = '#6B4429';
  function theme() {
    var css = getComputedStyle(document.documentElement);
    deep = css.getPropertyValue('--leather-deep').trim() || deep;
    walnut = css.getPropertyValue('--walnut').trim() || walnut;
  }
  var TINT = ['#A8693A', '#C3C9D2', '#E6C27A', '#7FB3D5', '#C58CF0'];
  var PAWN_X = W - 5 * 78 + 4;
  var drops = [], celebrated = false, banner = 0;
  var game = newGame(), cursor = null, speed = 1, running = false, last = 0, drag = null, armed = false;
  canvas.width = W; canvas.height = H;
  var dragPawn = pawnButton.querySelector('svg').cloneNode(true);
  dragPawn.style.cssText = 'position:fixed;z-index:100;pointer-events:none;display:none;transform:translate(-50%,-50%);filter:drop-shadow(0 4px 3px #0008);fill:#F4E9D0;stroke:#2B1A12;stroke-width:2';
  document.body.appendChild(dragPawn);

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

  function onPath(pos) {
    var i = Math.min(game.path.length - 2, Math.max(0, Math.floor(pos))), f = Math.max(0, Math.min(1, pos - i));
    var p = centre(game.path[i][0], game.path[i][1]), q = centre(game.path[i + 1][0], game.path[i + 1][1]);
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  }

  function spot() { return cursor ? towerAt(game, cursor.c, cursor.r) : null; }

  function name(c, r) { return 'abcdefghijklmn'.charAt(c) + (ROWS - r); }

  function setButton(button, label, shown, disabled) {
    button.setAttribute('aria-label', label);
    button.title = label;
    button.querySelector('.td-label').textContent = shown;
    button.disabled = disabled;
  }

  function describe() {
    var t = spot(), line;
    if (game.over) line = 'The road is lost. Press the new map button to try again.';
    else if (t) {
      var now = TOWERS[t.tier], next = upgradeCost(t);
      line = now.name[0].toUpperCase() + now.name.slice(1) + ' on ' + name(t.c, t.r) + ' hits ' + Object.keys(t.keys).length +
        ' squares for ' + now.dmg + ' damage every ' + now.every + ' s. ' +
        (next === null ? 'The queen is the top piece.' : 'Upgrade to ' + TOWERS[t.tier + 1].name + ' costs ' + next + '.') + ' Selling gives ' + sellValue(t) + '.';
    } else if (armed) line = 'Tap a board square to place the pawn.';
    else if (game.won) line = 'You won: all ' + WIN_WAVE + ' waves are cleared. Keep sending waves, or start a new map.';
    else line = 'Drag the pawn onto a board square to build it, then click it to upgrade. Gold squares are the road squares it covers.';
    info.textContent = line;
    var next2 = t ? upgradeCost(t) : null;
    setButton(actButton, next2 === null ? 'Top piece' : 'Upgrade to ' + (t ? TOWERS[t.tier + 1].name : 'the next piece') + ', ' + next2, next2 === null ? '' : next2,
      game.over || !t || next2 === null || game.money < next2);
    setButton(sellButton, t ? 'Sell for ' + sellValue(t) : 'Sell', t ? '+' + sellValue(t) : '', !t || game.over);
    setButton(waveButton, 'Send wave ' + (game.wave + 1), game.wave + 1, game.active || game.over);
    pawnButton.disabled = game.over;
    pawnButton.classList.toggle('is-poor', game.money < TOWERS[0].cost);
    pawnButton.classList.toggle('is-armed', armed);
    hud.textContent = 'Wave ' + game.wave + ', money ' + game.money + ', lives ' + game.lives + ', defeated ' + game.kills;
  }

  function text(str, x, y, size, colour, align) {
    ctx.font = size + 'px "IM FELL English", Georgia, serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour;
    ctx.fillText(str, x, y);
  }

  function drawHud() {
    ctx.fillStyle = deep;
    ctx.fillRect(0, 0, W, HUD);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, HUD - 2, W, 2);
    piece('knight', 8, 8, 32, PAPER, INK);
    text('Wave ' + game.wave + '/' + WIN_WAVE, 46, 25, 20, PAPER);
    ctx.beginPath();
    ctx.arc(150, 25, 11, 0, 6.2832);
    ctx.fillStyle = '#E6C27A';
    ctx.fill();
    ctx.strokeStyle = '#B8892F';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(String(game.money), 168, 25, 22, '#E6C27A');
    piece('king', 232, 9, 30, PAPER, INK);
    text(String(game.lives), 270, 25, 22, game.lives <= 5 ? '#FF8A7A' : '#F4E9D0');
    // Centre: the wave coming, or how much of this one is left.
    var list = game.active ? game.queue.concat(game.enemies.map(function (e) { return e.kind; })) : game.next, lead = 'pawn';
    list.forEach(function (k) { if (k === 'king' || (lead !== 'king' && ORDER.indexOf(k) > ORDER.indexOf(lead))) lead = k; });
    piece(lead, 306, 9, 28, BLACK, GOLD);
    text((game.active ? '' : 'next ') + '\u00d7' + list.length, 340, 25, 17, '#F4E9D0');
    if (game.active && game.total) {
      ctx.fillStyle = walnut; ctx.fillRect(306, HUD - 9, 74, 4);
      ctx.fillStyle = '#E6C27A'; ctx.fillRect(306, HUD - 9, 74 * (1 - list.length / game.total), 4);
    }
    // The upgrade ladder, with the chosen tower's piece lit.
    var t = spot(), x = PAWN_X;
    TOWERS.forEach(function (tw, i) {
      var lit = (t && t.tier === i) || (!t && i === 0 && (armed || drag && drag.moved)), afford = (t ? i === t.tier + 1 : i === 0) && game.money >= tw.cost;
      if (lit) { ctx.fillStyle = 'rgba(230,194,122,0.28)'; ctx.fillRect(x - 3, 4, 74, HUD - 10); }
      piece(tw.name, x, 9, 28, afford || lit ? PAPER : '#9A8460', INK);
      text(String(tw.cost), x + 31, 26, 17, afford ? GOLD : '#9A8460');
      x += 78;
    });
  }

  function drawBoard() {
    for (var c = 0; c < COLS; c++) for (var r = 0; r < ROWS; r++) {
      ctx.fillStyle = (c + r) % 2 ? '#E9D3A5' : '#B98A55';
      ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
    }
    // An arrow marks the road entrance. The king marks the destination.
    var path = game.path;
    path.forEach(function (p, i) {
      var x = p[0] * CELL, y = p[1] * CELL, last = i === path.length - 1;
      ctx.fillStyle = last ? GOLD : deep;
      ctx.fillRect(x, y, CELL, CELL);
      ctx.strokeStyle = last ? INK : 'rgba(230,194,122,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
      if (i === 0 && !last) {
        var q = path[i + 1];
        ctx.save();
        ctx.translate(x + CELL / 2, y + CELL / 2);
        ctx.rotate(Math.atan2(q[1] - p[1], q[0] - p[0]));
        ctx.fillStyle = 'rgba(230,194,122,0.6)';
        ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -10); ctx.lineTo(-2, 0); ctx.lineTo(-6, 10); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (last) {
        piece('king', x + 6, y + 4, CELL - 12, PAPER, INK);
      }
    });
  }

  function drawPatterns() {
    var moving = drag && drag.moved, t = moving ? null : spot();
    var target = moving ? drag.cell : (cursor && !t && !game.road[key(cursor.c, cursor.r)] ? cursor : null);
    var cells = t ? pattern(TOWERS[t.tier].name, t.c, t.r) : (target ? pattern('pawn', target.c, target.r) : []);
    cells.forEach(function (p) {
      var road = game.road[key(p[0], p[1])];
      ctx.fillStyle = road ? 'rgba(255,214,102,0.55)' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(p[0] * CELL, p[1] * CELL, CELL, CELL);
      ctx.fillStyle = road ? '#FFD666' : 'rgba(43,26,18,0.55)';
      ctx.beginPath(); ctx.arc(p[0] * CELL + CELL / 2, p[1] * CELL + CELL / 2, road ? 7 : 4, 0, 6.2832); ctx.fill();
    });
    game.towers.forEach(function (tw) {
      if (tw.flash <= 0) return;
      ctx.fillStyle = 'rgba(214,48,48,' + (0.5 * tw.flash / 0.18).toFixed(2) + ')';
      pattern(TOWERS[tw.tier].name, tw.c, tw.r).forEach(function (p) { ctx.fillRect(p[0] * CELL, p[1] * CELL, CELL, CELL); });
    });
    var mark = moving ? drag.cell : cursor;
    if (mark) {
      var fine = !game.road[key(mark.c, mark.r)] && !towerAt(game, mark.c, mark.r);
      ctx.strokeStyle = drag ? (fine && game.money >= TOWERS[0].cost ? '#7FE08A' : '#FF7A6A') : '#FFF3C4';
      ctx.lineWidth = 3;
      ctx.strokeRect(mark.c * CELL + 2, mark.r * CELL + 2, CELL - 4, CELL - 4);
    }
  }

  function drawTowers() {
    game.towers.forEach(function (tw) {
      var x = tw.c * CELL + CELL / 2, y = tw.r * CELL + CELL / 2;
      var drop = drops.filter(function (d) { return d.c === tw.c && d.r === tw.r; })[0];
      if (drop) {
        var u = Math.min(1, drop.age / 0.3);
        ctx.strokeStyle = 'rgba(230,194,122,' + (0.8 * (1 - u)).toFixed(2) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 24 + 22 * u, 0, 6.2832); ctx.stroke();
        ctx.save();
        ctx.translate(x, y); ctx.scale(1 + 0.5 * (1 - u) * (1 - u), 1 + 0.5 * (1 - u) * (1 - u)); ctx.translate(-x, -y);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y + 20, 19, 6, 0, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 24, 0, 6.2832);
      ctx.fillStyle = '#2B1A12'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = TINT[tw.tier]; ctx.stroke();
      piece(TOWERS[tw.tier].name, x - 19, y - 21, 38, '#F4E9D0', '#2B1A12');
      if (drop) ctx.restore();
    });
  }

  function drawEnemies() {
    game.enemies.forEach(function (e) {
      var pos = onPath(e.p), size = e.kind === 'king' ? 52 : 38, x = pos[0], y = pos[1];
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(x, y + size / 2 - 2, size / 2.2, 6, 0, 0, 6.2832); ctx.fill();
      piece(e.kind, x - size / 2, y - size / 2 - 2, size, e.hit > 0 ? '#FFFFFF' : BLACK, e.hit > 0 ? '#D63030' : GOLD);
      var top = y - size / 2 - 11;
      ctx.fillStyle = '#000'; ctx.fillRect(x - 19, top, 38, 6);
      ctx.fillStyle = e.hp / e.max > 0.4 ? '#58B368' : '#D6584A'; ctx.fillRect(x - 18, top + 1, 36 * Math.max(0, e.hp) / e.max, 4);
    });
    game.pops.forEach(function (o) {
      var pos = onPath(o.p);
      text(o.text, pos[0], pos[1] - 18 - (0.9 - o.t) * 30, 20, 'rgba(255,214,102,' + Math.min(1, o.t * 2).toFixed(2) + ')', 'center');
    });
  }

  function draw() {
    theme();
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(0, HUD);
    drawBoard();
    drawPatterns();
    drawTowers();
    drawEnemies();
    if (game.over) {
      ctx.fillStyle = 'rgba(28,17,11,0.78)';
      ctx.fillRect(0, 0, W, H - HUD);
      text('Checkmate. You reached wave ' + game.wave + '.', W / 2, (H - HUD) / 2, 38, PAPER, 'center');
    }
    ctx.restore();
    drawHud();
    if (banner > 0) {
      ctx.globalAlpha = Math.min(1, banner);
      ctx.fillStyle = GOLD;
      ctx.fillRect(W / 2 - 250, H / 2 - 52, 500, 104);
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.strokeRect(W / 2 - 244, H / 2 - 46, 488, 92);
      text('You win!', W / 2, H / 2 - 14, 44, INK, 'center');
      text('All ' + WIN_WAVE + ' waves cleared. Keep going or start a new map.', W / 2, H / 2 + 28, 19, INK, 'center');
      ctx.globalAlpha = 1;
    }
    describe();
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    banner = Math.max(0, banner - dt);
    drops.forEach(function (d) { d.age += dt; });
    drops = drops.filter(function (d) { return d.age < 0.3; });
    var steps = speed * 2, h = dt * speed / steps;
    for (var i = 0; i < steps; i++) step(game, h);
    if (game.won && !celebrated) { celebrated = true; banner = 5; }
    draw();
    var flashing = game.towers.some(function (tw) { return tw.flash > 0; });
    if (game.active || flashing || drops.length || banner > 0) requestAnimationFrame(frame); else running = false;
  }

  function kick() {
    draw();
    if (!running && (game.active || drops.length)) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }

  function act() {
    var t = spot();
    if (t) upgrade(game, t); else if (cursor) { place(game, cursor.c, cursor.r); }
    kick();
  }
  function doSell() { var t = spot(); if (t) { sell(game, t); cursor = null; } kick(); }
  function send() { startWave(game); kick(); }
  function newMap() { clearDrag(); game = newGame(); celebrated = false; banner = 0; cursor = null; armed = false; running = false; kick(); }

  function cellAt(event) {
    var box = canvas.getBoundingClientRect();
    var x = (event.clientX - box.left) / box.width * W, y = (event.clientY - box.top) / box.height * H;
    var c = Math.floor(x / CELL), r = Math.floor((y - HUD) / CELL);
    return { c: c, r: r, x: x, y: y, ok: c >= 0 && c < COLS && r >= 0 && r < ROWS };
  }

  function build(c, r) {
    if (place(game, c, r)) { cursor = { c: c, r: r }; drops.push({ c: c, r: r, age: 0 }); kick(); return true; }
    return false;
  }

  // Drag the pawn from the top bar or from the tray under the board. A plain click on it arms it,
  // and the next click on the board places it.
  function overPawn(hit) { return hit.y >= 0 && hit.y < HUD && hit.x >= PAWN_X - 3 && hit.x < PAWN_X + 71; }
  function dragStart(event, holder) {
    if (game.over || drag || event.button !== 0) return;
    event.preventDefault();
    holder.setPointerCapture(event.pointerId);
    drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false };
  }
  function dragMove(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY) > 6) drag.moved = true;
    if (!drag.moved) return;
    var hit = cellAt(event);
    var size = 48 * canvas.clientWidth / W + 'px';
    dragPawn.style.width = dragPawn.style.height = size;
    dragPawn.style.left = event.clientX + 'px';
    dragPawn.style.top = event.clientY + 'px';
    dragPawn.style.display = 'block';
    drag.cell = hit.ok ? { c: hit.c, r: hit.r } : null;
    draw();
  }
  function clearDrag() {
    drag = null;
    dragPawn.style.display = 'none';
  }
  function cancelDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    clearDrag();
    draw();
  }
  function dragEnd(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    var was = drag;
    clearDrag();
    if (!was.moved) armed = !armed;
    else if (was.cell) { build(was.cell.c, was.cell.r); armed = false; }
    draw();
  }

  canvas.addEventListener('pointerdown', function (event) {
    var hit = cellAt(event);
    canvas.focus();
    // Touch drags start from the tray button, because a finger on the board scrolls the page.
    if (event.pointerType !== 'touch' && overPawn(hit)) { dragStart(event, canvas); return; }
    if (!hit.ok) return;
    if (armed) { build(hit.c, hit.r); armed = false; draw(); return; }
    cursor = towerAt(game, hit.c, hit.r) ? { c: hit.c, r: hit.r } : null;
    draw();
  });
  canvas.addEventListener('pointermove', function (event) {
    if (drag) { dragMove(event); return; }
    canvas.style.cursor = !game.over && overPawn(cellAt(event)) ? 'grab' : '';
  });
  canvas.addEventListener('pointerup', dragEnd);
  canvas.addEventListener('pointercancel', cancelDrag);
  canvas.addEventListener('lostpointercapture', cancelDrag);

  pawnButton.addEventListener('pointerdown', function (event) { dragStart(event, pawnButton); });
  pawnButton.addEventListener('pointermove', dragMove);
  pawnButton.addEventListener('pointerup', dragEnd);
  pawnButton.addEventListener('pointercancel', cancelDrag);
  pawnButton.addEventListener('lostpointercapture', cancelDrag);

  canvas.addEventListener('keydown', function (event) {
    var moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, k = event.key;
    if (moves[k]) {
      var from = cursor || { c: Math.floor(COLS / 2), r: Math.floor(ROWS / 2) };
      cursor = { c: Math.max(0, Math.min(COLS - 1, from.c + (cursor ? moves[k][0] : 0))), r: Math.max(0, Math.min(ROWS - 1, from.r + (cursor ? moves[k][1] : 0))) };
      draw();
    } else if (k === 'Enter' || k === ' ') act();
    else if (k === 's' || k === 'S') doSell();
    else if (k === 'n' || k === 'N') send();
    else if (k === 'Escape') { cursor = null; armed = false; draw(); }
    else return;
    event.preventDefault();
  });
  actButton.addEventListener('click', act);
  sellButton.addEventListener('click', doSell);
  waveButton.addEventListener('click', send);
  mapButton.addEventListener('click', newMap);
  speedButton.addEventListener('click', function () {
    speed = speed === 1 ? 2 : speed === 2 ? 3 : 1;
    speedButton.querySelector('.td-label').textContent = speed + '\u00d7';
    speedButton.title = 'Speed ' + speed + ' times';
    speedButton.setAttribute('aria-label', 'Speed ' + speed + ' times');
  });

  draw();
})();
