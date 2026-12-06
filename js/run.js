(function () {
  'use strict';
  var W = 800, H = 240, GROUND = 200;
  var KNIGHT = { x: 70, w: 26, h: 40, size: 54 };
  var GRAVITY = 1900, JUMP = 640, START_SPEED = 300, MAX_SPEED = 640;
  var COIN = 9;
  // Obstacles: drawn size in px, hit width as a share of it, and the height of the bottom edge above the ground.
  var KINDS = [
    { name: 'pawn', size: 40, fit: 0.55, lift: 0 },
    { name: 'rook', size: 50, fit: 0.7, lift: 0 },
    { name: 'queen', size: 62, fit: 0.65, lift: 0 },
    { name: 'king', size: 70, fit: 0.6, lift: 0 },
    { name: 'bishop', size: 48, fit: 0.9, lift: 56, flies: true }
  ];

  function pick(kinds, score) {
    var pool = kinds.filter(function (k) { return !k.flies || score > 150; });
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function newGame() {
    return { speed: START_SPEED, y: 0, vy: 0, grounded: true, distance: 0, coins: 0,
      obstacles: [], pickups: [], until: 500, over: false, time: 0 };
  }

  function hits(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function knightBox(g) {
    return { x: KNIGHT.x + (KNIGHT.size - KNIGHT.w) / 2, w: KNIGHT.w, y: GROUND - g.y - KNIGHT.h, h: KNIGHT.h };
  }

  function jump(g) {
    if (!g.grounded || g.over) return;
    g.vy = JUMP;
    g.grounded = false;
  }

  function spawn(g) {
    var kind = pick(KINDS, g.distance / 10), w = kind.size * kind.fit;
    var x = W + 40;
    // hx, hy, hw, hh: the part that hurts, relative to the drawn square. Pieces stand with their feet on the ground.
    // The bishop is a rocket lying on its side, so its body is a wide, low box that also flies a little faster.
    var rocket = !!kind.flies;
    g.obstacles.push({ kind: kind.name, size: kind.size, x: x, flies: rocket, rush: rocket ? 0.35 : 0,
      y: GROUND - kind.lift - (rocket ? kind.size * 0.75 : kind.size),
      hx: rocket ? kind.size * 0.05 : (kind.size - w) / 2, hy: rocket ? kind.size * 0.25 : kind.size * 0.1,
      hw: rocket ? kind.size * 0.9 : w, hh: rocket ? kind.size * 0.5 : kind.size * 0.85 });
    // A short row of coins halfway through the gap before the next obstacle.
    var gap = g.speed * 0.95 + 150 + Math.random() * 160;
    if (Math.random() < 0.65) {
      var high = Math.random() < 0.5, row = 3 + Math.floor(Math.random() * 2);
      for (var i = 0; i < row; i++) {
        g.pickups.push({ x: x + gap / 2 + i * 34, y: GROUND - (high ? 110 : 26), taken: false });
      }
    }
    g.until = gap + w;
  }

  function step(g, dt, jumping) {
    if (g.over) return;
    if (jumping) jump(g);
    g.time += dt;
    g.speed = Math.min(MAX_SPEED, START_SPEED + g.time * 9);
    g.vy -= GRAVITY * dt;
    g.y += g.vy * dt;
    if (g.y <= 0) { g.y = 0; g.vy = 0; g.grounded = true; }
    var move = g.speed * dt;
    g.distance += move;
    g.until -= move;
    if (g.until <= 0) spawn(g);
    g.obstacles.forEach(function (o) { o.x -= move * (1 + o.rush); });
    g.pickups.forEach(function (c) { c.x -= move; });
    g.obstacles = g.obstacles.filter(function (o) { return o.x + o.size > 0; });
    g.pickups = g.pickups.filter(function (c) { return c.x > -COIN && !c.taken; });
    var me = knightBox(g);
    g.pickups.forEach(function (c) {
      if (hits(me, { x: c.x - COIN, y: c.y - COIN, w: 2 * COIN, h: 2 * COIN })) { c.taken = true; g.coins++; }
    });
    for (var i = 0; i < g.obstacles.length; i++) {
      var o = g.obstacles[i];
      if (hits(me, { x: o.x + o.hx, y: o.y + o.hy, w: o.hw, h: o.hh })) g.over = true;
    }
  }

  function score(g) { return Math.floor(g.distance / 10) + g.coins * 10; }

  var api = { newGame: newGame, step: step, score: score, jump: jump, knightBox: knightBox, hits: hits,
    GROUND: GROUND, KNIGHT: KNIGHT, W: W, H: H };
  if (typeof window === 'undefined') { module.exports = api; return; }
  window.DGRun = api;

  var section = document.getElementById('run');
  if (!section) return;
  var canvas = section.querySelector('canvas'), ctx = canvas.getContext('2d');
  var readout = section.querySelector('.run-readout'), shapes = {};
  var BEST = 'dg-run-best', best = Number(localStorage.getItem(BEST)) || 0;
  var game = newGame(), running = false, last = 0;

  canvas.width = W; canvas.height = H;

  function glyph(name) {
    if (shapes[name]) return shapes[name];
    var symbol = document.getElementById('piece-' + name);
    var box = symbol.getAttribute('viewBox').split(/\s+/).map(Number);
    return (shapes[name] = { path: new Path2D(symbol.querySelector('path').getAttribute('d')), x: box[0], y: box[1] });
  }

  function piece(name, x, y, size, flip, fill) {
    var g = glyph(name), s = size / 80;
    ctx.save();
    ctx.translate(x + (flip ? size : 0), y);
    ctx.scale(flip ? -s : s, s);
    ctx.translate(-g.x, -g.y);
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#180F30';
    ctx.lineWidth = 1.5 / s;
    ctx.fill(g.path);
    ctx.stroke(g.path);
    ctx.restore();
  }

  // The bishop lies on its side with its mitre pointing at the knight, and a flame behind it.
  function rocket(o) {
    var cx = o.x + o.size / 2, cy = o.y + o.size / 2, flick = 6 * Math.sin(game.time * 40);
    ctx.fillStyle = '#E8833A';
    ctx.beginPath();
    ctx.moveTo(o.x + o.size * 0.88, cy - 7);
    ctx.lineTo(o.x + o.size * 1.15 + flick, cy);
    ctx.lineTo(o.x + o.size * 0.88, cy + 7);
    ctx.fill();
    ctx.fillStyle = '#F6D36B';
    ctx.beginPath();
    ctx.moveTo(o.x + o.size * 0.88, cy - 3.5);
    ctx.lineTo(o.x + o.size * 1.02 + flick / 2, cy);
    ctx.lineTo(o.x + o.size * 0.88, cy + 3.5);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 2);
    ctx.translate(-cx, -cy);
    piece('bishop', o.x, o.y, o.size, false, '#F4E9D0');
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#241745';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#4B3A7A';
    for (var i = 0; i < W / 40 + 2; i++) {
      var shift = (game.distance * 0.5) % 80;
      if (i % 2 === 0) ctx.fillRect(i * 40 - shift, GROUND + 6, 40, 34);
    }
    ctx.fillStyle = '#E6C27A';
    ctx.fillRect(0, GROUND, W, 3);
    game.pickups.forEach(function (c) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, COIN, 0, 6.2832);
      ctx.fillStyle = '#E6C27A';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#B8892F';
      ctx.stroke();
    });
    game.obstacles.forEach(function (o) {
      if (o.flies) rocket(o); else piece(o.kind, o.x, o.y, o.size, false, '#F4E9D0');
    });
    var y = GROUND - game.y - KNIGHT.size;
    piece('knight', KNIGHT.x, y, KNIGHT.size, true, game.over ? '#9A4F17' : '#E6C27A');
    ctx.fillStyle = '#F4E9D0';
    ctx.font = '20px "IM FELL English", Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(score(game) + (best ? '   best ' + best : ''), W - 14, 28);
    ctx.textAlign = 'center';
    if (game.over) {
      ctx.fillText('Press space to gallop again', W / 2, 80);
    } else if (!running) {
      ctx.fillText('Press space to start', W / 2, 80);
    }
    readout.textContent = 'Score ' + score(game) + ', coins ' + game.coins + (best ? ', best ' + best : '');
  }

  var wanted = false;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(game, dt, wanted);
    wanted = false;
    if (game.over) {
      running = false;
      if (score(game) > best) { best = score(game); localStorage.setItem(BEST, best); }
    }
    draw();
    if (running) requestAnimationFrame(frame);
  }

  function press() {
    if (game.over) game = newGame();
    wanted = true;
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }

  canvas.addEventListener('pointerdown', function (event) {
    event.preventDefault();
    canvas.focus();
    press();
  });
  canvas.addEventListener('keydown', function (event) {
    if (event.key === ' ' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!event.repeat) press();
    }
  });
  document.addEventListener('keydown', function (event) {
    if (running && (event.key === ' ' || event.key === 'ArrowUp') && document.activeElement !== canvas) {
      event.preventDefault();
      if (!event.repeat) press();
    }
  });

  draw();
})();
