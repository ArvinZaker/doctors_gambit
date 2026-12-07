// Three more 2D screensavers in the style of old favourites: bubbles, falling chess pieces and fireworks.
(function () {
  'use strict';
  var PIECES = ['king', 'queen', 'bishop', 'knight', 'rook', 'pawn'];
  var GOLD = ['#e6c27a', '#7ad7f0', '#f07aa8', '#8cf09a', '#c792ea', '#ff9f68'];
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function ready(img) { return img && img.complete && img.naturalWidth > 0; }
  // The renders carry a long shadow on the right, so the piece itself sits left of the image middle.
  // Where the piece body is centred, as a share of the image width (measured from the images).
  var BODY = { 'pawn-white': 0.34, 'pawn-black': 0.34, 'knight-white': 0.284, 'knight-black': 0.31, 'bishop-white': 0.26, 'bishop-black': 0.26,
    'rook-white': 0.276, 'rook-black': 0.276, 'queen-white': 0.238, 'queen-black': 0.238, 'king-white': 0.246, 'king-black': 0.246 };
  // The renders have a soft shadow (at most 35% opaque) and a fully opaque piece. Floating pieces look better without it.
  function bare(img) {
    if (img.bare) return img.bare;
    try {
      var c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      x.drawImage(img, 0, 0);
      var d = x.getImageData(0, 0, c.width, c.height), px = d.data;
      for (var i = 3; i < px.length; i += 4) px[i] = Math.max(0, Math.min(255, (px[i] - 100) * 2.55));
      x.putImageData(d, 0, 0);
      return (img.bare = c);
    } catch (e) { return (img.bare = img); }
  }
  function draw(ctx, img, cx, cy, size, alpha, body) {
    if (!ready(img)) return;
    if (body) img = bare(img);
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = size / Math.max(w, h);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.drawImage(img, cx - w * s * (body || 0.5), cy - h * s / 2, w * s, h * s);
    ctx.globalAlpha = 1;
  }

  /* Bubbles: pieces float up inside soap bubbles. */
  DGSaver.add({
    id: 'bubbles', name: 'Bubbles', kind: '2d', icon: 'bishop-white',
    start: function (canvas, env) {
      var bubbles = [], scale = 1;
      function make(low) {
        var r = rand(32, 92) * scale;
        return { x: rand(r, env.width - r), y: low ? env.height + r + rand(0, 200) : rand(-r, env.height + r), r: r, vy: rand(24, 70) * scale,
          phase: rand(0, 6.28), piece: pick(PIECES), side: Math.random() < 0.5 ? 'white' : 'black' };
      }
      function setup() {
        scale = Math.max(0.5, Math.min(env.width, env.height) / 700);
        var n = Math.round(Math.max(10, Math.min(28, env.width * env.height / 55000)));
        bubbles = [];
        for (var i = 0; i < n; i++) bubbles.push(make(false));
      }
      setup();
      return {
        resize: setup,
        frame: function (dt, time) {
          var ctx = env.ctx, g = ctx.createLinearGradient(0, 0, 0, env.height);
          g.addColorStop(0, '#1d1240'); g.addColorStop(1, '#0b3a4a');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, env.width, env.height);
          bubbles.forEach(function (b, i) {
            b.y -= b.vy * dt;
            b.x += Math.sin(time * 0.8 + b.phase) * 18 * scale * dt;
            if (b.y < -b.r * 1.2) bubbles[i] = b = make(true);
            draw(ctx, env.sprite(b.piece, b.side), b.x, b.y, b.r * 1.15, 0.95, BODY[b.piece + '-' + b.side]);
            var shell = ctx.createRadialGradient(b.x, b.y, b.r * 0.6, b.x, b.y, b.r);
            shell.addColorStop(0, 'rgba(160,220,255,0.02)');
            shell.addColorStop(1, 'rgba(160,220,255,0.38)');
            ctx.fillStyle = shell;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.2832); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.78, 3.6, 4.4); ctx.stroke();
          });
        },
        stop: function () {}
      };
    }
  });

  /* Chess rain: columns of chess pieces fall, bright at the head and fading behind. */
  var SHAPES = {};
  function shape(name) {
    if (SHAPES[name]) return SHAPES[name];
    var symbol = document.getElementById('piece-' + name);
    if (!symbol) return null;
    var box = symbol.getAttribute('viewBox').split(/\s+/).map(Number);
    return (SHAPES[name] = { path: new Path2D(symbol.querySelector('path').getAttribute('d')), x: box[0], y: box[1] });
  }
  function icon(ctx, name, cx, top, size, fill) {
    var g = shape(name);
    if (!g) return;
    var k = size / 80;
    ctx.save();
    ctx.translate(cx - size / 2, top);
    ctx.scale(k, k);
    ctx.translate(-g.x, -g.y);
    ctx.fillStyle = fill;
    ctx.fill(g.path);
    ctx.restore();
  }
  DGSaver.add({
    id: 'rain', name: 'Chess rain', kind: '2d', icon: 'knight-black',
    start: function (canvas, env) {
      var size = 28, cols = [], stamps = {};
      // Each piece is drawn once into a small canvas per colour, then copied.
      function stamp(name, fill) {
        var id = name + fill;
        if (!stamps[id]) {
          var c = document.createElement('canvas');
          c.width = c.height = size;
          icon(c.getContext('2d'), name, size / 2, 0, size, fill);
          stamps[id] = c;
        }
        return stamps[id];
      }
      // A chain of pieces falls down one column at a constant speed: white head, gold tail that fades.
      function restart(col) {
        col.speed = rand(150, 380) * size / 28;
        col.left = Math.floor(rand(7, 22));
        col.length = col.left;
        col.spawned = 0;
        col.timer = 1;
        col.pieces = [];
      }
      function setup() {
        size = Math.max(22, Math.round(Math.min(env.width, env.height) / 20));
        stamps = {};
        cols = [];
        for (var i = 0; i < Math.floor(env.width / size); i++) {
          var col = { wait: rand(0, 5) };
          restart(col);
          cols.push(col);
        }
      }
      setup();
      return {
        resize: setup,
        frame: function (dt) {
          var ctx = env.ctx;
          ctx.fillStyle = '#0b0618';
          ctx.fillRect(0, 0, env.width, env.height);
          cols.forEach(function (col, i) {
            if (col.wait > 0) { col.wait -= dt; return; }
            col.timer += col.speed * dt / size;
            while (col.left > 0 && col.timer >= 1) {
              col.timer -= 1;
              col.left--;
              col.pieces.push({ name: pick(PIECES), y: -size + col.timer * size, rank: col.spawned++ });
            }
            col.pieces.forEach(function (piece) { piece.y += col.speed * dt; });
            col.pieces = col.pieces.filter(function (piece) { return piece.y < env.height; });
            if (!col.left && !col.pieces.length) { restart(col); col.wait = rand(0, 3); return; }
            col.pieces.forEach(function (piece) {
              ctx.globalAlpha = Math.max(0.06, 1 - piece.rank / col.length);
              ctx.drawImage(stamp(piece.name, piece.rank ? '#e6c27a' : '#ffffff'), i * size, piece.y);
            });
          });
          ctx.globalAlpha = 1;
        },
        stop: function () {}
      };
    }
  });

  /* Fireworks: a pawn rocket climbs, then bursts into sparks and a ghost of a piece. */
  DGSaver.add({
    id: 'fireworks', name: 'Fireworks', kind: '2d', icon: 'pawn-white',
    start: function (canvas, env) {
      var rockets = [], sparks = [], ghosts = [], wait = 0.3, scale = 1;
      function setup() {
        scale = Math.max(0.5, Math.min(env.width, env.height) / 700);
        env.ctx.fillStyle = '#05030d';
        env.ctx.fillRect(0, 0, env.width, env.height);
      }
      setup();
      function burst(x, y) {
        var colour = pick(GOLD), other = pick(GOLD), n = Math.round(70 * Math.max(0.8, scale));
        for (var i = 0; i < n; i++) {
          var a = Math.random() * 6.2832, sp = rand(60, 260) * scale;
          sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.9, 1.7), age: 0, colour: i % 3 ? colour : other });
        }
        ghosts.push({ x: x, y: y, piece: pick(PIECES), colour: colour, age: 0, size: 150 * scale });
      }
      return {
        resize: setup,
        frame: function (dt) {
          var ctx = env.ctx;
          ctx.fillStyle = 'rgba(5,3,13,' + Math.min(0.6, dt * 3).toFixed(3) + ')';
          ctx.fillRect(0, 0, env.width, env.height);
          wait -= dt;
          if (wait <= 0) {
            wait = rand(0.5, 1.4);
            rockets.push({ x: rand(env.width * 0.12, env.width * 0.88), y: env.height + 20, vy: -rand(380, 560) * scale,
              top: rand(env.height * 0.12, env.height * 0.45) });
          }
          rockets = rockets.filter(function (r) {
            r.y += r.vy * dt;
            if (r.y <= r.top) { burst(r.x, r.y); return false; }
            icon(ctx, 'pawn', r.x, r.y - (30 * scale + 8) / 2, 30 * scale + 8, '#ffffff');
            ctx.fillStyle = 'rgba(255,200,120,0.8)';
            ctx.fillRect(r.x - 1.5, r.y + 14 * scale, 3, 26 * scale);
            return true;
          });
          ghosts = ghosts.filter(function (gh) {
            gh.age += dt;
            if (gh.age > 1.4) return false;
            ctx.globalAlpha = 0.45 * (1 - gh.age / 1.4);
            icon(ctx, gh.piece, gh.x, gh.y - gh.size / 2, gh.size, gh.colour);
            ctx.globalAlpha = 1;
            return true;
          });
          sparks = sparks.filter(function (s) {
            s.age += dt;
            if (s.age > s.life) return false;
            s.vy += 140 * scale * dt;
            s.x += s.vx * dt; s.y += s.vy * dt;
            ctx.globalAlpha = 1 - s.age / s.life;
            ctx.fillStyle = s.colour;
            ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
            ctx.globalAlpha = 1;
            return true;
          });
        },
        stop: function () {}
      };
    }
  });
})();
